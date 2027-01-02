// Оригинальная SVG-графика стенда. Наконечник привязан к центру гнезда.
// Провод везде остаётся своего цвета. Потенциал рисуется отдельной обводкой.
const labArt=(()=>{
 const P=labParts,esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const num=(n,u='')=>Number.isFinite(n)?Number(n.toFixed(Math.abs(n)<.1?4:2))+' '+u:'—'
 const defs=`<defs>
 <linearGradient id="lbShell" x2="0" y2="1"><stop stop-color="#40516a"/><stop offset=".12" stop-color="#29394e"/><stop offset=".92" stop-color="#162334"/><stop offset="1" stop-color="#0b1625"/></linearGradient>
 <linearGradient id="lbTin" x2=".45" y2="1"><stop stop-color="white"/><stop offset=".45" stop-color="#9aaaba"/><stop offset=".6" stop-color="#e1ebff"/><stop offset="1" stop-color="#6b7986"/></linearGradient>
 <radialGradient id="lbGold"><stop stop-color="#fff2b3"/><stop offset=".52" stop-color="#d3a04d"/><stop offset=".75" stop-color="#73411e"/><stop offset="1" stop-color="#ffd88f"/></radialGradient>
 <radialGradient id="lbGlow"><stop stop-color="#fff09c"/><stop offset="1" stop-color="#ff9e14" stop-opacity="0"/></radialGradient></defs>`
 const rect=(x,y,w,h,fill='url(#lbShell)',r=4,stroke='#0a1221')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`
 const path=(d,c='#99afc6',w=3,extra='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
 const txt=(x,y,t,size=13,c='#ecf3ff')=>`<text x="${x}" y="${y}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="600" text-anchor="middle" fill="${c}">${esc(t)}</text>`
 const disc=(x,y,r,f,c='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${c}"/>`
 const tin='url(#lbTin)',gold='url(#lbGold)',goldText='#ffce6e'
 const fuseColors=['#393938','#737d85','#9676d9','#f79932','#b58051','#db4656','#357cd2','#e2bc3e','#cfd7d7','#40a275','#f79431','#bc474a','#50bade','#e4bd31','#8051aa']
 function icon(p,s={},a={},read=''){
  const k=p.type,d=P.data[k],q=p.nom,n=d.kind,lamp=Math.sqrt(Math.min(1,a.watts/(q||1)))||0
  const shell=rect(-42,-28,84,56)
  switch(n){
   case 'source':return rect(-42,-23,84,48,'#141f2b')+rect(-39,-27,78,11,'#53637a')+rect(-36,-32,16,10,tin)+rect(20,-32,16,10,'#da4754')+rect(-35,-10,70,29,'#25394b')+txt(-25,7,'−')+txt(25,8,'+',16,'#ff6369')+txt(0,8,q,13,goldText)
   case 'fuse':case 'block':return rect(-24,1,14,29,tin)+rect(10,1,14,29,tin)+rect(-36,-28,72,45,fuseColors[P.amps.indexOf(q)]||'#347fb0')+rect(-30,-24,60,15,'#101826')+path(p.tripped||p.fault==='blown'&&!p.hidden?'M-17 9h9M17 9h-9':'M-17 9h8l5-9h8l5 9h8','#f5e6c0')+txt(0,-12,q+' A',12)
   case 'relay':{
    if(p.symbol)return path('M-48 -20h21L15 '+(s.closed?-20:-4)+'M20 -20h28M-48 19h25m46 0h25')+rect(-23,10,46,18,'none',1,'#b9cbde')+txt(0,23,'Ω')+(d.pins.length===5?path('M22 0h26')+txt(31,-5,d.pins[4],10):'')
    return shell+rect(-36,-23,72,46,'#14202e')+d.pins.map((v,i)=>{const [x,y]=[[-22,-12],[-22,12],[22,12],[22,-12],[0,0]][i];return rect(x-7,y-3,14,6,tin,1)}).join('')+disc(0,15,4,s.closed?'#43ebb5':'#4c6072')
   }
   case 'switch':{
    const on=k==='thermo'?p.level>=q:k==='pushNC'?!p.on:p.on
    return shell+rect(-34,-19,68,38,'#080f19',15)+rect(-30,-14,60,28,on?'#148467':'#41526b',14)+disc(on?15:-15,0,12,tin)+txt(on?-12:12,5,on?'I':'O',14)
   }
   case 'bulb':case 'diode':
    if(n==='diode'&&k!=='led')return path('M-42 0h84',tin,6)+rect(-25,-13,50,26,'#101624')+rect(11,-13,8,26,tin)
    return `<g opacity="${lamp}">${disc(0,-5,74,'url(#lbGlow)')}</g>`+disc(0,-6,24,'rgb('+[82+173*lamp,100+131*lamp,122+24*lamp].map(Math.round).join(',')+')','#c7d6e4')+path('M-5 17l-6-27 6 5 4-5 5 5 6-5-5 27',lamp>.1?'#fff':'#c2ccd7',2)+rect(-13,12,26,16,tin)+path('M-12 18h24m-24 5h24','#687182',2)
   case 'motor':
    return disc(0,0,33,'#111b2a','#687f98')+`<g transform="rotate(${s.angle||0})">`+Array.from({length:6},(_,i)=>`<path transform="rotate(${i*60})" fill="#99b2ce" d="M1 1Q-22 -18 -5 -29Q13 -32 1 1"/>`).join('')+'</g>'+disc(0,0,9,tin)
   case 'resistor':return path('M-44 0H44',tin,6)+rect(-32,-12,64,24,'#dcbd80',8)+[-23,-12,1,20].map((x,i)=>rect(x,-12,5,24,['#983a28','#171d24','#c46139','#b38e38'][i],0,'none')).join('')+txt(0,29,q+' Ω',11)
   case 'sensor':return rect(-35,-13,48,26)+rect(-39,-19,11,38)+rect(9,-17,14,34,gold)+rect(23,-11,20,22,tin)+path('M-27 -5h28m-28 9h28','#58728a',4)+txt(0,32,q+' '+d.unit,12)
   case 'meter':return shell+rect(-37,-19,74,38,'#071e26')+txt(0,5,read||d.label.slice(0,10),12,'#74edbc')
   case 'earth':return path('M0 0v18m-24 0h48m-38 8h28m-21 8h14')
   case 'node':return ''
   case 'plug':case 'ecu':case 'junction':{
    const h=Math.max(48,Math.ceil(P.pins(p).length/2)*17+8)
    return rect(-33,-h/2,66,h)+rect(-13,-h/2-5,26,11,tin)+P.pins(p).map((v,i)=>disc(-15+i%2*30,Math.floor(i/2)*17-h/2+13,6,k==='mate'?gold:'#060e18','#b79e74')).join('')+(p.mate?txt(0,h/2+13,'Соединён',11,'#5ef7b5'):'')
   }
   case 'note':return txt(0,5,p.label||d.label,18,goldText)
   case 'pulse':return shell+path('M-33 8h11V-9H0V8H20V-9h13','#4cf4c5')
   default:return shell+txt(0,6,k.toUpperCase(),15,goldText)
  }
 }
 function part(p,res,view,picked,first,contacts){
  const d=P.data[p.type],s=res.state[p.id]||{},a=res.result[p.id]||{watts:0,I:0},[w,h]=P.size(p),n=P.pins(p),vertical=p.turn%2
  let read=''
  if(d.kind==='meter'){
   const u=P.pin(p,0),v=P.pin(p,1),diff=res.dv(u,v)
   read=p.type==='ohm'?Math.abs(diff)>.05?'LIVE':Number.isFinite(res.ohms(u,v))?num(res.ohms(u,v),'Ω'):'OL':p.type==='volt'?num(diff,'V'):p.type==='hz'?num(s.hz,'Hz'):p.type==='logic'?diff==null?'—':diff>2.5?'HI':'LO':num(a.I,'A')
  }
  const rot=p.turn*90,glow=view.heat&&s.heat>40
  let body=d.kind==='node'?'':rect(-w/2+8,-h/2,w-16,h,'url(#lbShell)',12,picked?'#b490ff':glow?'#ff8f39':'#58718c')
  if(d.kind!=='node'&&d.kind!=='note'){
   const name=p.label||d.label
   body+=txt(0,-h/2+16,name,Math.min(12,195/name.length))+txt(0,h/2-6,p.locked?'ЗАКРЕПЛЕНО':view.power?num(a.watts,'Вт'):p.type==='fuse'||d.kind==='source'||d.kind==='relay'?num(p.nom,d.unit):p.id.toUpperCase(),10,'#94b0c9')
  }
  if(vertical&&n.length===2){
   body=rect(-54,-70,108,140,'url(#lbShell)',12,picked?'#b490ff':glow?'#ff8f39':'#58718c')+txt(0,-40,p.label||d.label,11)+txt(0,49,view.power?num(a.watts,'Вт'):p.id.toUpperCase(),11,'#abc6de')
  }
  body+=icon(p,s,a,read)
  const ports=n.map((_,i)=>{
   const [x,y]=P.point(p,i),key=P.pin(p,i),dx=x-p.x,dy=y-p.y
   const label=P.label(p,i),selected=key===first,voltage=res.V[key]
   const tx=dx===0?0:dx>0?-23:23
   return `<g transform="translate(${dx} ${dy})" data-port="${key}">
   ${disc(0,0,14,selected?'#00f3c9':'#0b1827',contacts[key]||'#698aaa')}${disc(0,0,10,gold)}${disc(0,0,5,contacts[key]||'#131e2b')}
   ${view.pins&&label!=='●'?txt(vertical?0:tx,vertical?(dy>0?-16:24):4,label,11):''}
   ${view.volt?txt(vertical?42:0,-17,num(voltage,'В'),12,goldText):''}
   ${disc(0,0,16,'transparent')}</g>`
  }).join('')
  return `<g data-item="${p.id}" transform="translate(${p.x} ${p.y})"><g transform="rotate(${vertical&&n.length===2?0:rot})">${body}</g>${ports}</g>`
 }
 // Границы с зазором 10 единиц. Учитываем высоту колодки и поворот.
 const layouts=new WeakMap(),routes=new WeakMap()
 function layout(map){
  if(!layouts.has(map)){
   const parts=[...map.values()]
   const boxes=parts.map(p=>{
    let [w,h]=P.size(p)
    if(p.turn%2)[w,h]=[h,w]
    const gap=P.pins(p).length===1?0:10
    return {x:p.x-w/2-gap,u:p.x+w/2+gap,y:p.y-h/2-gap,v:p.y+h/2+gap,id:p.id,turn:p.turn,n:P.pins(p).length}
   })
   layouts.set(map,{boxes,key:JSON.stringify(boxes)})
  }
  return layouts.get(map)
 }
 // Оставляем обычный короткий маршрут, пока он свободен. При пересечении
 // ищем ближайший свободный коридор вокруг корпусов, без перебора пикселей.
 function bypass(pts,boxes){
  function free([x,y],[u,v]){
   return !boxes.some(b=>Math.max(x,u)>b.x&&Math.min(x,u)<b.u&&Math.max(y,v)>b.y&&Math.min(y,v)<b.v)
  }
  if(pts.every((q,i)=>!i||free(pts[i-1],q)))return pts
  const a=pts[0],z=pts.at(-1)
  let path=pts,best=Infinity
  for(let axis=0;axis<=1;axis++){
   const lines=new Set([a[axis],z[axis]])
   for(const b of boxes){lines.add(axis?b.y:b.x);lines.add(axis?b.v:b.u)}
   for(const t of lines){
    const len=Math.abs(a[axis]-t)+Math.abs(z[axis]-t)+Math.abs(a[1-axis]-z[1-axis])
    if(len>=best)continue
    const c=a.slice(),d=z.slice();c[axis]=d[axis]=t
    if(free(a,c)&&free(c,d)&&free(d,z)){best=len;path=[a,c,d,z]}
   }
  }
  return path
 }
 // Ортогональный отвод от каждой клеммы. Ручные вершины остаются в координатах листа.
 function route(w,map){
  const geo=layout(map),prev=routes.get(w)
  if(!w.via.length&&prev?.key===geo.key&&prev.a===w.a&&prev.b===w.b)return prev.path
  const ends=[w.a,w.b].map(v=>{
   const [id,i]=v.split('.'),p=map.get(id),[x,y]=P.point(p,+i)
   return {x,y,dx:p.turn%2?0:Math.sign(x-p.x),dy:p.turn%2?Math.sign(y-p.y):0}
  })
  const [a,b]=ends,points=[[a.x,a.y]],end=[b.x,b.y]
  let x=a.x,y=a.y
  function corner(u,v){
   if(u!==x&&v!==y)points.push([u,y])
   points.push([u,v]);x=u;y=v
  }
  if(w.via.length){
   for(const [u,v] of w.via)corner(u,v)
   corner(...end)
  }else{
   corner(x+24*a.dx,y+24*a.dy)
   const u=b.x+24*b.dx,v=b.y+24*b.dy
   if(a.dx&&b.dx){
    const mid=(u+x)/2
    if((mid-x)*a.dx<0||(mid-u)*b.dx<0){
     const detour=Math.min(y,v)-105;corner(x,detour);corner(u,detour)
    }else corner(mid,v)
   }else if(a.dy&&b.dy){const mid=(v+y)/2;corner(x,mid);corner(u,mid)}
   else if(a.dy)corner(x,v)
   corner(u,v)
   const boxes=geo.boxes.filter(r=>!([a,b].some(q=>!q.dx&&!q.dy&&q.x>r.x&&q.x<r.u&&q.y>r.y&&q.y<r.v)))
   points.splice(1,points.length-1,...bypass(points.slice(1),boxes))
   points.push(end)
  }
  const path=points.filter(([x,y],i)=>!i||points[i-1][0]!==x||points[i-1][1]!==y)
  if(!w.via.length)routes.set(w,{key:geo.key,a:w.a,b:w.b,path})
  return path
 }
 function wire(w,map,res,view,picked,phase){
  const pts=route(w,map),d='M'+pts.join('L'),e=res.links[w.id],I=e?.I||0,volts=res.V[w.a]
  const [x,y]=pts[Math.floor(pts.length/2)]
  const halo=picked?'#b58aff':view.heat&&res.state[w.id]?.heat>40?'#ff8022':view.potential?volts==null?'#93a2b3':Math.abs(volts)<.2?'#3784ff':w.signal?'#23df8c':volts>9?'#ff4a59':'#ffe24f':'#071322'
  let layer=path(d,halo,11)+path(d,view.colors?w.color:'#9caec2',6)
  if(w.stripe&&view.colors)layer+=path(d,w.stripe,2,'stroke-dasharray="9 7"')
  if(I&&view.flow){
   const i=Math.abs(I)*(view.sensitive?100:1),level=[.01,.1,1,5,20,Infinity].findIndex(l=>i<l)
   const speed=[10,22,42,72,115,165][level],pitch=58-level*7
   layer+=path(d,'#f5ffff',3,`data-flow="${-Math.sign(I)*speed}" data-pitch="${pitch}" stroke-dasharray="4 ${pitch-4}" stroke-dashoffset="${-Math.sign(I)*phase*speed%pitch}"`)
  }
  const text=[w.label,view.amps&&num(I,'A'),view.drop&&num(res.dv(w.a,w.b),'В')].filter(Boolean).join(' · ')
  if(text){
   const pieces=pts.slice(1).map(([u,v],i)=>{const [a,b]=pts[i];return {x:(a+u)*.5,y:(b+v)*.5,d:Math.abs(a-u)+Math.abs(b-v)}})
   const mid=pieces.sort((a,b)=>b.d-a.d)[0]||{x,y}
   layer+=rect(mid.x-5-text.length*4,mid.y-28,10+text.length*8,21,'#101f34')+txt(mid.x,mid.y-13,text,12)
  }
  layer+=path(d,'transparent',24)
  if(picked)layer+=w.via.map(([x,y],i)=>`<g data-bend="${i}">${disc(x,y,9,'#ac81fc','#fff')}</g>`).join('')
  return `<g data-item="${w.id}">${layer}</g>`
 }
 return {esc,defs,num,icon,part,wire,route,fuseColors}
})()
