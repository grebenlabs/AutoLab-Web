// Переносим на стенд штатные корпуса и управление. Клеммы стенда не
// добавляются в справочник автомобиля. Номер прибора живёт до смены проекта.
const labDevices={
 ports:[-1,-2],pending:false,
 code(key){const [id,i]=key.split('.');return 10000+Number(id.slice(1))*32+Number(i)},
 key(n){return n>=10000?'p'+Math.floor((n-10000)/32)+'.'+(n-10000)%32:null},
 label(n){
  const k=this.key(n)
  if(!k)return ''
  const [id,i]=k.split('.'),p=benchLab.board.parts.find(x=>x.id===id)
  return p?id.toUpperCase()+' · '+labParts.label(p,+i):''
 },
 enter(){
  const sc=$('scopeDev').closest('.floater')
  this.saved={vehicle:network.read(),mm:{...mm},probe,select:kit.select,sc:{...kit.sc},gnd:kit.gnd,zero:kit.zero,ac:kit.ac,meter:$('meter').hidden,scope:sc.hidden,
   traces:Object.fromEntries(Object.entries(traces).filter(([k,v])=>typeof v!=='function'&&!Object.getOwnPropertyDescriptor(traces,k).get).map(([k,v])=>[k,structuredClone(v)]))}
  $('meter').hidden=sc.hidden=true;Object.assign(mm,meterDefaults())
  kit.zero=[0,0];kit.ac=[false,false];kit.sc.run=true;kit.sc.on=true
  this.clear()
 },
 clear(){
  this.ports=[-1,-2];this.pending=false;this.history=[];probe=0
  kit.select='';kit.gnd=null;kit.sc.ch1=kit.sc.ch2='@-1'
  traces.reset();kit.labels()
 },
 leave(){
  const s=this.saved
  probes66.cancel();scopeRig.cancel();probes66.dismiss()
  Object.assign(mm,s.mm);probe=s.probe;kit.gnd=s.gnd;kit.select=s.select;kit.zero=s.zero;kit.ac=s.ac
  Object.assign(kit.sc,s.sc);Object.assign(traces,s.traces)
  $('meter').hidden=s.meter;$('scopeDev').closest('.floater').hidden=s.scope
  kit.labels();this.saved=null
 },
 attach(n){
  if(!this.key(n))return
  if(!kit.route(n)){this.ports[probe]=n;probe=1-probe;this.history=[]}
  this.pending=false;probes66.dismiss();benchLab.refresh()
 },
 targets(){
  const svg=$('lbSheet'),r=svg.getBoundingClientRect(),cam=benchLab.board.camera
  return benchLab.board.parts.flatMap(p=>labParts.pins(p).map((_,i)=>{
   const [x,y]=labParts.point(p,i),n=this.code(labParts.pin(p,i))
   return {n,label:this.label(n),x:r.left+cam.x+x*cam.k,y:r.top+cam.y+y*cam.k}
  })).filter(p=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom)
 },
 leads(){
  const out={}
  if(!$('meter').hidden)this.ports.forEach((n,i)=>{out[this.key(n)]=i?'#030506':'#f12e48'})
  if(!$('scopeDev').closest('.floater').hidden)
   [kit.node(kit.sc.ch1),kit.node(kit.sc.ch2),kit.gnd].forEach((n,i)=>{out[this.key(n)]=['red','blue','black'][i]})
  return out
 },
 branch(){
  if($('meter').hidden||mm.fuses[mm.j]||!mm.k||mm.k===8)return
  const [a,b]=this.ports.map(n=>this.key(n)),r=mm.j===0?.01:mm.j===1?1:[1,2,9,10,11].includes(mm.k)?1e7:0
  if(a&&b&&r)return {a,b,r}
 },
 step(result,dt){
  const shunt=result.result.probe
  if(shunt&&mm.j<2&&Math.abs(shunt.I)>(mm.j===0?10:.2)){mm.fuses[mm.j]=true;return false}
  if(!dt)return true
  if(traces.active)traces.step({bench:true,rpm:0,time:result.t-dt},dt)
  if(!$('meter').hidden&&[1,10,11].includes(mm.k)){
   const [a,b]=this.ports.map(n=>this.key(n)),v=result.dv(a,b)
   if(v==null)this.history=[]
   else{
    this.history.push([result.t,v])
    while(this.history.length>4096||this.history[0][0]<result.t-3)this.history.shift()
   }
  }
  return true
 },
 signal(n){return benchLab.result?.dv(this.key(n),this.key(kit.gnd))??null},
 measure(){
  const {k,j}=mm,[a,b]=this.ports.map(n=>this.key(n)),s=benchLab.result
  const out=(val,msg='Стенд',label='',tone=false)=>({val,msg,label,tone})
  if(!k||k===8)return out('')
  if(j!==(k===6?1:k===7?0:3))return out('LEAd')
  if(mm.fuses[j])return out('FUSE')
  if(!a||!b||!s)return out([3,4,5].includes(k)?'OL':'—')
  let v=s.dv(a,b)
  if(k>=3&&k<=5){
   const x=s.ohms(a,b)
   if(Number.isNaN(x))return out('LIVE')
   if(k===5){
    const drop=s.diodeDrop(a,b)
    return out(Number.isFinite(drop)?drop.toFixed(3)+' V':'OL')
   }
   if(!Number.isFinite(x))return out('OL')
   if(k===4)return out(x.toFixed(1)+' Ω','Стенд','',x<30)
   v=x
  }else if(k===6||k===7)v=(s.result.probe?.I||0)*(k===6?1000:1)
  else if(v==null)return out('—')
  else if(k===9)v*=1000
  else if(k===1||k>=10){
   const buf=this.history
   if(buf.length<2)return out('—')
   const values=buf.map(x=>x[1]),mean=values.reduce((a,b)=>a+b,0)/buf.length
   if(k===1)v=Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/buf.length)
   else{
    const mid=(Math.min(...values)+Math.max(...values))*.5
    const rises=buf.filter((x,i)=>i&&buf[i-1][1]<=mid&&x[1]>mid)
    if(rises.length<2)return out('—')
    const first=rises[0][0],last=rises.at(-1)[0]
    v=k===10?(rises.length-1)/(last-first):100*buf.reduce((t,[x,y],i)=>t+(x>=first&&x<last&&y>mid?buf[i+1][0]-x:0),0)/(last-first)
   }
  }
  return format66(v,'Стенд',out)
 }
}
