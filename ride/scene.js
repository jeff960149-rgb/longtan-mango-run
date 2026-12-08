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
  const retail = [
    ['#e8ac79','#c88463','#f9d29b','#e45b48','#fff0c5'],
    ['#91c0aa','#57958b','#c5deae','#287b79','#e7e8b2'],
    ['#e9ba95','#c58a7d','#fae0b5','#e07950','#fff1c9'],
    ['#dbcc9e','#b49d79','#f3dfac','#498f86','#fbedbd'],
    ['#dec8a6','#b78c71','#f9dfab','#da6657','#fff2c8'],
  ];
  const campus = [
    ['#e6c599','#bf987f','#f5dcb0','#3f837d','#f6e7c6'],
    ['#cc907a','#a16764','#edbb97','#467c7c','#f6dcc0'],
    ['#d7c9a1','#ac9e89','#f0e0b9','#407c74','#fae6c2']
  ];
  const foliage = [
    ['#285e59','#3f8063','#72a66a','#a6c578'],
    ['#286457','#458957','#77ad5c','#aacf72'],
    ['#2b675e','#4d9371','#82b97e','#afcb86']
  ];
  const ornaments = [];
  for(let s=-12,i=0;s<length+100;s+=11+(i*13%9),i++) {
    for(const side of [-1,1]) {
      const j=i+(side+1)*17;
      const location=s+(side===1?6:0);
      const closest=buildings.some(b=>b.side===side && Math.abs(b.s-location)<(b.s>450?28:9) && b.edge<12);
      if(!closest && j%5!==1) ornaments.push({kind:'tree',s:location,lateral:side*(7.6+(j%3)*1.25), variant:j%3, fruit:j%3===0});
      if(j%5===2) ornaments.push({kind:'pole',s:location+4,lateral:side*5.7,side});
    }
  }
  for(const b of buildings.filter(b=>b.name==='人科二館'||b.name==='工程三館'||b.name==='警衛室'))
    ornaments.push({kind:'landmark',s:b.s-9,lateral:b.side*5.95,name:b.name,side:b.side});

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
    const g=ctx.createLinearGradient(0,0,0,H+7);
    g.addColorStop(0,'#76c4cb');g.addColorStop(.57,'#b9e1cc');g.addColorStop(1,'#ffdda4');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,H+9);
    const offset=heading*w*.45;
    const sunX=w*.72 + offset*.12, sunY=H*.41, r=Math.max(12,H*.24);
    for(let k=0;k<11;k++){
      const dy=(k-5)*r/5.5, ww=Math.sqrt(Math.max(0,r*r-dy*dy));
      box(ctx,Math.floor(sunX-ww),sunY+dy,Math.ceil(ww*2),r/5.5+1,'#fff1bc');
    }
    const cloud=(x,y,sc)=>{
      const parts=[[-43,4,83,6],[-33,0,60,9],[-21,-6,35,13],[-12,-10,17,9],[17,0,17,6],[47,7,14,2]];
      for(const p of parts) box(ctx,x+p[0]*sc,y+p[1]*sc,p[2]*sc,p[3]*sc,'#f6f3d9');
    };
    const k=h/475; cloud(w*.2+offset*.18,H*.45,k*1.15);cloud(w*.83+offset*.2,H*.68,k*.64);cloud(w*.45+offset*.16,H*.25,k*.5);
    function ridge(y, amplitude, freq, col) {
      const p=[[-2,H+10],[-2,y]];
      for(let x=-4;x<w+6;x+=5) {
        const a=(x+offset)*freq;
        const height=amplitude*(.48*Math.sin(a)+.22*Math.sin(2.8*a+.9)+.16*Math.sin(4.7*a)+.14*Math.sin(7*a+.7));
        p.push([x,Math.round(y+height)]);
      }
      p.push([w+6,H+10]); polygon(ctx,p,col);
    }
    ridge(H*.88,H*.12,8.2/w,'#9bb9a7');ridge(H*.95,H*.081,13/w,'#82a895');
    ridge(H*1.02,H*.054,27/w,'#759c85');
    box(ctx,0,H+4,w,h-H,'#99b470');
  }
  function camera(canvas,frame) {
    const rect=canvas.getBoundingClientRect();
    const cssW=Math.max(1,rect.width||canvas.clientWidth||640), cssH=Math.max(1,rect.height||canvas.clientHeight||400);
    const scale=Math.min((window.devicePixelRatio||1),1.45,1250/cssW,830/cssH);
    const w=Math.max(1,Math.round(cssW*scale)),h=Math.max(1,Math.round(cssH*scale));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d',{alpha:false});
    const d=frame.distance||0, trailing=8.8;
    const base=road(d-trailing), next=road(d+6), past=road(d-12);
    const magnitude=Math.hypot(next.x-past.x,next.y-past.y);
    const dx=(next.x-past.x)/magnitude,dy=(next.y-past.y)/magnitude;
    const focal=Math.min(h*.88,w*.92), horizon=h*(w/h<.9?.405:.395);
    const eye=(h*.84-horizon)*trailing/focal;
    const bx=base.x+dy*(frame.x||0)*.64, by=base.y-dx*(frame.x||0)*.64;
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
    const bands=[],step=7;
    const lo=Math.floor((c.d-14)/step),hi=Math.ceil((c.d+235)/step);
    for(let q=lo;q<=hi+1;q++){
      const s=q*step;const distances=[-7.25,-5.28,-4.8,-halfRoad,-4.17,-.13,-.05,.05,.13,4.17,halfRoad,4.8,5.28,7.25];
      bands.push(distances.map(lat=>point(s,lat,Math.abs(lat)>halfRoad?.07:0)));
    }
    const indices=(a,b,k,color)=>{
      c.surface([a[k],a[k+1],b[k+1],b[k]],color);
    };
    for(let n=bands.length-2;n>=0;n--){
      const a=bands[n],b=bands[n+1], q=lo+n, m=((q%4)+4)%4;
      const paving=m%2?'#cdbf9a':'#d3c5a1';
      c.surface([a[0],a[3],b[3],b[0]],paving);
      c.surface([a[10],a[13],b[13],b[10]],paving);
      c.surface([a[3],a[10],b[10],b[3]],m<2?'#696a73':'#676972');
      indices(a,b,2,m%2?'#e4d9bf':'#d9d1b8');indices(a,b,10,m%2?'#e4d9bf':'#d9d1b8');
      indices(a,b,3,'#f1dfb7');indices(a,b,9,'#f1dfb7');
      indices(a,b,5,'#f2bd64');indices(a,b,7,'#f2bd64');
      if(m===0) {indices(a,b,1,'#c87665');indices(a,b,11,'#c87665');}
    }
    // Small separated tufts and roadside drains keep the verge readable at cycling speed.
    for(let j=Math.floor((c.d-10)/5);j*5<c.d+133;j++) {
      for(const side of [-1,1]) {
        const s=j*5 + (side>0?1.7:0);
        const lat=side*(8.2+Math.abs(Math.sin(j*9.1+side*8))*14);
        c.surface([point(s,lat),point(s+.29,lat+side*.28),point(s+.05,lat+side*1.1),point(s-.32,lat+side*.55)],j%3?'#8faa69':'#adc27b');
        if(j%8===0) {
          const edge=side*4.68;
          c.surface([point(s,edge),point(s+.74,edge),point(s+.74,edge+side*.27),point(s,edge+side*.27)],'#85887b');
          for(let n=1;n<4;n++) c.surface([point(s+.17*n,edge),point(s+.17*n+.045,edge),point(s+.17*n+.045,edge+side*.27),point(s+.17*n,edge+side*.27)],'#b9b8a0');
        }
      }
    }
    // Alternating white stripes leave room for the two continuous street centre lines.
    for(const s of [137,449,625,802,1006]){
      if(s<c.d-8||s>c.d+125)continue;
      for(let x=-3.9;x<4;x+=.92)c.surface([point(s,x,.028),point(s,x+.52,.028),point(s+2.35,x+.52,.028),point(s+2.35,x,.028)],'#ebddbd');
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
      if(depth>142 || len<2)continue;
      face(0,1,0,Math.min(.37,b.h),colors[1]);
      face(0,1,b.h-.29,b.h,colors[2]);
      const shop=b.s<453||b.name==='警衛室', stories=Math.max(1,Math.round(b.h/3.2));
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
        const pieces=Math.min(30,Math.max(3,Math.round(len/.9)));
        for(let j=0;j<pieces;j++){
          const t=j/pieces,u=(j+1)/pieces,col=j%2?colors[4]:colors[3];
          c.surface([awn(t,0,2.68),awn(u,0,2.68),awn(u,.82,2.32),awn(t,.82,2.32)],col);
          c.surface([awn(t,.82,2.32),awn(u,.82,2.32),awn(u,.82,2.12),awn(t,.82,2.12)],j%2?colors[2]:colors[3]);
        }
      }
    }
  }
  function tree(ctx,item) {
    const cols=foliage[item.variant], v=item.variant;
    const leaf=(x,y,size)=>{
      box(ctx,x+3*size,y,13*size,14*size,cols[0]);box(ctx,x,y+3*size,19*size,8*size,cols[0]);
      box(ctx,x+1*size,y+2*size,15*size,8*size,cols[1]); box(ctx,x+3*size,y,12*size,8*size,cols[2]);
      box(ctx,x+4*size,y,8*size,2*size,cols[3]);box(ctx,x+2*size,y+3*size,4*size,3*size,cols[2]);
      box(ctx,x+12*size,y+9*size,5*size,2*size,cols[1]);
    };
    box(ctx,-1.9,-29,3.6,29,'#795a45');box(ctx,-2,-27,1.1,27,'#b28a59');
    polygon(ctx,[[0,-17],[6,-23],[6,-25],[0,-21]],'#7c664b');
    polygon(ctx,[[-.6,-19],[-7,-26],[-7,-23],[0,-15]],'#8e7052');
    leaf(-12,-33,.85);leaf(0,-31,.78);leaf(-7,-40+v,1.03);leaf(1,-35,.84);
    if(item.fruit)for(const [x,y] of [[-6,-28],[2,-32],[8,-24],[-1,-24]]) {
      box(ctx,x,y,1.65,2.4,'#cf8051');box(ctx,x,y,1.3,1.6,'#f4bf4e');
    }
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
  function finishGate(ctx) {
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
    box(ctx,-10.6,-35.4,21.2,8.1,'#376e64');
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff1bb';
    ctx.font='bold 5.4px system-ui,sans-serif';ctx.fillText('終 點',0,-31,19);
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
    function leaf(x,y,k) {
      box(ctx,x-4.9*k,y-2.5*k,10.7*k,5.3*k,'#356f59');
      box(ctx,x-3.7*k,y-4*k,8.9*k,7.6*k,'#4f8a5f');
      box(ctx,x-4.4*k,y-3*k,7.9*k,4.8*k,'#76a763');
      box(ctx,x-2.8*k,y-4.5*k,5.8*k,2.1*k,'#9fbd72');
    }
    leaf(trunk-.2,-31.7,1.3);leaf(trunk+4,-28.5,1);leaf(trunk*.63,-29.6,.82);
    leaf(trunk*.27,-35.5,.8);leaf(1,-36.8,.75);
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
  function fallenFruit(ctx,item) {
    const age=clamp(item.impact||0,0,1), expansion=1+Math.min(age*2,.25);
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
  function mangoHazard(ctx,item) {
    if(item.stage==='landed') { fallenFruit(ctx,item); return; }
    if(item.stage!=='warning'&&item.stage!=='falling')return;
    const urgency=clamp(item.warn||0,0,1);
    const pulse=(1+Math.sin(urgency*Math.PI*4.6))*.5;
    const falling=item.stage==='falling';
    ellipse(ctx,0,0,14.6,5.4,'#755645');
    ellipse(ctx,0,0,13.9,4.9,'#ffce55');
    ellipse(ctx,0,0,12.6,4.15,falling?'#b97942':'#9b7549');
    ellipse(ctx,0,0,9.6+pulse*1.45,2.9+pulse*.45,'#ffe38a');
    ellipse(ctx,0,0,8.4+pulse*1.45,2.25+pulse*.45,falling?'#c68941':'#9d774b');
    if(!falling||item.drop<.60) {
      polygon(ctx,[[-2.7,-8],[2.7,-8],[1.65,-1],[-1.65,-1]],'#684b3e');
      box(ctx,-1.65,-.5,3.3,2,'#684b3e');
      polygon(ctx,[[-1.65,-7.3],[1.65,-7.3],[.85,-1.7],[-.85,-1.7]],'#ffe7a3');
      box(ctx,-.85,-.1,1.7,1.2,'#ffe7a3');
    }
    if(falling)fallingFruit(ctx,clamp(item.drop||0,0,1));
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
  function sprite(c,p,kind,frame,item) {
    const pos=c.toCam(p);
    if(pos[1]<1.7||pos[1]>190)return;
    const [x,y]=c.proj(pos), px=c.focal/pos[1];
    if(x < -px*6 || x > c.w+px*6)return;
    const factor={tree:.163,pole:.155,landmark:.141,rider:.058,car:.094,scooter:.074,mango:.086,mangoTree:.146,stamp:.12,finish:.15}[kind];
    if(!factor)return;
    const shadow={tree:1.9,pole:.38,landmark:.65,car:1.14,rider:.55,scooter:.47,mango:0,mangoTree:0,stamp:.75,finish:0}[kind];
    const ctx=c.ctx;
    if(shadow)ellipse(ctx,x+px*shadow*.28,y+px*.01,px*shadow,px*shadow*.21,'rgba(40,58,59,.25)');
    ctx.save();ctx.translate(x,y);ctx.scale(px*factor,px*factor);
    if(kind==='tree')tree(ctx,item);
    else if(kind==='pole')pole(ctx,item.side);
    else if(kind==='landmark')landmark(ctx,item);
    else if(kind==='finish')finishGate(ctx);
    else if(kind==='car')car(ctx,Math.round(((item.x||0)+1)*2));
    else if(kind==='scooter')scooter(ctx);
    else if(kind==='mangoTree')mangoTree(ctx,item);
    else if(kind==='mango')mangoHazard(ctx,item);
    else if(kind==='stamp')stamp(ctx,frame.time);
    else if(kind==='rider') {
      if(frame.hit>0 && Math.floor(frame.time*11)%2)ctx.globalAlpha=.57;
      rider(ctx,frame.time,frame.phase==='play'||frame.phase==='menu');
    }
    ctx.restore();
  }
  function draw(canvas,frame) {
    const c=camera(canvas,frame),ctx=c.ctx;
    ctx.imageSmoothingEnabled=false;
    backdrop(ctx,c.w,c.h,c.horizon,Math.atan2(c.dy,c.dx)-.25);
    street(c);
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
    for(const item of frame.objects||[]){
      const offset=(item.x||0)*laneWidth;
      if(item.kind==='mango' && item.s<c.d+100)add(item,'mangoTree',item.s,offset);
      if(item.active!==false)add(item,item.kind,item.s,offset);
    }
    add({},'rider',c.d,(frame.x||0)*laneWidth);
    queue.sort((a,b)=>b.depth-a.depth);
    for(const obj of queue) {if(obj.b)paintBuilding(c,obj.b);else sprite(c,obj.p,obj.kind,frame,obj.item);}
    if(frame.hit>0){
      ctx.fillStyle='rgba(217,80,59,'+Math.min(.14,frame.hit*.14)+')';ctx.fillRect(0,0,c.w,c.h);
    }
  }
  window.LongtanScene=Object.freeze({draw,stops,length:Number(length.toFixed(2)),count:buildings.length});
})();
