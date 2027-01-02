// AutoLab 0.9.0. Один граф для всех приборов. Направление тока a → b,
// E — подъём потенциала вдоль ветви. Разрыв исключается из матрицы.
// Числа в графе — индексы щупов. Плавающий остров не заземляем искусственно.
function solve(nodes,edges,fixed={},inject=null){
 const reach=new Set(Object.keys(fixed).map(Number))
 let grew=true
 while(grew){
  grew=false
  for(const {a,b} of edges){
   if(reach.has(a)!==reach.has(b)){reach.add(a);reach.add(b);grew=true}
  }
 }
 const free=nodes.filter(n=>reach.has(n)&&!(n in fixed))
 const n=free.length,ui=new Map(free.map((v,i)=>[v,i]))
 const G=Array.from({length:n},()=>new Float64Array(n)),rhs=new Float64Array(n)
 for(const {a,b,r,E=0} of edges){
  const i=ui.get(a),j=ui.get(b),g=1/Math.max(r,1e-9)
  if(i!==undefined){G[i][i]+=g;rhs[i]+=g*((fixed[b]??0)-E)}
  if(j!==undefined){G[j][j]+=g;rhs[j]+=g*((fixed[a]??0)+E)}
  if(i!==undefined&&j!==undefined){G[i][j]-=g;G[j][i]-=g}
 }
 if(inject){
  if(ui.has(inject.a))rhs[ui.get(inject.a)]+=inject.amp
  if(ui.has(inject.b))rhs[ui.get(inject.b)]-=inject.amp
 }
 // Прежний метод Гаусса с выбором ведущей строки. Пропускаем нулевые
 // коэффициенты, чтобы перестроение большой сети не блокировало жесты.
 for(let c=0;c<n;c++){
  let p=c
  for(let j=c+1;j<n;j++)if(Math.abs(G[j][c])>Math.abs(G[p][c]))p=j
  if(p!==c){[G[c],G[p]]=[G[p],G[c]];[rhs[c],rhs[p]]=[rhs[p],rhs[c]]}
  for(let j=c+1;j<n;j++){
   if(!G[j][c])continue
   const m=G[j][c]/G[c][c]
   for(let k=c+1;k<n;k++)G[j][k]-=m*G[c][k]
   rhs[j]-=m*rhs[c]
  }
 }
 const V=nodes.map(i=>fixed[i]??null)
 for(let i=n-1;i>=0;i--){
  let s=rhs[i]
  for(let j=i+1;j<n;j++)s-=G[i][j]*V[free[j]]
  V[free[i]]=s/G[i][i]
 }
 return V
}
// M66 подаёт ток от красного вывода к чёрному. Для одного выпрямителя
// достаточно двух вариантов проводимости. Ветвь с порогом -E оставляем
// только при прямом токе. Параллельные сопротивления остаются в матрице.
function diodeProbe(nodes,passive,diode,a,b,amp=.001,limit=2){
 if(a===b)return 0
 const read=edges=>solve(nodes,edges,{[b]:0},{a,b,amp})
 let v
 if(diode){
  const u=read([...passive,diode])
  if(u[diode.a]!=null&&u[diode.b]!=null&&u[diode.a]-u[diode.b]+diode.E>=-1e-10)v=u[a]
 }
 if(v==null)v=read(passive)[a]
 return v==null||v>limit+1e-9||v< -1e-9?Infinity:Math.max(0,v)
}
// Тот же закон гистерезиса применяется к снятому реле на стенде.
function relayState(item,voltage,held){
 if(!item)return false
 if(item.faults.has('weld'))return true
 return !item.faults.has(1)&&Math.abs(voltage)>=(held?item.electric.release:item.electric.pickup)
}
function relayClosed(item,held,pin){
 return !!item&&!!held&&!item.faults.has('both')&&!item.faults.has('open'+pin)
}
function relayContact(item,pin='87'){
 if(item.faults.has('wear'+pin))return .35
 return item.faults.has(2)?2:item.faults.has('wear')?.35:.006
}
class PowerNetwork{
 constructor(){
  const pin=this.pin={'B+':0,'B-':5,A30:1,A87:2,A86:6,A85:7,'P+':3,'P-':4}
  for(const [id,[a,b]] of Object.entries(fusePins)){pin[id+'a']=a;pin[id+'b']=b}
  for(const [id,ids] of Object.entries(relayPins))ids.forEach((n,i)=>pin[id+'.'+[30,85,86,87,'87b'][i]]=n)
  const add=(key,label)=>pin[key]=names.push(label||key)-1
  names[5]='АКБ −'
  for(const k of ['BUS','G1','G2','EGND','SGND','KL15','EPWR','VREF','ECP','ECF','FAN+','FAN-','O2HA','O2HB','D+','START+','ETB+','ETB-'])add(k)
  for(const id in sensors)add(id,sensors[id][0]+' · сигнал')
  for(let i=1;i<=4;i++)for(const k of ['C','I']){
   for(const sign of ['+','-'])add(k+i+sign,(k==='C'?'Катушка ':'Форсунка ')+i+' '+sign)
   if(k==='C'){
    add('C'+i+'G','Катушка '+i+' / 2 · силовая масса')
    add('C'+i+'S','Катушка '+i+' / 4 · сигнальная масса')
    names[pin['C'+i+'+']]='Катушка '+i+' / 1 · питание'
    names[pin['C'+i+'-']]='Катушка '+i+' / 3 · управление'
   }
   add('E'+k+i,'ЭБУ · '+k+i)
  }
  Object.assign(pin,{B30:relayPins.K3[0],B85:relayPins.K3[1],B86:relayPins.K3[2],B87:relayPins.K3[3],
   FEED:pin.F3b,O2:pin.O2A,HALL:pin.CMP,VRP:pin.CKP,VRM:pin.SGND})
  for(const n of ['OBD16','OBD4','CANH','CANL','ALT.OUT','ALT.G'])add(n)
  busCAN.init(add)
  for(const k of ['H','L'])busCAN.lines.set(pin['CAN'+k],[k,null])
  inputs.init(add)
  // Свободные щупы не подключены к потенциалу автомобиля.
  add('TIP.R','Красный снят');add('TIP.B','Чёрный снят')
  this.nodes=names.map((_,i)=>i)
  this.reset()
 }
 reset(){
  this.battery={soc:1,soh:1,temp:24,parasitic:0,capacity:60,r:.009,polar:0,bad:false}
  this.alternator=true;this.changes=new Map();this.shunts=new Map()
  this.state={};this.last=null;this.key='';this.time=0;this.clock=performance.now()
  this.trips=[];this.scale=1
 }
 // Подпись включает и прямые изменения старой песочницы. Чтение
 // приборов не расходует заряд и не ускоряет нагрев предохранителей.
 signature(){
  const bad=[]
  for(const [id,s] of stock.slots)if(s.part){
   const {faults,sensorFault,worn,clog,leak,jam}=s.part
   if(faults.size||sensorFault||worn||clog||leak||jam)bad.push([id,sensorFault,worn,clog,leak,jam,...faults])
  }
  return JSON.stringify([loom.bad,loom.temp,loom.until,thermal.rad,thermal.fanRpm,fuel.pressure,fuel.until,fuel.override,machine.angle,machine.fault,machine.rpm,kit.load,diag.bias,inputs.cat,inputs.down,busCAN.bad,busCAN.short,busCAN.off,busCAN.fault,inputs.bad,inputs.mode,inputs.fuel,inputs.speed,stock.stamp,bad,[...stock.wiring],[...disconnected],ign,engine,test,[...commands],
   this.battery,this.alternator,[...this.changes],[...this.shunts],coolant,airMode,$('gas').value,
   mm.k,mm.j,mm.sample,mm.fuses,$('pos').selectedIndex,$('neg').selectedIndex,this.time])
 }
 read(){
  // Фоновая перерисовка автомобиля не подключает шунт M66 со стенда.
  if(window.benchLab?.active&&labDevices.saved)return labDevices.saved.vehicle
  const key=this.signature()
  if(this.last&&key===this.key)return this.last
  let s,settled=false
  for(let pass=0;pass<22;pass++){
   s=this.build(this.state)
   // Отсечка большого КЗ раньше отпускания электромеханических реле.
   if(this.trip(s,0))continue
   if(JSON.stringify(this.state)===JSON.stringify(s.next)){settled=true;break}
   this.state=s.next
  }
  // Признак сходимости доступен тестам. Не кэшируем промежуточный
  // снимок при дребезге нелинейных ключей на границе срабатывания.
  s.settled=settled
  if(!settled){this.last=null;return s}
  this.last=s;this.key=this.signature()
  return s
 }
 trip(s,dt){
  let changed=false
  for(const id in fusePins){
   const p=stock.at(id)
   if(!p||p.faults.has(0))continue
   const ratio=Math.abs(s.edges[id].i)/p.electric.amp
   // Тепловая память принадлежит вставке. При 2 In время около 1 с.
   p.heat=Math.max(0,(p.heat||0)+dt*(ratio**2-1)/3)
   if(ratio>=8||p.heat>=1){
    p.faults.add(0);stock.record(p,'Перегорание',id)
    this.trips.push(id);changed=true
   }
  }
  if(s.edges.M66?.on&&Math.abs(s.edges.M66.i)>(mm.j===0?10:.2)){
   mm.fuses[mm.j]=true;changed=true
  }
  if(Math.abs(s.edges.bridge.i)>10){kit.load.trip=true;changed=true}
  return changed
 }
 tick(seconds){
  while(seconds>1e-8){
   // Первые импульсы при пуске и граница таймера K2 внутри крупного шага.
   const remaining=Math.max(fuel.until,fuel.override,window.lab?.deadline()||0)-this.time
   const s=this.read(),dt=Math.min(seconds,traces.active?.025:Infinity,engine===1&&machine.rpm<115?.02:.25,remaining>1e-8?remaining:Infinity)
   traces.step(s,dt)
   seconds-=dt
   const b=this.battery,i=s.edges.BAT.i
   physics.storage(s,b,i,dt)
   busCAN.step(s,dt)
   mix.step(s,dt)
   machine.step(s,dt)
   fuel.step(s,dt)
   thermal.step(s,dt)
   loom.step(s,dt)
   inputs.sample(s,dt)
   this.trip(s,dt)
   this.time+=dt
   window.lab?.expire()
   order.monitor(s,dt)
  }
  return this.read()
 }
 build(st){
  const P=this.pin,B=this.battery,edges={},active=[],loads=[],next={},switches={},run=engine===2
  const at=id=>stock.at(id),R=id=>at(id)?.electric.ohms??stock.slots.get(id).ohms
  const pin=k=>typeof k==='number'?k:P[k]
  const add=(id,a,b,r,on=true,kind='провод',E=0)=>{
   const change=this.changes.get(id),damage=loom.delta(id,this.time)
   // У нулевого реостата остаётся контактная площадка. Матрица
   // и расчёт тока должны использовать одно и то же сопротивление.
   const extra=Number.isFinite(change)&&change>0?change:0
   const resistance=Math.max(.0001,r+extra+(Number.isFinite(damage)?damage:0))
   if(!Number.isFinite(resistance)||!Number.isFinite(E)||pin(a)==null||pin(b)==null)
    throw Error('Некорректная ветвь '+id)
   const e=edges[id]={id,a:pin(a),b:pin(b),r:resistance,on:!!on&&change!==Infinity&&damage!==Infinity,kind,E,i:0,u:null}
   if(kind==='провод'||kind==='разъём'||id.startsWith('w_'))e.wire=wiring.wire(e,r)
   if(e.on)active.push(e)
   return e
  }
  const temp=thermal.rad
  const battery=physics.battery(B),fail=machine.fault
  add('BAT',5,0,battery.r+(st.charge?.13+4*B.soc**80:0),true,'АКБ',battery.v)
  add('w_bat',0,'BUS',R('BATP')+(fail.terminal?.075:0),linked('BATP'),'клемма +')
  add('w_g1b','G2',5,R('BATN')+(fail.earth?.08:0),linked('BATN'),'клемма −')
  add('REST','BUS','G2',12.6/Math.max(.0001,B.parasitic),!ign&&B.parasitic>0,'утечка')
  add('w_g1a','G1','G2',.003)
  add('w_g2','J.EGND','G2',.004)
  add('w_sgnd','SGND','EGND',.01)
  const generating=run&&linked('ALT')&&this.alternator
  // Эквивалент регулятора и одностороннего выпрямителя с падением 0,65 В.
  const reg=physics.alternator(machine.speed(),fail,B)
  add('altEarth','ALT.G','G2',fail.altEarth?.075:.0002)
  add('ALT','ALT.G','D+',.00035,generating,'генератор',reg.target+.65)
  add('DIODE','D+','ALT.OUT',.00025,generating&&st.diode,'диод',-.65)
  add('altCable','ALT.OUT','BUS',.00025,!fail.altCable)
  add('KEY','BUS','KL15',.004,ign,'замок')
  for(const [id,[a,b]] of Object.entries(fusePins)){
   const via=parts[id].via
   add('w_b'+id.slice(1),via==='K1'?(['F3','F4'].includes(id)?'K1.87':'K1.87b'):via==='15'?'KL15':'BUS',a,.004)
   add(id,a,b,R(id),stock.good(id),'предохранитель')
  }
  add('w_pwr','F1b','J.EPWR',.01,linked('ECU'),'разъём')
  add('IGN','F2b','EGND',120,linked('ECU'),'вход ЭБУ')
  const drive=st.ecu&&linked('ECU')
  // Без достоверного сигнала педали ЭБУ переводит мотор на холостой ход.
  const gas=st.throttle?Math.min(+$('gas').value,st.air?100:35)*(fail.dirty?.49:1):0
  const rpm=machine.speed()
  const relayInputs=['BUS','F5b','F8b','F11b','F13b','F14b']
  const request=[st.feed&&linked('ECU'),drive&&fuel.request(st),drive&&(commands.has('K3')||st.cooling),
   engine===1&&!fail.noStart||commands.has('K4'),commands.has('K5'),commands.has('K6')]
  for(const [id,[a,b,c,d,second]] of Object.entries(relayPins)){
   const n=Number(id[1]),part=at(id),ctl=n===2?'ECP':n===3?'ECF':b
   add(n===2?'w_p30':n===3?'w_f30':id+'.30',relayInputs[n-1],a,.005)
   add(n===2?'w_86':n===3?'w_386':id+'.86','F2b',c,.02)
   if(ctl!==b)add(n===2?'w_85':'w_385',b,'J.'+ctl,.015,n!==2||!f.has(7))
   add(id+'.85',ctl,'EGND',.06,request[n-1],'ключ управления')
   add(id+'.coil',c,b,R(id),part&&!part.faults.has(1),'обмотка')
   // Общий привод, два независимых нормально разомкнутых контакта K1.
   switches[id]=relayClosed(part,st[id],'87')
   if(second!=null){
    switches.K1b=relayClosed(part,st[id],'87b')
    add('K1b',a,second,part?relayContact(part,'87b'):.006,switches.K1b,'контакт')
   }
   add(id,a,d,part?relayContact(part):.006,switches[id],'контакт')
  }
  add('w_p87',2,3,.008,!f.has(3))
  add('w_pm',4,'G1',.006,!f.has(4))
  add('PUMP',3,4,R('PUMP'),linked('PUMP'),'электродвигатель')
  add('X1.short',3,'G1',.012,f.has(5),'КЗ')
  add('w_f87','B87','FAN+',.01)
  add('w_fm','FAN-','G2',.01)
  add('w_o2h','F6b','O2HA',.016)
  add('w_o2g','O2HB','EGND',.04,drive&&run&&coolant<70,'транзистор')
  function load(id,name,a,b,r,on=true,kind='резистор'){
   const e=add(id,a,b,r,on,kind)
   loads.push({name,p:e.a,r,id,active:e.on})
  }
  load('ECU','ЭБУ','EPWR','EGND',ign?24:1200,linked('ECU'))
  // Эквивалентное сопротивление растёт с оборотами из-за противо-ЭДС.
  const fanMotor=at('FAN'),fanR=R('FAN')+(fanMotor?.jam?0:thermal.fanRpm/2000)+(fanMotor?.worn?2:0)
  load('FAN','Вентилятор','FAN+','FAN-',fanR,!machine.fault.fan&&linked('FAN'),'электродвигатель')
  load('SOL','Втягивающее','K4.87','G2',2,!fail.solenoid&&linked('SOL'),'обмотка')
  add('SOL.contact','BUS','START+',fail.contacts?.065:.002,st.sol&&!fail.startCable,'контакт')
  add('START','START+','G2',machine.fault.starter?.13:.056,linked('START'),'электродвигатель')
  loads.push({name:'Обогрев λ1',id:'HTR'})
  const flashOff=commands.has('LIGHT')&&Math.floor(this.time*3)%2===1
  load('EVAP','Адсорбер','F12b','EGND',R('EVAP'),drive&&linked('EVAP')&&(commands.has('EVAP')||run&&coolant>60&&gas>4),'обмотка')
  const pulse=drive&&engine>0&&st.ckp
  for(let i=1;i<=4;i++)for(const k of ['I','C']){
   const inj=k==='I',id=(inj?'INJ':'COIL')+i,w='w_'+k.toLowerCase()+i
   add(w+'p',inj?'F3b':'F4b',k+i+'+',.018)
   const command=pulse||drive&&commands.has(id)
   if(inj){
    load(id,'Форсунка '+i,k+i+'+',k+i+'-',R(id),linked(id),'обмотка')
    add(w,k+i+'-','J.E'+k+i,.014)
    add('T'+k+i,'E'+k+i,'EGND',.045,command,'транзистор')
   }else{
    // Встроенный коммутатор получает управляющий импульс относительно
    // сигнальной земли. Силовой ток не протекает через выход ЭБУ.
    const c='C'+i
    add(w,c+'-','J.E'+c,.014)
    add(w+'g',c+'G','G2',.009)
    add(w+'s',c+'S','SGND',.018)
    add('T'+c,'VREF','E'+c,47,command,'ключ управления')
    add('Gate'+i,c+'-',c+'S',10000,linked(id),'вход коммутатора')
    load(id,'Катушка '+i,c+'+',c+'G',R(id)+2.2,linked(id)&&!!st['gate'+i],'коммутатор')
   }
  }
  add('OBD.plus','F9b','OBD16',.016)
  add('OBD.mass','OBD4','G2',.01)
  busCAN.build(add,st,this.time)
  load('OBD','Диагностика','OBD16','OBD4',ign?180:2400)
  for(const [id,a,r,type,on] of [
   ['DASH','F10b',25,'приборы',true],
   ['HORN','K5.87',3,'сигнал',true],['HEAT','K6.87',1.1,'обогрев',true],
   ['SOCKET','F15b',6,'розетка',commands.has('F15')],['WIPER','F16b',3,'электродвигатель',commands.has('F16')],
   ['LEFT','F17b',3.2,'лампа',!flashOff],['RIGHT','F18b',3.2,'лампа',!flashOff],
   ['EGR','K1.87b',R('EGR'),'обмотка',run&&drive&&linked('EGR')&&coolant>65&&gas>10&&gas<65]
  ])load(id,type,a,'G2',r,on,type)
  add('ETB.feed','K1.87b','ETB+',.02,drive)

  // Скважность ШИМ 200 Гц определяет средний ток привода. Сопротивление
  // ключа и обмотки для расчёта сети приведены к полному периоду.
  const pwm=drive&&commands.has('ETB')?.55:drive&&run?Math.min(.98,.4+gas*.0058):0
  add('ETB.cmd','ETB-','EGND',pwm?(R('TPS')+.05)/pwm-R('TPS'):.05,pwm>0,'транзистор')
  // Общая опора и масса. NTC образуют делители с подтяжками ЭБУ.
  add('REF','EGND','VREF',.5,drive,'опорное питание',5)
  const air=22+(coolant-24)*.17,throttle=commands.has('ETB')&&linked('ETB')&&drive?28:run&&linked('ETB')?4+diag.bias+.9*gas:4
  const hot=run&&mix.heat>.7
  const lambda=lambdaWave(this.time)
  const param={ECT:coolant,IAT:air,RAD:temp,APP:+$('gas').value,TPS:throttle,
   MAF:rpm*(.0034+gas*.000107),MAP:run?32+gas*.66:rpm?77:101,
   O2A:hot?lambda:0,O2B:run&&coolant>60?inputs.down:0,
   KS:inputs.knock(this.time,rpm)}
  inputs.build({add,param,run,drive,rpm,net:this,at,R,st})
  for(const [n,r] of this.shunts)add('short.'+n,+n,'G2',r,true,'утечка')
  const a=$('pos').selectedIndex,b=$('neg').selectedIndex
  const attached=!probes66.loose(a)&&!probes66.loose(b)
  if(attached&&a!==b&&!mm.sample&&((mm.k===7&&mm.j===0)||(mm.k===6&&mm.j===1)))
   add('M66',a,b,mm.j===0?.01:1,!mm.fuses[mm.j],'шунт M66')
  kit.attach(add)
  loom.stamp(add,edges)
  if(attached&&a!==b&&mm.j===3&&[1,2,9,10,11].includes(mm.k)&&!mm.sample)add("input66",a,b,1e7,true,"вход M66")
  const V=physics.regulate(this.nodes,active,edges.ALT,reg.limit)
  const diff=(a,b)=>V[pin(a)]==null||V[pin(b)]==null?null:V[pin(a)]-V[pin(b)]
  for(const e of Object.values(edges)){
   e.u=diff(e.a,e.b)
   if(e.on&&e.u!=null)e.i=(e.u+e.E)/e.r
   if(Math.abs(e.i)<1e-8&&Math.abs(e.u+e.E)<1e-8)e.i=0
  }
  for(const l of loads)l.i=edges[l.id].i
  next.diode=generating&&edges.altCable.on&&edges.altEarth.on&&(st.diode?edges.DIODE.i>=-1e-7:diff('D+','ALT.OUT')>.65)
  next.charge=edges.BAT.i<0
  next.feed=diff('F2b','EGND')>6&&diff('EPWR','EGND')>6
  // F1 и F2 питают ЭБУ независимо от его выходного реле.
  next.ecu=!!(next.feed&&linked('ECU'))
  next.sol=edges.SOL.i>(st.sol?2:4)
  next.mafPower=edges['MAF.power'].i>.04
  next.cmp=inputs.check('CMP',edges)&&diff('VREF','SGND')>4&&edges.w_sgnd.on&&!['ground','plus','invalid','offset'].includes(inputs.fault('CMP'))
  next.ckp=timing.valid(rpm)&&!['ground','plus','invalid'].includes(inputs.fault('CKP'))&&inputs.check('CKP',edges)&&edges.CKP.u!=null&&edges['CKP.input'].on&&edges.w_sgnd.on&&edges.CKP.r<5000
  next.heater=edges.HTR.i>.2
  for(const id in relayPins){
   const coil=edges[id+'.coil']
   next[id]=relayState(at(id),coil.on?coil.u:0,st[id])
  }
  const I=edges.PUMP.i,pressure=fuel.pressure
  // Пересчёт напряжения делителей обратно в данные диагностики.
  // Обрыв общей опоры влияет на все каналы, в том числе педаль.
  const ref=diff('VREF','SGND'),signals={}
  for(const id in sensors)signals[id]=diff(id,'SGND')
  for(const id of ['IAT','ECT','RAD']){
   const u=signals[id]
   const ratio=2200*u/(ref-u)/R(id)
   param[id]=ref>4&&ratio>0&&inputs.check(id,edges)&&edges[id+'.pull'].on&&edges.w_sgnd.on?1/(1/298.15+Math.log(ratio)/3500)-273.15:null
  }
  for(const id of ['APP','TPS','MAF','MAP']){
   const offset=['APP','TPS'].includes(id)?.1:.08
   param[id]=ref>4&&signals[id]>.03*ref&&signals[id]<.99*ref&&inputs.check(id,edges)&&edges[id+'.supply'].on&&edges.w_sgnd.on?Math.max(0,(signals[id]/ref-offset)*(id==='MAF'?100:125)):null
  }
  const agreement=ref>4&&Math.abs(signals.APP-2*diff('APP2','SGND'))<.2&&Math.abs(signals.TPS+diff('TPS2','SGND')-ref)<.2
  const ctl=physics.control(param,airMode,ref,rpm,gas,agreement)
  next.pair=agreement
  next.throttle=agreement&&param.APP!=null&&param.TPS!=null&&edges.ETB.i>.25
  next.air=param[airMode]!=null
  next.cooling=run&&(!Number.isFinite(param.ECT)||param.ECT>154||param.RAD==null||param.ECT>=(st.cooling?89:93))
  for(let i=1;i<=4;i++){
   const gate=edges['Gate'+i]
   next['gate'+i]=gate.on&&gate.u>2.5&&gate.i>.0002
  }
  const cylinders=[1,2,3,4].map(n=>physics.compression(n)>.45&&linked('INJ'+n)&&linked('COIL'+n)&&linked('SPARK'+n)&&
   (!engine||fuel.flow(n)>.4&&edges['INJ'+n].i>.25&&edges['COIL'+n].i>1))
  const startOK=machine.crank(edges.START.i)>=115
  const warnings=[!run||cylinders.includes(false)||!next.ecu,edges.OIL.on,edges.ALT.i<.1||diff('BUS','G2')<13]
  const online=busCAN.status(edges,next)
  const panel=edges.DASH.i>.2&&edges["CAN.17load"].u>7
  return {control:ctl.value,substitutes:ctl.substitutes,bridge:!!fail.bridge,reg,flashOff,pwm,online,cylinders,signals,ref,edges,active,next,V,diff,loads,switches,param,pressure,hot,rpm,gas,fan:edges.FAN.i,
   result:{closed:switches.K2,I,V,pressure},bus:Math.abs(diff('BUS','G2'))<1e-7?0:diff('BUS','G2')??0,
   panel,warnings:warnings.map(flag=>panel&&flag),ecu:next.ecu,obd:edges.OBD.i>.03,
   crank:startOK,ready:edges.SOL.on&&edges.START.on&&stock.good('F11')&&stock.good('K4')&&diff('BUS','G2')>=8}
 }
 // Развёртка использует рассчитанные уровни питания, управляющего
 // транзистора и сигнальных цепей. Фаза задаётся временем выборки.
 signal(s,id,t){
  if(!s)return 0
  const {rpm,edges,diff}=s
  if(id==='АКБ')return kit.wave(s,0,t)
  if(id==='Генератор')return kit.wave(s,this.pin['D+'],t)
  if(id==='Насос')return kit.wave(s,3,t)-kit.wave(s,4,t)
  if(id==='Дроссель')return diff('TPS','SGND')??0
  if(!rpm)return 0
  if(id==='ДПКВ')return inputs.check('CKP',edges)&&!['plus','ground'].includes(inputs.fault('CKP'))?timing.vr(t,rpm)*1e7/(1e7+edges.CKP.r):0
  if(!s.ecu)return 0
  if(id==='ДПРВ')return s.next.cmp&&inputs.cam(t,rpm)?.98*diff('VREF','SGND'):0
  if(id==='Лямбда 1')return s.hot&&edges.O2A.on?lambdaWave(t)*1e7/(1e7+edges.O2A.r):0
  const i=+id.at(-1),inj=id.startsWith('Ф'),k=(inj?'I':'C')+i
  if(!inj)return timing.active(t,s,false,i)?diff(k+'-','EGND')??0:diff(k+'S','EGND')??0
  if(!edges['T'+k]?.i)return 0
  return diff(k+(timing.active(t,s,inj,i)?'-':'+'),'EGND')??0
 }
 diodeDrop(a,b){
  // В остановленном генераторе выпрямитель может открыться от тока
  // прибора. ЭДС внешних источников проверяет защита LIVE до этого вызова.
  const s=this.read(),d=s.edges.DIODE
  const paths=s.active.filter(e=>e!==d).map(({a,b,r})=>({a,b,r}))
  return diodeProbe(this.nodes,paths,this.changes.get(d.id)===Infinity?null:d,a,b)
 }
 // Сопротивление между щупами: тестовый ток 1 А, второй щуп принят
 // за ноль. Независимые ЭДС подавлены. Учитываются параллельные пути.
 ohms(a,b){
  const paths=this.read().active.map(e=>({...e,E:0}))
  return solve(this.nodes,paths,{[b]:0},{a,b,amp:1})[a]??Infinity
 }
}
function lambdaWave(t){return mix.o2+(mix.delay-mix.o2)*(1-Math.exp(-Math.max(0,t-network.time)/.16))}
