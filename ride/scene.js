/* Longtan Road — camera, mapped building meshes and pixel-art traffic. */
(() => {
  'use strict';
  const data = window.LongtanBlocks;
  const path = data.road;
  const stops = data.buildings.filter(b => ['警衛室','人科二館','工程三館'].includes(b.name)).map(b => ({s:b.s, name:b.name}));
  const stations = [0];
  for (let i=1; i<path.length; i++) stations.push(stations[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  const length = stations[stations.length-1];
  const lerp = (a,b,t) => a+(b-a)*t;
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const mixPoint = (a,b,t) => a.map((v,i)=>lerp(v,b[i],t));
  function road(s) {
    let low=0, high=stations.length-1;
    while (high-low>1) {
      const mid=(high+low)>>1;
      if (stations[mid]>s) high=mid; else low=mid;
    }
    const a=path[low], b=path[high], l=stations[high]-stations[low];
    const dx=(b[0]-a[0])/l, dy=(b[1]-a[1])/l, d=s-stations[low];
    return {x:a[0]+d*dx, y:a[1]+d*dy, dx, dy};
  }
  function point(s,lateral,h=0) {
    const p=road(s);
    return [p.x+p.dy*lateral,p.y-p.dx*lateral,h];
  }
  const laneWidth=2.7, halfRoad=4.4;
  const buildings = data.buildings.map((b,i) => {
    const loc=road(b.s);
    const center=b.ring.reduce(([a,c],[x,y])=>[a+x/b.ring.length,c+y/b.ring.length],[0,0]);
    const side=Math.sign((center[0]-loc.x)*loc.dy-(center[1]-loc.y)*loc.dx)||1;
    // Some mapped eaves project into the asphalt. Set the whole footprint back for play.
    const setback=side*Math.max(0,halfRoad+1.3-b.edge);
    const ring=b.ring.map(([x,y])=>[x+loc.dy*setback,y-loc.dx*setback,0]);
    return {...b, i,side,ring};
  });
  // Muted concrete, brick, weathered sheet metal and tinted glazing.
  const retail = [
    ['#c9c4b2','#93978d','#e1ddcf','#647e79','#c1c8bb'],
    ['#d3c5ad','#9a8c79','#e4d9c3','#82564a','#b59986'],
    ['#bec4c0','#8d9691','#dce1d6','#697e89','#a6b2af'],
    ['#c5b298','#9b907f','#dbd0b9','#7f8d7c','#adb4a4'],
    ['#d7cbb8','#a99789','#e8e1ce','#7c7068','#afa99b']
  ];
  const campus = [
    ['#bf927e','#956953','#e0c7a4','#566e6c','#d7c8b3'],
    ['#d5cfc2','#9e9e95','#e5e2d6','#4d6667','#c1c8bc'],
    ['#c4ad98','#9d897b','#ded2bf','#536965','#c6c5b2']
  ];
  const foliage = [
    ['#345341','#50704a','#6a8758','#8d9e65'],
    ['#354e3d','#496848','#617f4e','#819459'],
    ['#2f4b40','#496a50','#62815a','#849961']
  ];
  const junctions=[
    {s:0,left:9,right:7},{s:35,right:4},{s:127,left:7,skew:4},
    {s:161,right:3.7},{s:265,right:4},{s:287,right:3.8},{s:337,right:4},
    {s:383,right:4},{s:409,right:3.7},{s:455,right:6,skew:-5},{s:467,right:4,skew:-4},
    {s:539,left:7.2,right:7.2},{s:653,right:2.7},{s:764,left:8,right:9},
    {s:1015.78,left:17,right:17}
  ];
  const crosswalks=[125,532,547,754,772,1007];
  const ornaments=[];
  function prop(kind,s,lateral,extra={}){ornaments.push({kind,s,lateral,side:Math.sign(lateral),...extra});}
  function inJunction(s,side) {
    return junctions.some(j=>Math.abs(j.s-s)<((side>0?j.right:j.left)||0)*.5+1);
  }
  for(const side of [-1,1]){
    for(let i=0,s=side>0?9:19;s<length;s+=s<448?19+(i*13%12):10.5+(i*13%7),i++){
      if(inJunction(s,side)||Math.abs(s-464)<18)continue;
      const west=s<448, closeBuilding=buildings.some(b=>b.side===side&&Math.abs(b.s-s)<10&&b.edge<13);
      if(west && closeBuilding && i%3!==0)continue;
      prop('tree',s,side*(west?6.1+(i%3):6.4+(i%3)*.6),{variant:(i+(side+1))%3,
        shape:(i*17+(side+1)*7)%7, mature:!west||i%3===0,fruit:s>560&&s<755&&i%3===0});
    }
  }
  // West-facing shop datums are retail POI coordinates, independent from the roof rings.
  prop('shopSign',14,-5.72,{label:'嘉義火雞肉飯',color:'#963e35',ink:'#f9e4b1'});
  prop('shopSign',81,-5.78,{label:'7-ELEVEN',color:'#f0ede1',ink:'#326e57',bands:['#d9884c','#4e8a69','#bc6051']});
  prop('shopSign',119,-5.82,{label:'全家',color:'#f5f2e5',ink:'#377875',bands:['#427bab','#77a870']});
  // Documented at the west entrance (July 2024). Shop signs hang out above
  // their respective sidewalk; their board dimensions are drawn for legibility.
  prop('fasciaSign',18,-6.1,{label:'炸雞大獅',color:'#cfa440',ink:'#503f32'});
  prop('fasciaSign',14,5.96,{label:'麥味登',color:'#48654d',ink:'#efead2'});
  prop('fasciaSign',27,6.0,{label:'賀味亭',color:'#a14b42',ink:'#f5dfa9'});
  prop('fasciaSign',69,6.28,{label:'早　餐',color:'#8b594b',ink:'#f1dfb0'});
  prop('fasciaSign',114,6.25,{label:'果　汁',color:'#796545',ink:'#f0df99'});
  for(const [s,side,label,color] of [[25,-1,'飯','#994f40'],[46,-1,'茶','#5c755b'],[72,1,'飯','#ae604b'],
    [91,-1,'茶','#97805c'],[109,1,'飯','#ab6856'],[136,-1,'茶','#57766d'],[61,-1,'麵','#9a785a'],[105,-1,'早餐','#78574c']]){
    prop('blade',s,side*5.63,{label,color});
  }
  prop('roadName',126,-5.9,{label:'四維路'});
  prop('roadName',1008,6.3,{label:'中山路'});
  for(let i=0;i<9;i++)prop('bikeRack',455+i*1.16,-12.4,{variant:i%3});
  prop('bikestation',462,-10.4);
  for(const s of [539,764,1015.78])prop('signal',s+2.3,-5.7);
  for(const s of [477,705])prop('limit',s,-5.45);
  for(const [start,count,side] of [[38,7,-1],[64,8,-1],[97,8,-1],[120,3,-1],[214,5,1],[303,4,1],
    [490,5,1],[794,10,1],[816,11,1],[849,9,1],[893,9,1],[930,11,1],[964,10,1],[985,8,1]]){
    for(let i=0;i<count;i++)prop('parked',start+i*1.12,side*(5.38+(i%3)*.10),
      {variant:(i*3+Math.floor(start))%7});
  }
  // Street View, March 2018: facing east at the west shops, three to four storeys
  // of arcades to the left and low metal food stalls to the right. These are
  // illustrated frontages for the documented stretch, separate from surveyed rings.
  const frontages=[];
  for(const side of [-1,1]){
    let start=side<0?3:11;
    for(let i=0;start<157;i++){
      const width=4.6+(i*7%5)*.74;
      if(!inJunction(start+width/2,side)){
        const lat=side*(side<0?8.7+(i%3)*.28:7.55+(i%2)*.32);
        frontages.push({s:start+width/2,start,end:start+width-.12,lateral:lat,side,i,
          height:side<0?(i%9<3?12.6:9.65)+(i%3)*.27:2.95+(i%5)*.19});
      }
      start+=width;
    }
  }
  for(let i=0,start=224;start<342;i++){
    const width=5.12+(i%4)*.71;
    if(!inJunction(start+width/2,1))frontages.push({s:start+width/2,start,end:start+width-.22,lateral:7.9+(i%3)*.27,
      side:1,i:i+13,tall:true,height:(i%7<3?12.1:9.25)+(i%3)*.31});
    start+=width;
  }
  const sheds=[];
  for(let s=222,i=0;s<407;s+=7.8,i++)sheds.push({s,side:-1,i});
  for(const [s,n,side] of [[239,8,-1],[260,9,-1],[288,10,-1],[317,9,-1],[367,8,-1],[393,8,-1],[451,6,-1]]){
    for(let i=0;i<n;i++)prop('parked',s+i*1.14,-8.65+(i%3)*.11,{variant:i%7});
  }
  for(const s of [462,466,472])prop('cone',s,5.2);
  for(const s of [535,542,760,766]){prop('bollard',s,-4.2);prop('bollard',s,4.2);}
  prop('quiet',591,6.0);
  prop('atm',469,4.98);
  prop('campusMap',812,6.2);
  const utility=[];
  for(let i=0,s=6;s<448;i++,s+=35+(i%3)*3){
    const lat=6.5+(i%4)*.31;
    prop('utility',s,lat,{variant:i%3});
    utility.push({s,lateral:lat});
  }
  for(const s of [485,558,627,703,780,856,934])prop('pole',s,-6.9);
  for(const b of buildings.filter(b=>['人科二館','工程三館','警衛室'].includes(b.name)))
    prop('landmark',b.s-8,b.side*6.0,{name:b.name});
  function polygon(ctx,points,color) {
    if(points.length<3) return;
    ctx.fillStyle=color; ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
    ctx.closePath();ctx.fill();
  }
  function box(ctx,x,y,w,h,col) {ctx.fillStyle=col;ctx.fillRect(x,y,w,h);}
  function ellipse(ctx,x,y,rx,ry,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);ctx.fill();
  }
  function line(ctx,points,color,width) {
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...points[0]);
    points.slice(1).forEach(p=>ctx.lineTo(...p)); ctx.stroke();
  }
  function backdrop(ctx,w,h,H,heading) {
    const gradient=ctx.createLinearGradient(0,0,0,H+6);
    gradient.addColorStop(0,'#a5c7d1');gradient.addColorStop(.72,'#d5ded8');gradient.addColorStop(1,'#e0dfca');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,H+8);
    const drift=heading*w*.32;
    for(const [frac,level,size] of [[.06,.35,1],[.42,.18,.64],[.84,.51,.75]]){
      const x=w*frac+drift*.15,y=H*level,k=h/550*size;
      const cloud=[[-55,4],[-40,1],[-24,1],[-18,-3],[-7,-4],[0,-8],[15,-8],[23,-2],[38,0],[53,4],[29,5],[-17,5]];
      polygon(ctx,cloud.map(([u,v])=>[x+u*k,y+v*k]),'#e6e9df');
    }
    const skyline=[[-2,H+8]];
    for(let x=-2;x<w+12;x+=9){
      const a=(x+drift)/w;
      skyline.push([x,H*(.965+.024*Math.sin(a*11.6)+.012*Math.sin(a*24))]);
    }
    skyline.push([w+12,H+8]);polygon(ctx,skyline,'#a8b8aa');
    box(ctx,0,H+3,w,h-H,'#92a075');
  }
  function camera(canvas,frame) {
    const rect=canvas.getBoundingClientRect();
    const cssW=Math.max(1,rect.width||canvas.clientWidth||640), cssH=Math.max(1,rect.height||canvas.clientHeight||400);
    const scale=Math.min((window.devicePixelRatio||1),1.45,1250/cssW,830/cssH);
    const w=Math.max(1,Math.round(cssW*scale)),h=Math.max(1,Math.round(cssH*scale));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d',{alpha:false});
    const d=frame.distance||0;
    const focal=Math.min(h*.88,w*.92), horizon=h*(w/h<.9?.395:.39);
    const eye=3.7, trailing=focal*eye/(h*.835-horizon);
    const base=road(d-trailing), next=road(d+6), past=road(d-12);
    const magnitude=Math.hypot(next.x-past.x,next.y-past.y);
    const dx=(next.x-past.x)/magnitude,dy=(next.y-past.y)/magnitude;
    const follow=Math.max(.58,laneWidth-w*.30*trailing/focal);
    const bx=base.x+dy*(frame.x||0)*follow, by=base.y-dx*(frame.x||0)*follow;
    const mid=w*.5;
    function toCam(p) {const ax=p[0]-bx,ay=p[1]-by;return [ax*dy-ay*dx, ax*dx+ay*dy, p[2]];}
    function proj(p){return [mid+p[0]*focal/p[1],horizon+(eye-p[2])*focal/p[1]];}
    function rawQuad(points,color){
      let clipped=[],a=points[points.length-1], prev=a[1]>1.4;
      for(const b of points){
        const inside=b[1]>1.4;
        if(prev!==inside)clipped.push(mixPoint(a,b,(1.4-a[1])/(b[1]-a[1])));
        if(inside)clipped.push(b);
        a=b;prev=inside;
      }
      if(clipped.length>=3) polygon(ctx,clipped.map(proj),color);
    }
    const surface=(worldPts,color)=>rawQuad(worldPts.map(toCam),color);
    return {ctx,w,h,focal,horizon,eye,d,bx,by,dx,dy,toCam,proj,rawQuad,surface};
  }
  function street(c){
    const step=6, lo=Math.floor((c.d-14)/step),hi=Math.ceil((c.d+220)/step);
    function strip(s0,s1,l0,l1,color,h=0) {
      c.surface([point(s0,l0,h),point(s0,l1,h),point(s1,l1,h),point(s1,l0,h)],color);
    }
    for(let j=hi;j>=lo;j--){
      const a=j*step,b=a+step,m=(j+600)%8;
      const west=a<455, pavedWest=a<165;
      if(west&&pavedWest){
        strip(a,b,-30,-4.4,'#a8a79a');
        strip(a,b,4.4,26,'#a7a399');
      }
      if(west&&!pavedWest)strip(a,b,4.4,11.4,'#a7a69b');
      if(a>=348&&a<408)strip(a,b,-33,-23.4,'#818781');
      strip(a,b,-halfRoad,halfRoad,m%4===0?'#6b706d':'#6c716f');
      if(a>=449&&a<967){
        // The eastbound campus carriageway and its parallel drive run either
        // side of a planted separator. Offsets allow room for the playable lane.
        strip(a,b,-12.6,-7.6,a<538?'#788d78':'#777d77');
        strip(a,b,-7.6,-4.5,'#637849',.11);
        strip(a,b,-7.65,-7.42,'#bdc0ac',.12);
        strip(a,b,-4.66,-4.40,'#c4c6b4',.12);
      }else{
        strip(a,b,-7.15,-4.42,west?'#a6a59c':'#bbb6a0',.04);
        if(!west)strip(a,b,-4.73,-4.46,'#b8b9a9',.08);
      }
      strip(a,b,4.4,a>784&&a<965?8.8:7.2,west?'#a3a39c':a>784&&a<965?'#858c86':'#b4b39f',.04);
      if(west){
        strip(a,b,4.05,4.14,'#e2e0d1');strip(a,b,-4.14,-4.05,'#e0ded0');
        if(m%4===0)strip(a,b,4.47,4.59,'#ae7166',.06);
      }else{
        strip(a,b,4.43,4.63,m%5?'#b6b7a7':'#a7786c',.07);
        if(a>786&&a<964&&m%2===0)strip(a,a+.08,4.95,7.8,'#c9ccc0',.06);
      }
    }
    for(const j of junctions){
      if(j.s<c.d-10||j.s>c.d+138)continue;
      for(const side of [-1,1]){
        const width=side<0?j.left:j.right;if(!width)continue;
        const h=width/2, bend=(j.skew||0);
        c.surface([point(j.s-h,side*3.85),point(j.s+h,side*3.85),point(j.s+h+bend,side*26),point(j.s-h+bend,side*26)],'#767a76');
      }
    }
    // Canopy shadows on the campus carriageway follow individual tree stations.
    for(const o of ornaments){
      if(o.kind!=='tree'||!o.mature||o.s<c.d-8||o.s>c.d+93)continue;
      const side=o.side;
      for(let j=0;j<3;j++){
        const s=o.s+j*.64, x=side*(1.55+(o.shape%3)*.72+j*.63);
        c.surface([point(s-1.4,x-1.7),point(s-2.2,x-.48),point(s-1.5,x+1.48),point(s+.1,x+2.45),point(s+1.05,x+1.3),
          point(s+1.8,x+.8),point(s+1.25,x-.75),point(s+.25,x-2.2)],'rgba(40,55,41,.115)');
      }
    }
    // Blade-leaf clumps on the raised median become the dominant campus verge.
    for(let i=Math.max(0,Math.floor((c.d-453)/1.85));449+i*1.85<Math.min(963,c.d+96);i++){
      const s=449+i*1.85;if(inJunction(s,-1))continue;
      const x=-5.6-.47*Math.sin(i*8.1);
      for(let f=0;f<4;f++){
        const offset=(f-1.5)*.22;
        c.surface([point(s,x-.20,.1),point(s-.14,x+offset*2.4,.35+(i+f)%4*.14),point(s+.13,x+.18,.13)],f%2?'#577445':'#7d9352');
      }
    }
    // Small separated tufts and roadside drains keep the verge readable at cycling speed.
    for(let j=Math.floor((c.d-10)/5);j*5<c.d+133;j++) {
      for(const side of [-1,1]) {
        const s=j*5 + (side>0?1.7:0);
        if(s<165||side<0&&s>539&&s<964)continue;
        const lat=side*(8.2+Math.abs(Math.sin(j*9.1+side*8))*14);
        c.surface([point(s,lat),point(s+.29,lat+side*.28),point(s+.05,lat+side*1.1),point(s-.32,lat+side*.55)],j%3?'#8faa69':'#adc27b');
        if(j%8===0) {
          const edge=side*4.68;
          c.surface([point(s,edge),point(s+.74,edge),point(s+.74,edge+side*.27),point(s,edge+side*.27)],'#85887b');
          for(let n=1;n<4;n++) c.surface([point(s+.17*n,edge),point(s+.17*n+.045,edge),point(s+.17*n+.045,edge+side*.27),point(s+.17*n,edge+side*.27)],'#b9b8a0');
        }
      }
    }
    // The campus traverses two consecutive pedestrian crossings at each signal.
    for(const s of crosswalks){
      if(s<c.d-8||s>c.d+125)continue;
      if(s===532||s===547)strip(s,s+2.35,-4.11,4.11,'#77a997',.022);
      for(let x=-3.9;x<4;x+=.92)c.surface([point(s,x,.028),point(s,x+.52,.028),point(s+2.35,x+.52,.028),point(s+2.35,x,.028)],'#ebddbd');
    }
    function pavementLine(s1,x1,s2,x2,color,width){
      const p=c.toCam(point(s1,x1,.032)),q=c.toCam(point(s2,x2,.032));
      if(p[1]>1.6&&q[1]>1.6)line(c.ctx,[c.proj(p),c.proj(q)],color,Math.max(.6,c.focal/((p[1]+q[1])/2)*width));
    }
    for(const s of [287,454,539]){
      if(s<c.d-11||s>c.d+110)continue;
      const lat=3.98, span=s===539?9:8.4;
      for(const mirror of [-1,1])for(let offset=-.75;offset<=.751;offset+=.25){
        const t0=Math.max(0,-offset),t1=Math.min(1,1-offset);
        pavementLine(s+(t0-.5)*span,mirror*(t0+offset-.5)*lat*2,s+(t1-.5)*span,mirror*(t1+offset-.5)*lat*2,'#cfb656',.087);
      }
      for(const v of [-1,1]){
        pavementLine(s-span/2,v*lat,s+span/2,v*lat,'#cfb656',.095);
        pavementLine(s+v*span/2,-lat,s+v*span/2,lat,'#cfb656',.095);
      }
    }
    for(const s of [277,300,444]){
      if(s<c.d-4||s>c.d+81)continue;
      for(const side of [-1,1]){
        const revers=side<0?-1:1;
        const anchor=c.toCam(point(s+2.4*revers,side*1.92-.82*revers,.03));
        const right=c.toCam(point(s+2.4*revers,side*1.92+.82*revers,.03)), bottom=c.toCam(point(s,side*1.92-.82*revers,.03));
        if(Math.min(anchor[1],right[1],bottom[1])<2)continue;
        const p=c.proj(anchor),r=c.proj(right),b=c.proj(bottom);
        c.ctx.save();c.ctx.transform((r[0]-p[0])/32,(r[1]-p[1])/32,(b[0]-p[0])/32,(b[1]-p[1])/32,p[0],p[1]);
        c.ctx.font='bold 30px system-ui,sans-serif';c.ctx.fillStyle='#dbdacf';c.ctx.textAlign='center';c.ctx.textBaseline='middle';
        c.ctx.fillText('慢',16,16);c.ctx.restore();
      }
    }
    // Asphalt speed reminders in the campus traffic-calming zone.
    for(const s of [574,777]){
      if(s<c.d-5||s>c.d+79)continue;
      const digits=[[[0,1],[1,1],[1,.52],[.11,.52],[1,.52],[1,0],[0,0]],[[0,0],[1,0],[1,1],[0,1],[0,0]]];
      for(let k=0;k<digits.length;k++){
        const pts=digits[k].map(([u,v])=>c.toCam(point(s+v*2.6,-1.17+k*1.08+u*.78,.033)));
        if(pts.every(p=>p[1]>1.5))line(c.ctx,pts.map(c.proj),'#cbb165',Math.max(.6,c.focal/pts[0][1]*.10));
      }
    }
    if(c.d>length-153) {
      for(let row=0;row<3;row++)for(let col=0;col<16;col++) {
        const a=length-.9+row*.44, x=-4.16+col*.52;
        c.surface([point(a,x,.04),point(a+.44,x,.04),point(a+.44,x+.52,.04),point(a,x+.52,.04)],(row+col)%2?'#304d50':'#fff0c9');
      }
    }
    for(let s=Math.ceil((c.d-5)/12)*12;s<c.d+100;s+=12) {
      const x=Math.sin(s*1.24)*3.4;
      c.surface([point(s,x,.01),point(s+.2,x+.20,.01),point(s+.4,x+.15,.01),point(s+.35,x-.23,.01)],'#5b6269');
    }
  }
  // Street-facing arcade and shed elevations. Roofed recesses keep the deep
  // shade in the west-facing survey visible from a bicycle-height camera.
  function frontage(c,block){
    const {start,end,lateral,side,height,i}=block, w=end-start;
    const q=(t,push,z)=>point(lerp(start,end,t),lateral-side*push,z);
    function face(t,u,z,top,col,push=0){c.surface([q(t,push,z),q(u,push,z),q(u,push,top),q(t,push,top)],col);}
    const gray=['#c4b9a4','#acaaa0','#b69081','#b4b8ac','#cebfb1','#b79b89'][i%6];
    const roof=['#747d79','#8c8981','#6c797b','#9c9085','#869294'][i%5];
    const tall=side<0||block.tall;
    const apron=tall?1.75:1.35, depth=tall?2.15:2.6;
    const shadow=['#414c4a','#55594f','#575851','#495553'][i%4];
    // Visible end wall and side of the parapet give each address its own mass.
    c.surface([q(0,0,0),q(0,-depth,0),q(0,-depth,height+.15),q(0,0,height)],'#8b8b7f');
    c.surface([q(0,0,height),q(1,0,height),q(1,-depth,height+.15),q(0,-depth,height+.15)],'#a5a397');
    face(0,1,0,height,gray);
    if(block.s-c.d>110)return;
    face(.015,.985,.13,2.76,shadow,-.05);
    if(tall){
      const storeys=height>11?3:2;
      const step=(height-3.0)/storeys;
      for(let row=0;row<storeys;row++){
        const z=3.04+row*step;
        face(.04,.96,z+.48,z+step-.47,'#6d7673');
        for(let j=0;j<3;j++){
          const u=(j+.19)/3,v=(j+.84)/3;
          face(u,v,z+.58,z+step-.57,j%3===1?'#75888a':'#52645f');
          face(u,v,z+step-1.02,z+step-.59,'#9ba79e');
        }
        if(i%3!==1){
          face(.015,.98,z+.38,z+.55,'#888d82',.23);
          for(let j=0;j<9;j++)face(.07+j*.104,.083+j*.104,z+.52,z+1.36,'#777d74',.24);
          face(.03,.97,z+1.31,z+1.40,'#747e75',.26);
        }
        if(i%3===1||row===1){face(.71,.94,z+.20,z+.65,'#c1c6b8',.28);face(.74,.88,z+.28,z+.59,'#849089',.30);}
        face(0,1,z+step-.14,z+step,'#b6b5a6',.13);
      }
      face(.018,.052,.04,2.95,'#b8b6a8',apron-.08);
      face(.92,.97,.04,2.95,'#aba496',apron-.08);
    }else{
      face(.02,.96,.81,.99,'#b4aba0',.42);
      face(.06,.89,.10,.76,i%3?'#aaa79a':'#86665b',.38);
      for(let k=0;k<3;k++)face(.06+k*.29,.22+k*.29,1.02,1.3,['#b5ad91','#d3b995','#a78e67'][k],.25);
    }
    if(i%5===3) {
      face(.15,.88,.17,2.43,'#8b9694');
      for(let k=0;k<8;k++)face(.15,.88,.34+k*.25,.38+k*.25,'#757c77');
    }else{
      face(.09,.36,1.07,2.38,'#68746c');
      face(.44,.74,.96,2.36,'#808677');
      face(.46,.71,1.03,2.30,i%2?'#697571':'#465450');
      face(.77,.90,1.29,2.15,'#d7ccb1');
    }
    // The right roadside stalls have lower corrugated sheds, while taller west
    // shop houses have projecting metal awnings above their concrete arcades.
    const awn=tall?2.58:2.34;
    c.surface([q(0,-.05,awn+.72),q(1,-.05,awn+.72),q(1,apron+.36,awn),q(0,apron+.36,awn)],block.tall?(i%3?'#a56d5f':'#c3b59b'):roof);
    for(let j=0;j<Math.min(11,Math.floor(w/.55));j++){
      const u=j/(w/.55);
      c.surface([q(u,-.04,awn+.73),q(u+.012,-.04,awn+.73),q(u+.012,apron+.36,awn+.015),q(u,apron+.36,awn+.015)],'#a2a7a0');
    }
    if(!tall&&block.s>106&&block.s<128){
      for(let j=0;j<9;j++)c.surface([q(j/9,-.05,awn+.74),q((j+1)/9,-.05,awn+.74),q((j+1)/9,apron+.37,awn+.02),q(j/9,apron+.37,awn+.02)],j%2?'#d6b26f':'#a95746');
      face(.80,.99,.23,2.36,'#687953',apron+.17);
    }
    face(0,1,awn-.22,awn,side<0?'#626c66':i%3?'#83534a':'#798078',apron+.36);
    if(i%5===1||i%5===4){
      face(.13,.93,awn+.76,awn+1.20,side<0?'#a69a7f':i%2?'#8d4c41':'#94754c');
    }
  }
  function scooterShelter(c,shed){
    const s=shed.s, near=-6.65,far=-11.6;
    const pts=(s1,x1,z1,s2,x2,z2,s3,x3,z3,s4,x4,z4)=>[point(s1,x1,z1),point(s2,x2,z2),point(s3,x3,z3),point(s4,x4,z4)];
    for(const x of [near-.15,far+.15])c.surface(pts(s-.085,x,0,s+.085,x,0,s+.085,x,2.55,s-.085,x,2.55),'#667169');
    c.surface(pts(s,far,2.7,s+7.85,far,2.7,s+7.85,near,2.49,s,near,2.49),'#8e9690');
    c.surface(pts(s,near,2.49,s+7.85,near,2.49,s+7.85,near,2.36,s,near,2.36),'#697873');
    for(let i=0;i<7;i++)c.surface(pts(s+i*1.1,near,2.5,s+i*1.1+.055,near,2.5,s+i*1.1+.055,far,2.71,s+i*1.1,far,2.71),'#abb0a7');
    for(const h of [.40,.83])c.surface(pts(s,-6.1,h,s+7.8,-6.1,h,s+7.8,-6.1,h+.055,s,-6.1,h+.055),'#788177');
    c.surface(pts(s,-6.1,0,s+.075,-6.1,0,s+.075,-6.1,.95,s,-6.1,.95),'#717c71');
  }
  function wires(c){
    for(let i=0;i<utility.length-1;i++){
      const a=utility[i],b=utility[i+1];
      if(b.s<c.d-12||a.s>c.d+132)continue;
      for(let j=0;j<3;j++){
        const pts=[];
        for(let k=0;k<=8;k++){
          const f=k/8, p=point(lerp(a.s,b.s,f),lerp(a.lateral,b.lateral,f)+j*.25-.32,7.24+j*.19-Math.sin(f*Math.PI)*.52);
          const v=c.toCam(p);if(v[1]>1.6)pts.push(c.proj(v));
        }
        if(pts.length>1)line(c.ctx,pts,j===1?'#737e7b':'#646d6a',Math.min(1.6,c.h/700+.12));
      }
    }
  }
  function paintBuilding(c,b) {
    const ctx=c.ctx, roof=b.ring.map(p=>[p[0],p[1],b.h]);
    const colors=b.s<453?retail[b.i%retail.length]:campus[b.i%campus.length];
    c.surface(b.ring.map(p=>[p[0]+3.2,p[1]-2.8,0]),'#88996b');
    const walls=[];
    for(let i=0;i<b.ring.length;i++){
      const a=b.ring[i],q=b.ring[(i+1)%b.ring.length];
      const ex=q[0]-a[0],ey=q[1]-a[1],len=Math.hypot(ex,ey);
      if((c.bx-a[0])*ey-(c.by-a[1])*ex<0)continue;
      const depth=(c.toCam(a)[1]+c.toCam(q)[1])*.5;
      walls.push({a,q,len,depth,light:(ey*.45+ex*.84)/len});
    }
    walls.sort((a,b)=>b.depth-a.depth);
    if(c.eye>b.h)c.surface(roof,colors[2]);
    for(const wall of walls) {
      const {a,q,len,depth}=wall;
      function at(t,h){return [lerp(a[0],q[0],t),lerp(a[1],q[1],t),h];}
      const face=(t1,t2,y1,y2,color)=>c.surface([at(t1,y1),at(t2,y1),at(t2,y2),at(t1,y2)],color);
      face(0,1,0,b.h,wall.light>-.02?colors[0]:colors[1]);
      if(window.LongtanCampus?.facade(b,wall,face))continue;
      if(depth>142 || len<2)continue;
      if(b.name==='警衛室'){
        face(0,1,0,.78,'#a0a697');face(.025,.97,1.0,2.13,'#4f6665');
        for(let i=0;i<5;i++)face(.03+i*.20,.054+i*.20,1.0,2.13,'#c8ccbc');
        face(.015,.075,0,2.64,'#c8c8ba');face(.92,.98,0,2.64,'#c6c8bb');
        const normal=[(q[1]-a[1])/len,(a[0]-q[0])/len];
        const eave=(t,h)=>{const r=at(t,h);r[0]+=normal[0]*.66;r[1]+=normal[1]*.66;return r;};
        c.surface([at(0,2.71),at(1,2.71),eave(1,2.71),eave(0,2.71)],'#91988e');
        c.surface([eave(0,2.71),eave(1,2.71),eave(1,2.97),eave(0,2.97)],'#e7e6d8');
        face(.12,.18,2.13,2.26,'#bd544b');
        continue;
      }
      face(0,1,0,Math.min(.37,b.h),colors[1]);
      face(0,1,b.h-.29,b.h,colors[2]);
      const shop=b.s<453&&b.edge<18&&b.name.includes('沿線建築'), stories=Math.max(1,Math.round(b.h/3.2));
      const windows=Math.min(18,Math.max(1,Math.floor(len/(shop?3.2:4.2))));
      for(let floor=shop?1:0;floor<stories;floor++){
        const y=b.h/stories*floor+.72, height=b.h/stories*.49;
        for(let j=0;j<windows;j++){
          const u=(j+.18)/windows,v=(j+.85)/windows;
          face(u,v,y,y+height,'#547779');
          if(depth<84) {
            face(u,v,y+height*.66,y+height,'#8caca0');
            face((u+v)*.5,(u+v)*.5+Math.min(.14/len,.1/windows),y,y+height,colors[2]);
            face(u-.01/windows,v+.01/windows,y-.10,y,colors[2]);
          }
        }
        if(!shop&&len>7)face(0,1,y-.45,y-.31,colors[2]);
      }
      if(shop && len>2.3) {
        const shutters=Math.max(1,Math.min(6,Math.floor(len/3.2)));
        for(let j=0;j<shutters;j++){
          const u=(j+.12)/shutters,v=(j+.88)/shutters;
          face(u,v,.12,2.15,j%3===0?'#45716d':'#7f9488');
          if(depth<77) {
            if(j%3===0)face((u+v)/2,(u+v)/2+Math.min(.008,.1/shutters),.12,2.15,'#dcc49c');
            else for(let row=.45;row<2;row+=.4)face(u,v,row,row+.045,'#a3ae95');
          }
        }
        const ext=[(q[1]-a[1])/len,-(q[0]-a[0])/len];
        const awn=(t,push,h)=>{const r=at(t,h);r[0]+=ext[0]*push;r[1]+=ext[1]*push;return r;};
        const pieces=Math.min(23,Math.max(3,Math.round(len/.8)));
        for(let j=0;j<pieces;j++){
          const t=j/pieces,u=(j+1)/pieces,col=colors[3];
          c.surface([awn(t,0,2.68),awn(u,0,2.68),awn(u,.82,2.32),awn(t,.82,2.32)],col);
          c.surface([awn(t,.82,2.32),awn(u,.82,2.32),awn(u,.82,2.12),awn(t,.82,2.12)],colors[3]);
          if(depth<72&&j%2===0)c.surface([awn(t,0,2.69),awn(t+.008,0,2.69),awn(t+.008,.82,2.33),awn(t,.82,2.33)],colors[4]);
        }
      }
    }
  }
  const crownCache=new Map();
  function crown(ctx,x,y,k,cols,variant) {
    const key=cols[0]+':'+variant;
    let bitmap=crownCache.get(key);
    if(!bitmap){
      bitmap=document.createElement('canvas');bitmap.width=158;bitmap.height=100;
      const ink=bitmap.getContext('2d');ink.translate(79,50);ink.scale(5,5);
      let seed=(variant+36)*301;
      const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
      const shape=[];
      for(let j=0;j<42;j++){
        const a=j*Math.PI/21,dist=.88+random()*.13;
        shape.push([Math.cos(a)*13*dist,Math.sin(a)*7.6*dist]);
      }
      const light=ink.createLinearGradient(-4,-7,2,7);
      light.addColorStop(0,cols[2]);light.addColorStop(.53,cols[1]);light.addColorStop(1,cols[0]);
      polygon(ink,shape,light);
      // Mango foliage hangs in sprays of narrow, pointed leaves. The loose
      // perimeter, overlapping highlights and little skylight gaps soften the crown.
      for(let j=0;j<73;j++){
        const a=random()*Math.PI*2,r=Math.sqrt(random());
        const u=Math.cos(a)*12*r,v=Math.sin(a)*6.7*r;
        const scale=.45+random()*.9;
        const col=v<-2.7?(random()<.3?cols[3]:cols[2]):v>3?(random()<.66?cols[0]:cols[1]):(random()<.55?cols[1]:cols[2]);
        for(let n=0;n<3;n++){
          const dir=random()*2-1,dx=dir*scale*1.5,dy=(.45+random())*scale;
          polygon(ink,[[u,v],[u+dx*.35-.26*scale,v+dy*.44],[u+dx,v+dy],[u+dx*.52+.23*scale,v+dy*.39]],col);
        }
      }
      for(let j=0;j<18;j++){
        const a=random()*Math.PI*2,u=12*Math.cos(a),v=6.7*Math.sin(a);
        polygon(ink,[[u-.9,v-.45],[u+.5,v-.85],[u+1.2,v+.7],[u+.5,v+1.6],[u-.4,v+.6]],v>0?cols[0]:cols[2]);
      }
      crownCache.set(key,bitmap);
    }
    ctx.drawImage(bitmap,x-15.8*k,y-10*k,31.6*k,20*k);
  }
  function tree(ctx,item) {
    const col=foliage[item.variant], v=item.shape;
    const large=item.mature?1.24+(v%3)*.09:.87+(v%3)*.08;
    ctx.scale(large*(item.side>0?-1:1),large);
    const ht=31+v*.66;
    polygon(ctx,[[-2.4,.3],[-1.5,-9],[-2.2,-15],[-3.4,-21],[-1.4,-23],[.1,-19],[1.5,-23],[3,-24],[2.9,-20],[.4,-14],[.4,-8],[1.5,.3]],'#655c49');
    line(ctx,[[-1.4,-.3],[-.3,-10.8],[-1.5,-17.1]],'#928974',.65);
    polygon(ctx,[[-1.1,-13],[-3.5,-20],[-9,-24],[-16,-26],[-15.8,-27],[-8.2,-26],[-2.7,-22.3],[.3,-17.5]],'#736a52');
    polygon(ctx,[[0,-16],[5,-24],[11,-30],[13,-30],[12,-28],[6,-22],[1.5,-15]],'#70634f');
    polygon(ctx,[[-2,-18],[-2,-25],[-6,-30],[-5.2,-31.7],[0,-26],[.2,-20]],'#777057');
    crown(ctx,-10.4,-ht+4.3,1.0,col,v);
    crown(ctx,9,-ht+2,1.04,col,v+2);
    crown(ctx,-2,-ht-3,1.13,col,v+1);
    if(item.mature){
      polygon(ctx,[[.2,-17],[6,-23],[17,-27],[25,-28],[28,-30],[25,-30],[17,-28.6],[5,-24.4],[.3,-19.7]],'#635e4a');
      crown(ctx,15,-ht+1.6,.95,col,v+4);crown(ctx,24,-ht+2,.93,col,v+6);
      crown(ctx,9,-ht-4.6,1.1,col,v+2);
    }
    if(item.fruit)for(const [x,y] of [[-10,-29],[3,-32],[8,-29]]){
      box(ctx,x,y,1.14,1.7,'#d3a34d');
    }
  }
  const treeCache=new Map();
  function shadedTree(ctx,it){
    const key=[it.side,it.mature|0,it.shape,it.variant,it.fruit|0].join(':');
    let cached=treeCache.get(key);
    if(!cached){
      cached=document.createElement('canvas');cached.width=308;cached.height=180;
      const image=cached.getContext('2d');image.translate(154,174);image.scale(2.65,2.65);
      tree(image,it);treeCache.set(key,cached);
    }
    ctx.drawImage(cached,-154/2.65,-174/2.65,cached.width/2.65,cached.height/2.65);
  }
  function parked(ctx,it){
    const main=['#7d594e','#7f9194','#c0b8a2','#515b61','#874e4d','#576f80','#c3bcb0'][it.variant];
    ctx.scale(it.side>0?-1:1,1);
    for(const x of [-4.5,4.7]){
      ellipse(ctx,x,-2.4,2.1,2.8,'#374041');ellipse(ctx,x,-2.4,1.0,1.55,'#85908c');
    }
    polygon(ctx,[[-6.6,-4.8],[-6,-7.1],[-2.5,-7.6],[-1,-6.1],[1.6,-5.2],[2.8,-7.7],[3.8,-9.1],[5,-8.9],[6.2,-5.2],[5.7,-3.2],[3.3,-3.6],[1.4,-4],[-1.6,-3.8],[-3.6,-5.2]],main);
    polygon(ctx,[[-6,-7.2],[-5.2,-8],[-1.6,-8],[-.3,-7.3],[-1.2,-6.7],[-5.8,-6.6]],'#344143');
    box(ctx,-6.4,-6.0,1.1,1,'#af695b');
    line(ctx,[[3.7,-7.7],[2.8,-10.2],[1.7,-11]],'#555d5b',.52);
    box(ctx,1.1,-11.5,1.5,.65,'#444c4f');
    box(ctx,4.7,-8.1,1.2,1.12,'#d2c7a5');
    line(ctx,[[-.4,-3.8],[-1.1,-.4]],'#545b59',.46);
  }
  function cycleRack(ctx,it){
    const col=['#83a74b','#8baeb0','#8fa451'][it.variant];
    for(const x of [-4.3,4.4]){
      ctx.strokeStyle='#515d5b';ctx.lineWidth=.63;ctx.beginPath();ctx.ellipse(x,-3,2.8,3.1,0,0,Math.PI*2);ctx.stroke();
    }
    line(ctx,[[-4.3,-3],[-2.1,-6.1],[.2,-3],[3.1,-6.2],[4.4,-3]],col,.85);
    line(ctx,[[-2.1,-6.1],[-2.5,-7.6]],'#45645c',.55);
    box(ctx,-3.4,-7.8,2.1,.67,'#3e4b47');
    line(ctx,[[3.1,-6.2],[2.6,-8.5],[3.9,-8.8]],'#536560',.55);
    box(ctx,3.5,-8.1,2.6,1.85,'#91a498');box(ctx,4.3,-3.1,.85,3.2,'#b5bdb1');
  }
  function label(ctx,text,x,y,size,color,max){
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+size+'px system-ui,sans-serif';ctx.fillText(text,x,y,max);
  }
  function sign(ctx,item){
    const {kind}=item;
    if(kind==='fasciaSign'){
      const w=18;
      box(ctx,-w/2+.94,-21.4,w,5.25,'#585e56');
      box(ctx,-w/2,-22.0,w,5.25,item.color);box(ctx,-w/2,-17.1,w,.35,'#c4b299');
      label(ctx,item.label,0,-19.44,3.08,item.ink,w-1.1);return;
    }
    if(kind==='blade'){
      const outward=-item.side;
      box(ctx,outward<0?0:-7,-24,7,.60,'#697069');
      box(ctx,-3.26,-27,6.65,12.3,'#6d7168');box(ctx,-3.55,-27.4,6.64,12.3,item.color);
      if(item.label.length===1)label(ctx,item.label,-.25,-21.7,5.16,'#f1e8c8',5.75);
      else {label(ctx,item.label[0],-.25,-24.2,4.1,'#f1e8c8',5.4);label(ctx,item.label[1],-.25,-19.2,4.1,'#f1e8c8',5.4);}
      return;
    }
    if(kind==='cone'||kind==='bollard'){
      if(kind==='cone'){
        polygon(ctx,[[-1.35,0],[-.35,-4.1],[.35,-4.1],[1.35,0]],'#c7764a');
        box(ctx,-.72,-2.18,1.44,.5,'#ead9b8');box(ctx,-1.7,-.24,3.4,.39,'#966045');
      }else{
        box(ctx,-.4,-5.2,.8,5.2,'#d0a943');box(ctx,-.48,-3.9,.96,.55,'#ece1bb');
      }
      return;
    }
    if(kind==='shopSign'){
      const w=item.label.includes('飯')?16:14;
      box(ctx,-.46,-22,.92,22,'#6e7168');box(ctx,-w/2+.65,-25.7,w,7.75,'#767b72');
      box(ctx,-w/2,-26.5,w,7.7,item.color);
      if(item.bands){item.bands.forEach((color,i)=>box(ctx,-w/2,-26.5+i*.65,w,.69,color));}
      label(ctx,item.label,0,-22.65,item.label.length>3?2.8:4,item.ink,w-1.0);
      return;
    }
    if(kind==='roadName'||kind==='bikestation'){
      const bike=kind==='bikestation',w=bike?13:12;
      box(ctx,-.52,-19,1.04,19,'#87938a');box(ctx,-w/2,-21,w,4.6,'#e0e2ce');
      box(ctx,-w/2+.22,-20.8,w-.44,4.2,bike?'#608b6d':'#3e755e');
      label(ctx,bike?'公共自行車':item.label,0,-18.8,2.7,'#f4f0d9',w-.6);return;
    }
    if(kind==='atm'){
      box(ctx,-3.35,-12.8,6.7,12.8,'#acb5b0');box(ctx,-3.7,-13.7,7.4,2.9,'#429b91');
      label(ctx,'合作金庫',0,-12.25,1.31,'#e6f0de',6.1);
      box(ctx,-2.25,-9.65,4.5,9.65,'#687c78');box(ctx,-1.75,-8.7,3.5,8.7,'#c3cbc5');
      box(ctx,-1.32,-7.3,2.64,2.55,'#57766e');box(ctx,-1.21,-3.7,2.42,.85,'#798680');
      for(const x of [-4.15,3.9]){box(ctx,x,-2.55,.63,2.55,'#cd7c4d');box(ctx,x,-2.05,.63,.45,'#e8d1a3');}
      return;
    }
    if(kind==='campusMap'){
      box(ctx,-6,-16,1,16,'#707a69');box(ctx,5.1,-16,1,16,'#707a69');
      box(ctx,-7,-16.6,14,10.3,'#697963');box(ctx,-6.3,-15.8,12.6,8.8,'#e0e3cb');
      box(ctx,-5.7,-15.3,11.4,1.3,'#63816d');box(ctx,-4.6,-13.7,4,1.65,'#b6c8a2');box(ctx,.1,-13.1,4.5,2.25,'#a9bb91');
      line(ctx,[[-4.6,-8.8],[-2.4,-10.1],[-.8,-9.8],[2,-12]],'#d7b48b',.7);
      polygon(ctx,[[-8.5,-16.8],[-7.8,-18],[6.3,-18.3],[8.7,-16.7]],'#5c7460');return;
    }
    if(kind==='limit'){
      box(ctx,-.42,-18,.84,18,'#889188');
      ellipse(ctx,0,-19.5,3.3,3.3,'#a74b45');ellipse(ctx,0,-19.5,2.68,2.68,'#f2eee0');
      label(ctx,'30',0,-19.35,2.9,'#505b59',4.6);return;
    }
    if(kind==='quiet'){
      box(ctx,-2.5,-23,.51,23,'#c7cdc1');box(ctx,2,-23,.51,23,'#c7cdc1');
      ellipse(ctx,0,-23,3.4,3.4,'#ad5147');ellipse(ctx,0,-23,2.8,2.8,'#ebece0');
      polygon(ctx,[[-1.6,-23.3],[-.75,-23.3],[1.15,-24.4],[1.15,-21.7],[-.75,-22.6],[-1.6,-22.6]],'#56615a');
      line(ctx,[[-2,-25],[1.9,-21]],'#ab4e45',.49);
      box(ctx,-3.3,-19.3,6.6,8.5,'#47799a');
      label(ctx,'交通寧靜區',0,-17.3,1.12,'#eff0e5',6.1);label(ctx,'請禁鳴喇叭',0,-14.2,1.12,'#eff0e5',6.1);return;
    }
    if(kind==='signal'){
      box(ctx,-.69,-32,1.38,32,'#868e84');box(ctx,0,-32,24.5,.85,'#8d9387');
      box(ctx,19.5,-32.1,7.3,2.8,'#535e58');
      for(let i=0;i<3;i++)ellipse(ctx,20.9+i*2.15,-30.7,.80,.77,i===2?'#7bb88c':'#6c7464');
    }
  }
  function utilityPole(ctx,it){
    box(ctx,-1,-49.6,1.8,49.6,'#95978b');box(ctx,-.82,-49,.46,48,'#babdaf');
    box(ctx,-3,-49.3,5.7,.85,'#777c73');
    for(let i=0;i<3;i++){box(ctx,-2.6+i*2,-51.1,.65,1.9,'#85877b');box(ctx,-2.9+i*2,-50.4,1.25,.44,'#a9aa9b');}
    if(it.variant===1){box(ctx,-3,-40,2.8,5.1,'#969f94');box(ctx,-3.1,-40.4,3.0,.65,'#737e75');}
    box(ctx,-1.15,-10,2.24,7.9,'#dbbf69');
    for(let n=0;n<3;n++)polygon(ctx,[[-1.15,-9.8+n*2.3],[1.1,-8.65+n*2.3],[1.1,-7.65+n*2.3],[-1.15,-8.8+n*2.3]],'#565c54');
  }
  function pole(ctx,side) {
    box(ctx,-1,-43,1.75,43,'#8a7f6a');box(ctx,-1,-42,.49,42,'#c7b58b');
    box(ctx,-1.32,-13,2.45,10,'#ecd781');
    for(let i=0;i<3;i++)polygon(ctx,[[-1.32,-12+i*3],[1.13,-10.5+i*3],[1.13,-9.3+i*3],[-1.32,-10.8+i*3]],'#565e57');
    box(ctx,-1,-43,side>0?-6:6,1,'#778079');
    box(ctx,side>0?-7:4,-43.4,3,1.8,'#5e706b');
    box(ctx,side>0?-7:4,-42.5,3,.5,'#ffdc90');
  }
  function landmark(ctx,item) {
    const width=27;
    box(ctx,-.7,-24,1.4,24,'#6d806e');
    box(ctx,-width/2-1,-29,width+2,7.9,'#334e4c');
    box(ctx,-width/2,-29.8,width,7.7,'#f2ddad');box(ctx,-width/2+.5,-29.1,width-1,6.3,'#367d71');
    ctx.fillStyle='#fff0c6';ctx.font='bold 4.65px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(item.name,0,-25.9,width-2);
  }
  function finishGate(ctx,nextRound) {
    for(const side of [-1,1]){
      const x=side*31;
      box(ctx,x-1, -31,2,31,'#35766a');
      box(ctx,x-.8,-29,.5,28,'#84ac81');
      box(ctx,x-1.4,-4,2.8,4,'#d5c89d');
    }
    box(ctx,-32,-34,64,6.5,'#315c55');
    box(ctx,-31,-33.4,62,5.2,'#f3d590');
    for(let i=0;i<62;i+=2){
      box(ctx,-31+i,-33.4,1,1,'#456d61');
      box(ctx,-30+i,-32.4,1,1,'#456d61');
      box(ctx,-31+i,-29.2,1,1,'#456d61');
    }
    // The sign is attached to the crossbar in world space and grows on approach.
    const round=Number.isInteger(nextRound)&&nextRound>=1&&nextRound<=5?nextRound:2;
    box(ctx,-23.3,-40.8,46.6,13.8,'#264940');
    box(ctx,-22.7,-40.2,45.4,12.6,'#f4c75f');
    box(ctx,-22.25,-39.75,44.5,11.7,'#183f38');
    ctx.fillStyle='#fff4cc';ctx.font='900 9.6px system-ui,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('ROUND '+round,0,-33.5,41.2);
  }
  // The branch's tip is directly above the real landing position in lane space.
  function mangoTree(ctx,item) {
    const side=Math.sign(item.x)||((Math.floor(item.s/15)%2)?1:-1);
    const trunk=(5.55-Math.abs(item.x)*laneWidth)/.146;
    ctx.scale(side,1);
    polygon(ctx,[[trunk-1.8,0],[trunk+1.8,0],[trunk+1.4,-26],[trunk-.4,-31],[trunk-1.8,-25]],'#806148');
    polygon(ctx,[[trunk-.95,-.1],[trunk-.2,-.1],[trunk-.3,-25],[trunk-1.2,-23]],'#b08a5d');
    polygon(ctx,[[trunk,-17],[trunk*.66,-24],[trunk*.40,-30],[1,-33],[.3,-35.7],[trunk*.44,-32],[trunk*.74,-26.2],[trunk,-22]],'#85674b');
    line(ctx,[[trunk*.32,-30.8],[trunk*.26,-35.8],[trunk*.18,-36.2]],'#907651',.8);
    const cols=foliage[Math.abs(Math.round(item.s))%3];
    const leaf=(x,y,k)=>crown(ctx,x,y,k,cols,Math.round(item.s)%7);
    leaf(trunk-.2,-32.7,.84);leaf(trunk+3.2,-30.3,.69);leaf(trunk*.63,-30.5,.56);
    leaf(trunk*.27,-36.4,.56);leaf(1,-37.6,.50);
    for(const [x,y] of [[trunk+3,-25],[trunk-3,-29.5],[trunk*.68,-28]]) {
      box(ctx,x,y,1.2,2,'#cf8345');box(ctx,x-.35,y-.3,1.2,1.65,'#efb44e');
    }
    if(item.stage==='waiting'||item.stage==='warning'){
      line(ctx,[[.65,-36],[0,-34.3]],'#79674a',.65);
      polygon(ctx,[[0,-34.4],[1.4,-34],[1.9,-32.2],[.45,-30.5],[-.9,-31.4],[-1.4,-33.2]],'#db8a45');
      box(ctx,-.85,-33.5,1.7,2,'#f1b54e');
    }
  }
  function fallingFruit(ctx,drop) {
    ctx.translate(0,4-(1-drop)*49);
    if(drop>.025&&drop<.96) {
      box(ctx,-3.8,-23,1.1,6.5,'#ffe59d');
      box(ctx,-.6,-26.5,1.1,7,'#fff2c6');
      box(ctx,3.1,-22,.95,4.9,'#edb456');
    }
    polygon(ctx,[[-4,-14],[-1,-16],[3,-16],[6,-13],[6,-9],[4,-5],[1,-4],[-3,-5],[-6,-9],[-6,-12]],'#90583e');
    polygon(ctx,[[-4.9,-12.4],[-2,-15],[2.4,-15],[5,-12.7],[4.6,-9.3],[2.3,-6.6],[-.6,-5.5],[-3.9,-7.1],[-5.1,-10]],'#f5a53f');
    polygon(ctx,[[-4.6,-12.1],[-2,-14.3],[2.3,-14.3],[3.8,-12.9],[1.2,-8.6],[-2,-7.1],[-4.3,-8.6]],'#ffcc4f');
    box(ctx,-3.3,-12.4,1.6,2,'#fff49a');box(ctx,-2.3,-13,2.2,1,'#fff49a');
    polygon(ctx,[[.3,-15],[1.2,-18.1],[2,-18.4],[1.5,-15]],'#725039');
    polygon(ctx,[[1.5,-17],[4.8,-20],[8,-20],[6.6,-16.7],[3.5,-16]],'#36865b');
    box(ctx,4,-18.4,2.6,.9,'#87bf71');
  }
  function fallenFruit(ctx,impact) {
    const age=clamp(impact,0,1), expansion=1+Math.min(age*2,.25);
    ctx.globalAlpha*=1-Math.max(0,age-.64)/.36;
    ctx.scale(expansion,1);
    polygon(ctx,[[-6,.8],[-8,-.2],[-4.8,-1.6],[-3.5,-2.6],[-.8,-2.2],[2.6,-3],[4,-1.6],[7,-1.2],[5.4,-.1],[7.8,1.4],[3.7,1.2],[1.6,2.4],[-1.4,1.7],[-3.9,2.2]],'#bc803e');
    polygon(ctx,[[-5,.1],[-3.5,-1.6],[-.4,-1.1],[2.2,-2.1],[4.4,-.9],[3.4,.5],[1.5,1.3],[-1.2,.9],[-3.2,1.4]],'#efad4e');
    polygon(ctx,[[2.2,-2.3],[4.3,-5],[7.5,-4.7],[5.3,-2.4]],'#649957');
    if(age<.42){
      const hop=Math.sin(age/.42*Math.PI);
      box(ctx,-8-hop*1.5,-1-hop*4,1.7,1.2,'#ffc14e');
      box(ctx,6.6+hop*2,-2-hop*3.7,1.4,1.2,'#e89744');
    }
  }
  function mangoHazard(ctx,item,crashAge) {
    const falling=item.stage==='falling';
    let drop=item.drop;
    // The ride freezes at impact; finish only the fruit already in motion.
    if(crashAge!=null && (falling||item.stage==='landed')){
      if(reducedMotion?.matches)return;
      const remaining=item.eta-crashAge;
      if(remaining<=0){
        const impact=-remaining/.72;
        if(impact<1)fallenFruit(ctx,impact);
        return;
      }
      drop=lerp(Math.sqrt(drop),1,crashAge/item.eta)**2;
    }
    if(item.stage==='landed') { fallenFruit(ctx,item.impact); return; }
    if(item.stage!=='warning'&&item.stage!=='falling')return;
    const urgency=clamp(item.warn||0,0,1);
    const pulse=(1+Math.sin(urgency*Math.PI*4.6))*.5;
    ellipse(ctx,0,0,14.6,5.4,'#755645');
    ellipse(ctx,0,0,13.9,4.9,'#ffce55');
    ellipse(ctx,0,0,12.6,4.15,falling?'#b97942':'#9b7549');
    ellipse(ctx,0,0,9.6+pulse*1.45,2.9+pulse*.45,'#ffe38a');
    ellipse(ctx,0,0,8.4+pulse*1.45,2.25+pulse*.45,falling?'#c68941':'#9d774b');
    if(!falling||drop<.60) {
      polygon(ctx,[[-2.7,-8],[2.7,-8],[1.65,-1],[-1.65,-1]],'#684b3e');
      box(ctx,-1.65,-.5,3.3,2,'#684b3e');
      polygon(ctx,[[-1.65,-7.3],[1.65,-7.3],[.85,-1.7],[-.85,-1.7]],'#ffe7a3');
      box(ctx,-.85,-.1,1.7,1.2,'#ffe7a3');
    }
    if(falling)fallingFruit(ctx,clamp(drop||0,0,1));
  }
  function stamp(ctx,t) {
    const bob=Math.sin(t*3)*.7;
    ctx.translate(0,bob);
    polygon(ctx,[[-10,-14],[-7,-21],[0,-24],[7,-21],[10,-14],[7,-7],[0,-4],[-7,-7]],'#a95a36');
    polygon(ctx,[[-9,-15],[-6,-21],[0,-23],[6,-21],[9,-15],[6,-9],[0,-6],[-6,-9]],'#ffcd60');
    polygon(ctx,[[-7,-15],[-4.8,-19.5],[0,-21],[4.8,-19.5],[7,-15],[4.8,-10.5],[0,-9],[-4.8,-10.5]],'#b56442');
    polygon(ctx,[[-6.3,-15],[-4.1,-19],[0,-20.3],[4.2,-19],[6.3,-15],[4.4,-11.3],[0,-9.8],[-4.3,-11.2]],'#ee9450');
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff0ad';ctx.font='bold 8px system-ui,sans-serif';ctx.fillText('印',0,-14.8);
    box(ctx,10,-20,.9,3.7,'#fff1af');box(ctx,8.7,-18.7,3.8,.85,'#fff1af');
  }
  function car(ctx,id) {
    const paint=id%2?'#c66050':'#34878a', bright=id%2?'#ef9273':'#76bcb0', dark=id%2?'#934749':'#356574';
    box(ctx,-10,-6,3.4,6,'#303e48');box(ctx,6.5,-6,3.4,6,'#303e48');
    polygon(ctx,[[-11,-4],[-11,-11],[-8.7,-14],[-6.9,-19.6],[-3.5,-21],[6,-20],[8.5,-14],[11,-12],[11,-4]],dark);
    polygon(ctx,[[-10.3,-8],[-10.3,-12],[-7.5,-14],[-6.6,-18.2],[-4.7,-19.6],[5.5,-19.1],[7.8,-14],[10.4,-12],[10.4,-8]],paint);
    polygon(ctx,[[-6.8,-14.2],[-5.4,-18],[4.9,-18],[6.7,-14.2]],'#395867');
    polygon(ctx,[[-6,-15],[-5,-17.5],[1.2,-17.5],[-1.3,-15]],'#83aaa9');
    box(ctx,-.2,-17.8,.5,3.1,'#576f74');
    polygon(ctx,[[-10,-11.8],[-7.4,-14],[7.6,-14],[10.2,-11.8],[7.4,-10.8],[-7.9,-10.8]],bright);
    box(ctx,-10.7,-9.7,4.3,2.4,'#ffe4a7');box(ctx,6.5,-9.7,4.3,2.4,'#ffe4a7');
    box(ctx,-10.7,-8,1.3,1.4,'#f99b59');box(ctx,9.4,-8,1.3,1.4,'#f99b59');
    box(ctx,-10,-5.8,20,1.2,'#d8cab4');box(ctx,-5.6,-7.9,11.2,2.4,'#364952');
    box(ctx,-2.15,-6.7,4.3,1.9,'#eee5c4');box(ctx,-11.7,-13.5,2.1,1.2,dark);box(ctx,9.6,-13.5,2.1,1.2,dark);
  }
  function parkedTruck(c,item,time) {
    // Keep both axles planted on the same road heading, even as the rider
    // steers past the rear doors and the cab comes into view.
    const route=road(item.s), origin=c.toCam(point(item.s,item.x*laneWidth));
    const cos=route.dx*c.dx+route.dy*c.dy, sin=route.dx*c.dy-route.dy*c.dx;
    const eyeX=-origin[0]*cos+origin[1]*sin, eyeS=-origin[0]*sin-origin[1]*cos;
    const close=origin[1]<64;
    function face(vertices,ink) {
      c.rawQuad(vertices.map(([x,s,z])=>[origin[0]+x*cos+s*sin,origin[1]-x*sin+s*cos,z]),ink);
    }
    function end(s,x1,x2,z1,z2,ink) {
      face([[x1,s,z1],[x2,s,z1],[x2,s,z2],[x1,s,z2]],ink);
    }
    function flank(x,s1,s2,z1,z2,ink) {
      face([[x,s1,z1],[x,s2,z1],[x,s2,z2],[x,s1,z2]],ink);
    }
    function block(x1,x2,s1,s2,z1,z2,side,top,ends) {
      if(eyeX<x1)flank(x1,s1,s2,z1,z2,side);
      if(eyeX>x2)flank(x2,s1,s2,z1,z2,side);
      if(eyeS<s1)end(s1,x1,x2,z1,z2,ends);
      if(eyeS>s2)end(s2,x1,x2,z1,z2,ends);
      face([[x1,s1,z2],[x1,s2,z2],[x2,s2,z2],[x2,s1,z2]],top);
    }
    face([[-.98,-2.70,.015],[1.19,-2.80,.015],[1.40,2.56,.015],[.90,2.95,.015],[-.90,2.70,.015]],'rgba(34,44,43,.28)');
    block(-.70,.70,-2.49,2.54,.43,.80,'#34474e','#51636a','#39494d');
    for(const axle of [1.85,-1.65]){
      for(const dir of [-1,1]){
        const x=dir*.82;
        block(x-.14,x+.14,axle-.29,axle+.29,.045,.69,'#334046','#3e4b4d','#28373b');
        if(!close||Math.abs(eyeX)<.98||Math.sign(eyeX)!==dir)continue;
        const edge=dir*.967;
        face([[-.30,.19],[-.16,.05],[.16,.05],[.30,.19],[.30,.49],[.16,.65],[-.16,.65],[-.30,.49]]
          .map(([s,z])=>[edge,axle+s,z]),'#29393e');
        flank(edge,axle-.14,axle+.14,.22,.48,'#93a6a5');
        flank(edge,axle-.07,axle+.07,.29,.42,'#4c6269');
      }
    }
    // Blue cab-over delivery truck with a broad metal box and a dark chassis.
    block(-.91,.91,1.08,2.74,.68,1.40,'#287598','#5094a6','#3984a1');
    block(-.86,.86,1.24,2.62,1.39,2.11,'#3184a2','#8fc8c9','#4999b0');
    const cabSide=Math.sign(eyeX)*.86;
    if(Math.abs(eyeX)>.86){
      flank(cabSide,1.38,2.49,1.56,2.01,'#253f4c');
      flank(cabSide,1.44,2.40,1.69,1.96,'#729fa8');
      flank(cabSide,1.36,1.58,1.41,1.45,'#dbe0cd');
    }
    if(eyeS>2.62)end(2.62,-.76,.76,1.56,2.01,'#486776');
    block(-1.02,1.02,-2.62,1.13,.69,.91,'#235d7c','#447e93','#2e6c88');
    const rear=-2.61;
    block(-1,1,rear,1.12,.91,2.68,'#b4c1bc','#e6e5d5','#82918c');
    if(Math.abs(eyeX)>1){
      const wall=Math.sign(eyeX);
      flank(wall,-2.59,1.10,.93,1.03,'#849290');
      flank(wall,-2.59,1.10,2.59,2.66,'#d7ddd1');
      if(close)for(const rib of [-2.45,-1.68,-.84,0,.98])flank(wall,rib,rib+.043,1.04,2.59,'#92a49f');
    }
    if(eyeS>=rear)return;
    // Twin swing doors, locking rods and the Taiwan-style striped underride bar.
    end(rear,-.95,-.021,.98,2.61,'#e3e2ce');
    end(rear,.021,.95,.98,2.61,'#d7dac8');
    for(const dir of [-1,1]){
      const rod=dir*.40;
      end(rear,rod-.026,rod+.026,1.03,2.54,'#687c7b');
      if(close){
        end(rear,rod-.075,rod+.075,1.07,1.13,'#a0aaa1');
        end(rear,rod-.075,rod+.075,2.46,2.51,'#a0aaa1');
        end(rear,rod-.13,rod+.13,1.28,1.32,'#53676a');
        for(const h of [1.26,2.30])end(rear,dir*.88-.07,dir*.88+.07,h,h+.06,'#94a49b');
      }
    }
    face([[-.83,rear,1.82],[-.64,rear,2.15],[-.45,rear,1.82]],'#b94c38');
    face([[-.75,rear,1.87],[-.64,rear,2.05],[-.54,rear,1.87]],'#f2bd6a');
    end(-2.68,-1.00,1.00,.64,.83,'#304b58');
    const lit=(time+item.s*.03)%.88<.43;
    for(const dir of [-1,1]){
      const lamp=dir*.80;
      end(-2.69,lamp-.12,lamp+.12,.67,.81,'#c64f3e');
      const indicator=dir*.94;
      if(lit)end(-2.69,indicator-.09,indicator+.09,.66,.83,'#ffc34b');
      end(-2.69,indicator-.06,indicator+.06,.69,.80,lit?'#fff0a3':'#b9793e');
    }
    end(-2.69,-.23,.23,.67,.78,'#e8e5cd');
    for(const x of [-.58,.50])end(-2.68,x,x+.08,.52,.65,'#42545b');
    end(-2.72,-.89,.89,.43,.54,'#e8b04f');
    for(const x of [-.82,-.48,-.14,.20,.54]){
      face([[x,-2.72,.43],[x+.14,-2.72,.43],[x+.23,-2.72,.54],[x+.09,-2.72,.54]],'#484a42');
    }
  }
  function scooter(ctx) {
    box(ctx,-1.5,-7,3,7,'#34404b');box(ctx,-.8,-3.5,.6,3,'#777779');
    polygon(ctx,[[-4.4,-5],[-5.2,-11],[-4,-15],[4,-15],[5,-10],[4,-5]],'#8a5357');
    polygon(ctx,[[-3,-6],[-3.9,-10],[-2.8,-14.2],[2.3,-14.2],[3.8,-10],[2.9,-6]],'#d87568');
    box(ctx,-2.2,-12.4,4.4,2.9,'#f3c69d');box(ctx,-3.5,-6.7,7,1.9,'#dd8c72');
    polygon(ctx,[[-4.6,-17],[-4,-21],[-1.9,-23],[2.1,-23],[4,-21],[4.8,-17],[3,-15],[-3,-15]],'#638b83');
    box(ctx,-3.1,-26,6.2,4.6,'#dbaa82');box(ctx,-3.4,-27.5,6.8,3,'#314e59');
    box(ctx,-2.2,-28.6,4.4,1.7,'#719e9b');box(ctx,-2.1,-24.8,4.2,1.5,'#4e656b');
    line(ctx,[[-5.8,-19.6],[-4.8,-16],[4.8,-16],[5.8,-19.6]],'#3c5059',.8);
    box(ctx,-6.1,-21,2.2,1.6,'#4d6065');box(ctx,4.2,-21,2.2,1.6,'#4d6065');
    box(ctx,-3.1,-16.7,6.2,2.9,'#f8dfaa');
  }
  function rider(ctx,t,moving) {
    const pedal=moving?Math.sin(t*11):0;
    // Rear tyre, diamond frame, spokes and pedals remain visible around the rider.
    box(ctx,-1.8,-15,3.6,13.5,'#273941'); box(ctx,-1.2,-1.8,2.4,1.8,'#293a42');
    box(ctx,-.65,-9.4,.8,7.8,'#91a3a0');
    line(ctx,[[-4.2,-10.3],[0,-4.4],[3.4,-11.3],[-.1,-16],[-4.2,-10.3]],'#e08d47',1.05);
    line(ctx,[[-4,-10.9],[0,-7.7],[3.6,-11.8]],'#486b6a',.65);
    box(ctx,-4.7,-9.2+pedal*1.6,2.7,1.15,'#899995');box(ctx,2,-9.2-pedal*1.6,2.9,1.15,'#899995');
    const foot=(x,y)=>{box(ctx,x,y,2.1,3.1,'#d59b73');box(ctx,x-.55,y+2.3,3.1,1.7,'#efddad');box(ctx,x-.55,y+3.5,3.1,.55,'#53686d');};
    foot(-4.2,-14.2+pedal*1.6);foot(2,-14.2-pedal*1.6);
    box(ctx,-2.7,-18,5.4,2.2,'#333f49');box(ctx,-2,-13.3,4,.9,'#ed7862');
    polygon(ctx,[[-4.3,-21],[-4.2,-16.8],[-3.6,-13.7],[-1.3,-13.5],[0,-16],[1.2,-13.2],[3.7,-13.4],[4.5,-17],[4.3,-21]],'#314e60');
    box(ctx,-3.9,-16.7,2.3,1.2,'#456879');box(ctx,1.5,-16.7,2.2,1.2,'#456879');
    line(ctx,[[-8.1,-22],[-5.4,-22.6],[5.3,-22.6],[8.1,-22]],'#30474e',1.15);
    box(ctx,-8.3,-22.9,2.1,1.1,'#52646a');box(ctx,6.2,-22.9,2.1,1.1,'#52646a');
    polygon(ctx,[[-4.2,-28.5],[-6.2,-27.3],[-7.3,-23],[-6.5,-21.6],[-4.8,-22.3],[-3.7,-25.6],[3.4,-25.6],[5.1,-22.4],[6.9,-21.6],[7.4,-23.5],[6.1,-27.3],[4.1,-28.5]],'#b56d59');
    box(ctx,-7.1,-24.1,1.7,2.1,'#edb586');box(ctx,5.35,-24.1,1.7,2.1,'#edb586');
    polygon(ctx,[[-4.8,-28.2],[-2.6,-29.8],[2.8,-29.8],[4.9,-28.3],[6,-26.2],[4.1,-24.5],[4.1,-19.2],[-4,-19.2],[-4.2,-24.5],[-6,-26.2]],'#df755a');
    box(ctx,-4.6,-26.9,1.5,2.6,'#f2966d');box(ctx,3.1,-26.5,1.6,2.3,'#ba6454');
    box(ctx,-3.5,-27.9,7.0,8.7,'#293f4c');box(ctx,-2.8,-28.7,5.6,1.6,'#3c5962');
    box(ctx,-2.8,-26.8,5.5,5.4,'#4b7777');box(ctx,-2.4,-26.8,4.8,1.3,'#73968b');
    box(ctx,-2.5,-22.7,5,2.25,'#385b63');box(ctx,-1,-22.8,2,.7,'#e6ad62');
    box(ctx,-2.2,-31.1,4.4,2.4,'#9d6e53');
    box(ctx,-4.1,-34.6,8.2,3.7,'#735746');box(ctx,-3.1,-32.1,6.2,1.5,'#705347');
    box(ctx,-4.2,-33.4,1.35,1.7,'#d9986c');box(ctx,3,-33.4,1.35,1.7,'#d9986c');
    polygon(ctx,[[-4.8,-33.7],[-5.3,-36.9],[-3.6,-39.1],[-1.5,-40],[2.1,-40],[4.2,-38.7],[5.1,-36.1],[4.5,-33.5],[2.5,-32.9],[-2.8,-32.9]],'#9a643b');
    polygon(ctx,[[-4.8,-35],[-4.5,-37.2],[-2.9,-38.8],[.1,-39.6],[2.8,-38.8],[4.2,-37],[4.4,-35],[2.8,-34.2],[-3,-34.2]],'#f4b943');
    box(ctx,-2.9,-38.0,3.4,1.1,'#ffe083');box(ctx,-3.7,-36.9,1.2,1.6,'#ffda71');
    box(ctx,-3.9,-34.5,7.8,.9,'#e99a37');box(ctx,-1.3,-34.5,2.6,.85,'#f8dc9b');
  }
  const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  // Offsets on the asphalt in metres, landing time and final resting angle.
  const crashPieces = [
    {draw:meatChunk, across:.84, along:.13, size:.39, land:.48, twist:1.4, angle:.05},
    {draw:armPiece, across:.32, along:-.24, size:.65, land:.52, twist:-2.2, angle:-.31},
    {draw:legPiece, across:-.35, along:-.48, size:.78, land:.58, twist:1.2, angle:.52},
    {draw:armPiece, across:1.41, along:-.63, size:.57, land:.64, twist:-1.7, angle:2.83},
    {draw:meatChunk, across:-.11, along:-1.02, size:.44, land:.69, twist:2.3, angle:.09},
    {draw:legPiece, across:.78, along:-.94, size:.78, land:.73, twist:-2, angle:-.29}
  ];
  function meatChunk(ctx) {
    polygon(ctx,[[-8,-2],[-5,-5],[2,-6],[7,-4],[8,-2],[6,2],[2,4],[-5,3],[-8,1]],'#702f39');
    polygon(ctx,[[-8,-2],[-3,-1],[2,0],[7,-3],[6,1],[2,3],[-5,2],[-8,.5]],'#b84950');
    polygon(ctx,[[-8,-2],[-5,-5],[2,-6],[6,-5],[7,-3],[3,-1],[1,0],[-5,-.5]],'#f18477');
    polygon(ctx,[[-6,-2.7],[-4.8,-4.2],[-1,-5],[1,-4.6],[-1.5,-3.6],[-1.2,-2.8],[-3,-2.3]],'#c85156');
    polygon(ctx,[[-2.4,-1.5],[-.5,-2.4],[-.9,-3.2],[1.5,-4.1],[2.1,-5.2],[3.6,-5],[2.9,-3.6],[.4,-2.8],[.8,-2.1],[-1.5,-1.2]],'#ffcfaa');
    polygon(ctx,[[3.2,-2.1],[4,-3.1],[5.8,-3.7],[5.7,-3],[4.1,-2]],'#ffd6b1');
    box(ctx,-6,.5,2.1,.6,'#df7167');
  }
  function armPiece(ctx) {
    // Bent forearm, blocky fingers and the short coral sleeve of the rider.
    polygon(ctx,[[-8,-3],[-6,-5],[-2,-4],[0,-2],[1,0],[4,1],[5,-1],[6,-1],[6,1],[9,0],[9,2],[7,4],[4,4],[-1,3],[-4,0],[-7,0]],'#854e4e');
    polygon(ctx,[[-3,-2],[-1,-2],[1.4,.4],[4.5,1.7],[5,-.1],[6,-.4],[5.8,1.8],[8.5,1],[8.4,2.2],[6.4,3.5],[3.7,3.5],[-.6,2.2],[-3.8,-.3]],'#e9ac82');
    box(ctx,5.5,1.9,1.7,.65,'#f8c79e');
    polygon(ctx,[[-8,-3],[-6,-5],[-2,-4],[-.3,-2],[-3,.6],[-7,.4]],'#df755a');
    polygon(ctx,[[-7,-3],[-6,-4.3],[-3,-3.7],[-2,-2.9],[-5.8,-3.2]],'#f49973');
    polygon(ctx,[[-8,-3],[-6.7,-2.5],[-6.4,-.2],[-7,.4],[-8,-.6]],'#9d3042');
  }
  function legPiece(ctx) {
    // Shorts, bare shin, a pale sock and a conspicuous rubber-soled shoe.
    polygon(ctx,[[-8,-4],[-5,-5],[-1,-4.3],[1,-2.4],[2,-.7],[4.4,-.2],[5.3,-1],[6,-.6],[6,.7],[8.6,1.3],[9.6,3],[8.8,4],[4,3.6],[2.9,2],[.6,1.6],[-1.8,0],[-4.6,.4],[-7,-.8]],'#46535a');
    polygon(ctx,[[-2,-3.2],[.3,-2.1],[1.8,-.9],[4.4,-.1],[3.8,1.4],[.7,.7],[-1.8,-.5],[-3.3,-.4]],'#dfa580');
    polygon(ctx,[[-8,-4],[-5.2,-5],[-1.5,-4.2],[-.3,-2.3],[-2.5,.3],[-5.3,.1],[-7,-.8]],'#36596c');
    polygon(ctx,[[-7,-3.6],[-5.3,-4.5],[-2.4,-3.8],[-2,-3],[-4.4,-3.2],[-5.6,-2.5]],'#52778a');
    polygon(ctx,[[-8,-4],[-6.6,-3.4],[-6,-1.2],[-7,-.8],[-8,-1.7]],'#963040');
    polygon(ctx,[[3.2,-.65],[4.5,-.3],[4.9,.2],[4.1,1.8],[2.9,1.4]],'#f4dfba');
    polygon(ctx,[[4.2,.1],[5.6,-.5],[6,.9],[8.5,1.5],[9.1,2.6],[8.7,3],[4.4,2.7],[3.7,1.7]],'#ddd0aa');
    line(ctx,[[4,2.9],[5.6,3.25],[8.9,3.42]],'#677777',.8);
    box(ctx,5.1,.85,1,.5,'#fff1ce');
  }
  function bloodOnRoad(c,ground,age) {
    const amount=clamp(age/.72,0,1), spread=.11+.89*(1-(1-amount)**2);
    const {ctx}=c;
    // Project every edge onto the asphalt so the puddle follows the road slope.
    const patch=(outline,ink)=>polygon(ctx,outline.map(([x,s])=>c.proj(ground(.35+x*spread,-.53+s*spread))),ink);
    patch([[-.94,.11],[-.86,.26],[-.56,.29],[-.46,.43],[-.25,.43],[-.14,.57],[.24,.57],[.31,.46],[.55,.42],[.61,.31],[.87,.28],[.93,.12],[.75,.02],[.8,-.09],[.6,-.18],[.42,-.19],[.34,-.40],[.07,-.46],[-.23,-.44],[-.36,-.35],[-.59,-.37],[-.68,-.24],[-.87,-.21],[-.93,-.08],[-.76,.02]],'#79283b');
    patch([[-.84,.12],[-.67,.24],[-.45,.24],[-.26,.39],[.06,.43],[.35,.32],[.59,.30],[.71,.17],[.57,.06],[.63,-.04],[.48,-.13],[.25,-.18],[.19,-.31],[-.09,-.35],[-.33,-.22],[-.55,-.22],[-.68,-.11],[-.54,0]],'#aa3548');
    patch([[-.60,.13],[-.44,.20],[-.23,.2],[-.34,.13],[-.52,.10]],'#ca4d5a');
    const drops=[[1.13,-.13,.11],[-1.06,-.32,.08],[.83,-.56,.08],[-.66,.48,.07],[.45,-.72,.05],[1.0,.48,.06]];
    for(const [x,s,r] of drops)patch([[x-r,s],[x-r*.45,s+r],[x+r*.6,s+r*.72],[x+r,s],[x+r*.3,s-r],[x-r*.65,s-r*.65]],'#8c2c40');
  }
  function fallenBike(ctx) {
    for(const x of [-7,7]) {
      const rim = [[x-4,0],[x-3,-1.9],[x-.7,-2.8],[x+2,-2.6],[x+4,-1],[x+4,.7],[x+2.1,2.1],[x-.8,2.6],[x-3.5,1.6],[x-4,0]];
      line(ctx,rim,'#273d45',1.2);
      line(ctx,[[x-3.7,-.1],[x+3.7,.1]],'#a2aea0',.38);
      line(ctx,[[x-1.6,-2.3],[x+1.6,2.2]],'#a2aea0',.38);
    }
    line(ctx,[[-7,0],[-2,-3],[1,1],[-7,0]],'#e4934c',.90);
    line(ctx,[[-2,-3],[4.6,-3],[1,1]],'#f6bc67',.85);
    line(ctx,[[7,0],[4.4,-3.5],[3.5,-4.3],[5.4,-4.7]],'#a1ada5',.8);
    line(ctx,[[-2,-3],[-2.6,-4.2]],'#85908b',.7);
    line(ctx,[[-4.5,-4.2],[-1.6,-4.4]],'#34444a',1.15);
  }
  function crashDebris(c,frame) {
    const {ctx}=c, age=reducedMotion?.matches?1:frame.crashAge, lateral=frame.x*laneWidth;
    const inward=frame.x>.12?-1:1;
    const ground=(across,along)=>c.toCam(point(frame.distance+along,lateral+across*inward));
    bloodOnRoad(c,ground,age);
    const bikeFall=clamp(age/.38,0,1), bike=ground(.38*bikeFall,.13*bikeFall-.04);
    const bp=c.proj(bike), bikeScale=c.focal/bike[1]*.067;
    ctx.save();ctx.translate(...bp);ctx.scale(bikeScale*inward,bikeScale);
    ctx.rotate(-.18-.55*(1-bikeFall));fallenBike(ctx);ctx.restore();
    for(const [i,piece] of crashPieces.entries()){
      const t=clamp(age/piece.land,0,1), spread=1-(1-t)*(1-t);
      const pt=ground(piece.across*spread,piece.along*spread-.14);
      const [x,y]=c.proj(pt), metre=c.focal/pt[1], width=metre*piece.size;
      const bounce=clamp((age-piece.land)/.11,0,1);
      const height=(1-t)*(.45+i*.10+2.35*t)+.20*bounce*(1-bounce);
      ellipse(ctx,x+width*.04,y,width*.49,width*.12,'rgba(53,43,44,.39)');
      ctx.save();ctx.translate(x,y-metre*height-width*.15);
      ctx.scale(inward,1);ctx.rotate(piece.twist*(1-spread)+piece.angle);
      ctx.scale(width/16,width/16);
      piece.draw(ctx);ctx.restore();
    }
    const t=clamp(age/.61,0,1), spread=1-(1-t)*(1-t);
    const helmet=ground(1.24*spread,-.28*spread),[x,y]=c.proj(helmet);
    const k=c.focal/helmet[1]*.035;
    ellipse(ctx,x,y,6*k,1.5*k,'rgba(44,45,40,.31)');
    ctx.save();ctx.translate(x,y-(1-t)*(1.32+1.6*t)*c.focal/helmet[1]-2*k);
    ctx.scale(k*inward,k);ctx.rotate(-.26-2*(1-spread));
    polygon(ctx,[[-5,2],[-6,0],[-5,-3],[-3,-5],[2,-5],[5,-3],[6,0],[5.5,2],[2.7,2.5]],'#875b3b');
    polygon(ctx,[[-5,0],[-4.5,-2.5],[-2.6,-4.4],[2,-4.4],[4.6,-2.8],[5.3,-.5],[3,1.2],[-2.8,1.1]],'#f4b943');
    box(ctx,-2.7,-3.7,3.2,.9,'#ffe298');box(ctx,.5,-3,1.3,1.1,'#a46c39');
    ctx.restore();
  }
  function sprite(c,p,kind,frame,item) {
    const pos=c.toCam(p);
    if(pos[1]<1.7||pos[1]>190)return;
    const [x,y]=c.proj(pos), px=c.focal/pos[1];
    const margin=kind==='tree'||kind==='mangoTree'?12:6;
    if(x < -px*margin || x > c.w+px*margin)return;
    const factor={tree:.163,pole:.155,landmark:.141,rider:.058,car:.094,scooter:.074,parked:.133,bikeRack:.135,utility:.149,shopSign:.185,roadName:.177,bikestation:.16,atm:.183,campusMap:.155,limit:.16,signal:.168,quiet:.164,blade:.185,fasciaSign:.187,cone:.15,bollard:.15,mango:.086,mangoTree:.146,stamp:.12,finish:.15}[kind];
    if(!factor)return;
    const shadow={tree:1.9,pole:.38,landmark:.65,car:1.14,rider:.55,scooter:.47,parked:.66,bikeRack:.48,mango:0,mangoTree:0,stamp:.75,finish:0}[kind];
    const ctx=c.ctx;
    if(shadow)ellipse(ctx,x+px*shadow*.28,y+px*.01,px*shadow,px*shadow*.21,'rgba(40,58,59,.25)');
    ctx.save();ctx.translate(x,y);ctx.scale(px*factor,px*factor);
    if(kind==='tree')shadedTree(ctx,item);
    else if(kind==='pole')pole(ctx,item.side);
    else if(kind==='utility')utilityPole(ctx,item);
    else if(kind==='parked')parked(ctx,item);
    else if(kind==='bikeRack')cycleRack(ctx,item);
    else if(['shopSign','roadName','bikestation','atm','campusMap','limit','signal','quiet','blade','fasciaSign','cone','bollard'].includes(kind))sign(ctx,item);
    else if(kind==='landmark')landmark(ctx,item);
    else if(kind==='finish')finishGate(ctx,frame.nextRound);
    else if(kind==='car')car(ctx,Math.round(((item.x||0)+1)*2));
    else if(kind==='scooter')scooter(ctx);
    else if(kind==='mangoTree')mangoTree(ctx,item);
    else if(kind==='mango')mangoHazard(ctx,item,frame.crashAge);
    else if(kind==='stamp')stamp(ctx,frame.time);
    else if(kind==='rider') {
      if(frame.hit>0 && Math.floor(frame.time*11)%2)ctx.globalAlpha=.57;
      ctx.rotate(clamp(frame.steerLean||0,-1,1)*.155);
      rider(ctx,frame.time,frame.phase==='play'||frame.phase==='menu');
    }
    ctx.restore();
  }
  function draw(canvas,frame) {
    const c=camera(canvas,frame),ctx=c.ctx;
    ctx.imageSmoothingEnabled=false;
    backdrop(ctx,c.w,c.h,c.horizon,Math.atan2(c.dy,c.dx)-.25);
    street(c);
    wires(c);
    const queue=[];
    for(const b of buildings){
      if(b.s<c.d-65||b.s>c.d+198)continue;
      const near=Math.min(...b.ring.map(p=>c.toCam(p)[1]));
      const far=Math.max(...b.ring.map(p=>c.toCam(p)[1]));
      if(far<1.5||near>215)continue;
      queue.push({depth:Math.max(near+.1,(near+far)*.5),b});
    }
    function add(item,kind,s,lateral) {
      if(s<c.d-10||s>c.d+168)return;
      const p=point(s,lateral), z=c.toCam(p)[1];if(z>1.5)queue.push({depth:z,p,kind,item});
    }
    add({},'finish',length,0);
    for(const item of ornaments)add(item,item.kind,item.s,item.lateral);
    for(const shed of sheds){
      if(shed.s<c.d-17||shed.s>c.d+129)continue;
      queue.push({depth:c.toCam(point(shed.s+3.9,-8.9))[1],shed});
    }
    for(const block of frontages){
      if(block.end<c.d-9||block.start>c.d+159)continue;
      const p=point(block.s,block.lateral);
      queue.push({depth:c.toCam(p)[1],block});
    }
    for(const item of frame.objects||[]){
      const offset=(item.x||0)*laneWidth;
      if(item.kind==='mango' && item.s<c.d+100)add(item,'mangoTree',item.s,offset);
      if(item.active!==false)add(item,item.kind,item.s,offset);
    }
    if(frame.crashAge==null)add({},'rider',c.d,(frame.x||0)*laneWidth);
    queue.sort((a,b)=>b.depth-a.depth);
    for(const obj of queue) {if(obj.b)paintBuilding(c,obj.b);else if(obj.block)frontage(c,obj.block);else if(obj.shed)scooterShelter(c,obj.shed);else if(obj.kind==='truck')parkedTruck(c,obj.item,frame.time);else sprite(c,obj.p,obj.kind,frame,obj.item);}
    if(frame.crashAge!=null)crashDebris(c,frame);
    if(frame.hit>0){
      ctx.fillStyle='rgba(217,80,59,'+Math.min(.14,frame.hit*.14)+')';ctx.fillRect(0,0,c.w,c.h);
    }
  }
  window.LongtanScene=Object.freeze({draw,stops,length:Number(length.toFixed(2)),count:buildings.length});
})();
