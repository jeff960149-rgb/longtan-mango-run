(() => {
  'use strict';

  const lanes = [-0.83, 0, 0.83];
  const bestKey = 'mangoRun.longtanRide.v1.best.dodge';
  const soundKey = 'mangoRun.longtanRide.v1.muted';
  const heldKeys = new Set();
  let canvas, scene, phase = 'menu', run, audio;
  let lastTime = 0, lastUi = -1, idleTime = 0, preview, needsPaint = true;
  let buttonDirection = 0, direction = 0, holdTime = 0, targetX = 0, drag = null;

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
    for (let meter = 76, row = 0; meter < scene.length - 18; row++) {
      const safe = path[row % path.length];
      const vehicleLane = (safe + (row % 2 ? 2 : 1)) % 3;
      const fruitLane = 3 - safe - vehicleLane;
      const mixed = meter > scene.length * 0.55 || (meter > 200 && row % 2 === 0);
      if (mixed || row % 3 !== 1) {
        add(row % 3 === 0 ? 'car' : 'scooter', meter, lanes[vehicleLane]);
      }
      if (mixed || row % 3 === 1) add('mango', meter, lanes[fruitLane]);
      meter += 49 - 10 * (meter / scene.length);
    }
    for (const stop of scene.stops) add('stamp', stop.s, 0, stop.name);
    return list.sort((a, b) => a.meet - b.meet);
  }

  function freshRun() {
    return { distance: 0, x: 0, speed: 0, time: 0, hit: 0, grace: 0, bonus: 0,
      hearts: 3, dodged: 0, combo: 0, stamps: [], objects: makeObjects(), won: false,
      rank: '', notice: '', noticeUntil: 0, newBest: false };
  }

  const points = () => Math.floor(run.distance) + run.bonus;
  const speedAt = distance => 10 + 10 * clamp(distance / scene.length, 0, 1);

  function emit() {
    if (!run) return;
    const next = scene.stops[run.stamps.length];
    window.dispatchEvent(new CustomEvent('ride-state', {detail: {
      phase, distance: run.won ? Math.round(scene.length) : Math.floor(run.distance), length: Math.round(scene.length),
      score: points(), best, speed: Math.round(run.speed * 3.6),
      hearts: run.hearts, dodged: run.dodged, combo: run.combo,
      stamps: run.stamps.slice(), nextStop: next ? next.name : '終點',
      won: run.won, rank: run.rank, muted,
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
    heldKeys.clear();
    buttonDirection = direction = holdTime = 0;
    targetX = run ? run.x : 0;
    drag = null;
  }

  function changeDirection() {
    const right = heldKeys.has('ArrowRight') || heldKeys.has('KeyD');
    const left = heldKeys.has('ArrowLeft') || heldKeys.has('KeyA');
    const next = buttonDirection || (Number(right) - Number(left));
    if (next === direction) return;
    direction = next;
    holdTime = 0;
    if (direction) {
      // A brief press reaches one lane. A held press continues across the road.
      const nextLane = direction > 0
        ? lanes.find(lane => lane > run.x + 0.12)
        : [...lanes].reverse().find(lane => lane < run.x - 0.12);
      targetX = nextLane ?? direction;
    }
  }

  function drive(dt) {
    if (direction) {
      holdTime += dt;
      if (holdTime > 0.24) targetX = direction;
    }
    run.x += clamp(targetX - run.x, -3.8 * dt, 3.8 * dt);
  }

  function finish(won) {
    run.won = won;
    if (won) run.bonus += 200 + run.hearts * 60;
    run.rank = won
      ? (run.hearts === 3 ? '龍潭車神' : run.hearts === 2 ? '閃避高手' : '龍潭巡騎員')
      : (run.stamps.length > 0 ? '校園騎手' : '街區新秀');
    run.newBest = points() > best;
    if (run.newBest) { best = points(); save(bestKey, best); }
    run.speed = 0;
    clearSteering();
    phase = 'end';
    chirp(won ? [392, 494, 587, 784] : [262, 196, 147], 0.12);
    emit();
  }

  const warnSeconds = 1.85;
  const fallSeconds = 0.65;
  const splatSeconds = 0.72;

  function projectMango(item, distance, encounterSpeed) {
    // Distance locks impact to the fruit's fixed patch of asphalt. Braking
    // after a crash slows the approach and extends the warning naturally.
    item.eta = (item.s - distance) / encounterSpeed;
    item.stage = item.eta > warnSeconds ? 'waiting'
      : item.eta > fallSeconds ? 'warning'
      : item.eta > 0 ? 'falling' : 'landed';
    item.warn = clamp(1 - item.eta / warnSeconds, 0, 1);
    item.drop = clamp(1 - item.eta / fallSeconds, 0, 1) ** 2;
    item.impact = clamp(-item.eta / splatSeconds, 0, 1);
  }

  function damage(label) {
    if (run.grace > 0) return;
    run.hearts--;
    run.combo = 0;
    run.grace = 1.65;
    run.hit = 1;
    flash(label + '！剩 ' + run.hearts + ' 顆心', 1.5);
    chirp([146, 92], 0.12, 'sawtooth');
    if (run.hearts === 0) finish(false);
  }

  function handleMango(item) {
    const priorStage = item.stage;
    projectMango(item, run.distance, speedAt(item.s));
    if (item.stage === 'waiting') return;
    if (item.stage === 'warning' && priorStage !== 'warning') chirp([295, 370], 0.065);
    if (item.stage === 'falling' && item.eta <= 0.09) {
      const lateral = Math.abs(run.x - item.x);
      item.clearance = Math.min(item.clearance ?? Infinity, lateral);
      if (lateral < 0.34 && !item.struck) {
        item.struck = true;
        damage('被落下的芒果砸中');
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
        run.bonus += 150;
        flash(item.name + ' 集章 +150', 2.1);
        chirp([392, 523, 659], 0.09);
      } else if (item.kind === 'mango') {
        handleMango(item);
      } else {
        // Oncoming vehicles move toward their assigned encounter point.
        item.s = item.meet + 0.28 * (item.meet - run.distance);
        const gap = item.s - run.distance;
        if (gap < -2.4) { item.active = false; continue; }
        if (gap > 2.2) continue;
        const halfWidth = item.kind === 'car' ? 0.42 : 0.28;
        if (Math.abs(run.x - item.x) > halfWidth) continue;
        item.active = false;
        damage('擦撞車輛');
      }
      if (phase !== 'play') return;
    }
  }

  function update(dt) {
    run.time += dt;
    drive(dt);
    run.speed = speedAt(run.distance) * (1 - 0.42 * run.hit);
    run.distance = Math.min(scene.length, run.distance + run.speed * dt);
    run.grace = Math.max(0, run.grace - dt);
    run.hit = Math.max(0, run.hit - dt * 1.45);
    updateObjects();
    if (phase !== 'play') return;
    if (run.distance >= scene.length) finish(true);
    else if (run.time - lastUi >= 0.065) emit();
  }

  function tick(now) {
    const dt = lastTime ? clamp((now - lastTime) / 1000, 0, 0.09) : 0;
    lastTime = now;
    if (phase === 'play') {
      // Keep collision windows intact on slower displays.
      const steps = Math.max(1, Math.ceil(dt * 60));
      for (let i = 0; i < steps && phase === 'play'; i++) update(dt / steps);
    }
    if (phase === 'menu') {
      idleTime += dt;
      preview.distance = 222 + (idleTime * preview.speed) % 70;
      for (const item of preview.objects) {
        if (item.kind !== 'mango') continue;
        projectMango(item, preview.distance, preview.speed);
        item.active = item.impact < 1;
      }
      preview.time = idleTime;
      scene.draw(canvas, preview);
    } else if (phase === 'play' || needsPaint) {
      scene.draw(canvas, {distance: run.distance, x: run.x, speed: run.speed,
        time: run.time, objects: run.objects, phase, hit: run.hit});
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
    if (!scene) return;
    phase = 'menu';
    run = freshRun();
    clearSteering();
    emit();
  }

  function toggleSound() {
    muted = !muted;
    save(soundKey, muted ? 1 : 0);
    if (!muted) { unlockAudio(); chirp([523]); }
    emit();
  }

  function steer(value) {
    if (phase !== 'play') return;
    buttonDirection = Math.sign(value) || 0;
    changeDirection();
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
      changeDirection();
    }
  }

  function touchStart(event) {
    if (phase !== 'play' || event.button !== 0 || drag) return;
    const box = canvas.getBoundingClientRect();
    drag = {id: event.pointerId, first: event.clientX, pos: run.x, width: box.width,
      tapDirection: event.clientX < box.left + box.width / 2 ? -1 : 1, moved: false};
    canvas.setPointerCapture?.(event.pointerId);
  }

  function touchMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const delta = event.clientX - drag.first;
    if (Math.abs(delta) < 5 && !drag.moved) return;
    drag.moved = true;
    targetX = clamp(drag.pos + delta / Math.max(60, drag.width * 0.31), -1, 1);
  }

  function touchEnd(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved && event.type === 'pointerup') {
      steer(drag.tapDirection);
      steer(0);
    }
    drag = null;
  }

  function bind(target) {
    if (canvas) return;
    scene = window.LongtanScene;
    if (!scene || !target) throw new Error('龍潭路場景載入失敗');
    canvas = target;
    run = freshRun();
    preview = {distance: 222, x: 0, speed: 7.5, time: 0, phase: 'menu', hit: 0, objects: [
      {kind: 'mango', s: 231, x: lanes[0]}, {kind: 'mango', s: 257, x: lanes[2]},
      {kind: 'mango', s: 283, x: lanes[0]}, {kind: 'scooter', s: 248, x: lanes[0], active: true},
      {kind: 'car', s: 279, x: lanes[2], active: true}
    ]};
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', touchStart);
    canvas.addEventListener('pointermove', touchMove);
    canvas.addEventListener('pointerup', touchEnd);
    canvas.addEventListener('pointercancel', touchEnd);
    canvas.addEventListener('lostpointercapture', touchEnd);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', event => {
      if (heldKeys.delete(event.code)) changeDirection();
    });
    window.addEventListener('blur', pause);
    window.addEventListener('resize', () => { needsPaint = true; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    emit();
    window.requestAnimationFrame(tick);
  }

  window.LongtanGame = {bind, start, pause, resume, home, toggleSound, steer};
})();
