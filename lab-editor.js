// Электротехнический стенд. Чертёж хранит только данные, история жеста
// коммитится один раз, даже если браузер прислал сотни pointermove.
window.benchLab=(()=>{
 const P=labParts,E=labExamples,A=labArt,S=labStore,D=labDevices,N=labNetwork,{esc,num}=A
 const root=document.createElement('div')
 root.id='electricLab';root.hidden=true;$('scene').append(root)
 const btn=(id,title,cls='')=>`<button type="button" data-lab="${id}" class="${cls}">${title}</button>`
 const options=(arr,val)=>arr.map(([v,t])=>`<option value="${esc(v)}" ${v==val?'selected':''}>${esc(t)}</option>`).join('')
 const speeds=[0,.01,.1,.25,.5,1,2,10]
 root.innerHTML=`<div class="lbBar">
 ${btn('exit','‹ <span class="lbLong">Авто</span>')}<div class="lbLogo"><b>Auto<span>Lab</span></b><small>Разработано в GrebenLabs</small></div>
 <button id="lbPower" data-lab="power">⏻ <span class="lbLong">Питание</span></button>
 ${btn('undo','↶')+btn('redo','↷')+btn('menu','Меню')+btn('add','＋ Добавить','hot')+btn('color','<i id="lbSwatch"></i>')+btn('tools','V / Ω')+btn('settings','⚙')}
 </div>
 <svg id="lbSheet" xmlns="http://www.w3.org/2000/svg" aria-label="Рабочая область стенда"></svg>
 <div class="lbBar">${btn('minus','−')+btn('fit','100%')+btn('plus','+')+btn('center','◎')}<div id="lbStatus"></div>
 ${btn('multi','▧')+btn('info','?')+btn('pause','Ⅱ')}<select id="lbSpeed" aria-label="Скорость моделирования">${options(speeds.map(v=>[v,v?'×'+v:'Пауза']),1)}</select>${btn('step','▸|')}
 </div><div id="lbPanel" hidden></div><div id="lbToast" hidden></div><input hidden id="lbFile" type="file" accept=".json,application/json">`
 const sheet=$('lbSheet'),panel=$('lbPanel'),status=$('lbStatus'),elem=id=>root.querySelector('[data-lab="'+id+'"]')
 for(const [k,v] of Object.entries({exit:'Вернуться к автомобилю',undo:'Отменить',redo:'Повторить',power:'Питание',fit:'Вписать схему',center:'По центру',multi:'Групповое выделение',pause:'Пауза / пуск',step:'Шаг 10 мс',info:'Задание и справка',color:'Цвет провода',settings:'Настройки'})){
  elem(k).title=v;elem(k).setAttribute('aria-label',v)
 }
 let frameId,b,rt,res,active=false,sel=[],first='',multi=false,color=0,undo=[],redo=[],drag=null,clock=0,dirty=false,lastSave=0,tab='',wireMode='',seq=0
 const pointers=new Map(),limit=(x,a,c)=>Math.min(c,Math.max(a,x)),grid=x=>b.view.grid?Math.round(x/10)*10:x
 const item=id=>b.parts.find(p=>p.id===id)||b.wires.find(w=>w.id===id)
 const current=()=>item(sel.at(-1)),portKey=n=>D.key(n)
 const pos=e=>{const r=sheet.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 const world=([x,y])=>[(x-b.camera.x)/b.camera.k,(y-b.camera.y)/b.camera.k]
 function toast(msg){
  const el=$('lbToast');el.textContent=msg;el.hidden=false
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,2800)
 }
 function save(){
  try{b.viewport=[sheet.clientWidth,sheet.clientHeight];S.save(b);dirty=false;lastSave=performance.now()}catch{toast('Нет места для автосохранения. Экспортируйте JSON.')}
 }
 function record(snapshot=JSON.stringify(b)){
  undo.push(snapshot);if(undo.length>50)undo.shift()
  redo=[];dirty=true
 }
 function restore(from,to){
  if(!from.length)return
  to.push(JSON.stringify(b));const prev=JSON.parse(from.pop())
  b=prev;rt=N.runtime();sel=[];first='';dirty=true;hide();validatePorts();refresh()
 }
 function validatePorts(){
  const keys=new Set(b.parts.flatMap(p=>P.pins(p).map((_,i)=>P.pin(p,i))))
  D.ports.forEach((n,i)=>{if(!keys.has(portKey(n)))D.ports[i]=-1-i})
  if(!keys.has(portKey(kit.gnd)))kit.gnd=null
  for(const k of ['ch1','ch2'])if(!keys.has(portKey(kit.node(kit.sc[k]))))kit.sc[k]='@-1'
  kit.labels()
 }
 function replace(board,fit=false){
  if(b&&dirty)save()
  b=board;rt=N.runtime();res=null;D.clear();seq=Math.max(0,...[...b.parts,...b.wires].map(p=>+p.id.slice(1)))
  sel=[];first='';undo=[];redo=[];multi=false;hide()
  if(!fit&&b.viewport&&(b.viewport[0]!==sheet.clientWidth||b.viewport[1]!==sheet.clientHeight))center(true)
  if(fit){try{Object.assign(b.view,S.settings())}catch{}center(true)}
  refresh();save()
 }
 function open(where,project){
  drawer(false);desk.close()
  if(!active){
   D.enter();active=true;document.body.classList.add('labOn');root.hidden=false
   let last
   try{last=S.load()}catch{toast('Не удалось восстановить схему')}
   replace(project||last||E.build(5),!!project||!last)
   clock=performance.now();frameId=requestAnimationFrame(frame)
  }else if(project)replace(project,true)
  if(where)action(where)
 }
 function exit(){
  cancelAnimationFrame(frameId);cancel();save();hide();active=false;root.hidden=true;document.body.classList.remove('labOn')
  D.leave();b=null;if(overview)fitCar();else view();layoutDevices();draw();scopeRig.queue();probes66.queue()
 }
 function bounds(){
  const pts=[...b.parts.map(p=>[p.x,p.y]),...b.wires.flatMap(w=>w.via)]
  if(!pts.length)pts.push([0,0])
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x=Math.min(...xs)-125,y=Math.min(...ys)-135
  return {x,y,w:Math.max(...xs)+125-x,h:Math.max(...ys)+135-y}
 }
 function center(fit=false){
  const {x,y,w,h}=bounds(),c=b.camera,W=sheet.clientWidth,H=sheet.clientHeight
  if(fit)c.k=limit(Math.min(W/w,H/h,1.65),.25,4)
  c.x=W/2-(x+w/2)*c.k;c.y=H/2-(y+h/2)*c.k;dirty=true
 }
 function zoom(f,x=sheet.clientWidth/2,y=sheet.clientHeight/2){
  const [u,v]=world([x,y]),c=b.camera
  c.k=limit(c.k*f,.25,4);c.x=x-u*c.k;c.y=y-v*c.k;dirty=true
 }
 // До ответа показываем одинаковую карточку диагностики у здоровых
 // и повреждённых узлов. Состояние проекта и настройки слоёв сохраняются.
 const challenge=()=>b.parts.some(p=>p.hidden&&p.fault)||b.wires.some(w=>w.hidden&&w.fault)
 function circuit(){
  const map=new Map(b.parts.map(p=>[p.id,p])),leads=D.leads()
  const view=challenge()?{...b.view,flow:false,potential:false,volt:false,amps:false,drop:false,power:false,heat:false}:b.view
  return b.wires.map(w=>A.wire(w,map,res,view,sel.includes(w.id),rt.time)).join('')+
   b.parts.map(p=>A.part(p,res,view,sel.includes(p.id),first,leads)).join('')
 }
 function render(){
  const {x,y,k}=b.camera,step=k*(k<.65?50:20),light=b.view.light
  sheet.style.backgroundColor=light?'#eef3fa':'#0c192d'
  sheet.style.backgroundImage='linear-gradient(90deg,#7499c01a 1px,transparent 1px),linear-gradient(#7499c01a 1px,transparent 1px)'
  sheet.style.backgroundSize=step+'px '+step+'px';sheet.style.backgroundPosition=x+'px '+y+'px'
  if(!sheet.firstChild)sheet.innerHTML=A.defs+'<g id="lbInk"></g>'
  $('lbInk').innerHTML=`<g transform="translate(${x} ${y}) scale(${k})">${circuit()}${drag?.line||''}</g>`
  $('lbPower').setAttribute('aria-pressed',b.power)
  $('lbSwatch').style.background=P.palette[color]
  $('lbSpeed').value=b.speed;elem('pause').textContent=b.speed?'❚❚':'▶'
  elem('undo').disabled=!undo.length;elem('redo').disabled=!redo.length
  elem('multi').setAttribute('aria-pressed',multi);elem('fit').textContent=Math.round(k*100)+'%'
  const metric=wireMode==='clamp'&&current()?.a?num(res.links[current().id]?.I||0,'А'):''
  status.textContent=metric||(!b.speed?'❚❚ Пауза · ':'')+(first?'Выберите второй контакт':kit.select?'Подключите '+kit.select.toUpperCase():D.pending?'Подключите '+(probe?'COM':'V'):multi?'Выбрано '+sel.length:b.name)
  if(tab==='prop')readout()
  if(!$('meter').hidden)paint66()
  scopeRig.queue();probes66.queue()
 }
 function calc(dt){
  const before=b.parts.filter(p=>p.tripped).length
  res=N.step(b,rt,dt,D.branch())
  if(!D.step(res,dt))res=N.step(b,rt,0,D.branch())
  if(before!==b.parts.filter(p=>p.tripped).length){dirty=true;toast('Сработала защита. Устраните перегрузку и замените вставку.')}
 }
 function refresh(){if(active&&b){calc(0);render()}}
 function frame(now){
  if(!active)return
  frameId=requestAnimationFrame(frame)
  if(document.hidden){clock=now;return}
  if(now-clock<35)return
  const elapsed=Math.min((now-clock)/1000,.12)*b.speed
  clock=now
  if(elapsed){
   const pulse=Math.max(0,...b.parts.map(p=>['pulse','pwm','hall'].includes(p.type)?p.nom:p.type==='ckp'?p.nom:p.type==='cmp'?p.nom/120:P.data[p.type].kind==='ecu'?10:0))
   const count=limit(Math.ceil(elapsed*Math.max(50,8*pulse)),1,Math.min(160,Math.ceil(600/b.parts.length)))
   for(let i=0;i<count;i++)calc(elapsed/count)
   if(!drag){
    // Статический чертёж остаётся на месте, смещаем только маркеры.
    const dyn=b.parts.some(p=>['motor','sensor','pulse','ecu','cap','meter'].includes(P.data[p.type].kind))
    if(dyn||b.view.heat||b.parts.some(p=>p.tripped))render()
    else{
     if(b.view.flow)for(const el of sheet.querySelectorAll('[data-flow]'))el.setAttribute('stroke-dashoffset',rt.time*Number(el.dataset.flow)%Number(el.dataset.pitch))
     if(!$('meter').hidden)paint66()
    }
   }
  }
  if(dirty&&!drag&&now-lastSave>700)save()
 }
 function show(name,title,html,wide=false){
  tab=name;panel.hidden=false;panel.classList.toggle('wide',wide)
  panel.innerHTML='<div class="lbTitle"><b>'+esc(title)+'</b>'+btn('close','✕')+'</div>'+html
  panel.scrollTop=0;document.body.classList.add('labPanel')
 }
 function hide(){tab='';panel.hidden=true;panel.replaceChildren();document.body.classList.remove('labPanel');scopeRig.queue();probes66.queue()}
 const field=(k,label,value,type='text',spec='')=>`<label>${label}<input type="${type}" data-field="${k}" value="${esc(value)}" ${spec} maxlength="60"></label>`
 const check=(k,label,on)=>`<label>${label}<input type="checkbox" data-field="${k}" ${on?'checked':''}></label>`
 const select=(k,label,list,val)=>`<label>${label}<select data-field="${k}">${options(list,val)}</select></label>`
 const rows=x=>'<div class="lbRows">'+x+'</div>'
 const colors=P.palette.map((c,i)=>[c,P.colorNames[i]])
 const lines=list=>list.map(([id,title])=>btn(id,title,'lbLine')).join('')
 function menu(){
  show('menu','Мои проекты',field('name','Название',b.name)+rows(btn('new','Новый проект')+btn('save','Сохранить')+btn('clone','Создать копию')+btn('projects','Мои схемы'))+lines([['library','Библиотека примеров'],['json','Сохранить проект JSON'],['import','Открыть проект JSON'],['svg','Экспорт SVG'],['png','Экспорт PNG'],['settings','Настройки и визуализация'],['info','Справка по управлению']]))
 }
 function catalog(){
  show('add','Добавить компонент',Object.entries(P.groups).map(([g,types])=>'<h3>'+esc(g)+'</h3><div class="lbRows lbCards">'+types.map(k=>{
   const p=P.make(k,'p0',0,0)
   return btn('part:'+k,'<svg viewBox="-56 -42 112 84">'+A.icon(p)+'</svg>'+esc(P.data[k].label))
  }).join('')+'</div>').join(''),true)
 }
 function settings(){
  const labels={flow:'Направление тока',potential:'Подсветка потенциалов',volt:'Напряжения узлов',amps:'Токи ветвей',drop:'Падение напряжения',power:'Мощность',heat:'Нагрев',pins:'Подписи контактов',colors:'Цвета проводов',sensitive:'Слаботочные цепи ×100',light:'Светлый фон',grid:'Привязка к сетке'}
  const info=challenge()?'<p>Идёт поиск дефекта. Слои измерений появятся после проверки диагноза.</p>'+btn('reveal','Завершить поиск и показать ответ','lbLine'):''
  show('settings','Визуализация',info+Object.entries(labels).map(([k,v])=>check('view.'+k,v,b.view[k])).join('')+select('speed','Ход времени',speeds.map(v=>[v,v?'×'+v:'Пауза']),b.speed))
 }
 function readout(){
  const p=current(),el=$('lbRead')
  if(!p||!el)return
  const a=res.result[p.id],w=res.links[p.id]
  el.textContent=challenge()?'Поиск дефекта · проверьте прибором':p.a?num(w?.I||0,'А')+' · '+num(w?.r,'Ω')+' · Δ '+num(res.dv(p.a,p.b),'В'):num(a?.I||0,'А')+' · '+num(a?.watts||0,'Вт')+(res.state[p.id]?.closed?' · включено':'')
 }
 function properties(){
  const p=current()
  if(!p)return hide()
  const d=P.data[p.type],k=p.type,n=d?.kind
  let html='<p class="lbRead" id="lbRead"></p>'
  if(p.a){
   html+='<p>'+p.a+' ↔ '+p.b+'</p>'+select('color','Цвет',colors,p.color)+select('stripe','Полоса',[['','Нет'],...colors],p.stripe)+check('signal','Сигнальная линия',p.signal)
   html+=select('material','Материал',[['Cu','Медь'],['Al','Алюминий']],p.material)+select('area','Сечение, мм²',P.areas.map(v=>[v,v]),p.area)+field('length','Длина, м',p.length,'number','min=".001" step=".1"')
   html+=rows(btn('bend','Излом')+btn('straight','Автомаршрут')+btn('branch','Ответвление')+btn('clamp','Токовые клещи'))
  }else{
   if(n==='switch')html+=btn('toggle',p.on?'Разомкнуть':'Замкнуть','lbLine')
   if(k==='key')html+=check('start','Стартер',p.start)
   if(n==='relay')html+=check('symbol','Условное обозначение',p.symbol)
   if(n==='fuse'||n==='block')html+=select('nom','Номинал, А',P.amps.map(a=>[a,a]),p.nom)
   else if(d.unit)html+=field('nom','Параметр, '+d.unit,p.nom,'number','step="any"')
   if(n==='source')html+=field('r','Внутреннее R, Ω',p.r,'number','step=".001"')
   if(['ntc','ptc','thermo','pot','var','pwm','pulse'].includes(k))html+=field('level',['ntc','ptc','thermo'].includes(k)?'Среда, °C':'Уровень, %',p.level,'number')
   if(n==='plug'){
    html+=field('n','Число контактов',p.n,'number','min="1" max="16"')
    const candidates=b.parts.filter(x=>x.id!==p.id&&x.n===p.n&&(!x.mate||x.mate===p.id))
    html+=select('mate','Соединение',[['','Разомкнуть'],...candidates.map(x=>[x.id,x.id+' '+P.data[x.type].label])],p.mate)
    html+=P.pins(p).map((v,i)=>field('pin'+i,'Вывод '+(i+1),P.label(p,i))).join('')
   }
   html+=rows(btn('rotate','Повернуть 90°')+btn('lock',p.locked?'Разблокировать':'Закрепить')+btn('copy','Дублировать')+btn('multi','Группа'))
  }
  html+=field('label','Маркировка',p.label)
  const faults=d?.faults||['open','resist','short']
  if(faults.length){
   html+='<h3>Диагностика</h3>'
   if(challenge())html+=btn('diagnose','Проверить диагноз на этом участке','lbLine')
   else{
    if(p.fault)html+=check('hidden','Скрыть дефект для задания',false)
    html+=select('fault','Дефект',[['','Исправно'],...faults.map(v=>[v,P.faults[v]])],p.fault)
    if(p.a&&p.fault==='resist')html+=field('extra','Добавочное R, Ω',p.extra??2,'number')
    if(p.a&&p.fault==='short')html+=select('to','Замкнуть на',[['','Масса / минус'],...b.parts.flatMap(x=>P.pins(x).map((v,i)=>[P.pin(x,i),x.id+' · '+P.label(x,i)]))],p.to)
   }
  }
  if(p.tripped)html+=btn('replace','Заменить вставку','lbLine')
  html+=btn('delete','Удалить выделенное','lbLine lbWarn')
  show('prop',p.id.toUpperCase()+' · '+(d?.label||'Провод'),html);readout()
 }
 function change(el){
  const k=el.dataset.field,p=current(),v=el.type==='checkbox'?el.checked:el.value
  if(!k)return
  record()
  if(k==='name')b.name=v.trim()||'Без названия'
  else if(k==='speed')b.speed=+v
  else if(k.startsWith('view.'))b.view[k.slice(5)]=v
  else if(p){
   if(k==='n'){
    const n=limit(Math.round(+v),1,16)
    if(b.parts.reduce((sum,x)=>sum+P.pins(x).length,n-p.n)>300)toast('До 300 выводов на лист')
    else if(p.mate||b.wires.some(w=>[w.a,w.b].some(t=>t.startsWith(p.id+'.')&&+t.split('.')[1]>=n)))toast('Сначала отсоедините разъём и занятые выводы')
    else p.n=n
   }else if(k==='mate'){
    if(p.mate&&item(p.mate))item(p.mate).mate=''
    p.mate=v;if(v)item(v).mate=p.id
   }else if(k.startsWith('pin'))(p.labels??=[])[+k.slice(3)]=v.slice(0,8)
   else if(['nom','length','level','r','extra','area'].includes(k)){
    const u=P.data[p.type]?.unit,thermal=['thermo','ntc','ptc'].includes(p.type)
    p[k]=limit(+v,k==='level'&&thermal||k==='nom'&&u==='°C'?-60:k==='length'?.001:0,k==='level'?thermal?180:100:k!=='nom'?1e5:u==='В'?30:u==='Гц'?500:u==='%'?100:1e7)
   }else p[k]=v
   if(k==='hidden'&&v){
    sel=[];hide();toast('Задание готово. Измерьте цепь и проверьте диагноз в свойствах.')
    refresh();return
   }
   if(['n','fault','hidden','mate'].includes(k))properties()
  }
  refresh()
 }
 function insert(type){
  const w=sheet.clientWidth,h=sheet.clientHeight,[x,y]=world([w/2,h/2])
  let p=P.make(type,'p'+(++seq),grid(x),grid(y))
  // Занятое место пропускаем. При тесноте вписываем расширившийся лист.
  outer:for(let radius=0;radius<=12;radius++)for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   p.x=grid(x+i*210);p.y=grid(y+j*170)
   if(!b.parts.some(a=>Math.abs(a.x-p.x)<185&&Math.abs(a.y-p.y)<(P.size(a)[1]+P.size(p)[1])/2+35))break outer
  }
  if(b.parts.length>=100||b.parts.reduce((v,a)=>v+P.pins(a).length,P.pins(p).length)>300)return toast('Достигнут предел проекта')
  record();b.parts.push(p);sel=[p.id];hide()
  if((Math.abs(p.x-x)+100)*b.camera.k>w/2||(Math.abs(p.y-y)+90)*b.camera.k>h/2)center(true)
 }
 function connect(a,z){
  first=''
  if(!z||a===z||b.wires.some(w=>[w.a,w.b].includes(a)&&[w.a,w.b].includes(z)))return
  if(b.wires.length>=240)return toast('Достигнут предел проводов')
  record();b.wires.push(E.wire('w'+(++seq),a,z,color));sel=[]
 }
 function splitWire(p,mode){
  const path=A.route(p,new Map(b.parts.map(o=>[o.id,o])))
  let best=0,pt,cut
  path.slice(1).forEach(([x,y],i)=>{const [a,z]=path[i],r=Math.hypot(x-a,y-z);if(r>best){best=r;cut=i+1;pt=[(a+x)/2,(z+y)/2]}})
  if(!pt)return
  if(path.length>41)return toast('Сначала упростите маршрут провода')
  if(mode==='branch'){
   const node=P.make('node','p'+(++seq),...pt),n=P.pin(node,0)
   b.parts.push(node);p.length/=2;b.wires.push({...p,id:'w'+(++seq),a:n,via:path.slice(cut,-1),fault:''});p.b=n;p.via=path.slice(1,cut);first=n
  }else {path.splice(cut,0,pt);p.via=path.slice(1,-1);toast('Перетащите фиолетовую точку')}
 }
 function modify(k){
  const p=current();if(!p)return
  record()
  const group=b.parts.filter(x=>sel.includes(x.id))
  const ports=pieces=>pieces.reduce((v,x)=>v+P.pins(x).length,0)
  if(k==='copy'&&(b.parts.length+group.length>100||ports(b.parts)+ports(group)>300||b.wires.length*2>240))return toast('Слишком большая группа для копирования')
  if(k==='branch'&&(b.parts.length>=100||ports(b.parts)>=300||b.wires.length>=240))return toast('Достигнут предел проекта')
  if(k==='bend'&&p.via.length>=40)return toast('До 40 изломов на провод')
  if(k==='delete'){
   const keep=t=>!sel.includes(t.split('.')[0])
   b.wires=b.wires.filter(w=>!sel.includes(w.id)&&keep(w.a)&&keep(w.b))
   b.parts=b.parts.filter(x=>keep(x.id))
   for(const x of b.parts)if(x.mate&&!item(x.mate))x.mate=''
   sel=[];first='';validatePorts()
  }else if(k==='copy'){
   const map=new Map()
   for(const x of group){const id='p'+(++seq);map.set(x.id,id);b.parts.push({...structuredClone(x),id,x:x.x+60,y:x.y+155,mate:''})}
   for(const w of [...b.wires]){
    const dest=t=>map.get(t.split('.')[0])+'.'+t.split('.')[1]
    if(map.has(w.a.split('.')[0])&&map.has(w.b.split('.')[0]))b.wires.push({...structuredClone(w),id:'w'+(++seq),a:dest(w.a),b:dest(w.b),via:w.via.map(([x,y])=>[x+60,y+155])})
   }
   sel=[...map.values()];center(true)
  }else if(k==='rotate')group.forEach(x=>x.turn=(x.turn+1)%4)
  else if(k==='lock')group.forEach(x=>x.locked=!x.locked)
  else if(k==='straight')p.via=[]
  else if(k==='replace'){delete p.tripped;p.fault='';delete rt.state[p.id]}
  else if(k==='toggle')p.on=!p.on
  else splitWire(p,k)
  hide();multi=false
 }
 function exportFile(ext){
  if(ext==='json')return S.download(new Blob([JSON.stringify(b,null,2)],{type:'application/json'}),b.name+'.json')
  const {x,y,w,h}=bounds(),r=Math.min(2,4096/Math.max(w,h)),W=Math.ceil(w*r),H=Math.ceil(h*r)
  const src=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x} ${y} ${w} ${h}">${A.defs}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${b.view.light?'#eef3fa':'#0c192d'}"/>${circuit()}</svg>`
  const blob=new Blob([src],{type:'image/svg+xml'})
  if(ext==='svg')return S.download(blob,b.name+'.svg')
  const img=new Image(),cn=document.createElement('canvas')
  cn.width=W;cn.height=H
  img.onload=()=>{cn.getContext('2d').drawImage(img,0,0);URL.revokeObjectURL(img.src);cn.toBlob(v=>v?S.download(v,b.name+'.png'):toast('Ошибка PNG'))}
  img.onerror=()=>{URL.revokeObjectURL(img.src);toast('Ошибка изображения')}
  img.src=URL.createObjectURL(blob)
 }
 function projects(){
  save()
  show('projects','Мои схемы',btn('new','＋ Новый проект','lbLine')+S.projects().map(x=>rows(btn('load:'+x.id,esc(x.name))+btn('del:'+x.id,'Удалить','lbWarn'))).join(''))
 }
 function action(id){
  const [k,arg]=id.split(':'),p=current()
  switch(k){
   case 'diagnose':
    if(p?.hidden&&p.fault){
     record();p.hidden=false;properties();toast('Найден дефект · '+P.faults[p.fault])
    }else toast('Здесь скрытого дефекта нет. Продолжите измерения.')
    break
   case 'reveal':
    if(confirm('Показать расположение и вид скрытых неисправностей?')){
     record()
     const list=[...b.parts,...b.wires].filter(p=>p.hidden&&p.fault)
     list.forEach(p=>p.hidden=false)
     sel=list.map(p=>p.id);properties();toast(list.map(p=>p.id+' · '+P.faults[p.fault]).join(', '))
    }
    break
   case 'exit':exit();return
   case 'close':hide();break
   case 'menu':menu();break
   case 'add':catalog();break
   case 'part':insert(arg);break
   case 'new':replace(E.blank(),true);break
   case 'save':save();hide();toast('Проект сохранён в этом браузере');break
   case 'clone':replace({...structuredClone(b),name:b.name+' · копия',id:E.blank().id});break
   case 'projects':projects();break
   case 'load':replace(S.load(arg));break
   case 'del':if(confirm('Удалить схему из браузера?')){S.remove(arg);if(b.id===arg){dirty=false;replace(E.blank(),true)}projects()}break
   case 'library':show(k,'Библиотека схем',lines(E.titles.map((t,i)=>['example:'+(i+1),(i+1)+'. '+t])));break
   case 'example':replace(E.build(+arg),true);toast('Нажмите «?» для задания и контрольных значений');break
   case 'info':show(k,b.name,(b.example?'<h3>Задание</h3><p>'+esc(E.guides[b.example-1])+'</p>':'')+'<h3>Работа на стенде</h3><p>Два контакта подряд создают провод. Можно тянуть от одного контакта к другому. Перетащите корпус для перемещения, фон для сдвига листа. Масштаб меняется двумя пальцами или колесом.</p><p>Касание переключает ключ. Удержание открывает свойства. Тяните участок провода поперёк его направления. В свойствах доступны изломы, ответвления и неисправности. Кнопка ▧ выбирает группу. Нажмите повторно, чтобы изменить выделенное.</p><p>V / Ω открывает приборы. Выберите рукоятку щупа и контакт или перетащите щуп. Подключите GND для осциллографа. Нажмите на процент для вписывания. При паузе кнопка ▸| продвигает время на 10 мс.</p><p>AutoLab · Разработано в GrebenLabs</p>');break
   case 'tools':show(k,'Измерительные приборы',lines([['meter',($('meter').hidden?'Открыть':'Убрать')+' M66'],['scope',($('scopeDev').closest('.floater').hidden?'Открыть':'Убрать')+' осциллограф'],['part:testLamp','Контрольная лампа'],['part:jumper','Перемычка с защитой'],['clamp','Токовые клещи'],...P.groups['Измерения'].filter(x=>x!=='jumper').map(x=>['part:'+x,P.data[x].label])])+btn('release','Отсоединить щупы','lbLine'));break
   case 'release':D.clear();hide();break
   case 'meter':hide();$('meter').hidden=!$('meter').hidden;tools.get('meter').toggle();layoutDevices();break
   case 'scope':hide();lab.open('scopeDev');layoutDevices();break
   case 'clamp':wireMode='clamp';hide();toast('Коснитесь провода для измерения тока');break
   case 'settings':settings();break
   case 'power':record();b.power=!b.power;break
   case 'color':show(k,'Цвет нового провода',rows(colors.map(([v,t],i)=>btn('paint:'+i,'<span style="color:'+v+'">⬤</span> '+t)).join('')));break
   case 'paint':color=+arg;hide();break
   case 'fit':center(true);break
   case 'center':center();break
   case 'minus':case 'plus':zoom(k==='plus'?1.25:.8);break
   case 'multi':multi=!multi;if(!multi&&p)properties();else hide();break
   case 'pause':b.speed=b.speed?0:1;dirty=true;break
   case 'step':b.speed=0;calc(.01);dirty=true;break
   case 'undo':restore(undo,redo);break
   case 'redo':restore(redo,undo);break
   case 'json':case 'svg':case 'png':exportFile(k);break
   case 'import':$('lbFile').click();break
   default:modify(k)
  }
  refresh()
 }
 // После вытягивания провода Chromium иногда подавляет следующий click.
 // У кнопок панели обрабатываем отпускание, сохраняя click для клавиатуры.
 let press=null,lastButton=null
 root.onpointerdown=e=>{
  const node=e.target.closest('.lbBar [data-lab]')
  press=node?{node,x:e.clientX,y:e.clientY,id:e.pointerId}:null
 }
 root.onpointerup=e=>{
  const a=press;press=null
  if(!a||a.id!==e.pointerId||a.node.disabled||!a.node.contains(e.target)||Math.hypot(e.clientX-a.x,e.clientY-a.y)>7)return
  lastButton=a.node;e.preventDefault();action(a.node.dataset.lab)
 }
 root.onpointercancel=()=>press=null
 root.onclick=e=>{
  const node=e.target.closest('[data-lab]')
  if(!node)return
  e.stopPropagation()
  if(e.detail&&node===lastButton){lastButton=null;return}
  action(node.dataset.lab)
 }
 panel.onchange=e=>change(e.target)
 $('lbSpeed').onchange=e=>{b.speed=+e.target.value;dirty=true;refresh()}
 $('lbFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{if(file.size>2e6)throw Error();const data=S.parse(JSON.parse(await file.text()));if(active)replace(data)}catch{toast('Недопустимый файл схемы. Проект сохранён.')}
 }
 // Провод тянется поперёк выбранного отрезка. Исходная трасса одна
 // на весь жест. Контакты остаются привязаны к деталям даже у конца провода.
 function segment(p,pt){
  const points=A.route(p,new Map(b.parts.map(x=>[x.id,x]))),[x,y]=world(pt)
  let nearest=Infinity,hit
  for(let i=1;i<points.length;i++){
   const [a,z]=points[i-1],[u,v]=points[i]
   const dist=Math.hypot(x-limit(x,Math.min(a,u),Math.max(a,u)),y-limit(y,Math.min(z,v),Math.max(z,v)))
   if(dist<nearest){hit={points,i,axis:a===u?0:1};nearest=dist}
  }
  return hit
 }
 function slide(p,{points,i,axis},dx,dy){
  const path=points.map(q=>q.slice())
  if(i===1){path.unshift(points[0]);i++}
  if(i===path.length-1)path.push(points.at(-1))
  const pos=grid(path[i][axis]+(axis?dy:dx)/b.camera.k)
  path[i][axis]=pos;path[i-1][axis]=pos
  if(path.length<=42)p.via=path.slice(1,-1)
 }
 // Захват принадлежит постоянному SVG, а не его сменяемым детям.
 function cancel(){
  if(drag?.snapshot)b=JSON.parse(drag.snapshot)
  drag=null;pointers.clear();if(active)refresh()
 }
 function pinch(){
  const [[a,c],[u,v]]=[...pointers.values()]
  return {x:(a+u)/2,y:(c+v)/2,d:Math.max(5,Math.hypot(a-u,c-v))}
 }
 sheet.onpointerdown=e=>{
  if(e.button>0)return
  e.preventDefault();e.stopPropagation()
  if(!panel.hidden){hide();return}
  sheet.setPointerCapture(e.pointerId)
  const pt=pos(e)
  pointers.set(e.pointerId,pt)
  if(pointers.size>=2){
   if(drag?.snapshot)b=JSON.parse(drag.snapshot)
   drag={pinch:pinch()};return
  }
  const id=e.target.closest('[data-item]')?.dataset.item,port=e.target.closest('[data-port]')?.dataset.port,bend=e.target.closest('[data-bend]')?.dataset.bend
  const p=item(id)
  drag={id,port,pt,time:performance.now(),camera:{...b.camera},bend}
  if(!p||port)return
  drag.snapshot=JSON.stringify(b)
  if(p.a&&bend==null&&!multi)drag.segment=segment(p,pt)
  if(!multi&&!sel.includes(id))sel=[id]
  if(['push','pushNC'].includes(p.type)&&!multi){p.on=true;drag.moment=true;refresh()}
 }
 sheet.onpointermove=e=>{
  if(!pointers.has(e.pointerId)||!drag)return
  const pt=pos(e),d=drag,c=b.camera
  pointers.set(e.pointerId,pt)
  if(d.pinch){
   if(pointers.size<2)return
   const a=d.pinch,z=pinch();zoom(z.d/a.d,a.x,a.y);c.x+=z.x-a.x;c.y+=z.y-a.y;d.pinch=z;render();return
  }
  const dx=pt[0]-d.pt[0],dy=pt[1]-d.pt[1]
  if(Math.hypot(dx,dy)<5&&!d.move)return
  d.move=true
  if(d.port){
   const [a,y]=world(d.pt),[x,z]=world(pt)
   d.line=`<path d="M${a} ${y} H${x} V${z}" fill="none" stroke="${P.palette[color]}" stroke-width="5" pointer-events="none"/>`
  }else if(!d.id){c.x=d.camera.x+dx;c.y=d.camera.y+dy;dirty=true}
  else if(d.bend!=null)item(d.id).via[d.bend]=world(pt).map(grid)
  else if(d.segment)slide(item(d.id),d.segment,dx,dy)
  else if(!d.moment){
   for(const p of JSON.parse(d.snapshot).parts)if(sel.includes(p.id)&&!p.locked){
    const q=item(p.id);q.x=grid(p.x+dx/c.k);q.y=grid(p.y+dy/c.k)
   }
  }
  render()
 }
 sheet.onpointerup=e=>{
  if(!pointers.delete(e.pointerId)||!drag||pointers.size)return
  const d=drag;drag=null
  if(d.pinch)return
  if(d.port){
   if(kit.select||D.pending){D.attach(D.code(d.port));first=''}
   else if(d.move){
    const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-port]')?.dataset.port
    if(hit)connect(d.port,hit)
   }else if(first)connect(first,d.port)
   else first=d.port
  }else if(!d.id){if(!d.move){first='';sel=[];wireMode='';kit.select='';D.pending=false;kit.labels()}}
  else{
   const p=item(d.id)
   if(d.moment)p.on=false
   else if(d.move){if(d.snapshot!==JSON.stringify(b))record(d.snapshot)}
   else if(multi)sel=sel.includes(d.id)?sel.filter(x=>x!==d.id):[...sel,d.id]
   else if(wireMode==='clamp'&&p.a)sel=[p.id]
   else if(P.data[p.type]?.kind==='switch'&&p.type!=='thermo'&&performance.now()-d.time<450){
    record();p.on=!p.on
   }else {sel=[p.id];properties()}
  }
  refresh()
 }
 sheet.onpointercancel=cancel;sheet.onlostpointercapture=e=>{if(pointers.has(e.pointerId))cancel()}
 sheet.onwheel=e=>{e.preventDefault();e.stopPropagation();zoom(Math.exp(-e.deltaY*.002),...pos(e));render()}
 document.addEventListener('visibilitychange',()=>{if(active){cancel();save();clock=performance.now()}})
 window.addEventListener('pagehide',()=>{if(active)save()})
 window.addEventListener('resize',()=>{if(active){cancel();center(true);refresh();layoutDevices()}})
 document.addEventListener('keydown',e=>{
  if(!active||e.target.matches('input,select,textarea'))return
  if(e.key==='Escape'){cancel();hide();first='';sel=[];refresh()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();action(e.shiftKey?'redo':'undo')}
  if(e.key==='Delete'&&sel.length)action('delete')
 })
 // Копия цепи на момент открытия. Ключ стенда заменяет команду ЭБУ.
 function offer(key,host){
  if(strict()||!labTransfer.spec(key))return
  host.innerHTML='<h4>Открыть на стенде</h4><button>Исправная цепь</button> <button>С текущими неисправностями</button>'
  host.querySelectorAll('button').forEach((button,bad)=>button.onclick=()=>{
   if(strict())return
   const copy=labTransfer.build(key,!!bad)
   desk.close();lab.full(false);open(null,copy)
  })
 }
 return {open,exit,refresh,offer,get active(){return active},get board(){return b},get result(){return res}}
})()
