// Реестр одного учебного автомобиля. Позиция на машине и серийный номер
// детали независимы. В лотке нет копий — это выборка из того же реестра.
// Единый журнал и для перегорания в расчёте, и для дефекта из задания.
// Не пишем повтор при повторном обнаружении уже установленного отказа.
class RecordedFaults extends Set {
 constructor(log){super();this.log=log}
 add(code){if(!this.has(code))this.log(code,true);return super.add(code)}
 delete(code){const had=super.delete(code);if(had)this.log(code,false);return had}
 clear(){for(const code of this)this.delete(code)}
}
class ComponentStore {
 constructor(block,sensors,drives,locked){
  this.locked=locked
  this.slots=new Map()
  this.serial=0
  const add=(id,name,type,price,ohms,pins,fastener='',plug=true,amp=null)=>{
   this.slots.set(id,{id,name,type,price,ohms,pins,fastener,plug,amp})
  }
  for(const [id,p] of Object.entries(block)){
   if(p.amp)add(id,'Предохранитель '+p.amp+' А','FUSE'+p.amp,40,.01,['1','2'],'',false,p.amp)
   else if(id==='K1')add(id,'Главное реле 87 / 87b','RELAY5',750,80,['85','86','30','87','87b'],'',false)
   else add(id,'Реле 12 В','RELAY',490,80,['85','86','30','87'],'',false)
  }
  // Значения для учебной модели при комнатной температуре. Для активных
  // датчиков не подменяем функциональную проверку вымышленным сопротивлением.
  const specs={
   CKP:[2,850,1700],CMP:[3,null,1800],MAF:[5,null,6800],MAP:[3,null,2400],
   IAT:[2,2500,950],ECT:[2,2500,900],RAD:[2,2500,900],APP:[6,null,5100],
   TPS:[6,3,8300],O2A:[4,9,4200],O2B:[2,null,3900],KS:[2,null,1300],
   OIL:[1,.1,640],LEVEL:[2,114,1700],VSS:[3,null,1400]
  }
  for(const [id,[name]] of Object.entries(sensors)){
   const [n,r,cost]=specs[id]
   let pins=Array.from({length:n},(_,i)=>String(i+1))
   if(id==='OIL')pins=['1','Корпус']
   if(id==='O2A')pins=['H+','H−','S+','S−']
   add(id,name,['ECT','RAD'].includes(id)?'NTC_COOLANT':id,cost,r,pins,
    ['O2A','O2B','OIL','IAT'].includes(id)?'Резьба':['CKP','CMP','KS','MAF','MAP','TPS','APP'].includes(id)?'Болт':'Фиксатор')
  }
  for(let i=1;i<=4;i++){
   add('COIL'+i,'Катушка','COIL',2700,.8,['1','2','3','4'],'Болт')
   add('SPARK'+i,'Свеча','SPARK',560,5000,['Ввод','Электрод'],'Резьба',false)
   add('INJ'+i,'Форсунка','INJ',3200,12,['1','2'],'Скоба')
  }
  for(const [id,cost,r,lock] of [['EVAP',1600,25,'Скоба'],['EGR',6300,16,'Болты'],['PUMP',5900,2,'Кольцо']])
   add(id,drives[id][0],id,cost,r,id==='PUMP'?['M+','M−','L1','L2']:['1','2'],lock)
  add('FAN','Вентилятор','FAN',5100,.31,['1','2'],'Болты')
  add('ECU','ЭБУ','ECU',25000,null,['30','15','31','85'],'Болты')
  for(const sign of ['−','+'])add(sign==='+'?'BATP':'BATN','Клемма '+sign,'CLAMP'+sign,450,.002,['Зажим','Ушко'],'Гайка',false)
  this.reset()
 }
 reset(){
  this.items=new Map()
  this.wiring=new Set()
  this.stamp=0
  for(const slot of this.slots.values()){
   slot.vacancy=null
   slot.connected=slot.plug
   slot.part=this.make(slot,false)
  }
 }
 make(slot,fresh){
  const uid='GL'+String(++this.serial).padStart(4,'0')
  const item={uid,type:slot.type,name:slot.name,origin:slot.id,location:slot.id,
   compatible:[...this.slots.values()].filter(s=>s.type===slot.type).map(s=>s.id),
   electric:{ohms:slot.ohms,pins:[...slot.pins],amp:slot.amp,...(slot.type.startsWith('RELAY')?{pickup:8,release:4.5}:{})},
   mechanical:slot.fastener?'закреплена':'установлена',faultHistory:[],price:slot.price,isNew:fresh,history:[],
   replaces:fresh?slot.vacancy:null}
  const log=(code,active)=>item.faultHistory.push({code,active,at:Date.now(),step:++this.stamp,seat:item.location})
  item.faults=new RecordedFaults(log)
  // Механические и сигнальные отказы также принадлежат экземпляру.
  for(const key of ['jam','worn','clog','leak','sensorFault']){
   let value
   Object.defineProperty(item,key,{enumerable:true,get:()=>value,set:next=>{
    if(value===next)return
    if(value)log(key==='sensorFault'?value:key,false)
    value=next
    if(value)log(key==='sensorFault'?value:key,true)
   }})
  }
  Object.defineProperty(item,'damaged',{get:()=>!!(item.faults.size||item.sensorFault||item.jam||item.worn||item.leak||item.clog)})
  this.items.set(uid,item)
  this.record(item,fresh?'Установлена новая':'Заводская установка',slot.id)
  return item
 }
 record(item,action,seat){item.history.push({step:++this.stamp,action,seat,at:Date.now()})}
 at(id){return this.slots.get(id)?.part}
 tray(){return [...this.items.values()].filter(p=>p.location==='tray')}
 vacant(id){return this.slots.has(id)&&!this.at(id)}
 good(id){return !!this.at(id)&&!this.at(id).faults.size}
 online(id){
  const s=this.slots.get(id)
  return !!s&&this.good(id)&&(!s.plug||s.connected)&&(!s.fastener||s.part.mechanical==='закреплена')
 }
 // Неисправности стенда насоса 0,1,2,6 принадлежат изделиям.
 // Остальные номера обозначают конкретные участки жгута.
 owner(k){return ({0:'F5',1:'K2',2:'K2',6:'PUMP'})[k]}
 faultSet(k){return this.owner(k)?this.at(this.owner(k))?.faults:this.wiring}
 has(k){return !!this.faultSet(k)?.has(k)}
 add(k){this.faultSet(k)?.add(k)}
 delete(k){
  if(k===0&&this.at('F5'))this.at('F5').heat=0
  return this.faultSet(k)?.delete(k)
 }
 get size(){return this.wiring.size+[...this.slots.values()].filter(s=>s.part?.faults.size).length}
 defect(id){return /^F\d+$/.test(id)?0:id.startsWith('K')&&id!=='KS'?1:id==='PUMP'?6:'open'}
 toggleFault(id){
  const p=this.at(id)
  if(!p)return 'Пустое место'
  const code=this.defect(id)
  if(p.faults.size){p.faults.clear();p.heat=0}
  else p.faults.add(code)
  return ''
 }
 // Все входы (мышь, палец, кнопки и старый стенд) проходят одну проверку.
 // Ошибка возвращается до изменения реестра, поэтому откат переноса не нужен.
 check(action,id,uid){
  const s=this.slots.get(id),p=s?.part
  if(!s)return 'Неизвестное место'
  if(this.locked())return 'Поверните ключ в положение 0'
  if(id.startsWith('SPARK')&&this.at('COIL'+id.at(-1)))return 'Сначала снимите катушку'
  if(action==='install'||action==='new'){
   if(p)return 'Место занято'
   if(action==='install'){
    const item=this.items.get(uid)
    if(item?.location!=='tray'||[...this.slots.values()].some(slot=>slot.part===item))
     return 'Детали нет в лотке'
    if(!item.compatible.includes(id))return 'Несовместимая деталь'
   }
   return ''
  }
  if(!p)return 'Место пусто'
  if(uid&&p.uid!==uid)return 'Деталь уже перемещена'
  if(action==='plug'){
   if(!s.plug)return 'Нет отдельного разъёма'
   if(!s.connected&&s.fastener&&p.mechanical!=='закреплена')return 'Сначала закрепите деталь'
   return ''
  }
  if(s.connected)return 'Сначала отключите разъём'
  if(action==='lock')return s.fastener?'':'Нет крепления'
  if(action!=='remove')return 'Неизвестная операция'
  if(s.fastener&&p.mechanical!=='освобождена')return 'Сначала освободите крепление'
  return ''
 }
 move(action,id,uid){
  const error=this.check(action,id,uid)
  if(error)return error
  const s=this.slots.get(id),p=s.part
  if(action==='plug'){
   s.connected=!s.connected
   this.record(p,s.connected?'Подключение':'Отключение',id)
  }else if(action==='lock'){
   p.mechanical=p.mechanical==='закреплена'?'освобождена':'закреплена'
   this.record(p,p.mechanical,id)
  }else if(action==='remove'){
   s.vacancy=p.uid;s.part=null;p.location='tray';p.mechanical='снята'
   this.record(p,'Снятие',id)
  }else if(action==='new'){
   s.part=this.make(s,true);s.vacancy=null
  }else{
   const item=this.items.get(uid)
   // При переносе исправной детали в пустое место сохраняем цепочку
   // замещения. Покупка относится к выбывшему экземпляру, а не адресу.
   const from=[...this.slots.values()].find(x=>x.vacancy===item.uid)
   if(from&&from!==s)from.vacancy=s.vacancy
   s.vacancy=null
   item.benchHeld=false;item.benchVolts=0
   s.part=item;item.location=id;item.mechanical=s.fastener?'закреплена':'установлена'
   this.record(item,'Установка',id)
  }
  return ''
 }
 resistance(uid,a,b){
  const item=this.items.get(uid)
  if(item?.location!=='tray')return null
  const {pins,ohms}=item.electric
  if(!pins.includes(a)||!pins.includes(b)||a===b)return null
  // Пассивная проверка датчика без питания. Номера выводов общие
  // с распиновкой на автомобиле. Для NTC задаём температуру стенда.
  if(typeof inputs!=='undefined'&&inputs.layout[item.origin]){
   const keys=inputs.layout[item.origin].split(' ')
   const pair=[keys[pins.indexOf(a)],keys[pins.indexOf(b)]].sort().join(' ')
   if(item.faults.size||item.sensorFault==='thermal'&&item.temp>=65)return Infinity
   if(pair==='G R'&&item.sensorFault==='short5')return .02
   if(pair==='G R')return 5000
   if(pair==='G S'){
    if(['ECT','IAT','RAD'].includes(item.origin))return +(ohms*Math.exp(3500*(1/(273.15+(item.temp??25))-1/298.15))).toFixed(2)
    if(item.origin==='LEVEL')return 300-3*(item.float??62)
    if(['KS','O2A','O2B'].includes(item.origin))return 1000
    if(ohms===null||item.origin==='TPS')return null
   }
  }
  if(ohms===null)return null
  const pair=(x,y)=>(a===x&&b===y)||(a===y&&b===x)
  if(item.type.startsWith('RELAY')){
   for(const terminal of ['87','87b'])if(pair('30',terminal))
    return relayClosed(item,item.benchHeld||item.faults.has('weld'),terminal)?relayContact(item,terminal):Infinity
   if(pair('85','86'))return item.faults.has(1)?Infinity:ohms
  }
  if(!pair(pins[0],pins[1]))return null
  return [...item.faults].some(k=>k!==2)?Infinity:ohms
 }
}
if(typeof module!=='undefined')module.exports=ComponentStore
