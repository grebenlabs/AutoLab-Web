// Наряд привязан к начальным экземплярам. Перестановка, выключение
// зажигания или стирание кодов не заменяет проверку физического состояния.
const order={
 seq:0,
 begin(list){
  Object.assign(this,{list,mode:kind(),previous:this.repeated||'',final:null,focus:'',rest:null,meterRest:null,cranking:null,
   pumpSince:Infinity,strictExam:kind()===6&&attempts.variant,seed:list.seed,serial:'GL-'+Date.now().toString(36).toUpperCase()+'-'+(++this.seq),date:new Date(),tries:0,hints:0,
   stable:0,run:0,answers:list.map(()=>({})),notes:{},observations:[],inspected:new Set(),control:null,changes:[],result:'',accepted:false})
  this.repeated=null
  list.forEach(z=>z.apply())
  this.initial=list.map(z=>z.seat&&stock.at(z.seat)?.uid)
 },
 // Чек хранит серийный номер снятой детали. Покупка исправного
 // дублёра для проверки оплачивается, перестановка старых деталей — нет.
 get purchases(){
  return [...stock.items.values()].filter(p=>p.isNew).map(p=>({
   name:p.name+' · '+p.origin+' · '+p.uid,price:p.price,seat:p.origin,
   replaces:p.replaces,uid:p.uid
  }))
 },
 get bill(){
  const needed=new Set(this.list.map((z,i)=>this.initial[i]||z.id))
  const rows=[...this.purchases,...this.changes,...wiring.replaced.map(id=>({name:id,price:300,seat:id}))]
  return rows.map(row=>{
   const key=row.uid?row.replaces:row.seat
   const required=needed.delete(key)
   return {...row,required,key}
  })
 },
 get cost(){return this.final?.cost??this.bill.reduce((a,x)=>a+x.price,0)},
 get minutes(){return Math.floor(((this.final?.end??Date.now())-this.date)/60000)},
 get norm(){return this.list.reduce((a,z)=>a+z.time,0)},
 get extra(){return this.bill.filter(x=>!x.required).length},
 get necessary(){return this.bill.length-this.extra},
 fixed(i){
  const z=this.list[i],uid=this.initial[i]
  return !z.failed()&&(!uid||stock.items.get(uid)?.location==='tray')&&
   this.bill.some(x=>x.required&&x.key===(uid||z.id))
 },
 get penalties(){
  if(this.final)return this.final.penalties
  const all=this.bill.filter(x=>!x.required).map(x=>['Лишняя замена · '+x.name,8])
  if(this.hints)all.push(['Подсказки × '+this.hints,5*this.hints])
  if(this.tries)all.push(['Ошибочные попытки × '+this.tries,6*this.tries])
  if(this.minutes>this.norm)all.push(['Превышено время, мин · '+(this.minutes-this.norm),this.minutes-this.norm])
  return all
 },
 get score(){return this.final?.score??Math.max(0,100-this.penalties.reduce((sum,p)=>sum+p[1],0))},
 summary(){
  const rows=[['Устранено неисправностей',this.list.filter((_,i)=>this.fixed(i)).length],
   ['Найдено первопричин',this.diagnosed?.()??0],['Необходимые замены',this.necessary],
   ['Лишние замены',this.extra],['Стоимость ремонта',this.cost+' ₽'],['Подсказки',this.hints],
   ['Время диагностики',this.minutes+' мин'],['Ошибочные попытки сдачи',this.tries],['Оценка',this.score+'%']]
  return '<section>'+rows.map(([k,v])=>'<div>'+k+' · <b>'+v+'</b></div>').join('')+
   this.penalties.map(([k,v])=>'<div>'+k+' (−'+v+')</div>').join('')+'</section>'
 },
 diagnosed(){return this.list.filter((z,i)=>workForm.matches(z,i)).length},
 get status(){
  if(this.final)return 'Завершён'
  if(this.control&&this.control.running&&this.control.stable>=5&&this.control.stamp===stock.stamp&&this.control.count===this.bill.length)return 'Контрольная проверка'
  if(this.bill.length||stock.tray().length)return 'Ремонт'
  return this.observations.length||measurements.rows.length||this.inspected.size?'Диагностика':'Создан'
 },
 observe(method,detail={},target=this.focus){
  if(!this.list?.length||this.final)return
  this.observations.push(evidence.record(method,detail,target))
 },
 capture(target=this.focus){
  if(this.final||!this.list?.length)return
  this.observe('Проверка узла до и после ремонта',{},target)
  const event=this.observations.at(-1)
  lab.update()
  this.control={...event,stamp:stock.stamp,count:this.bill.length,running:engine===2,run:this.run,
   warm:coolant,stable:this.stable,clean:!lab.codes.size,unassisted:!this.assisted()}
  this.result='';this.accepted=false
  this.menu()
 },
 repair(id){
  const r=lessons.repairs[id]
  if(!r||ign||this.final)return
  r.repair();this.changes.push({name:r.cause,price:r.price,seat:id})
  this.menu()
 },
 get target(){return Math.max(0,...this.list.map(z=>z.warm||0))},
 assisted(s=electrical()){
  const k=kit.load
  return k.jumper||k.boost||k.lamp||commands.size||fuel.override>network.time||
   !!s.edges.M66?.on
 },
 // Считаем последовательные интервалы естественной работы без внешнего
 // питания и шунтов. Ни пауза, ни повторный пуск не складывают интервалы.
 monitor(s,dt){
  if(!this.list?.length||this.final)return
  if(s.edges['K2.85'].on&&s.result.I>.1){
   if(!Number.isFinite(this.pumpSince))this.pumpSince=network.time-dt
  }else this.pumpSince=Infinity
  const healthy=ign&&engine===2&&s.ecu&&s.rpm>=600&&s.cylinders.every(Boolean)&&
   s.next.ckp&&s.pressure>=1.8&&!this.assisted(s)&&coolant>=this.target&&coolant<110
  if(!healthy||this.stamp!==stock.stamp){
   if(this.stable)this.run++
   this.stable=0;this.stamp=stock.stamp
  }
  if(healthy)this.stable+=dt
 },
 progress(){
  const status=$('jobProgress')
  if(!status)return
  status.textContent='ОЖ '+coolant.toFixed(1)+' °C · '+Math.min(5,this.stable).toFixed(1)+' / 5 с устойчивой работы'+
   (this.target?' при температуре от '+this.target+' °C':'')
 },
 reasons(){
  const s=electrical(),errors=[]
  const fail=(cause,msg)=>{if(cause)errors.push(msg)}
  fail(this.list.some((_,i)=>!this.fixed(i)),'Не устранена причина обращения')
  fail(missing().length||disconnected.size||[...stock.slots.values()].some(p=>p.plug&&!p.connected||p.fastener&&p.part?.mechanical!=='закреплена'),'Проверьте сборку и разъёмы')
  fail(stock.size||[...stock.slots.values()].some(({part:p})=>p?.damaged),'Есть дефект детали или предохранителя')
  fail(Object.values(machine.fault).some(Boolean)||!network.alternator||inputs.fuel<=0||Object.values(inputs.bad).some(Boolean)||network.changes.size||network.shunts.size||Object.keys(loom.bad).length||busCAN.short||busCAN.fault||Object.values(busCAN.off).some(Boolean)||Object.values(busCAN.bad).some(Boolean),'Есть неисправность системы')
  fail(network.battery.bad||network.battery.soc<.4,'Проверить АКБ')
  const needsRun=this.list.some(z=>z.requiresStart)
  fail(needsRun&&(!ign||engine!==2||this.stable<5||machine.stable<5||!canRun(s.result.I)||firing()!==4||
   !Object.values(s.online).every(Boolean)||s.rpm<600||coolant>=110),'Нужны связь и устойчивая работа не менее 5 с')
  fail(coolant<this.target||this.control?.warm<this.target,'Повторите контроль после прогрева')
  const clear=this.list.some(z=>z.clear)
  fail((clear?lab.codes.size:[...lab.codes.values()].some(t=>!t.endsWith('сохранённая'))),'Проверьте память DTC')
  const k=kit.load
  fail(this.assisted()||[0,1].some(j=>!probes66.loose(probes66.node(j)))||
   kit.gnd!=null&&kit.gnd!==5||[kit.sc.ch1,kit.sc.ch2].some(x=>x.startsWith('@')&&x!=='@-1')||inputs.mode!=='direct'||!$('meter').hidden||['scanTab','scopeDev'].some(id=>!$(id).closest('.floater').hidden)||k.lamp||k.jumper||k.gauge||k.boost||diag.cable||mm.k===6||mm.k===7,'Уберите приборы, отсоедините OBD и переключите M66 из режима тока')
  fail(!workForm.complete(),'Сверьте диагноз, метод, записи проверки и выполненные работы')
  const c=this.control
  fail(!c||!c.unassisted||c.stamp!==stock.stamp||c.count!==this.bill.length||
   needsRun&&(!c.running||c.run!==this.run||c.stable<5)||clear&&!c.clean,'Запишите контроль после запуска и проверки DTC')
  return errors
 },
 submit(){
  if(!this.list.length||this.final)return false
  lab.update()
  const e=this.reasons()
  if(e.length)this.tries++
  this.accepted=!e.length
  this.result=(e.length?'Не принято · '+e.join(' · '):'Ремонт принят')+' · '+this.score+'%'
  if(this.accepted)attempts.archive(this,true)
  return this.accepted
 },
 clearTools(){
  lab.stopTest()
  for(const name in extras.devices)extras.hide(name)
  for(const id of ['scanTab','scopeDev'])lab.open(id,false)
  if(!$('meter').hidden)instrument('meter')
  probes66.cancel();probes66.both(false)
  mm.k=0;diag.cable=false;kit.select='';kit.gnd=5
  for(const key of ['ch1','ch2'])if(kit.sc[key].startsWith('@'))kit.sc[key]=kit.base[key]
  kit.labels()
  Object.assign(kit.load,{lamp:false,jumper:false,boost:false,gauge:false})
  if(!ign)inputs.mode='direct'
  draw();this.menu()
 },
 menu(){
  const m=kind()
  const menu='<select id="jobMode" aria-label="Режим">'+$('mode').innerHTML.replace('Экзамен','Экзамен · самостоятельный')+'<option>Экзамен · строгий</option></select><button id="jobNew">Новый заказ</button>'
  const repeat='<label>Seed <input type="number" min="0" max="4294967295" step="1" id="jobSeed" placeholder="Случайный"></label>'
  const nav=menu+repeat+'<button onclick="attempts.history()">История</button><button onclick="attempts.settings()">Преподаватель</button>'+attempts.warning
  const info=this.list.map(z=>'<div>'+z.title+'</div>').join('')
  const fields=[['comment','Комментарий · необязательно']]
  const help=this.list.flatMap(z=>z.hints.slice(0,this.hints)).join(' · ')
  const buttons=Object.entries(lessons.repairs).map(([v,r])=>`<button ${ign?'disabled':''} onclick="order.repair('${v}')">${r.cause} · ${r.price} ₽</button>`).join('')
  if(this.final)attempts.view(this.final,nav)
  else desk.show('Заказ-наряд · '+this.serial,nav+(!m?'<section>Песочница. Выберите режим для начала диагностики.</section>':
   `<section><b>${this.status}</b> · ${this.strictExam?'Строгий экзамен':'Seed · '+(this.seed??'—')}<br><b>AutoLab 1.6 MPI · 16V</b> · ${this.date.toLocaleDateString('ru')}<br>${this.minutes} мин из ${this.norm} · ${this.cost} ₽<p><b>Жалоба клиента</b></p>${info}
   <small>Для сравнения до и после ремонта запишите проверку в момент проявления симптома. Можно использовать журнал M66, G1, осмотр или перестановку.</small></section>
   <output id="jobProgress"></output>
   <button id="jobSpeed">${network.scale===1?'Прогрев ×12':'Обычная скорость'}</button>
   <label>Проверяемый узел <select id="jobFocus"><option value="">Общий контроль</option>${workForm.choices('component').map(k=>'<option value="'+k+'" '+(this.focus===k?'selected':'')+'>'+workForm.label(k)+'</option>').join('')}</select></label>
   <small>При нескольких отказах выберите узел перед каждой проверкой. Для подачи топлива подключите манометр. Для АКБ запишите покой и повторите проверку после пуска.</small>
   <button id="jobCheck">Записать проверку</button>
   <section><b>Контрольное измерение</b><output>${this.control?.info||'Нет записи'}</output>
   После ремонта запустите двигатель, дождитесь устойчивой работы, проверьте и очистите DTC. Уберите приборы и запишите проверку ещё раз.
   <details><summary>История проверок · ${this.observations.length}</summary>${this.observations.map(r=>'<p>'+r.method+' · '+r.info+'</p>').join('')}</details></section>
   <button onclick="order.restart()">Повторить задание</button><button onclick="order.clearTools()">Убрать приборы</button>
   ${strict()?'':'<button id="jobHint" '+(this.hints>=3?'disabled':'')+'>Подсказка</button><p>'+help+'</p>'}
   <details><summary>Ремонт систем · ключ в 0</summary><p>Детали заменяются через лоток, участки проводки через листы схем.</p>${buttons}</details>
   <details><summary>Журнал M66 · ${measurements.rows.length}</summary>${measurements.html()}</details>
   <section>${this.bill.map(b=>b.name+' · '+b.price+' ₽').join('<br>')||'Замен нет'}<br>Лишних замен · ${this.extra} · попыток сдачи · ${this.tries}</section>
   ${workForm.html()}
   ${fields.map(([id,n])=>`<label>${n}<textarea data-note="${id}"></textarea></label>`).join('')}
   <button id="jobSubmit">Сдать автомобиль</button><div id="jobStatus" role="status">${this.result?'<output>'+this.result+'</output>'+this.summary():''}</div>`))
  $('jobMode').selectedIndex=this.strictExam?7:m
  const modeChange=()=>{
   const field=$('jobSeed')
   field.parentElement.hidden=field.disabled=$('jobMode').selectedIndex===7
   if(field.disabled)field.value=''
  }
  $('jobMode').onchange=modeChange;modeChange()
  $('jobNew').onclick=()=>{
   const field=$('jobSeed'),index=$('jobMode').selectedIndex,mode=Math.min(index,6)
   if(index!==7&&!field.reportValidity())return
   attempts.variant=index===7
   const seed=attempts.variant?attempts.teacherSeed:field.value===''?undefined:field.valueAsNumber
   const list=lessons.generate(mode,seed)
   if(attempts.variant)attempts.teacherSeed=null
   $('mode').selectedIndex=mode;start(list);this.menu()
  }
  if(this.final)return
  if(m){
   $('jobFocus').onchange=e=>this.focus=e.target.value
   workForm.bind()
   this.progress()
   $('jobSpeed').onclick=()=>{network.scale=network.scale===1?12:1;this.menu()}
   $('jobCheck').onclick=()=>this.capture()
   $('jobSubmit').onclick=()=>{this.submit();this.menu();$('jobStatus').scrollIntoView({block:'end'})}
  }
  if($('jobHint'))$('jobHint').onclick=()=>{this.hints++;this.menu()}
  for(const el of document.querySelectorAll('[data-note]')){
   el.value=this.notes[el.dataset.note]||''
   el.oninput=()=>{this.notes[el.dataset.note]=el.value;this.accepted=false;this.result=''}
  }
 },
 restart(){this.repeated=this.serial;attempts.variant=this.strictExam;start(this.list);this.menu()}
}
