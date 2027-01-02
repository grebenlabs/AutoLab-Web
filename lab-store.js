// Отдельная версия схемы данных и пространство хранения. Импорт не выполняет
// пользовательский код и не разрешает адреса ресурсов в атрибутах SVG.
const labStore=(()=>{
 const prefix='GrebenLabs.AutoLab.electric.v1.',P=labParts,E=labExamples
 const text=x=>String(x??'').slice(0,80),range=(x,m,M)=>Math.max(m,Math.min(M,Number.isFinite(x)?x:m))
 function check(ok){if(!ok)throw Error('Некорректный формат или превышены ограничения схемы')}
 function parse(o){
  check(o?.format===1&&Array.isArray(o.parts)&&Array.isArray(o.wires)&&o.parts.length<=100&&o.wires.length<=240)
  const b=E.blank(text(o.name)),seen=new Set(),points=new Set()
  const color=c=>/^#[\da-f]{6}$/i.test(c)?c:P.palette[0]
  let ports=0
  const id=(k,pre)=>{check(typeof k==='string'&&/^[pw][1-9][0-9]{0,5}$/.test(k)&&k.startsWith(pre)&&!seen.has(k));seen.add(k);return k}
  const coord=x=>range(x,-1e6,1e6)
  for(const a of o.parts){
   check(Object.hasOwn(P.data,a.type))
   const d=P.data[a.type],p=P.make(a.type,id(a.id,'p'),coord(a.x),coord(a.y))
   if(d.n)p.n=Math.round(range(a.n,1,16))
   p.nom=range(a.nom,d.unit==='°C'?-60:0,d.unit==='В'?30:d.unit==='Гц'?500:d.unit==='%'?100:1e7)
   p.turn=Math.floor(range(a.turn,0,3));p.level=range(a.level,-60,180);p.r=range(a.r,0,1e6)
   p.label=text(a.label);p.fault=d.faults.includes(a.fault)?a.fault:''
   if(Array.isArray(a.labels))p.labels=a.labels.slice(0,P.pins(p).length).map(v=>text(v).slice(0,8))
   for(const k of ['locked','on','start','symbol','hidden'])p[k]=!!a[k]
   for(const k of ['extra','contact','contact2'])if(Number.isFinite(a[k]))p[k]=range(a[k],0,1e5)
   if(a.mate&&d.n)p.mate=text(a.mate)
   if(a.tripped)for(const j of [0,2,4,6])if(a.tripped[j])(p.tripped??={})[j]=true
   for(const i of P.pins(p).keys())points.add(P.pin(p,i))
   b.parts.push(p);ports+=P.pins(p).length
  }
  check(ports<=300)
  for(const w of o.wires){
   check(points.has(w.a)&&points.has(w.b)&&w.a!==w.b&&Array.isArray(w.via)&&w.via.length<=40)
   const via=w.via.map(([x,y])=>[coord(x),coord(y)])
   b.wires.push({...E.wire(id(w.id,'w'),w.a,w.b,0,via),color:color(w.color),stripe:w.stripe?color(w.stripe):'',material:w.material==='Al'?'Al':'Cu',label:text(w.label),length:range(w.length,.001,1e5),area:range(w.area,.01,200),extra:range(w.extra??2,.0001,1e6),fault:['open','resist','short'].includes(w.fault)?w.fault:'',to:points.has(w.to)?w.to:'',signal:!!w.signal,hidden:!!w.hidden})
  }
  if(Array.isArray(o.viewport))b.viewport=o.viewport.slice(0,2).map(coord)
  b.power=!!o.power;b.speed=range(o.speed,0,10)
  if(Number.isInteger(o.example)&&E.titles[o.example-1])b.example=o.example
  b.camera={x:coord(o.camera?.x),y:coord(o.camera?.y),k:range(o.camera?.k,.25,4)}
  for(const k in b.view)b.view[k]=!!o.view?.[k]
  return b
 }
 function projects(){return Object.keys(localStorage).filter(k=>k.startsWith(prefix+'L')).map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>b.saved-a.saved)}
 function save(b){
  b.saved=Date.now();localStorage.setItem(prefix+b.id,JSON.stringify(b))
  localStorage.setItem(prefix+'last',b.id)
  localStorage.setItem(prefix+'view',JSON.stringify(b.view))
 }
 function load(id=localStorage.getItem(prefix+'last')){
  if(!id||!/^L[a-z0-9]+$/.test(id))return null
  const s=localStorage.getItem(prefix+id)
  return s?{...parse(JSON.parse(s)),id}:null
 }
 function remove(id){localStorage.removeItem(prefix+id)}
 function settings(){return JSON.parse(localStorage.getItem(prefix+'view')||'null')}
 function download(blob,file){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=file;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 return {projects,save,load,remove,settings,parse,download}
})()
