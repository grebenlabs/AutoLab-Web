// GREBEN SCAN G1. Вспомогательные блоки имеют собственные входы CAN,
// память и идентификацию. Не приписываем им функций ЭБУ двигателя.
const g1={
 reset(){
  this.unit='01';this.paused=false;this.history=[];this.logs={};this.memo={}
  for(const [id] of busCAN.units){this.memo[id]=new Map();this.logs[id]=[]}
  diag.logs=this.logs['01'];this.session=0;this.key=false
 },
 note(message){
  this.history.unshift([network.time.toFixed(1)+' с · '+this.unit,message]);this.history.splice(150)
 },
 select(id){
  if(!this.memo[id])return
  this.unit=id;this.paused=false;diag.logs=this.logs[id];diag.last=null
  diag.selected=new Set(id==='01'?[0,2,3,7,8]:[0,1,2])
  this.note('Выбор блока')
 },
 link(id=this.unit){const s=electrical();return diag.cable&&s.obd&&s.online[id]},
 identity(){
  const [id,name,p,g]=busCAN.units.find(([id])=>id===this.unit)
  return [['Блок',id+' · '+name],['Идентификатор','GL16-'+id],['Питание / масса',p+' / '+g]]
 },
 live(id=this.unit,s=electrical()){
  const fmt=(v,u='',n=1)=>Number.isFinite(v)?v.toFixed(n)+' '+u:'—'
  const u=s.edges['CAN.'+id+'load'].u
  const speedV=inputs.check('VSS',s.edges)?fmt(inputs.speed,'км/ч'):'—'
  const yes=x=>x?'вкл':'выкл'
  if(id!=='01'){
   const out=[['Питание',fmt(u,'В',2)],['Клемма 15',yes(ign)]]
   if(id==='03')out.push(['Скорость',speedV])
   if(id==='09')out.push(['Запрос обогрева',yes(commands.has('K6'))],['Запрос сигнала',yes(commands.has('K5'))])
   if(id==='17')out.push(['Индикация оборотов',s.online['01']?s.rpm+' об/мин':'—'],['Скорость',speedV])
   if(id==='19')out.push(['Узлы на связи',Object.values(s.online).filter(Boolean).length+' из 5'])
   return out
  }
  const sensor=(k,unit,n=1)=>fmt(s.param[k],unit,n)
  const oxygen=k=>inputs.check(k,s.edges)?fmt(s.signals[k],'В',3):'—'
  // Узкополосный зонд даёт направление коррекции, а не точный состав
  // смеси. Показываем заданную λ контроллера только в замкнутом контуре.
  return [
   ['Обороты',s.next.ckp||!engine?s.rpm+' об/мин':'—'],['Синхронизация',timing.stage(s)],
   ['Температура ОЖ',sensor('ECT','°C')],['Температура воздуха',sensor('IAT','°C')],
   ['Расход воздуха',airMode==='MAF'?sensor('MAF','г/с',2):'—'],['Давление впуска',airMode==='MAP'?sensor('MAP','кПа'):'—'],
   ['Педаль',sensor('APP','%')],['Питание ЭБУ',fmt(s.diff('EPWR','EGND'),'В',2)],['Дроссель',sensor('TPS','%')],
   ['УОЗ',engine?fmt(machine.advance,'°'):'—'],['Впрыск',fmt(engine?machine.width:0,'мс',2)],
   ['Лямбда 1',oxygen('O2A')],['Лямбда 2',oxygen('O2B')],['STFT',fmt(mix.st*100,'%')],['LTFT',fmt(mix.lt*100,'%')],
   ['λ заданная',mix.closed?'1,00':'—'],['Нагрузка',fmt(machine.load*100,'%')],['Скорость',speedV],
   ...machine.misses.map((v,i)=>['Пропуски '+(i+1),String(v)]),
   ['Команда вентилятора',yes(s.next.cooling||commands.has('K3'))],['Команда насоса',yes(fuel.request())],
   ['Зарядка по напряжению',yes(engine===2&&u>13)],['Коррекция',mix.closed?'замкнутый контур':'открытый контур'],
   ['Опорная линия',fmt(s.ref,'В',2)],['Выход радиатора G83',sensor('RAD','°C')],...(s.substitutes||[])
  ]
 },
 // Один цикл регистрации начинается при очередном включении зажигания.
 // Повторные отрисовки планшета не увеличивают счётчики появления.
 begin(s){
  if(ign&&!this.key)this.session++
  this.key=ign
  if(!ign||engine===1)return
  for(const [id] of busCAN.units){
   const e=s.edges['CAN.'+id+'load']
   if(!(e.u>7)||id==='01')continue
   for(const [other,name,,,code] of busCAN.units)if(id!==other)
    this.monitor(id,code,!s.online[other],'Потеря связи · '+name)
   this.monitor(id,'U3003',e.u<10,'Низкое напряжение блока')
  }
 },
 monitor(id,code,failing,label){
  const memory=this.memo[id],now=network.time
  let w=memory.get(code)
  if(!w&&!failing)return
  if(!w){
   w={code,label,system:id,count:0,since:null,confirmed:false,cycles:0,cycle:-1,permanent:false}
   memory.set(code,w)
  }
  const emission=/^P0(30[1-4]|17[12])$/.test(code)
  if(failing){
   if(w.since==null){w.since=now;w.count++;w.good=null}
   if(w.cycle!==this.session){w.cycles++;w.cycle=this.session}
   if(now-w.since>=.45||w.count>=2){
    if(!w.confirmed){w.frame=[['DTC',code],['Время',now.toFixed(2)+' с'],...this.live(id)];this.note(id+' · '+code+' подтверждён')}
    w.confirmed=true
    if(emission&&w.cycles>=2)w.permanent=true
   }
  }else{
   w.since=null
   const ready=!emission||engine===2&&machine.stable>0&&(!code.startsWith('P017')||mix.closed)
   if(!ready)w.good=null
   // Стабильная работа считается в каждом такте модели, даже если
   // между шагами ученик закрыл планшет или ускорил время.
   else w.good??=code.startsWith('P030')?now-machine.stable:now
   if(w.good!=null&&now-w.good>=5)w.permanent=false
   if(w.good!=null&&now-w.good>=(emission?90:60)){memory.delete(code);return}
  }
  w.active=!!failing;w.mil=emission&&w.active&&w.confirmed
  w.status=[w.active?'Active':'',w.confirmed?'Confirmed':w.active?'Pending':'',!w.active&&w.confirmed?'Stored':'',!w.active||w.count>1?'Intermittent':'',w.permanent?'Permanent':''].filter(Boolean).join(' · ')
 },
 erase(){
  const memory=this.memo[this.unit]
  for(const [key,w] of memory)if(!w.permanent)memory.delete(key)
  this.note('Стирание памяти')
 },
 rows(codes){
  const m=this.memo[this.unit],list=this.unit==='01'?new Map(codes):new Map()
  for(const [k,w] of m){
   const state=w.active?w.confirmed?'активная':'ожидающая':w.confirmed?'сохранённая':'прерывистая'
   list.set(k,w.label+' · '+w.status+' ×'+w.count+(w.mil?' · MIL':'')+' · '+state)
  }
  return [...list]
 },
 freeze(){return [...this.memo[this.unit].values()].flatMap(w=>w.frame||[])},
 graph(rows,btn){
  const data=this.paused?this.stopped:rows
  return btn('pause',this.paused?'Продолжить':'Пауза')+diag.graph(data||rows,btn)
 },
 log(){
  if(!this.paused&&this.link())diag.log(this.live())
 },
 // Для диагностики сообщаем результат контроля тока драйвера или контакта.
 // В потоке данных токи, недоступные блоку, не публикуются.
 tests:{
  pump:['Бензонасос · K2','','PUMP',.5],fan:['Вентилятор · K3','K3','FAN',1],
  ...Object.fromEntries(['INJ','COIL'].flatMap(k=>[1,2,3,4].map(i=>[k+i,[(k==='INJ'?'Форсунка ':'Первичная цепь ')+i,k+i,k+i,.2]]))),
  etb:['Дроссель','ETB','ETB',.25],evap:['Адсорбер','EVAP','EVAP',.1],
  horn:['Сигнал · K5','K5','HORN',.2],lights:['Мигание фар','LIGHT','LEFT',.2],heat:['Обогрев · K6','K6','HEAT',.2]
 },
 allowed(k){return ['horn','lights','heat'].includes(k)?this.unit==='09':this.unit==='01'},
 testRows(k){
  const [name,,edge,min]=this.tests[k],s=electrical()
  const ok=s.edges[edge].i>min&&(k!=='lights'||s.edges.RIGHT.i>min)
  const pause=k==='lights'&&s.flashOff
  return [['Команда',name+' · вкл'],['Ответ цепи',pause?'пауза':k==='fan'&&s.fan>29?'перегрузка':ok?'нагрузка включена':'нет тока нагрузки']]
 },
 report(codes){
  const report=['AutoLab • GREBEN SCAN G1',...[...this.identity(),...this.rows(codes),...this.live(),...this.freeze(),...this.history].map(r=>r.join('   ')),'История измерений',this.live().map(r=>r[0]).join(';'),...diag.logs.map(row=>row.map(v=>Number.isFinite(v)?v:'').join(';'))]
  traces.download('AutoLab-G1.txt',new Blob([report.join('\n')],{type:'text/plain;charset=utf-8'}))
 }
}
g1.reset()
wiring.hooks.push(()=>g1.reset())
