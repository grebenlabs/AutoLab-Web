// Каждый сценарий содержит воспроизводимый дефект и наблюдаемый эффект.
// Метод failed проверяет причину, symptom — её проявление при контроле.
const lessons={
 catalog:[],repairs:{},
 init(){
  const add=(id,group,title,cause,measure,apply,failed,symptom,price,seat='',repair=null)=>{
   if(repair)this.repairs[id]={cause,repair,price,failed}
   if(this.catalog.some(z=>z.id===id))throw Error('Повтор идентификатора '+id)
   const wire=!seat&&!repair
   const component=seat||(['open','closed'].includes(id)?'Термостат':id)
   const defect=wire?'Обрыв провода':id.startsWith('CAN')?'Нет питания блока':
    id.startsWith('clog')?'Засор':id.startsWith('leak')?'Негерметичность':
    id==='K2R'?'Повышенное сопротивление контактов':id==='APP5'?'Замыкание опоры на массу':
    seat?cause.split(' · ').at(-1):cause
   const work=wire?'Замена участка':seat?'Замена детали':'Ремонт системы'
   const warm=({closed:90,open:85,cat:75,vacuum:75})[id]||0
   const condition=warm?'Прогрев до '+warm+' °C':id==='starter'?'Прокрутка':
    seat?.startsWith('F')||seat?.startsWith('K')?'Проверка цепи и снятой детали':'Зажигание и контрольный пуск'
   const methods=['Проверка узла до и после ремонта']
   if(seat||wire||['ALT','BAT'].includes(id))methods.push('Мультиметр M66')
   if(wire)methods.push('Осмотр проводки')
   if(seat&&parts[seat]?.amp)methods.push('Осмотр вставки')
   if(seat&&stock.at(seat).compatible.length>1)methods.push('Диагностическая перестановка')
   if(group!=='Питание'||['K2','K3','F5','F8'].includes(id))methods.push('Сканер G1')
   this.catalog.push({observable:(s,d)=>evidence.context(this.byId.get(id),s,d),component,defect,work,warm,condition,methods,difficulty:warm?3:wire||repair?2:1,
    confirmation:'Проверить сборку, запуск и DTC'+(warm?' после прогрева':''),
    compatible:other=>this.compatible(id,other.id),id,group,title,cause,measure,apply,failed,symptom,price,seat,
    initial:'Ключ 0 · двигатель остановлен · 24 °C',time:seat?12:18,
    hints:['Система · '+group,measure,cause],requiresStart:true,clear:true})
  }
  for(const id of ids){
   if(id==='F7')continue
   const p=parts[id],fuse=!!p.amp
   const measurement=fuse?'Проверьте обе площадки '+id+' под нагрузкой и вставку вне цепи':'Проверьте сопротивление 85–86 на снятом '+id
   add(id,'Питание','Не работает цепь «'+p.title+'»',id+(fuse?' · перегорела вставка':' · оборвана обмотка'),measurement,
    ()=>stock.toggleFault(id),()=>!stock.good(id),s=>!s.edges[id+(fuse?'':'.coil')].on,stock.slots.get(id).price,id)
  }
  for(let n=1;n<=4;n++)for(const type of ['COIL','SPARK','INJ']){
   const id=type+n,z=stock.slots.get(id)
   add(id,type==='INJ'?'Впрыск':'Зажигание','Мотор трясётся, есть пропуски в цилиндре '+n,z.name+' №'+n+' · обрыв',
    'Сравните с соседним цилиндром и проверьте, переместится ли P030'+n,
    ()=>stock.toggleFault(id),()=>!stock.good(id),s=>!s.cylinders[n-1],z.price,id)
  }
  for(const id of Object.keys(sensors)){
   const pin=inputs.pins[id].find(x=>x.key==='S'),wire='X.'+pin.name
   const complaint={CKP:'Не запускается',CMP:'Затяжной запуск',ECT:'Вентилятор работает на холодном двигателе',
    TPS:'Не реагирует на газ',APP:'Нет отклика педали',O2A:'Не включается коррекция смеси'}
   add(wire,'Проводка',complaint[id]||'Нет показаний · '+sensors[id][0],'Обрыв '+wire,
    'Сравните '+pin.name+' и XЭБУ '+(inputs.ecu.indexOf(id)+1),()=>{
     if(['MAP','MAF'].includes(id))airMode=id
     network.changes.set(wire,Infinity)
    },()=>network.changes.has(wire),s=>!s.edges[wire].on,300)
  }
  for(const id of ['w_pm','w_p87','w_85','w_f87','w_g2','w_b11']){
   const pump=['w_pm','w_p87','w_85'].includes(id)
   add(id,'Проводка',pump?'Не слышно прокачки':id==='w_f87'?'Не включается вентилятор':'Автомобиль не заводится',
    'Обрыв '+id,'Прозвоните '+id+' при ключе в положении 0',()=>network.changes.set(id,Infinity),
    ()=>network.changes.has(id),s=>!s.edges[id].on,300)
  }
  const part=(seat,key,title,cause,measure,symptom)=>add(key,'Топливо',title,cause,measure,
    ()=>stock.at(seat)[key]=true,()=>!!stock.at(seat)?.[key],symptom,stock.slots.get(seat).price,seat)
  part('PUMP','worn','Не развивает мощность','Износ насоса','Проверьте давление при прокачке',s=>s.pressure<2.5)
  // Сохраняем старые идентификаторы для повторного запуска прежних задач.
  for(let n=1;n<=4;n++)for(const type of ['leak','clog']){
   const leak=type==='leak',seat='INJ'+n
   const key=n===(leak?2:3)?type:type+n
   add(key,'Топливо',leak?'Долго запускается после стоянки':'Пропуски под нагрузкой',
    (leak?'Течёт форсунка ':'Засор форсунки ')+n,leak?'Проверьте падение давления после остановки':'Ток есть, подача снижена',
    ()=>stock.at(seat)[type]=true,()=>!!stock.at(seat)?.[type],leak?()=>fuel.out>0:s=>!s.cylinders[n-1],
    stock.slots.get(seat).price,seat)
  }
  add('APP5','Дроссель','Отказ нескольких датчиков','Замыкание в APP','Проверьте 5 В до и после отключения педали',
   ()=>inputs.set('APP','short5'),()=>inputs.fault('APP')==='short5',s=>s.ref<1,stock.slots.get('APP').price,'APP')
  add('K2R','Топливо','Низкое давление топлива','Подгорели контакты K2','Измерьте падение 30–87 при прокачке',
   ()=>f.add(2),()=>f.has(2),s=>s.edges.K2.u>3,490,'K2')
  add('ALT','Зарядка','Горит индикатор АКБ','Генератор не отдаёт ток','Измерьте B+ после запуска',()=>network.alternator=false,
   ()=>!network.alternator,s=>s.edges.ALT.i===0,9600,'',()=>network.alternator=true)
  add('BAT','Запуск','Стартер не вращается','Дефект АКБ','Проверьте напряжение под нагрузкой',()=>network.battery.bad=true,
   ()=>network.battery.bad,s=>s.bus<11,6200,'',()=>{network.battery.bad=false;network.battery.soc=1})
  for(const [key,group,title,measure] of [
   ['open','Охлаждение','Термостат открыт','Сравните прогрев двух кругов'],['closed','Охлаждение','Термостат закрыт','Сравните температуру при 95 °C'],
   ['starter','Запуск','Изношен стартер','Проверьте ток при запуске'],['filter','Топливо','Засор фильтра','Проверьте скорость нарастания давления'],
   ['vacuum','Впуск','Подсос воздуха','Проверьте STFT на прогретом моторе'],['cat','Выпуск','Катализатор неэффективен','Сопоставьте оба зонда при 75 °C'],
   ['phase','ГРМ','Смещение фаз','Сравните фронты CKP и CMP']]){
   const check={open:()=>thermal.open===1,closed:()=>thermal.open===0,starter:s=>!s.crank,filter:s=>s.pressure<2,
    vacuum:()=>mix.ratio>1.1,cat:()=>inputs.cat===0,phase:()=>timing.offset()!==0}
   add(key,group,'Нарушена работа системы · '+group,title,measure,()=>machine.fault[key]=true,()=>!!machine.fault[key],check[key],1800,'',()=>delete machine.fault[key])
  }
  for(const [id,n] of busCAN.units)add('CAN'+id,'CAN','Нет ответа · '+n,'Питание CAN '+id,
   'Проверьте напряжение на контакте + блока '+id,()=>busCAN.bad[id]='power',()=>!!busCAN.bad[id],s=>!s.online[id],450,'',()=>delete busCAN.bad[id])
  this.byId=new Map(this.catalog.map(z=>[z.id,z]))
 },
 // Независимые повреждения одной цепи допустимы. Например, после
 // восстановления питания ЭБУ проявится обрыв форсунки. Исключаются
 // единые объекты ремонта и несовместимые конфигурации впуска.
 // Зависимость односторонняя. При обрыве питания повреждение нагрузки
 // остаётся доступным для проверки на столе, но не по динамической пробе.
 masked(z,s){
  const k=z.id,e=s.edges
  if(k.startsWith('X.'))return !s.ecu||(/^X[.](TPS|APP|MAF|MAP|ECT|CMP|RAD|IAT)/.test(k)&&s.ref<4)
  if(['worn','filter','w_pm','w_p87','K2R'].includes(k))
   return !s.switches.K2||!e.F5.on||k==='w_pm'&&!e.w_p87.on
  if(k==='ALT')return engine!==2
  if(/^(INJ|clog|COIL|SPARK)/.test(k))return !s.next.ckp||!e[/^(INJ|clog)/.test(k)?'F3':'F4'].on
  return false
 },
 recent:[], byId:null,
 compatible(a,b){
  const x=this.byId.get(a),y=this.byId.get(b)
  if(!x||!y||x.component===y.component)return false
  return !([a,b].some(k=>k.startsWith('X.MAP/'))&&[a,b].some(k=>k.startsWith('X.MAF/')))
 },
 key(list){return list.map(z=>z.id).sort().join('|')},
 // Seed остаётся частью заказа. Повтор явно указанного seed не зависит
 // от истории. Новый заказ с совпавшим составом получает следующий seed.
 generate(mode,seed){
  if(!Number.isInteger(mode)||mode<0||mode>6)throw Error('Неизвестный режим')
  if(!mode)return []
  const replay=seed!=null
  if(replay&&(!Number.isInteger(seed)||seed<0||seed>0xffffffff))throw Error('Seed от 0 до 4294967295')
  let number=replay?seed:crypto.getRandomValues(new Uint32Array(1))[0]
  for(let attempt=0;attempt<64;attempt++,number=(number+1)>>>0){
   let state=number
   const random=()=>{
    let n=state=(state+0x6d2b79f5)>>>0
    n=Math.imul(n^(n>>>15),n|1)
    n^=n+Math.imul(n^(n>>>7),n|61)
    return ((n^(n>>>14))>>>0)/4294967296
   }
   const count=mode>=5?2+Math.floor(random()*2):[0,1,2,3,1][mode]
   const list=this.choose(count,random),key=this.key(list)
   if(!replay&&this.recent.includes(key))continue
   list.seed=number
   if(!replay){this.recent.unshift(key);this.recent.length=Math.min(10,this.recent.length)}
   return list
  }
  throw Error('Нет нового варианта для этого режима')
 },
 choose(count,random=Math.random){
  const pool=this.catalog.slice(),out=[]
  // Частичная перестановка Фишера — Йетса без возвращения.
  for(let n=pool.length;n&&out.length<count;n--){
   const i=Math.floor(random()*n),item=pool[i]
   pool[i]=pool[n-1]
   if(out.every(x=>x.compatible(item)))out.push(item)
  }
  if(out.length!==count)throw Error('Недостаточно совместимых сценариев')
  return out
 }
}
