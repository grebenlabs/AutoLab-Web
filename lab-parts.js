// Каталог стенда. Номера электрических портов стабильны, их подписи можно
// менять независимо от идентификаторов проводников и положения на листе.
const labParts=(()=>{
 const data={},groups={},areas=[.35,.5,.75,1,1.5,2.5,4,6,10,16,25,35,50]
 const amps=[1,2,3,5,7.5,10,15,20,25,30,40,50,60,80,100]
 const palette=['#ed4754','#151c25','#955d43','#eaedf1','#4480ff','#38ccff','#24ce86','#ffc944','#ff8c38','#b691fa','#939ea9']
 const colorNames=['Красный','Чёрный','Коричневый','Белый','Синий','Голубой','Зелёный','Жёлтый','Оранжевый','Фиолетовый','Серый']
 let group
 function add(k,label,kind,pins,nom=0,unit='',faults=[],props={}){
  data[k]={k,label,kind,pins:pins?pins.split(' '):[],nom,unit,faults,group,...props}
  ;(groups[group]??=[]).push(k)
 }
 group='Питание'
 for(const n of [6,12,24])add('bat'+n,'АКБ '+n+' В','source','− +',+(n*1.05).toFixed(1),'В',['low','resist','open'],{r:.018})
 add('dc','Источник 0–30 В','source','− +',12,'В',['open','resist'],{r:.015})
 add('ref','Опора ЭБУ 5 В','source','− +',5,'В',['open','resist'],{r:.4})
 for(const [k,l,p] of [['body','Масса кузова','31'],['motorGround','Масса двигателя','31M'],['signalGround','Сигнальная масса','31S']])add(k,l,'earth',p)
 group='Защита и коммутация'
 for(const [k,l,a] of [['fuse','Ножевой',10],['mini','MINI',5],['maxi','MAXI',40],['link','Силовая вставка',80],['holder','Держатель',15]])
  add(k,l+' · предохранитель','fuse','1 2',a,'А',['blown','resist'])
 add('block','Монтажный блок ×4','block','1 2 3 4 5 6 7 8',10,'А',['open'])
 for(const [k,label,out] of [['no','4 контакта · НР','87'],['nc','4 контакта · НЗ','87a'],['change','5 контактов · 87/87a','87 87a'],['dual','5 контактов · 87/87b','87 87b'],['rd','с диодом','87'],['rr','с резистором','87']])
  add(k,'Реле '+label,'relay','30 85 86 '+out,80,'Ом',['coil','weld','resist','open',...(k==='dual'?['out1','out2']:[])])
 for(const [k,label,pins] of [['sw','Выключатель'],['push','Кнопка без фиксации'],['latch','Кнопка с фиксацией'],['pushNC','Кнопка НЗ'],['selector','Переключатель','30 87 87a'],['end','Концевик'],['key','Замок зажигания','30 15 50'],['thermo','Термовыключатель']])
  add(k,label,'switch',pins||'1 2',k==='thermo'?95:0,k==='thermo'?'°C':'',['open','weld','resist'])
 group='Нагрузки'
 for(const n of [5,21,55])add('bulb'+n,'Лампа '+n+' Вт','bulb','1 2',n,'Вт',['open'])
 add('dualBulb','Две нити 5/21 Вт','bulb','5 21 31',21,'Вт',['open'])
 add('testLamp','Контрольная лампа','bulb','1 2',3,'Вт',['open'])
 add('led','Светодиод','diode','A K',2,'В',['open','short'])
 for(const [k,l,r] of [['motor','Электродвигатель',2.4],['fan','Вентилятор',1.5],['pump','Бензонасос',2],['starter','Стартер',.068]])add(k,l,'motor','+ −',r,'Ом',['open','jam','worn'])
 for(const [k,l,r] of [['inj','Форсунка',12],['valve','Электромагнитный клапан',25],['horn','Звуковой сигнал',3],['heater','Обогрев стекла',1.1],['load','Резистивная нагрузка',12]])
  add(k,l,'load','1 2',r,'Ом',['open','resist'])
 add('coil','Катушка с коммутатором','coil','1 2 3 4',3,'Ом',['open','coil'])
 group='Электроника'
 for(const [k,l,r] of [['r','Резистор',6],['var','Реостат',100],['pot','Потенциометр',5000],['ntc','NTC',2500],['ptc','PTC',1000],['term','Терминатор CAN',120]])
  add(k,l,'resistor',k==='pot'?'1 2 3':k==='term'?'H L':'1 2',r,'Ом',['open','short','resist'])
 for(const k of ['diode','zener'])add(k,k==='zener'?'Стабилитрон':'Диод','diode','A K',k==='zener'?5.1:.65,'В',['open','short'])
 add('cap','Конденсатор','cap','+ −',1000,'мкФ',['open','short'])
 for(const k of ['npn','pnp','mos'])add(k,k==='mos'?'MOSFET':k.toUpperCase(),'transistor',k==='mos'?'D G S':'C B E',0,'',['open','short'])
 for(const k of ['pulse','pwm'])add(k,k==='pulse'?'Генератор импульсов':'Генератор ШИМ','pulse','− OUT',k==='pulse'?2:20,'Гц',['open'])
 group='Соединения'
 add('node','Точка соединения','node','●')
 for(const [k,l,n] of [['split','Разветвитель',3],['junction','Соединительная колодка',4],['strip','Клеммная колодка',6]])add(k,l,'junction',Array.from({length:n},(_,i)=>i+1).join(' '),0,'',['open','resist'])
 for(const [k,l,n] of [['plug','Одиночная фишка',3],['mate','Ответная часть',3],['obd','OBD-II',16]])add(k,l,'plug','',0,'',['open','resist'],{n})
 add('note','Надпись','note','');add('mark','Обозначение участка','note','')
 group='Датчики'
 for(const [k,l,nom,u] of [['ckp','ДПКВ 60−2',900,'об/мин'],['cmp','ДПРВ',900,'об/мин'],['hall','Датчик Холла',8,'Гц'],['temp','Температура NTC',25,'°C'],['press','Давление',50,'кПа'],['position','Положение',25,'%'],['app','Педаль',30,'%'],['level','Уровень топлива',55,'%'],['lambda','Кислородный датчик',1,'λ'],['map','ДАД',45,'кПа'],['maf','ДМРВ',15,'г/с']])
  add(k,l,'sensor',k==='app'?'5V S1 S2 G':['ckp','temp','level','lambda'].includes(k)?'S G':'5V S G',nom,u,['open','short','offset'])
 group='Контроллеры'
 for(const [k,l] of [['engine','ЭБУ двигателя'],['cool','Управление вентилятором'],['lights','Блок освещения'],['bcm','Бортовая сеть'],['controller','Универсальный блок']])
  add(k,l,'ecu','30 15 31 31S 5V AI DI LO HI PWM H L',25,'%', ['open','out1','out2'])
 group='Измерения'
 for(const [k,l] of [['volt','Вольтметр'],['amp','Амперметр'],['ohm','Омметр'],['logic','Логический индикатор'],['hz','Частотомер'],['jumper','Перемычка 10 А']])add(k,l,'meter','+ −')
 const faults={open:'Обрыв',low:'Разряд',resist:'Повышенное сопротивление',coil:'Обрыв обмотки',weld:'Залипание',short:'Пробой / КЗ',jam:'Заклинивание',worn:'Износ',blown:'Перегорел',offset:'Смещение сигнала',out1:'Обрыв выхода 1',out2:'Обрыв выхода 2'}
 function make(type,id,x,y,opts={}){
  const d=data[type]
  return {type,id,x,y,nom:d.nom,r:d.r??0,level:['thermo','ntc','ptc'].includes(type)?25:50,turn:0,on:false,locked:false,fault:'',label:'',n:d.n,...opts}
 }
 const pins=p=>data[p.type].kind==='plug'?Array.from({length:p.n},(_,i)=>String(i+1)):data[p.type].pins
 const label=(p,i)=>p.labels?.[i]||pins(p)[i]
 const size=p=>data[p.type].kind==='node'?[34,34]:[156,Math.max(108,Math.ceil(pins(p).length/2)*34+16)]
 // Координаты выводов вычисляются из корпуса, включая поворот и разъёмы.
 function offset(p,i){
  const n=pins(p).length
  if(n<=1)return [0,0]
  if(data[p.type].kind==='relay')return [[-78,-28],[-78,30],[78,30],[78,-28],[78,0]][i]
  const left=Math.ceil(n/2),side=i<left,rows=side?left:n-left
  return [side?-78:78,((side?i:i-left)-(rows-1)/2)*34]
 }
 function point(p,i){
  let [x,y]=offset(p,i)
  for(let a=0;a<p.turn;a++)[x,y]=[-y,x]
  return [p.x+x,p.y+y]
 }
 const pin=(p,i)=>p.id+'.'+i
 return {data,groups,areas,amps,colorNames,palette,faults,make,pins,label,size,offset,point,pin}
})()
