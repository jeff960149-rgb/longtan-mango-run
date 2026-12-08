(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const icons = {
    mango:'<path fill="#162e34" d="M8 2h3v2h4v2h3v8h-2v3h-3v2H6v-2H3v-3H2V8h2V6h4z"/><path fill="#ffbd22" d="M7 7h6v1h3v5h-2v3h-3v1H6v-2H4v-5h1V8h2z"/><path fill="#f07a22" d="M14 11h2v2h-2v3h-3v1H7v-2h4v-2h3z"/><path fill="#fff294" d="M6 9h2v4H5v-2h1z"/><path fill="#419463" d="M10 2h7v2h-2v2h-4z"/>',
    pin:'<path fill="currentColor" d="M6 1h8v2h3v9h-2v2h-2v2h-2v3H9v-3H7v-2H5v-2H3V4h3z"/><path fill="#fff9e9" d="M8 5h4v5H8z"/>',
    flag:'<path fill="#24373c" d="M3 2h2v16H3z"/><path fill="currentColor" d="M5 2h12v8h-4v2H5z"/><path fill="#fff5d8" d="M6 3h3v3H6zm6 0h3v3h-3zM9 6h3v3H9z"/>',
    trophy:'<path fill="currentColor" d="M4 2h12v2h3v6h-2v2h-3v2h-3v2h4v2H5v-2h4v-2H6v-2H3v-2H1V4h3z"/><path fill="#fff6cb" d="M3 6h2v4H3zm12 0h2v4h-2z"/><path fill="#ffd75e" d="M6 4h7v2h-2v3H8V7H6z"/>',
    map:'<path fill="none" stroke="currentColor" stroke-width="1.8" d="m2 5 5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12m6-10v12"/>',
    route:'<path fill="none" stroke="#263d41" stroke-width="2" d="M4 16V9h12V4"/><path fill="#ffbd32" stroke="#263d41" stroke-width="1.5" d="M1 13h6v6H1zM13 1h6v6h-6z"/>',
    play:'<path fill="currentColor" d="M4 2h3v2h3v2h3v2h3v4h-3v2h-3v2H7v2H4z"/>',
    pause:'<path fill="currentColor" d="M4 3h4v14H4zm8 0h4v14h-4z"/>',
    sound:'<path fill="currentColor" d="M1 7h4l5-5v16l-5-5H1z"/><path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 6q5 4 0 8m3-11q7 7 0 14"/>',
    mute:'<path fill="currentColor" d="M1 7h4l5-5v16l-5-5H1z"/><path fill="none" stroke="currentColor" stroke-width="2" d="m13 7 5 6m0-6-5 6"/>',
    heart:'<path fill="#24343a" d="M2 2h5v2h5V2h5v2h2v6h-2v2h-2v2h-2v2h-2v2H8v-2H6v-2H4v-2H2v-2H0V4h2z"/><path fill="#f1664e" d="M3 4h4v2h5V4h4v2h1v3h-2v2h-2v2h-2v2H8v-2H6v-2H4V9H2V6h1z"/><path fill="#ffd4a8" d="M4 5h3v2H4z"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 20 20" aria-hidden="true">' + icons[name] + '</svg>'; }
  for (const el of document.querySelectorAll('[data-i]')) el.innerHTML = icon(el.dataset.i);

  const glyph = {
    M:['1100011','1110111','1111111','1101011','1100011','1100011','1100011'],
    A:['0111110','1100011','1100011','1111111','1100011','1100011','1100011'],
    N:['1100011','1110011','1111011','1111111','1101111','1100111','1100011'],
    G:['0111110','1100011','1100000','1101111','1100011','1100011','0111110'],
    O:['0111110','1100011','1100011','1100011','1100011','1100011','0111110'],
    R:['1111110','1100011','1100011','1111110','1111000','1101100','1100111'],
    U:['1100011','1100011','1100011','1100011','1100011','1100011','0111110']
  };
  function drawTitle() {
    const c=get('wordmark').getContext('2d');
    function word(text,x,y,unit,top,base) {
      const pixels=[];
      [...text].forEach((letter,i)=>glyph[letter].forEach((row,r)=>[...row].forEach((value,k)=>{
        if(value==='1') pixels.push([x+(i*8+k)*unit+(6-r),y+r*unit,r]);
      })));
      c.fillStyle='#21343a';
      for (const [px,py] of pixels) c.fillRect(px-2,py-2,unit+5,unit+8);
      for (const [px,py,r] of pixels) { c.fillStyle=r<4?top:base;c.fillRect(px,py,unit,unit); }
    }
    word('MANGO',2,4,8,'#ffcc41','#ffb92b');
    word('RUN',3,72,11,'#ff7956','#f36544');
    for(let i=0;i<3;i++) {
      const x=275-i*6,y=84+i*15;
      c.fillStyle='#26383b';c.fillRect(x,y,55-i*9,6);
      c.fillStyle=i===1?'#ee7445':'#e2a227';c.fillRect(x+2,y,54-i*10,3);
    }
  }
  drawTitle();

  const game=window.LongtanGame, scene=window.LongtanScene, dialog=get('instructions');
  const pad=value=>String(value).padStart(5,'0');
  const stamps=[], ticks=[];
  scene.stops.forEach(stop=>{
    const li=document.createElement('li'), meter=document.createElement('small');
    li.textContent=stop.name;meter.textContent=Math.round(stop.s)+' m';li.append(meter);get('stop-guide').append(li);
    const tag=document.createElement('span');get('stamp-list').append(tag);stamps.push(tag);
    const tick=document.createElement('i');tick.className='tick';tick.style.left=(stop.s/scene.length*100)+'%';
    get('progress-line').append(tick);ticks.push(tick);
  });
  const road=get('road'), ridingDescription=road.getAttribute('aria-label');
  let phase='', previousSound;
  function update(e) {
    const d=e.detail, menu=d.phase==='menu', riding=d.phase==='play', pause=d.phase==='pause', end=d.phase==='end';
    const crashed=d.phase==='crash';
    if (phase!==d.phase) {
      const previous=phase;phase=d.phase;document.body.dataset.phase=phase;
      get('stage-label').textContent=menu?'校區街景預覽':riding?'騎行中':pause?'暫停中':crashed?'摔車倒地':'本趟成績';
      road.setAttribute('aria-label',crashed||d.endReason==='crash'?'單車與安全帽倒在路上，像素血跡、肉塊和肢體碎片散落在旁邊':ridingDescription);
      get('play-hud').hidden=menu;get('play-bottom').hidden=menu;
      get('pause').hidden=!riding;get('info').disabled=crashed;
      get('touch-buttons').hidden=!riding;get('shade').hidden=!(pause||end);
      get('pause-card').hidden=!pause;get('end-card').hidden=!end;
      if (riding && document.activeElement instanceof HTMLElement) document.activeElement.blur();
      if(pause) get('resume').focus({preventScroll:true});
      if(end) get('again').focus({preventScroll:true});
      if(menu && previous) get('start').focus({preventScroll:true});
      if(riding && previous!=='pause' || menu && previous) window.scrollTo(0,0);
    }
    if (previousSound!==d.muted) {
      previousSound=d.muted;get('sound-icon').innerHTML=icon(d.muted?'mute':'sound');
      get('sound').setAttribute('aria-pressed',String(!d.muted));get('sound').setAttribute('aria-label',d.muted?'開啟音效':'關閉音效');
    }
    get('hud-round').textContent='ROUND '+d.round;
    get('home-best').textContent=pad(d.best);get('score').textContent=pad(d.score);
    get('speed').textContent=d.speed;get('dodged').textContent=d.dodged;get('combo').textContent=d.combo;
    get('hearts').setAttribute('aria-label','剩 '+d.hearts+' 顆心');
    get('heart-icon').classList.toggle('empty',d.hearts===0);
    get('route-title').textContent=menu?'龍潭路西段 → 雲科大':d.stamps.length===scene.stops.length?'下一圈・ROUND '+d.nextRound:'下一站・'+d.nextStop;
    get('route-readout').textContent=menu?'1.02 KM':d.distance.toLocaleString()+' / '+d.length.toLocaleString()+' m';
    get('progress').style.width=(d.distance/d.length*100)+'%';
    ticks.forEach((el,i)=>el.classList.toggle('earned',d.stamps.includes(scene.stops[i].name)));
    const notice=riding||crashed?d.notice:'';
    if(get('toast').textContent!==notice) get('toast').textContent=notice;
    if(pause) get('pause-distance').textContent='已完成 '+d.completedLaps+' 圈・累計 '+d.totalDistance.toLocaleString()+' 公尺';
    if(end){
      get('result-label').textContent=d.newBest?'刷新個人最佳':d.rank;
      get('end-title').textContent=d.endReason==='retired'?'本趟騎行成績':'本趟騎行結束';
      get('end-score').textContent=d.score.toLocaleString();
      get('result-stats').textContent='完成 '+d.completedLaps+' 圈・'+d.totalDistance.toLocaleString()+' m・閃過 '+d.dodged+' 顆芒果';
      stamps.forEach((el,i)=>{
        const name=scene.stops[i].name;
        const count=d.completedLaps+Number(d.stamps.includes(name));
        el.classList.toggle('earned',count>0);
        el.textContent=name+' ×'+count;
      });
    }
  }
  window.addEventListener('ride-state',update);
  get('start').onclick=get('again').onclick=game.start;
  get('pause').onclick=game.pause;get('resume').onclick=game.resume;
  get('end-ride').onclick=game.endRide;
  get('sound').onclick=game.toggleSound;
  document.querySelectorAll('[data-home]').forEach(button=>button.onclick=game.home);
  get('info').onclick=()=>{if(phase==='play') game.pause();dialog.showModal();};
  get('close-info').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  for (const button of document.querySelectorAll('[data-steer]')) {
    button.onpointerdown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      game.steer(Number(button.dataset.steer), event.pointerId);
    };
    const release = event => game.steer(0, event.pointerId);
    button.onpointerup = release;
    button.onpointercancel = release;
    button.onlostpointercapture = release;
  }
  game.bind(road);
})();
