// Original campus postcards, painted once at half size for a consistent pixel grid.
const W = 640, H = 400
const cache = new Map()
const pine = ['#39785e','#69a667','#91bd76','#285f51']
const grove = ['#477c57','#77a55c','#a7c777','#326749']
const cool = ['#357e72','#56a48a','#83bc91','#2b675f']
const gold = ['#878946','#aba551','#d0bd6a','#687641']
const blueTree = ['#507c73','#77a28b','#9db896','#40695f']
const spring = ['#798c68','#aab17a','#e1ca91','#657b5f']

function rect(g,x,y,w,h,color) {
  g.fillStyle = color
  g.fillRect(Math.round(x), Math.round(y), w, h)
}
function poly(g,color,points) {
  g.fillStyle=color
  g.beginPath()
  g.moveTo(Math.round(points[0]),Math.round(points[1]))
  for(let i=2;i<points.length;i+=2)g.lineTo(Math.round(points[i]),Math.round(points[i+1]))
  g.closePath()
  g.fill()
}
function stroke(g,color,width,points) {
  g.strokeStyle=color
  g.lineWidth=width
  g.lineJoin='bevel'
  g.lineCap='butt'
  g.beginPath()
  g.moveTo(Math.round(points[0]),Math.round(points[1]))
  for(let i=2;i<points.length;i+=2)g.lineTo(Math.round(points[i]),Math.round(points[i+1]))
  g.stroke()
}
function local(g,x,y,scale,paint) {
  g.save()
  g.translate(x,y)
  g.scale(scale,scale)
  paint()
  g.restore()
}
function disk(g,x,y,rx,ry,color,n=12) {
  const p=[]
  for(let i=0;i<n;i++) {
    const a=(i+0.5)*Math.PI*2/n
    p.push(x+Math.cos(a)*rx,y+Math.sin(a)*ry)
  }
  poly(g,color,p)
}
function mix(a,b,n) {
  const av=parseInt(a.slice(1),16),bv=parseInt(b.slice(1),16)
  let c='#'
  for(const k of [16,8,0])c+=Math.round(((av>>k)&255)*(1-n)+((bv>>k)&255)*n).toString(16).padStart(2,'0')
  return c
}
function random(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
function box(g,x,y,w,d,h,top,front,side) {
  rect(g,x,y-h,w,h,front)
  poly(g,side,[x+w,y,x+w+d,y-d*.48,x+w+d,y-h-d*.48,x+w,y-h])
  poly(g,top,[x,y-h,x+d,y-h-d*.48,x+w+d,y-h-d*.48,x+w,y-h])
}
function shelf(g,x,y,rx,ry,h,top,front,side,n=8) {
  const p=[]
  for(let i=0;i<n;i++){const a=(i+.5)*Math.PI*2/n;p.push([x+Math.cos(a)*rx,y+Math.sin(a)*ry])}
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n]
    if((a[1]+b[1])/2 >= y-.5)poly(g,a[0]<x?front:side,[...a,...b,b[0],b[1]+h,a[0],a[1]+h])
  }
  poly(g,top,p.flat())
}
function cloud(g,x,y,s,tint,shade) {
  local(g,x,y,s,()=>{
    poly(g,shade,[0,10,12,10,12,3,34,3,34,-5,68,-5,68,-2,85,-2,85,3,99,3,99,7,113,7,113,12,95,12,95,15,12,15,12,13,0,13])
    poly(g,tint,[3,8,16,8,16,1,32,1,32,-6,47,-6,47,-12,66,-12,66,-8,74,-8,74,-3,86,-3,86,1,96,1,96,7,107,7,107,9,3,9])
    rect(g,23,14,28,2,shade)
  })
}
function sky(g,i,top,bottom,hill='#9fbd99',horizon=152) {
  for(let k=0;k<12;k++)rect(g,0,k*14,W,15,mix(top,bottom,k/11))
  const rng=random(Math.imul(i+1,0x9e3779b1)^0x85ebca6b)
  const sunX=68+rng()*482, sx=i===6?127:sunX, sy=63+rng()*17
  disk(g,sx,sy,24,24,mix(bottom,'#fff2b9',.77),16)
  const bright=mix(bottom,'#fff4d5',.73),low=mix(bottom,'#f1e4be',.38)
  cloud(g,-28+rng()*99,37+rng()*25,.70+rng()*.27,bright,low)
  cloud(g,190+rng()*80,57+rng()*22,.57,bright,low)
  cloud(g,434+rng()*72,34+rng()*18,.81,bright,low)
  const ridge=[-12,horizon+16]
  for(let x=-12;x<680;x+=30)ridge.push(x,horizon-23-Math.sin(x*.017+i)*15-rng()*15)
  ridge.push(670,horizon+15)
  poly(g,mix(hill,bottom,.47),ridge)
  const close=[-10,horizon+20]
  for(let x=-10;x<680;x+=19)close.push(x,horizon-2-Math.sin(x*.023-i)*7-rng()*10)
  close.push(670,horizon+20)
  poly(g,hill,close)
}
function crown(g,x,y,rx,ry,p) {
  const silhouette=[-1,.01,-.89,.01,-.89,-.32,-.66,-.32,-.66,-.58,-.41,-.58,-.41,-.75,.05,-.75,.05,-.64,.39,-.64,.39,-.45,.66,-.45,.66,-.28,.86,-.28,.86,-.05,1,-.05,1,.28,.84,.28,.84,.48,.49,.48,.49,.61,-.17,.61,-.17,.53,-.62,.53,-.62,.38,-.85,.38,-.85,.23,-1,.23]
  const shape=(color,outline)=>{const a=[];for(let j=0;j<outline.length;j+=2)a.push(x+rx*outline[j],y+ry*outline[j+1]);poly(g,color,a)}
  shape(p[0],silhouette)
  shape(p[1],[-.89,-.32,-.66,-.32,-.66,-.58,-.41,-.58,-.41,-.75,.05,-.75,.05,-.64,.39,-.64,.39,-.45,.66,-.45,.66,-.26,.40,-.26,.40,-.17,.12,-.17,.12,-.02,-.27,-.02,-.27,.11,-.66,.11,-.66,.01,-.89,.01])
  shape(p[3],[.17,.29,.46,.29,.46,.17,.77,.17,.77,.02,1,.02,1,.28,.84,.28,.84,.48,.49,.48,.49,.61,-.17,.61,-.17,.49,.17,.49])
  rect(g,x-rx*.38,y-ry*.53,rx*.28,Math.max(2,ry*.08),p[2])
  rect(g,x-rx*.53,y-ry*.45,rx*.15,Math.max(2,ry*.07),p[2])
}
function tree(g,x,y,s,colors=pine,lean=0) {
  local(g,x,y,s,()=>{
    const alpha=g.globalAlpha
    g.globalAlpha=alpha*.23
    poly(g,'#305b53',[-8,1,3,-3,24,-8,36,-12,52,-13,50,-10,30,-9,19,-4,9,2,-1,4])
    g.globalAlpha=alpha
    poly(g,'#80694d',[-6,1,-5,-43,-16,-63,-12,-65,0,-51,lean+4,-79,lean+8,-78,4,-45,13,-56,17,-55,4,-34,5,1])
    rect(g,-5,-34,3,30,'#a38b60')
    crown(g,lean-16,-65,25,24,colors)
    crown(g,lean+16,-72,29,27,colors)
    crown(g,lean+1,-87,27,29,colors)
    crown(g,lean+23,-56,18,17,colors)
    crown(g,lean-15,-51,17,16,colors)
  })
}
function hedges(g,y,seed,palette) {
  const rng=random(seed)
  for(let x=-12;x<670;x+=16+rng()*12) {
    const r=14+rng()*12
    crown(g,x,y-rng()*7,r,r*.70,palette)
  }
}
function grass(g,ground,top,patch,light,seed) {
  rect(g,0,ground,W,H-ground,top)
  const rng=random(seed)
  for(let i=0;i<42;i++) {
    const y=ground+6+rng()*(H-ground),x=rng()*665-15
    if (y>239&&y<310&&x>95&&x<545&&i%3!==0)continue
    const size=4+(y-ground)*.09+rng()*7
    poly(g,i%4===0?light:patch,[x,y,x+size*.74,y,x+size,y+2,x+size*.28,y+3,x-3,y+2])
  }
}
function leafClump(g,x,y,s,p=grove) {
  local(g,x,y,s,()=>{
    poly(g,p[3],[-17,0,-25,-15,-17,-14,-9,-5,-11,-24,-7,-27,0,-9,6,-23,12,-25,9,-10,20,-16,26,-15,14,-1])
    poly(g,p[1],[-10,0,-15,-13,-10,-12,-4,-5,-6,-21,-2,-18,2,-6,10,-14,14,-15,9,-2])
    rect(g,8,-12,5,3,p[2])
  })
}
function bloom(g,x,y,s,color='#edaa73') {
  local(g,x,y,s,()=>{stroke(g,'#4d8b6d',2,[0,1,0,-9,-3,-14]);rect(g,-7,-15,10,4,color);rect(g,-4,-18,4,9,color);rect(g,-4,-15,3,3,'#e5bd65')})
}
function foreground(g,seed,colors,flowers) {
  const rng=random(seed)
  for (let i=0;i<18;i++) {
    const nearSide=i%2===0,x=nearSide?22+rng()*80:531+rng()*96,y=326+rng()*83
    leafClump(g,x,y,.35+rng()*.55,colors)
    if(flowers&&i%3===0)bloom(g,x+7,y,1+rng()*.3,flowers)
  }
}
function classroom(g,x,y,w,h,d,front='#e2d6ae',side='#b0ac90',glass='#62928b',floors=2) {
  box(g,x,y,w,d,h,'#eee1b9',front,side)
  const margin=7,step=17
  for(let f=0;f<floors;f++){
    const wy=y-h+7+f*(h-9)/floors,wh=Math.min(13,(h-11)/floors-4)
    for(let wx=x+margin;wx<x+w-12;wx+=step) {
      rect(g,wx,wy,11,wh,glass)
      rect(g,wx,wy,5,Math.max(2,wh*.52),mix(glass,'#c9d9b8',.40))
    }
    rect(g,x+1,wy+wh+2,w-2,2,mix(front,side,.45))
  }
  box(g,x-3,y-h+1,w+6,d+2,4,'#f4e7c2','#d2c7a5',side)
}
function water(g,y,near,far,sheen,seed) {
  const bands=17
  for(let k=0;k<bands;k++)rect(g,0,y+(H-y)*k/bands,W,Math.ceil((H-y)/bands)+1,mix(far,near,k/(bands-1)))
  const rng=random(seed)
  for(let i=0;i<76;i++){
    const a=rng(),py=y+(H-y)*a,px=rng()*W
    if(py>241&&py<310&&px>100&&px<540&&i%3===0)continue
    const len=3+rng()*(5+15*a)
    rect(g,px,py,len,a>.62?2:1.4,i%4===0?mix(near,far,.5):sheen)
    if(i%9===0)rect(g,px+len+4,py-2,5,2,sheen)
  }
}
function shore(g,bed,bank,top) {
  const p=bed.slice()
  for(let i=1;i<p.length;i+=2)p[i]+=5
  poly(g,bank,p)
  poly(g,top,bed)
}
function bench(g,x,y,s=1) {
  local(g,x,y,s,()=>{rect(g,0,-3,3,10,'#5b7464');rect(g,24,-3,3,10,'#5b7464');rect(g,-3,-4,34,4,'#ad8660');rect(g,-2,-11,31,5,'#c29767');rect(g,1,-7,2,4,'#69816d');rect(g,24,-7,2,4,'#69816d')})
}
function lamp(g,x,y,s=1) {
  local(g,x,y,s,()=>{rect(g,-2,-39,4,39,'#597c70');rect(g,-4,-2,8,3,'#8d9c83');poly(g,'#426f68',[-7,-42,-4,-47,4,-47,7,-42,4,-40,-4,-40]);rect(g,-4,-40,8,5,'#e8daa5')})
}
function ripple(g,x,y,w,color) {
  rect(g,x-w/2,y,w,2,color)
  rect(g,x-w/2-5,y-2,5,2,color)
  rect(g,x+w/2,y-2,4,2,color)
}
function lake(g) {
  sky(g,8,'#8dcad5','#deebc6','#92b598',156)
  hedges(g,160,29,blueTree)
  water(g,169,'#408d91','#91c9ab','#a0d0b0',19)
  // A modern open pavilion and broad flights of steps overlook the lake.
  poly(g,'#8eb991',[0,155,175,148,302,157,457,149,640,153,640,175,531,185,365,177,211,182,85,171,0,185])
  for(let k=0;k<4;k++)poly(g,k%2?'#c7bc91':'#95a087',[232-k*12,164+k*4,466+k*12,164+k*4,458+k*12,168+k*4,226-k*12,168+k*4])
  classroom(g,354,156,90,38,19,'#e4dbb5','#b6b398','#719d95',1)
  box(g,241,155,109,22,7,'#d7d2b2','#9fa28d','#77978b')
  for (const x of [250,276,309,335])box(g,x,149,5,4,37,'#f6e9c2','#e8ddba','#a6b19b')
  rect(g,256,127,76,3,'#7b9c94')
  poly(g,'#4c7e78',[236,117,285,96,359,102,380,109,343,115,291,105])
  poly(g,'#ddae77',[234,113,283,91,362,96,382,104,339,110,288,100])
  poly(g,'#f4dfac',[231,113,283,91,288,95,237,117])
  for(const [x,y,s] of [[55,176,.66],[95,171,.50],[174,169,.42],[483,172,.48],[542,173,.70],[601,174,.53]])tree(g,x,y,s,grove)
  g.save()
  for(let j=0;j<17;j++){
    g.globalAlpha=.42*(1-j/17)
    const sy=Math.round((171-j*4.1)*.5)
    g.drawImage(g.canvas,0,sy,320,2,Math.sin(j*1.8)*3,181+j*2.8,W,2.5)
  }
  g.restore()
  for(let k=0;k<6;k++) {
    rect(g,245+k%2*6,185+k*5,96-k*8,2,k%2?'#75aa97':'#83b5a0')
    rect(g,350+k%3*4,184+k*4,83-k*8,2,'#7aaa95')
  }
  shore(g,[0,321,35,333,70,353,82,369,137,384,161,400,0,400],'#858765','#b0bb7d')
  shore(g,[640,288,617,311,617,329,598,350,566,365,528,385,509,400,640,400],'#8f916c','#a8b97c')
  for(const [x,y,s] of [[12,339,.72],[32,358,.8],[64,377,1],[606,354,.8],[631,329,.60],[582,378,.91]])leafClump(g,x,y,s,cool)
  for(const [x,y] of [[13,327],[26,341],[610,333],[620,328],[587,367]]){stroke(g,'#5c8364',3,[x,y,x-2,y-17]);rect(g,x-4,y-25,4,10,'#9c754c')}
  tree(g,-12,268,1.35,cool,6)
}
function bellTower(g,x,y,s) {
  local(g,x,y,s,()=>{
    shelf(g,-2,0,57,15,7,'#d7c296','#ac9e7c','#998b6e')
    const red='#bb513f',light='#e88d65',dark='#884a3c',ivory='#f7e2af'
    box(g,-32,0,9,5,142,light,red,dark)
    box(g,24,0,9,5,142,light,red,dark)
    box(g,-27,-3,4,3,129,'#f3ddae',ivory,'#bcb998')
    box(g,21,-3,4,3,129,'#f3ddae',ivory,'#bcb998')
    box(g,-32,-134,65,6,7,'#e99366',red,dark)
    stroke(g,red,5,[-24,-111,0,-133,23,-111])
    stroke(g,red,4,[0,-130,0,-72,-22,-56,0,-39,23,-56,0,-72])
    stroke(g,light,3,[-22,-92,22,-92]);stroke(g,red,3,[-21,-75,21,-75])
    const bells=[[-16,-107,1],[0,-119,.76],[15,-107,1],[-17,-89,.94],[0,-92,.80],[17,-89,.94],[-12,-74,.75],[12,-74,.75],[-4,-66,.62],[5,-66,.62],[0,-50,.76],[0,-33,.60]]
    for(const [bx,by,size] of bells)local(g,bx,by,size,()=>{
      rect(g,-1,-7,2,4,'#775641')
      poly(g,'#383f40',[-7,2,-5,0,-4,-4,-2,-6,2,-6,5,-3,5,-1,7,2,7,4,-7,4])
      rect(g,-5,3,11,2,'#ab905d');rect(g,-1,5,2,2,'#645845')
    })
  })
}
function bell(g) {
  sky(g,5,'#a9d1cb','#f2e5c0','#a6b696',155)
  grass(g,164,'#96b582','#acc18d','#bad096',72)
  hedges(g,162,22,blueTree)
  classroom(g,1,171,141,45,24,'#d7be9b','#b59e88','#6f8f88',2)
  classroom(g,108,173,125,36,12,'#e3cfaa','#b6a28d','#75978b',1)
  tree(g,76,184,.62,grove);tree(g,567,178,.70,pine);tree(g,623,183,.79,grove)
  poly(g,'#c9b999',[0,362,72,334,234,260,309,219,354,215,293,254,152,335,55,400,0,400])
  poly(g,'#e3cda8',[0,359,84,326,247,250,308,219,332,218,252,263,70,364,23,400,0,400])
  poly(g,'#779e77',[332,210,401,198,482,178,512,179,444,200,372,218])
  bellTower(g,366,213,1.10)
  bench(g,210,199,.76);lamp(g,494,202,.71)
  foreground(g,45,grove,'#efd79a')
}
function kite(g,x,y,s,a,b) {
  local(g,x,y,s,()=>{
    poly(g,a,[0,-12,13,0,0,20,-11,0]);poly(g,b,[0,-12,13,0,0,5]);poly(g,'#f4d79b',[-11,0,0,5,0,20])
    stroke(g,'#8d8e73',1.5,[0,17,3,24,-2,31,2,38]);rect(g,-1,26,5,3,b)
  })
}
function lawn(g) {
  sky(g,4,'#9dd7d7','#e7eabe','#a3ba90',159)
  grass(g,153,'#a5cc89','#91be81','#c1d991',65)
  hedges(g,159,12,blueTree)
  classroom(g,410,161,115,45,18,'#ded5af','#b1b091','#73958c',2)
  classroom(g,534,162,80,37,10,'#ddc9a5','#b0a68b','#6e938a',2)
  tree(g,83,175,.72,grove);tree(g,145,169,.55,pine);tree(g,595,169,.63,grove)
  poly(g,'#96c281',[0,200,640,162,640,177,0,227])
  poly(g,'#b5d486',[0,321,640,238,640,247,0,346])
  poly(g,'#a0c781',[95,400,640,284,640,301,240,400])
  poly(g,'#7faa74',[220,207,288,198,400,173,410,176,297,211,234,216])
  // Open steel frames on the management lawn.
  stroke(g,'#995e48',12,[209,207,201,177,250,102,278,158,247,209])
  stroke(g,'#d97851',8,[211,206,203,177,250,103,277,158,247,209])
  stroke(g,'#eea46e',3,[204,176,250,105,269,143])
  stroke(g,'#548b69',7,[283,193,303,145,327,168,314,198])
  stroke(g,'#82a767',3,[285,188,302,146,316,160])
  foreground(g,81,pine,'#e9d983')
}
function paving(g,edge,color,grout,vanish=338) {
  rect(g,0,edge,W,H-edge,color)
  for(const py of [edge+10,edge+27,edge+56,edge+99,edge+157,edge+232])rect(g,0,py,W,2,grout)
  for(let x=-900;x<1500;x+=162)stroke(g,grout,1.6,[vanish+(x-vanish)*.10,edge,x,418])
}
const jetPoints=[[-90,1,35],[-66,-10,53],[-30,-15,63],[28,-15,62],[64,-11,50],[89,1,36],[49,12,33],[-49,12,32]]
function onJet(dx,dy,height,u) {
  return [343+dx*(.37+.75*u),204+dy*(.43+.61*u)-height*4*u*(1-u)]
}
function fountain(g) {
  sky(g,7,'#9fcec9','#ebdfbb','#a6b899',163)
  paving(g,162,'#d6c5a0','#c6b996',311)
  hedges(g,164,22,blueTree)
  classroom(g,42,167,107,53,19,'#d1c7a8','#9f9d84','#71968f',2)
  classroom(g,148,169,128,42,23,'#ded3ae','#aaa68a','#77988b',2)
  classroom(g,489,171,106,48,16,'#ddd1ac','#b0a78d','#7b9e95',2)
  tree(g,18,187,.87,grove);tree(g,127,174,.53,grove);tree(g,530,179,.56,pine);tree(g,624,189,.89,gold)
  for(const x of [220,230,240]){rect(g,x,93,2,76,'#a0a691');poly(g,'#d0a373',[x+2,93,x+10,96,x+3,99])}
  const cx=343,cy=205
  shelf(g,cx,cy+2,118,31,8,'#a4ac96','#a3a18a','#919281')
  shelf(g,cx,cy-2,115,29,6,'#e0d6b3','#c6bea1','#aaac95')
  shelf(g,cx,cy-2,104,24,0,'#79b0aa','#8aa6a0','#8aa6a0')
  shelf(g,cx,cy-7,38,12,5,'#e4d7b5','#baae8f','#9da293')
  box(g,cx-11,cy-8,24,7,19,'#ded5b1','#c1ae90','#a19a85')
  disk(g,cx+2,cy-39,38,18,'#a28b72',12)
  poly(g,'#ceaf85',[cx-33,cy-45,cx-17,cy-52,cx+8,cy-54,cx+29,cy-48,cx+39,cy-42,cx+15,cy-40,cx-3,cy-39,cx-25,cy-35,cx-36,cy-37])
  poly(g,'#e5c499',[cx-29,cy-46,cx-16,cy-51,cx+6,cy-53,cx+23,cy-49,cx-5,cy-46])
  for (const [dx,dy,height] of jetPoints) {
    const arc=[]
    for(let k=0;k<=9;k++)arc.push(...onJet(dx,dy,height,k/9))
    stroke(g,'#add1c2',2.7,arc)
    stroke(g,'#dae6cc',1.4,arc.slice(4,14))
    const [endX,endY]=onJet(dx,dy,height,1)
    ripple(g,endX,endY,7,'#bfdbbf')
  }
  bench(g,102,205,.78);bench(g,540,202,.78)
  for(const [x,y,s] of [[18,355,.95],[55,379,.8],[600,383,.8],[632,362,.90]])leafClump(g,x,y,s,pine)
}
function plaza(g) {
  sky(g,9,'#abc8d3','#f0debe','#a7b9a3',160)
  paving(g,169,'#d7b89b','#c6a58e',285)
  hedges(g,159,11,blueTree)
  classroom(g,105,164,111,65,23,'#d6d7be','#a9b3a3','#679296',2)
  classroom(g,160,154,99,78,23,'#e7dfc0','#b6baa8','#79989a',3)
  box(g,221,172,210,39,74,'#f2e6c6','#d9d7bd','#a4b4a8')
  rect(g,233,113,183,34,'#456f7a')
  poly(g,'#83a9a6',[234,116,334,116,289,143,234,143])
  poly(g,'#6d989a',[346,115,382,115,341,144,308,144])
  for(let x=237;x<418;x+=14)rect(g,x,113,2,34,'#b9c1ae')
  rect(g,232,131,184,2,'#a5b6a8')
  rect(g,229,103,198,8,'#ebe1c1')
  box(g,381,181,76,17,31,'#e4dbc0','#698b89','#577879')
  for(let x=387;x<455;x+=16)rect(g,x,155,2,22,'#9fb6ac')
  box(g,372,154,95,17,6,'#eadebc','#b6ad99','#9ba398')
  for(const x of [383,450])rect(g,x,155,4,26,'#e4d8b7')
  for (let i=0;i<4;i++)rect(g,112-i*7,175+i*4,365+i*12,3,i%2?'#c6baa6':'#e3d5b5')
  // The public art reads as interlocking folded metal plates even in a thumbnail.
  shelf(g,457,217,37,9,4,'#e4d7b9','#bcaa92','#ac9f8b')
  poly(g,'#a55c51',[437,212,451,193,444,174,457,159,473,163,460,180,471,195,452,212])
  poly(g,'#d17e61',[437,211,448,193,441,176,456,156,466,158,455,175,464,194,447,211])
  poly(g,'#4f8884',[451,212,469,193,478,178,486,182,479,196,464,212])
  tree(g,39,187,.95,grove);tree(g,76,183,.68,pine);tree(g,584,182,.75,cool);tree(g,632,182,.85,pine)
  for(const x of [155,180,205]){box(g,x,207,17,8,6,'#a0b28b','#899c7c','#7e9479');leafClump(g,x+10,202,.40,cool)}
  bench(g,80,214,.76);lamp(g,517,210,.9)
  poly(g,'#baa68d',[0,363,0,394,52,400,101,400])
  leafClump(g,12,382,.75,cool);leafClump(g,628,358,.91,grove)
}
function lily(g,x,y,s,flower=false,petal='#e89996') {
  local(g,x,y,s,()=>{
    poly(g,'#468576',[-22,3,-20,-2,-10,-8,6,-10,17,-7,23,-3,23,2,11,8,-6,10,-18,7])
    poly(g,'#79a775',[-22,0,-17,-4,-9,-8,7,-9,17,-6,22,-2,22,1,12,5,3,6,-1,1,-5,7,-15,6])
    stroke(g,'#93b77e',1.6,[-12,-2,-2,-3,7,-5])
    if(flower) {
      stroke(g,'#4b8671',2.8,[1,1,1,-11,3,-20])
      poly(g,petal,[-9,-27,-6,-28,-1,-24,1,-34,4,-39,8,-33,9,-25,13,-29,17,-31,16,-24,12,-18,7,-16,0,-17,-5,-20])
      poly(g,'#f4c0b0',[-6,-29,-2,-28,4,-23,3,-31,6,-35,9,-29,8,-20,4,-18,0,-20])
      poly(g,'#f8d1b8',[3,-31,5,-37,7,-32,6,-28]);rect(g,3,-20,5,2,'#edba70')
    }
  })
}
function lotus(g) {
  sky(g,10,'#9fcac7','#e8ddbd','#9fb698',143)
  water(g,156,'#4f9692','#8dbba3','#a4c4a7',36)
  hedges(g,148,31,blueTree)
  classroom(g,367,149,108,31,16,'#d4c2a3','#a49f89','#749389',1)
  poly(g,'#b98268',[354,121,384,108,472,109,490,117,481,123])
  for(const [x,s] of [[17,.57],[64,.59],[119,.38],[213,.46],[330,.38],[497,.51],[563,.56],[619,.62]])tree(g,x,153,s,grove)
  poly(g,'#739674',[0,153,73,153,120,162,222,156,333,159,459,153,541,158,640,150,640,159,543,166,456,162,337,166,218,162,117,168,64,161,0,165])
  const rand=random(741)
  for(let i=0;i<36;i++){
    const x=rand()*680-20,y=166+rand()*63
    lily(g,x,y,.24+(y-166)*.005,i%8===0)
  }
  for(const [x,y,s,f] of [[16,242,.64,1],[64,254,.71,0],[589,237,.60,1],[624,267,.79,0],[34,296,.96,1],[78,324,.90,0],[600,299,.98,1],[568,339,1.06,1],[626,348,1.18,0],[15,371,1.35,0],[61,379,1.13,1],[101,359,.79,0],[517,376,1.30,0],[608,394,1.45,1],[225,393,.83,0]])lily(g,x,y,s,f)
  lily(g,78,331,1.40,true,'#db8390')
  lily(g,550,333,1.44,true,'#dc8991')
  lily(g,562,350,1.12)
  for(const [x,y,s] of [[-4,357,1.30],[27,389,1],[625,370,1.14]])leafClump(g,x,y,s,cool)
}
function tower(g) {
  sky(g,6,'#a8cbd7','#ece0c1','#a4b5a0',165)
  grass(g,164,'#a3b88a','#93ad83','#b8c698',318)
  hedges(g,170,32,blueTree)
  classroom(g,29,173,117,43,17,'#dfc7ad','#b5a394','#78928a',2)
  classroom(g,508,174,113,54,21,'#d6c5a7','#a5a592','#71988e',2)
  poly(g,'#d7c39d',[0,375,118,330,235,266,305,216,339,207,346,211,314,225,252,278,160,342,70,400,0,400])
  poly(g,'#c9b694',[0,387,109,342,239,271,305,223,304,229,243,281,125,350,15,400,0,400])
  local(g,381,217,.75,()=>{
    poly(g,'#88a281',[-49,1,-17,-10,70,-24,98,-21,22,3,-29,7])
    box(g,-51,0,92,25,23,'#f0e0b9','#dfd1b2','#b7b49d')
    for(let x=-42;x<38;x+=17)rect(g,x,-17,8,12,'#81948c')
    box(g,-25,-22,39,20,130,'#e3c6a4','#d9ae91','#b99786')
    for(let y=-143;y<-31;y+=17) {
      rect(g,-11,y,6,8,'#877d74');rect(g,-10,y+2,3,5,'#aaac93')
      rect(g,18,y-3,4,7,'#9d897c')
    }
    box(g,-29,-146,47,22,6,'#ead3ae','#c29880','#a68c7d')
    box(g,-28,-152,45,21,24,'#efd4ae','#d2ad92','#b19685')
    for(let x=-23;x<13;x+=8){rect(g,x,-172,4,13,'#857d76');rect(g,x,-172,4,2,'#bba48b')}
    box(g,-31,-174,51,23,5,'#e5c8a8','#b7917f','#9d8579')
    poly(g,'#9c8d86',[-32,-179,-9,-207,1,-209,18,-180])
    poly(g,'#7c7c7e',[1,-209,38,-187,20,-179])
    stroke(g,'#c6aea0',2,[-30,-179,-9,-205])
  })
  tree(g,213,187,.65,grove);tree(g,55,201,.83,pine);tree(g,563,187,.73,grove)
  lamp(g,126,239,1);lamp(g,489,207,.74)
  foreground(g,61,grove,'#efcc8d')
}
function palm(g,x,y,s,leaves=cool,lean=6) {
  local(g,x,y,s,()=>{
    poly(g,'#927954',[-7,0,-6,-30,-1,-65,lean-2,-102,lean+4,-103,5,-64,1,-30,3,0])
    stroke(g,'#b39969',3,[-5,-2,-3,-34,2,-65,lean+1,-99])
    for(let k=0;k<6;k++)rect(g,-5+k*1.2,-10-k*13,7,2,'#796d52')
    const cx=lean,cy=-100
    const fronds=[[-47,15,-34,-12,-17,-15],[-39,-18,-24,-26,-11,-23],[-16,-34,-8,-32,-2,-20],[37,-25,24,-29,10,-21],[51,8,34,-15,15,-17],[35,28,22,-1,9,-7],[-29,26,-20,0,-7,-9]]
    for(let j=0;j<fronds.length;j++) {
      const [ex,ey,mx,my,ax,ay]=fronds[j],dir=Math.sign(ex)
      const pts=[cx,cy,cx+ax,cy+ay,cx+mx,cy+my,cx+ex,cy+ey,cx+mx,cy+my+8,cx+mx-dir*3,cy+my+12,cx+mx-dir*6,cy+my+8,cx+ax,cy+ay+8,cx+ax-dir*4,cy+ay+13,cx+ax-dir*7,cy+ay+7]
      poly(g,leaves[j%3===0?0:j%3===1?1:3],pts)
    }
    rect(g,cx-3,cy-5,5,6,'#a08250')
  })
}
function garden(g) {
  sky(g,11,'#99ccbe','#e4dfb1','#93b394',153)
  water(g,150,'#77ad90','#a0c3a4','#b4d1ac',96)
  hedges(g,153,9,blueTree)
  classroom(g,364,155,63,62,17,'#d6bda2','#a59f86','#7b9c8d',3)
  classroom(g,444,160,39,84,16,'#d8ccaa','#a5a997','#8aa196',4)
  shore(g,[0,147,193,153,238,163,268,182,230,202,172,218,126,242,88,272,62,308,49,351,0,377],'#8e9a6c','#a4b979')
  shore(g,[640,148,433,154,391,168,385,183,427,202,510,223,547,252,579,285,588,317,556,350,498,377,470,400,640,400],'#899770','#a6ba77')
  poly(g,'#d4c696',[0,268,43,246,107,221,165,196,213,177,198,175,132,194,72,214,16,231,0,238])
  poly(g,'#cfbf93',[640,248,594,229,545,210,479,187,428,177,428,182,508,211,558,230,610,257,640,275])
  for(const [x,y,s,l] of [[65,166,.54,2],[159,168,.61,8],[494,166,.58,-7],[550,171,.71,5]])palm(g,x,y,s,grove,l)
  // A low timber footbridge spans the winding stream.
  const bridge=[199,185,222,182,248,176,281,171,318,170,351,173,377,179,405,183,424,183]
  box(g,196,192,26,7,7,'#d0bf94','#a69c7c','#868c74')
  box(g,399,191,26,7,7,'#d0bf94','#a69c7c','#868c74')
  stroke(g,'#766e51',10,bridge);stroke(g,'#c6a075',6,bridge)
  for(const [x,y] of [[205,184],[231,180],[259,174],[289,171],[318,170],[348,173],[378,180],[410,184]])rect(g,x,y-15,3,15,'#906f51')
  const rail=bridge.map((v,i)=>i%2?v-15:v)
  stroke(g,'#ad835b',3,rail);stroke(g,'#e0bd82',1.4,rail)
  palm(g,61,231,.99,cool,8);palm(g,9,253,1.17,grove,-2);palm(g,580,220,.94,grove,-11);palm(g,631,229,1.03,cool,-9)
  const nearBank=[0,275,51,277,106,285,161,292,211,292,262,285,311,275,364,270,418,274,467,285,521,298,572,304,640,308,640,400,0,400]
  poly(g,'#799e80',nearBank.map((v,i)=>i%2===1&&v<400?v-4:v))
  poly(g,'#a5b97d',nearBank)
  stroke(g,'#bec58a',2,nearBank.slice(0,-4))
  poly(g,'#c6b68d',[0,342,70,338,139,328,210,315,276,304,335,300,393,302,445,309,504,321,575,331,640,334,640,354,573,351,500,341,438,328,388,321,339,319,280,324,215,335,143,348,73,358,0,363])
  poly(g,'#d8c89e',[0,340,70,336,139,326,210,313,276,302,335,298,393,300,445,307,504,319,575,329,640,332,640,346,574,345,502,335,441,322,390,315,339,313,280,318,215,329,142,342,73,352,0,357])
  for(const [x,y] of [[56,348],[134,341],[240,319],[369,313],[478,326],[558,336]])rect(g,x,y,4,1.8,'#bba981')
  for(const [x,y,s] of [[145,298,.32],[438,289,.37],[515,305,.30],[91,386,.55],[564,385,.70]])leafClump(g,x,y,s,grove)
  for(const [x,y,s] of [[38,229,.57],[84,216,.48],[522,221,.51],[575,245,.71],[603,279,.88],[14,320,.7],[517,391,.84],[622,340,.88]])leafClump(g,x,y,s,pine)
  for(const [x,y,s] of [[16,351,.91],[560,368,1],[581,351,.8]])bloom(g,x,y,s,'#e8af81')
}
function capsule(g) {
  sky(g,14,'#c5c8b5','#f1d7ac','#adb38c',153)
  grass(g,151,'#acb285','#99a67f','#c0c090',47)
  classroom(g,364,152,177,57,34,'#dcd6b7','#b5b59e','#8aa49a',2)
  hedges(g,156,45,blueTree)
  // A shaded memorial court wraps around the old campus tree.
  poly(g,'#bec0a3',[0,223,43,210,113,196,196,184,295,180,423,184,510,198,524,216,504,224,438,229,325,219,238,219,141,236,65,248,0,267])
  poly(g,'#dbcfad',[0,212,56,198,141,179,245,169,350,171,440,179,511,192,525,203,510,212,456,222,409,219,472,208,481,200,429,191,345,182,253,183,164,192,85,211,0,238])
  poly(g,'#d1c4a4',[0,263,49,247,116,231,175,221,230,213,285,211,285,218,211,226,119,245,50,266,0,285])
  for(const [x,y,s] of [[-6,210,1.23],[36,193,.87],[583,182,.74],[628,178,.94]])tree(g,x,y,s,grove)
  local(g,157,211,1,()=>{
    poly(g,'#687963',[-22,-1,-3,-12,59,-31,86,-32,57,-19,19,-5])
    poly(g,'#75634d',[-11,0,-12,-32,-6,-73,-25,-94,-48,-114,-42,-119,-9,-98,0,-89,9,-119,23,-134,27,-128,16,-108,12,-85,32,-101,49,-107,52,-103,30,-91,9,-65,1,-31,4,-6,14,-1])
    stroke(g,'#a38a61',4,[-7,-1,-7,-37,-3,-58,1,-70])
    crown(g,-51,-113,44,34,grove);crown(g,-12,-125,56,40,pine)
    crown(g,24,-132,45,37,grove);crown(g,64,-113,37,32,pine);crown(g,-39,-96,33,27,pine)
    crown(g,-11,-111,39,27,grove)
  })
  for(let i=0;i<8;i++) {
    const x=511+i*9,y=169+(i%3)*4
    stroke(g,'#8c9b6d',3,[x,y,x-2,y-32,x+3,y-59])
    poly(g,'#72a279',[x,y-28,x-14,y-37,x-19,y-36,x-12,y-31])
    poly(g,'#8bac7a',[x,y-42,x+11,y-49,x+18,y-49,x+8,y-44])
  }
  shelf(g,356,213,62,16,7,'#c5b99a','#a69b84','#948f7c')
  shelf(g,356,208,56,13,5,'#e0ceb0','#b3a68d','#a09980')
  poly(g,'#7c8577',[322,202,338,186,386,187,395,201,379,208,335,209])
  poly(g,'#aa9f80',[322,200,339,182,383,183,390,198,375,204,335,205])
  poly(g,'#c6aa75',[333,197,342,186,379,186,383,196,370,201,342,201])
  poly(g,'#d1b782',[333,195,342,184,379,185,382,188,344,188,337,197])
  stroke(g,'#8c795a',2,[347,188,355,188,353,191,348,195,356,195])
  for (const [mx,my] of [[340,194],[345,187],[377,188],[374,196]])rect(g,mx,my,2,2,'#917a58')
  box(g,405,208,11,4,15,'#b9b393','#8d977e','#75846e')
  poly(g,'#bba170',[404,196,409,190,419,191,418,196])
  for(const [x,y,s] of [[304,222,.52],[395,220,.45],[403,212,.38]])leafClump(g,x,y,s,grove)
  bench(g,432,194,.79);bench(g,73,224,.73)
  foreground(g,105,spring,'#e2bb87')
}
function graduate(g,x,y,s,index) {
  local(g,x,y,s,()=>{
    const sash=['#c7a362','#d78b73','#91b4a2'][index%3]
    rect(g,-5,-2,3,5,'#48515a');rect(g,2,-2,3,5,'#48515a')
    poly(g,'#515c68',[-6,-12,-3,-14,4,-14,7,-11,9,-3,5,-3,5,0,-5,0,-5,-4,-8,-3])
    poly(g,sash,[-3,-14,0,-10,3,-14,4,-13,1,-8,-1,-8,-4,-12])
    rect(g,-3,-20,7,6,index%3===0?'#c99170':'#deb393')
    poly(g,'#454c5a',[-8,-21,0,-24,8,-21,0,-18])
    rect(g,5,-20,2,5,'#d9af69')
  })
}
function finale(g) {
  sky(g,3,'#d3aeb0','#f3cf9e','#b4a68d',153)
  grass(g,160,'#afb58c','#9eab87','#c0c298',117)
  hedges(g,159,83,blueTree)
  classroom(g,81,174,146,58,24,'#dbc5a8','#b5a492','#84928e',2)
  classroom(g,398,174,151,59,22,'#ddc8a8','#b4a18f','#82918d',2)
  box(g,222,179,157,30,62,'#f0d7b1','#d5b399','#af9887')
  rect(g,237,124,132,22,'#718780')
  for(let x=241;x<365;x+=12)rect(g,x,124,2,22,'#d5c1a0')
  rect(g,252,151,98,27,'#71877f')
  for(const x of [229,252,347,370])box(g,x,180,6,3,39,'#f5d9b6','#e8c8a7','#c1a68d')
  poly(g,'#a46b63',[209,126,289,98,393,111,406,120,388,125,287,107,221,131])
  poly(g,'#d99775',[208,123,290,92,391,105,405,117,386,122,290,103,219,129])
  stroke(g,'#f2ce9e',3,[210,124,289,94,389,108])
  for(let i=0;i<5;i++)rect(g,186-i*8,181+i*5,217+i*16,5,i%2?'#b7a38e':'#e0c4a3')
  poly(g,'#d9bd9b',[58,400,127,349,211,281,271,220,323,204,374,216,422,269,527,348,640,400])
  poly(g,'#c6ac91',[57,400,128,348,214,280,270,220,279,218,219,282,134,353,75,400])
  for(const [i,x] of [234,253,273,344,362,385].entries())graduate(g,x,187,.88,i)
  for(const [i,x] of [246,267,352,375].entries())graduate(g,x,201,.96,i+2)
  tree(g,75,190,.84,grove);tree(g,21,208,1.12,pine)
  tree(g,537,182,.71,spring);tree(g,614,204,1.02,grove)
  lamp(g,164,211,.80);lamp(g,474,210,.80)
  const banner=[48,64,128,84,216,93,306,97,397,91,497,76,598,52]
  stroke(g,'#797b67',2,banner)
  const flags=['#db8d74','#e4bf7e','#84a697','#ba8a85']
  for(let i=0;i<13;i++){
    const x=72+i*41, y=97-Math.pow((x-306)/260,2)*39
    poly(g,flags[i%4],[x,y-1,x+15,y+(x<310?2:-3),x+8,y+11])
  }
  foreground(g,107,grove,'#e3aa8b')
}
const painters={lake,bell,lawn,fountain,plaza,lotus,tower,garden,capsule,finale}
function breeze(g,site,t) {
  if(site==='lake'||site==='lotus'||site==='garden'){
    g.globalAlpha=.45
    const tone=site==='lake'?'#d7dfb8':site==='garden'?'#d8dfac':'#c1d6aa'
    for(let i=0;i<11;i++){
      const x=82+(i*107)%487,y=193+(i*31)%164
      const r=3+4*(.5+.5*Math.sin(t*1.5+i*1.82))
      ripple(g,x+Math.sin(t*.57+i)*2,y,r,tone)
    }
    g.globalAlpha=1
  }else if(site==='lawn'){
    const d=Math.sin(t*.72)*3
    stroke(g,'#b4b99b',1,[420,153,464,97,478+d,63])
    kite(g,478+d,55+Math.cos(t*.76)*2.1,.91,'#d67f68','#bc6761')
    kite(g,407+Math.sin(t*.53)*2,75+Math.cos(t*.67)*2,.54,'#78a69a','#65958e')
  }else if(site==='fountain'){
    g.globalAlpha=.8
    for(let i=0;i<jetPoints.length;i++) {
      const [dx,dy,height]=jetPoints[i],a=(t*.54+i*.19)%1
      const [x,y]=onJet(dx,dy,height,a)
      rect(g,x,y,2.5,3,'#e2e7c8')
    }
    g.globalAlpha=1
  }else if(site==='capsule'||site==='finale'){
    const color=site==='finale'?'#dfad83':'#d8c595'
    for(let i=0;i<5;i++){
      const a=(t*.12+i*.24)%1,x=(i%2?492:42)+i*10+Math.sin(a*4+i)*7
      rect(g,x,136+a*94,3,2,color)
    }
  }
}
export function drawScenery(ctx,siteId,t=0) {
  const site=Object.hasOwn(painters,siteId)?siteId:'lake'
  let sheet=cache.get(site)
  if(!sheet) {
    sheet=document.createElement('canvas')
    sheet.width=W/2
    sheet.height=H/2
    const g=sheet.getContext('2d',{alpha:false})
    g.scale(.5,.5)
    painters[site](g)
    cache.set(site,sheet)
  }
  ctx.save()
  ctx.globalAlpha=1
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(sheet,0,0,W,H)
  breeze(ctx,site,Number.isFinite(t)?t:0)
  ctx.restore()
}
