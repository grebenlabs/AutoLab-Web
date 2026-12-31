// Внутренний учебный CAN. Один такт 10 мс, 32 бита в выделенном слоте.
// Никаких обращений к устройствам, адаптерам или сетевым интерфейсам.
const busCAN={
 units:[['01','Электроника двигателя','EPWR','EGND','U0100'],['03','Тормозная система','KL15','G2','U0121'],
  ['09','Бортовая сеть','BUS','G2','U0140'],['17','Комбинация приборов','F10b','G2','U0155'],['19','Интерфейс шин данных','KL15','G2','U0146']],
 ids:[0x101,0x182,0x291,0x320,0x410],period:[5,5,10,10,20],
 init(add){
  this.lines=new Map()
  for(const [id] of this.units)for(const k of ['H','L','+','-']){
   const n=add('CAN.'+id+k)
   if(k==='H'||k==='L')this.lines.set(n,[k,id])
  }
  this.reset()
 },
 reset(){
  this.bad={};this.off={};this.short=false;this.fault=''
  this.frames=[];this.lastSlot=-1
  this.state=Object.fromEntries(this.units.map(([id])=>[id,{rx:null,errors:0,tx:0,timeout:false}]))
 },
 frame(t){
  const slot=Math.floor(t*100+1e-8),i=slot%5
  if(slot%this.period[i]!==i)return null
  return {i,id:this.units[i][0],slot,code:this.ids[i],bit:Math.floor((t-slot*.01)*4000+1e-7)}
 },
 payload(i,rpm,gas){
  return [rpm,Math.round(inputs.speed*10),+commands.has('K5')+2*commands.has('K6'),Math.round(gas*10),19][i]
 },
 dominant(t,online,rpm,gas){
  const f=this.frame(t)
  if(!f||!online[f.id]||f.bit<0||f.bit>=32)return false
  if(!f.bit)return true
  const word=(f.code<<16)|(this.payload(f.i,rpm,gas)&65535)
  return !(word&(1<<(31-f.bit)))
 },
 step(s,dt){
  // Независимый такт сообщений, даже если шаг сети включает несколько кадров.
  const end=Math.floor((network.time+dt)*100+1e-8)
  for(let slot=Math.max(0,this.lastSlot+1);slot<=end;slot++){
   const t=slot*.01,f=this.frame(t)
   if(f&&ign){
    const w=this.state[f.id]
    if(s.online[f.id]){
     w.tx++;w.rx=t
     this.frames.push({t,id:f.id,code:f.code,value:this.payload(f.i,s.rpm,s.gas)})
     if(this.frames.length>96)this.frames.shift()
    }else w.errors++
   }
   for(let i=0;i<5;i++){
    const w=this.state[this.units[i][0]]
    if(!ign){w.rx=null;w.timeout=false}
    else w.timeout=t-(w.rx??0)>this.period[i]*.03
   }
  }
  this.lastSlot=end
 },
 build(add,st,t){
  for(const [id,name,p,g] of this.units){
   const b='CAN.'+id,m=this.bad[id],loose=m==='bounce'&&t%3>1.6
   add(b+'P',p,b+'+',.025,m!=='power')
   add(b+'G',b+'-',g,.025,m!=='mass')
   for(const k of ['H','L'])add(b+k,'CAN'+k,b+k,.028,m!==k&&!loose&&this.fault!=='open'+k)
   add(b+'load',b+'+',b+'-',ign?265:30000,true,'приёмопередатчик')
   if(id==='01'||id==='19')add(b+'term',b+'H',b+'L',120,!this.off[id],'терминатор')
  }
  add('CAN.short','CANH','CANL',.05,this.short,'КЗ')
  const dominant=this.dominant(t,st.talk||{},machine.speed(),+$('gas').value)
  for(const k of ['H','L']){
   add('CAN.ground'+k,'CAN'+k,'G2',.035,this.fault==='ground'+k,'КЗ')
   add('CAN.plus'+k,'CAN'+k,'BUS',.035,this.fault==='plus'+k,'КЗ')
   add('CAN.bias'+k,'CAN.19-','CAN.19'+k,10,st.gateway,'драйвер CAN',2.5+(dominant?(k==='H'?1.33:-1.33):0))
  }
 },
 status(edges,next){
  const powered=id=>ign&&edges['CAN.'+id+'load'].u>7
  next.gateway=!!powered('19')
  const online={}
  const line=id=>['H','L'].every(k=>{const e=edges['CAN.'+id+k];return e.on&&e.r<15})
  const ok=!this.short&&!this.fault&&(edges['CAN.01term'].on||edges['CAN.19term'].on)
  for(const [id] of this.units)online[id]=!!(ok&&next.gateway&&line('19')&&line(id)&&powered(id)&&(id!=='01'||next.ecu))
  next.talk=online
  return online
 },
 wave(s,n,t){
  // Амплитуда дифференциальной составляющей зависит от нагрузки терминаторов.
  const [k,id]=this.lines.get(n)
  if(!s.next.gateway||this.short||this.fault||id&&!s.online[id]||!s.online['19'])return s.V[n]
  const g=s.V[network.pin['CAN.19-']]
  if(g==null)return s.V[n]
  const terms=['01','19'].filter(a=>s.edges['CAN.'+a+'term'].on&&['H','L'].every(z=>s.edges['CAN.'+a+z].on)).length
  const amplitude=1.33/(1+20*terms/120)
  return g+2.5+(this.dominant(t,s.online,s.rpm,s.gas)?amplitude*(k==='H'?1:-1):0)
 },
 rows(){
  const s=electrical()
  return this.units.map(([id,n])=>[id+' · '+n,s.online[id]?'На связи':'Нет ответа'])
 },
 menu(){
  const types={'':'Исправно',power:'Нет питания',mass:'Нет массы',H:'Обрыв High',L:'Обрыв Low',bounce:'Прерывистый контакт'}
  const opts=items=>Object.entries(items).map(([k,label])=>'<option value="'+k+'" '+(this.fault===k?'selected':'')+'>'+label+'</option>').join('')
  desk.show('CAN · диагностическая сеть','<div id="probeStrip"></div>'+desk.pin(network.pin.CANH,'6 · CAN High')+desk.pin(network.pin.CANL,'14 · CAN Low')+
   desk.pin(network.pin.OBD16,'16 · +12 В')+desk.pin(network.pin.OBD4,'4 · 31')+
   this.units.map(([id,n],i)=>`<section>${id} · ${n}<br>${['+','-','H','L'].map(k=>desk.pin(network.pin['CAN.'+id+k],k)).join('')}
   ${kind()===0?`<select onchange="busCAN.bad['${id}']=this.value;draw()">${Object.entries(types).map(([v,name])=>`<option value="${v}" ${(this.bad[id]||'')===v?'selected':''}>${name}</option>`).join('')}</select>`:''}
   ${kind()===0&&(id==='01'||id==='19')?`<button onclick="busCAN.off['${id}']=!busCAN.off['${id}'];draw();busCAN.menu()">120 Ом · ${this.off[id]?'снят':'в цепи'}</button>`:''}
   <br>0x${this.ids[i].toString(16)} · ${this.period[i]*10} мс ${strict()?'':'· кадров '+this.state[id].tx+' · ошибок '+this.state[id].errors+(this.state[id].timeout?' · тайм-аут':'')}</section>`).join('')+
   (kind()===0?'<button onclick="busCAN.short=!busCAN.short;draw();busCAN.menu()">High ↔ Low · '+(this.short?'замкнуто':'раздельно')+'</button><select onchange="busCAN.fault=this.value;draw()">'+opts({'':'Линии исправны',openH:'Обрыв H',openL:'Обрыв L',groundH:'H на массу',groundL:'L на массу',plusH:'H на питание',plusL:'L на питание'})+'</select>':'')+
   (strict()?'':'<details><summary>Журнал сообщений</summary>'+this.frames.slice(-15).reverse().map(f=>f.t.toFixed(2)+' с · 0x'+f.code.toString(16)+' · '+f.value).join('<br>')+'</details>'))
  desk.strip()
 }
}
wiring.hooks.push(()=>busCAN.reset())
