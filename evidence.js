// Паспорт наблюдения создаём в момент действия, включая неудачный пуск.
// Время — секунды модели. Не используем состояние машины на момент сдачи.
const evidence={
 snapshot(s=electrical()){
  const e=s.edges
  return {at:network.time,ign,engine,rpm:s.rpm,temperature:coolant,rad:thermal.rad,
   bus:s.bus,ecu:s.ecu,stamp:stock.stamp,command:{pump:!!e['K2.85'].on,fan:!!e['K3.85'].on,start:engine===1},
   pressure:s.pressure,flow:fuel.delivery*3.6,pump:s.result.I,starter:e.START.i,fan:s.fan,
   voltage:s.diff(0,5),battery:e.BAT.i,charge:e.ALT.i,ref:s.ref}
 },
 // Даже если втягивающее сразу отпускает, проба под нагрузкой остаётся в журнале.
 crank(){
  if(!order.list?.length)return
  const s=electrical()
  order.cranking={...this.snapshot(s),slot:stock.stamp,ready:s.ready,failed:!s.crank,
   sol:s.edges.SOL.i,plus:s.edges.START.u,feed:s.edges['K4.85'].on}
 },
 context(z,s,d){
  const k=z.id,rot=d.rpm>0&&engine>0,run=engine===2&&rot,e=s.edges
  if(k==='starter'||k==='BAT'){
   const cr=order.cranking
   if(!cr||cr.slot!==stock.stamp||d.at-cr.at>45)return false
   if(k==='BAT')return order.rest!=null&&order.rest.at<=cr.at&&cr.battery>1&&cr.voltage<order.rest.voltage-.25
   return cr.feed&&cr.failed&&cr.sol>2&&cr.plus>4&&cr.starter>5
  }
  if(!ign||lessons.masked(z,s)||!z.symptom(s))return false
  if(k==='ALT')return run&&s.bus<13
  if(k==='worn'||k==='filter')return !!(kit.load.gauge&&d.command.pump&&d.pump>1&&
    e.PUMP.u>9&&d.at-order.pumpSince>=.3&&
    (k==='filter'?d.flow>0&&d.flow<14&&d.pressure<2:d.pressure<2.5))
  if(/^leak/.test(k))return kit.load.gauge&&d.pressure>0&&fuel.out>0
  if(['F5','K2','K2R','w_85','w_pm','w_p87'].includes(k))
   return d.command.pump&&(k==='K2R'?d.pump>.2&&e.K2.u>3:d.pump<.1)
  if(['F8','K3','w_f87'].includes(k))return d.command.fan&&Math.abs(d.fan)<.1
  if(['K4','F11','w_b11'].includes(k))return d.command.start||order.cranking?.slot===stock.stamp
  if(['K5','F13','K6','F14','F15','F16'].includes(k))return commands.has(({F13:'K5',F14:'K6'})[k]||k)
  if(k==='open')return run&&coolant>=40&&coolant<80&&thermal.rad>thermal.ambient+1
  if(k==='closed')return run&&coolant>=90&&thermal.rad<coolant-10
  if(k==='vacuum'||k==='cat')return run&&coolant>=75&&s.hot
  if(k==='phase')return rot&&s.next.ckp&&s.next.cmp
  if(k.startsWith('X.')){
   if(!d.ecu)return false
   if(/^X\.(CKP|CMP|KS)\//.test(k))return rot
   if(k.startsWith('X.O2'))return run&&s.hot
   return true
  }
  if(/^(COIL|INJ|SPARK|clog)/.test(k)){
   const n=z.seat.at(-1),inj=/^(INJ|clog)/.test(k)
   return rot&&s.next.ckp&&e[inj?'F3':'F4'].on&&s.diff((inj?'I':'C')+n+'+','G2')>6
  }
  if(k==='APP5')return d.ecu
  if(k.startsWith('CAN'))return k==='CAN19'||s.online['19']
  return true
 },
 // Для составного заказа выбирают проверяемый узел из полного справочника.
 // В журнал попадает не более одного вывода на одно действие.
 pick(list,target){
  const choices=target?list.filter(z=>z.component===target):list
  return choices.length===1?choices[0]:null
 },
 meter(z,uid,r,s){
  if(!r.validForDiagnosis||r.mode==='OFF')return false
  if(r.bench){
   if(!uid||!r.bench.startsWith(uid+' · ')||!stock.items.get(uid)?.damaged)return false
   const pins=r.bench.split(' · ')[1].split(' / ').sort().join('/')
   if(z.id.startsWith('K')&&pins!=='85/86')return false
   return r.mode==='Ω'&&r.val==='OL'&&stock.items.get(uid).faults.size>0
  }
  const p=network.pin
  // Для доказательства учитываем фактическую сторону подключённого
  // переходника и состояние обеих клемм. Разрыв не шунтируем.
  const [a,b]=r.nodes.map(n=>{
   const port=kit.bob[n],lead=port&&s.edges['BOB.'+port]
   if(!lead?.on||lead.r>.05)return n
   const ecm=s.edges['ECM.'+port]
   return ecm.on&&ecm.r<.05?ecm.a:lead.b
  })
  const pair=(x,y)=>(a===x&&b===y)||(a===y&&b===x)
  const e=s.edges[z.id],v=Math.abs(parseFloat(r.val))
  if(!z.failed())return false
  if(z.id==='BAT'||z.id==='ALT'){
   if(!pair(0,5)||r.mode!=='DC'||!isFinite(v))return false
   if(z.id==='ALT')return engine===2&&v<13&&s.edges.ALT.i<.1
   if(!ign&&engine===0)order.meterRest={v,at:r.at}
   return engine===1&&order.meterRest?.v>v+.25&&s.edges.BAT.i>1
  }
  if(z.id==='APP5')return s.ecu&&r.mode==='DC'&&v<1&&[p.VREF,p['H.APP/1']].some(n=>[5,p.SGND,p['H.APP/3']].some(g=>pair(n,g)))
  const link=z.id==='K2R'?s.edges.K2:relayPins[z.id]?s.edges[z.id+'.coil']:e
  if(!link||!pair(link.a,link.b))return false
  if(r.mode==='Ω'||r.mode==='Прозвонка')return !link.on&&r.val==='OL'&&mm.n<0
  if(r.mode!=='DC'||!isFinite(v))return false
  if(z.id==='K2R')return link.i>.1&&v>3
  return !link.on&&v>1&&this.context(z,s,r)
 },
 record(method,detail,target){
  const s=electrical(),d=this.snapshot(s)
  if(!ign&&!engine)order.rest=d
  const z=(!target&&order.list.length>1)?null:this.pick(order.list.filter(z=>z.failed()&&z.observable(s,d)),target)
  // Запрос сканера засчитывается только на странице с соответствующим монитором.
  const scan=method==='Сканер G1'
  const valid=z&&(!scan||(detail.screen==='network'&&z.group==='CAN')||
    (detail.screen==='dtc'&&detail.codes?.some(k=>this.codeFits(k,z)))||
    (detail.screen==='live'&&/^(X\.|APP5|ALT|vacuum|phase|open|closed)/.test(z.id)))
  const info=d.rpm+' об/мин · '+d.bus.toFixed(2)+' В · '+coolant.toFixed(1)+' °C'+
   (kit.load.gauge?' · '+d.pressure.toFixed(2)+' бар · '+d.flow.toFixed(1)+' л/ч':'')+
   (order.cranking&&['starter','BAT'].includes(z?.id)?' · пуск '+order.cranking.voltage.toFixed(2)+' В · '+order.cranking.starter.toFixed(1)+' А':'')
  return {...d,method,info,...detail,target,observed:valid?[z.id]:[],uid:valid&&z.seat?stock.at(z.seat)?.uid:null,
   start:order.cranking,rest:order.rest}
 },
 codeFits(k,z){
  const n=(z.seat||z.id).at(-1)
  if(/^(COIL|SPARK|INJ|clog)/.test(z.id))return k==='P030'+n
  if(k==='P0230')return ['F5','K2','w_85','w_p87','w_pm'].includes(z.id)
  return busCAN.units.some(([id,,,,code])=>code===k&&z.id==='CAN'+id)
 }
}
