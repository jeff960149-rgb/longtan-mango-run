(() => {
  'use strict';

  const lanes = [-0.83, 0, 0.83];
  const crashDuration = 1.65;
  const bestKey = 'mangoRun.longtanRide.v1.best.dodge';
  const soundKey = 'mangoRun.longtanRide.v1.muted';
  const heldKeys = new Set();
  const buttons = new Map();
  // Original MANGO RUN uses ±2.98 world units. This scene uses ±1.
  const roadLimit = 2.98;
  const lateralSpeed = 7.3 / roadLimit;
  // Sum the original 60 Hz end-of-frame velocity samples over any interval.
  // These constants preserve that travel curve at every display refresh rate.
  const travelFactor = {};
  for (const response of [17, 23, 36]) travelFactor[response] = 1 / (60 * Math.expm1(response / 60));
  let canvas, scene, phase = 'menu', run, audio;
  let lastTime = 0, lastUi = -1, idleTime = 0, preview, needsPaint = true;
  let targetX = null, drag = null;

  function read(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }

  function save(key, value) {
    try { window.localStorage.setItem(key, String(value)); } catch { /* Storage may be disabled. */ }
  }

  const storedBest = Number(read(bestKey));
  let best = Number.isSafeInteger(storedBest) && storedBest > 0 ? storedBest : 0;
  let muted = read(soundKey) === '1';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function unlockAudio() {
    if (muted) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio ||= new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { /* The ride also works without audio. */ }
  }

  function chirp(frequencies, duration = 0.07, wave = 'triangle') {
    if (muted || !audio || audio.state !== 'running') return;
    frequencies.forEach((frequency, index) => {
      const voice = audio.createOscillator();
      const volume = audio.createGain();
      const start = audio.currentTime + index * duration;
      const end = start + duration * 1.3;
      voice.type = wave;
      voice.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.055, start + 0.009);
      volume.gain.exponentialRampToValueAtTime(0.0001, end);
      voice.connect(volume);
      volume.connect(audio.destination);
      voice.start(start);
      voice.stop(end + 0.01);
      voice.onended = () => { voice.disconnect(); volume.disconnect(); };
    });
  }

  function makeObjects() {
    const list = [];
    function add(kind, meet, x, name = '') {
      list.push({ kind, meet, s: meet, x, name, active: true });
    }
    add('mango', 34, 0);
    // A row uses at most two lanes. Even the final rows are separated by
    // at least 1.9 seconds at full speed, with a full lane open throughout.
    const path = [1, 2, 1, 0, 0, 1, 2, 1, 0, 1, 2, 2];
    let truckRow = Math.floor(Math.random() * 2);
    for (let meter = 76, row = 0; meter < scene.length - 18; row++) {
      const safe = path[row % path.length];
      const vehicleLane = (safe + (row % 2 ? 2 : 1)) % 3;
      const fruitLane = 3 - safe - vehicleLane;
      const mixed = meter > scene.length * 0.55 || (meter > 200 && row % 2 === 0);
      const hasMango = mixed || row % 3 === 1;
      if (row === truckRow && meter < scene.length - 55) {
        // One curb per encounter. Leave the fruit visible and the third lane clear.
        const curb = hasMango && fruitLane !== 1 ? 2 - fruitLane : (Math.random() < 0.5 ? 0 : 2);
        add('truck', meter, lanes[curb]);
        truckRow += 3 + Math.floor(Math.random() * 3);
      } else if (mixed || row % 3 !== 1) {
        add(row % 3 === 0 ? 'car' : 'scooter', meter, lanes[vehicleLane]);
      }
      if (hasMango) add('mango', meter, lanes[fruitLane]);
      meter += 49 - 10 * (meter / scene.length);
    }
    for (const stop of scene.stops) add('stamp', stop.s, 0, stop.name);
    return list.sort((a, b) => a.meet - b.meet);
  }

  function freshRun() {
    return { distance: 0, x: 0, vx: 0, speed: 0, time: 0, hit: 0, bonus: 0,
      hearts: 1, dodged: 0, combo: 0, stamps: [], totalStamps: 0, completedLaps: 0,
      objects: makeObjects(), endReason: '', crashAge: null, startingBest: best,
      rank: '', notice: '', noticeUntil: 0, newBest: false };
  }

  const totalDistance = () => run.completedLaps * scene.length + run.distance;
  const round = () => run.completedLaps % 5 + 1;
  const nextRound = () => round() % 5 + 1;
  const points = () => Math.floor(totalDistance()) + run.bonus;
  const speedAt = distance => 10 + 10 * clamp(distance / scene.length, 0, 1);

  function emit() {
    if (!run) return;
    const next = scene.stops[run.stamps.length];
    window.dispatchEvent(new CustomEvent('ride-state', {detail: {
      phase, distance: Math.floor(run.distance), length: Math.round(scene.length),
      totalDistance: Math.floor(totalDistance()), completedLaps: run.completedLaps,
      round: round(), nextRound: nextRound(), totalStamps: run.totalStamps,
      score: points(), best, speed: Math.round(run.speed * 3.6),
      hearts: run.hearts, dodged: run.dodged, combo: run.combo,
      stamps: run.stamps.slice(), nextStop: next ? next.name : '終點',
      won: run.endReason === 'retired' && run.completedLaps > 0, endReason: run.endReason, rank: run.rank, muted,
      notice: run.time < run.noticeUntil ? run.notice : '', newBest: run.newBest
    }}));
    lastUi = run.time;
    needsPaint = true;
  }

  function flash(text, seconds) {
    run.notice = text;
    run.noticeUntil = run.time + seconds;
  }

  function clearSteering() {
    const capture = drag?.id;
    drag = null;
    if (capture !== undefined && canvas?.hasPointerCapture?.(capture)) {
      canvas.releasePointerCapture(capture);
    }
    heldKeys.clear();
    buttons.clear();
    targetX = null;
    if (run) run.vx = 0;
  }

  function drive(dt) {
    let left = heldKeys.has('ArrowLeft') || heldKeys.has('KeyA');
    let right = heldKeys.has('ArrowRight') || heldKeys.has('KeyD');
    for (const sign of buttons.values()) {
      if (sign < 0) left = true;
      if (sign > 0) right = true;
    }

    if (drag) {
      drag.held += dt;
      if (!drag.moved && drag.held >= 0.14) {
        if (drag.side < 0) left = true;
        else right = true;
        targetX = null;
      }
    }
    const followingPointer = targetX !== null && (drag?.moved || !(left || right));
    const wanted = followingPointer
      ? clamp((targetX - run.x) * 15, -lateralSpeed, lateralSpeed)
      : (Number(right) - Number(left)) * lateralSpeed;
    const response = followingPointer ? 36 : wanted ? 17 : 23;
    const delta = -Math.expm1(-response * dt);
    const oldVelocity = run.vx;
    run.vx += (wanted - oldVelocity) * delta;
    const travel = wanted * dt + (oldVelocity - wanted) * delta * travelFactor[response];
    run.x = clamp(run.x + travel, -1, 1);
    if (Math.abs(run.x) === 1 && Math.sign(run.vx) === Math.sign(run.x)) run.vx = 0;
  }

  function recordBest() {
    const score = points();
    if (score > best) {
      best = score;
      save(bestKey, score);
    }
    run.newBest = score > run.startingBest && score === best;
  }

  function enterNextRound() {
    const clearBonus = 200 + run.hearts * 60;
    run.bonus += clearBonus;
    run.distance -= scene.length;
    run.completedLaps++;
    run.stamps = [];
    run.objects = makeObjects();
    updateObjects();
    recordBest();
    flash('進入第 ' + round() + ' 輪・過關 +' + clearBonus, 2);
    chirp([392, 494, 587, 784], 0.08);
    emit();
  }

  function finish(reason) {
    run.endReason = reason;
    run.rank = run.completedLaps >= 5 ? '龍潭車神' : run.completedLaps ? '龍潭巡騎員'
      : run.totalStamps ? '校園騎手' : '街區新秀';
    recordBest();
    run.speed = 0;
    clearSteering();
    if (reason === 'crash') {
      run.crashAge = 0;
      phase = 'crash';
    } else {
      phase = 'end';
    }
    chirp(reason === 'retired' ? [392, 494, 587] : [262, 196, 147], 0.12);
    emit();
  }

  const warnSeconds = 1.85;
  const fallSeconds = 0.65;
  const splatSeconds = 0.72;

  function projectMango(item, distance, encounterSpeed) {
    // Distance locks impact to the fruit's fixed patch of asphalt.
    item.eta = (item.s - distance) / encounterSpeed;
    item.stage = item.eta > warnSeconds ? 'waiting'
      : item.eta > fallSeconds ? 'warning'
      : item.eta > 0 ? 'falling' : 'landed';
    item.warn = clamp(1 - item.eta / warnSeconds, 0, 1);
    item.drop = clamp(1 - item.eta / fallSeconds, 0, 1) ** 2;
    item.impact = clamp(-item.eta / splatSeconds, 0, 1);
  }

  function crash(label) {
    run.hearts = 0;
    run.combo = 0;
    run.hit = 1;
    flash(label + '！剩 0 顆心', 1.5);
    chirp([146, 92], 0.12, 'sawtooth');
    finish('crash');
  }

  function handleMango(item) {
    const priorStage = item.stage;
    projectMango(item, run.distance, speedAt(run.completedLaps * scene.length + item.s));
    if (item.stage === 'waiting') return;
    if (item.stage === 'warning' && priorStage !== 'warning') chirp([295, 370], 0.065);
    if (item.stage === 'falling' && item.eta <= 0.09) {
      const lateral = Math.abs(run.x - item.x);
      item.clearance = Math.min(item.clearance ?? Infinity, lateral);
      if (lateral < 0.34 && !item.struck) {
        item.struck = true;
        crash('被落下的芒果砸中');
      }
    }
    if (item.stage === 'landed' && !item.resolved) {
      item.resolved = true;
      if (!item.struck) {
        run.dodged++;
        run.combo++;
        const close = item.clearance < 0.64;
        const bonus = 30 + Math.min(5, run.combo - 1) * 5 + (close ? 20 : 0);
        run.bonus += bonus;
        if (run.time >= run.noticeUntil) {
          flash((close ? '擦身閃過' : '閃過落果') + ' +' + bonus, 1.1);
        }
        chirp(close ? [494, 740] : [587], 0.055);
      }
    }
    if (item.impact >= 1) item.active = false;
  }

  function updateObjects() {
    for (const item of run.objects) {
      if (!item.active) continue;
      if (item.kind === 'stamp') {
        if (item.s > run.distance) continue;
        item.active = false;
        run.stamps.push(item.name);
        run.totalStamps++;
        run.bonus += 150;
        flash(item.name + ' 集章 +150', 2.1);
        chirp([392, 523, 659], 0.09);
      } else if (item.kind === 'mango') {
        handleMango(item);
      } else if (item.kind === 'truck') {
        // The parked body is 5.5 m long and 2 m wide. Include the rider's footprint.
        const gap = item.s - run.distance;
        if (gap < -8) item.active = false;
        if (!item.struck && Math.abs(gap) <= 3 && Math.abs(run.x - item.x) <= 0.50) {
          item.struck = true;
          crash('撞上違停卡車');
        }
      } else {
        // Oncoming vehicles move toward their assigned encounter point.
        item.s = item.meet + 0.28 * (item.meet - run.distance);
        const gap = item.s - run.distance;
        if (gap < -2.4) { item.active = false; continue; }
        if (gap > 2.2) continue;
        const halfWidth = item.kind === 'car' ? 0.42 : 0.28;
        if (Math.abs(run.x - item.x) > halfWidth) continue;
        item.active = false;
        crash('擦撞車輛');
      }
      if (phase !== 'play') return;
    }
  }

  function update(dt) {
    run.time += dt;
    drive(dt);
    run.speed = speedAt(totalDistance());
    run.distance += run.speed * dt;
    updateObjects();
    if (phase !== 'play') return;
    if (run.distance >= scene.length) enterNextRound();
    else if (run.time - lastUi >= 0.065) emit();
  }

  const previewStart = 780;

  function tick(now) {
    const dt = lastTime ? clamp((now - lastTime) / 1000, 0, 0.09) : 0;
    lastTime = now;
    if (phase === 'play') {
      // Keep collision windows intact on slower displays.
      const steps = Math.max(1, Math.ceil(dt * 120 - 1e-8));
      for (let i = 0; i < steps && phase === 'play'; i++) update(dt / steps);
    } else if (phase === 'crash' && !document.hidden) {
      run.crashAge = Math.min(crashDuration, run.crashAge + dt);
      run.hit = Math.max(0, 1 - run.crashAge * 4);
      if (run.crashAge === crashDuration) {
        phase = 'end';
        emit();
      }
    }
    if (phase === 'menu') {
      idleTime += dt;
      preview.distance = previewStart + (idleTime * preview.speed) % 70;
      for (const item of preview.objects) {
        if (item.kind !== 'mango') continue;
        projectMango(item, preview.distance, preview.speed);
        item.active = item.impact < 1;
      }
      preview.time = idleTime;
      scene.draw(canvas, preview);
    } else if (phase === 'play' || phase === 'crash' || needsPaint) {
      scene.draw(canvas, {distance: run.distance, x: run.x, steerLean: run.vx / lateralSpeed, speed: run.speed,
        time: run.time, objects: run.objects, round: round(), nextRound: nextRound(), phase, hit: run.hit, crashAge: run.crashAge});
    }
    needsPaint = false;
    window.requestAnimationFrame(tick);
  }

  function start() {
    if (!scene || (phase !== 'menu' && phase !== 'end')) return;
    unlockAudio();
    run = freshRun();
    clearSteering();
    phase = 'play';
    run.speed = speedAt(0);
    chirp([330, 440, 660]);
    emit();
  }

  function pause() {
    if (phase !== 'play') return;
    clearSteering();
    phase = 'pause';
    emit();
  }

  function resume() {
    if (phase !== 'pause') return;
    unlockAudio();
    lastTime = 0;
    phase = 'play';
    emit();
  }

  function home() {
    if (phase !== 'end') return;
    phase = 'menu';
    run = freshRun();
    clearSteering();
    emit();
  }

  function endRide() {
    if (phase === 'pause') finish('retired');
  }

  function toggleSound() {
    muted = !muted;
    save(soundKey, muted ? 1 : 0);
    if (!muted) { unlockAudio(); chirp([523]); }
    emit();
  }

  function steer(value, pointerId = 'button') {
    if (phase !== 'play') return;
    if (value) {
      buttons.set(pointerId, Math.sign(value));
      targetX = null;
    } else {
      buttons.delete(pointerId);
    }
  }

  function onKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey ||
      /^(INPUT|SELECT|TEXTAREA)$/.test(event.target?.tagName) || event.target?.isContentEditable) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (phase !== 'play' && phase !== 'pause') return;
      event.preventDefault();
      if (!event.repeat) (phase === 'play' ? pause : resume)();
    } else if (event.code === 'Space' && event.target?.closest?.('button,a,summary') == null) {
      event.preventDefault();
      if (event.repeat) return;
      if (phase === 'menu' || phase === 'end') start();
      else if (phase === 'pause') resume();
      else pause();
    } else if (phase === 'play' && ['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(event.code)) {
      event.preventDefault();
      heldKeys.add(event.code);
      targetX = null;
    }
  }

  function touchStart(event) {
    if (phase !== 'play' || event.button !== 0 || drag) return;
    event.preventDefault();
    const box = canvas.getBoundingClientRect();
    const side = event.clientX < box.left + box.width / 2 ? -1 : 1;
    drag = {id: event.pointerId, origin: event.clientX, startX: run.x, side,
      span: Math.max(1, Math.min(box.width * 0.78, box.height * 0.58)), held: 0, moved: false};
    targetX = clamp(run.x + side * 0.24 / roadLimit, -1, 1);
    canvas.setPointerCapture?.(event.pointerId);
  }

  function touchMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const pixels = event.clientX - drag.origin;
    if (Math.abs(pixels) < 4 && !drag.moved) return;
    drag.moved = true;
    targetX = clamp(drag.startX + 2 * pixels / drag.span, -1, 1);
  }

  function touchEnd(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.type !== 'pointerup') {
      targetX = null;
      run.vx = 0;
    } else if (!drag.moved && drag.held < 0.14) {
      targetX = clamp(drag.startX + drag.side * 1.02 / roadLimit, -1, 1);
    }
    drag = null;
  }

  function bind(target) {
    if (canvas) return;
    scene = window.LongtanScene;
    if (!scene || !target) throw new Error('龍潭路場景載入失敗');
    canvas = target;
    run = freshRun();
    preview = {distance: previewStart, x: 0, steerLean: 0, speed: 7.5, time: 0, round: 1, nextRound: 2, phase: 'menu', hit: 0, crashAge: null, objects: [
      {kind: 'mango', s: previewStart + 9, x: lanes[0]}, {kind: 'mango', s: previewStart + 35, x: lanes[2]},
      {kind: 'mango', s: previewStart + 61, x: lanes[0]}, {kind: 'scooter', s: previewStart + 26, x: lanes[0], active: true},
      {kind: 'truck', s: previewStart + 46, x: lanes[0], active: true},
      {kind: 'car', s: previewStart + 57, x: lanes[2], active: true}
    ]};
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', touchStart);
    canvas.addEventListener('pointermove', touchMove);
    canvas.addEventListener('pointerup', touchEnd);
    canvas.addEventListener('pointercancel', touchEnd);
    canvas.addEventListener('lostpointercapture', touchEnd);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', event => heldKeys.delete(event.code));
    window.addEventListener('blur', pause);
    window.addEventListener('pagehide', () => { if (phase === 'play' || phase === 'pause') recordBest(); });
    window.addEventListener('resize', () => { needsPaint = true; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    emit();
    window.requestAnimationFrame(tick);
  }

  window.LongtanGame = {bind, start, pause, resume, home, endRide, toggleSound, steer};
})();
