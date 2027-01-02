// Рабочая полоса остаётся в сцене автомобиля. И кнопки, и переносы мышью
// или пальцем используют operate(), включая разборку через старое меню.
window.shop=(()=>{
 const dock=document.createElement('div')
 dock.id='repairDock';dock.hidden=true
 dock.innerHTML=`
 <div class="repairHead">
  <select id="repairGroup" aria-label="Группа деталей"></select>
  <select id="repairSeat" aria-label="Посадочное место"></select>
  <button id="repairKey">Ключ → 0</button><button id="repairClose" aria-label="Закрыть обслуживание">×</button>
 </div>
 <div class="repairBody">
  <div id="rackSeats"></div>
  <div id="repairControls">
   <div id="repairTitle"></div>
   <div id="repairActions">
    <button id="repairPlug"></button><button id="repairLock"></button>
    <button id="repairTake">В лоток</button><button id="repairPut">Установить</button>
    <button id="repairBuy"></button><button id="repairFault"></button>
    <button id="repairSheet">На схеме</button><button id="repairInspect">Осмотр 3D</button>
   </div>
   <div id="repairNote" role="status"></div>
  </div>
 </div>
 <div id="partTray"><div id="trayLabel">ЛОТОК</div><div id="trayList"></div></div>
 <div id="partInfo" hidden></div>`
 document.body.append(dock)
 // Один DOM-узел и один список экземпляров. При смене режима перемещаем
 // сам лоток, не клонируя кнопки и не теряя серийный номер детали.
 const shelf=$('shelf'),home=document.createComment('место лотка')
 shelf.before(home)
 dock.insertBefore(shelf,$('partInfo'))
 shelf.append($('partTray'))
 $('trayList').append($('bins'))
 home.after(shelf)
 // Измеряем полную ширину ряда, чтобы появление стрелок не вызывало
 // циклический перерасчёт ширины при смене ориентации экрана.
 const row=$('bins'),rail=$('trayList')
 const arrows=[-1,1].map(direction=>{
  const button=document.createElement('button')
  button.type='button';button.hidden=true;button.className='trayStep'
  button.textContent=direction<0?'‹':'›'
  button.setAttribute('aria-label',direction<0?'Предыдущие детали':'Следующие детали')
  button.onclick=()=>row.scrollBy({left:direction*Math.max(80,row.clientWidth-50),behavior:'smooth'})
  if(direction<0)row.before(button);else row.after(button)
  return button
 })
 function trayWidth(){
  if(!rail.clientWidth)return
  const full=row.children.length>0&&row.firstElementChild.matches('[data-uid]')&&
    (row.lastElementChild.offsetLeft+row.lastElementChild.offsetWidth-row.firstElementChild.offsetLeft+6>rail.clientWidth)
  for(const a of arrows)a.hidden=!full
 }
 if(window.ResizeObserver)new ResizeObserver(trayWidth).observe(rail)
 const ghost=document.createElement('div')
 ghost.id='partFloat';ghost.hidden=true;document.body.append(ghost)
 const groups=[
  ['Катушки','COIL'],['Свечи','SPARK'],['Форсунки','INJ'],
  ['Датчики',Object.keys(sensors)],['Клапаны',['EVAP','EGR']],['Охлаждение',['FAN']],
  ['Насос',['PUMP']],['ЭБУ',['ECU']],['Клеммы АКБ',['BATN','BATP']],
  ['Предохранители',ids.filter(k=>parts[k].amp)],['Реле',ids.filter(k=>!parts[k].amp)]
 ].map(([label,list])=>({label,list:typeof list==='string'?[1,2,3,4].map(i=>list+i):list}))
 groups.forEach(({label},i)=>$('repairGroup').add(new Option(label,i)))
 const name=id=>parts[id]?partLabel(id):drives[id]?.[0]||stock.slots.get(id).name
 const groupOf=id=>groups.findIndex(g=>g.list.includes(id))
 const visible=id=>!['MAF','MAP'].includes(id)||id===airMode
 const members=()=>groups[groupOf(seat)].list.filter(visible)
 let seat='COIL1',chosen='',pins=[],drag=null,muted=false,opened=false,tag='',note=''
 const selected=()=>stock.items.get(chosen)
 const active=()=>selected()?.location==='tray'?selected():null
 // Рисунки для лотка. Они показывают тот же номинал и состояние перемычки,
 // что и физический экземпляр, а не паспорт гнезда.
 function icon(p){
  const type=p.type
  let body=''
  if(type.startsWith('FUSE')){
   const split=p.faults.has(0)
   body='<path fill="#c0c8ce" d="M22 30h10v27H22zM48 30h10v27H48z"/><rect x="12" y="7" width="56" height="33" rx="5" fill="'+ink[p.electric.amp]+'"/><path d="M27 36V26h9'+(split?'l-2 -3M46 23l-2 3':'h8')+'h9v10" fill="none" stroke="#fff1d3" stroke-width="3"/><text x="40" y="21" fill="white" font-size="13">'+p.electric.amp+'</text>'
  }else if(type==='COIL'){
   body='<rect x="32" y="19" width="16" height="39" rx="5" fill="#171c23"/><rect x="18" y="5" width="41" height="23" rx="6" fill="#363e49"/><path stroke="#858e96" d="M23 8H54M32 34H48M32 38H48"/><path fill="#181c21" d="M56 10h14v14H56z"/>'
  }else if(type==='SPARK'){
   body='<path fill="#eff3ef" d="M37 3h6v6h4v23H33V9h4z"/><path fill="#a0a9b5" d="M28 28h24v10H28zM33 38h14v15H33z"/><path d="M33 42h14m-14 4h14m-14 4h14M35 52v5h6" stroke="#525762" stroke-width="2" fill="none"/>'
  }else if(type.startsWith('CLAMP')){
   body='<path d="M56 32h17" stroke="#adbac7" stroke-width="14"/><circle cx="34" cy="31" r="20" fill="none" stroke="#d7dee6" stroke-width="9"/><rect x="54" y="12" width="17" height="13" rx="3" fill="'+(type==='CLAMP+'?'#e34242':'#586375')+'"/>'
  }else if(type==='PUMP'){
   body='<circle cx="40" cy="31" r="25" fill="#a5afb8" stroke="#e0e0cb" stroke-width="5"/><circle cx="40" cy="31" r="14" fill="#222939"/><rect x="45" y="14" width="23" height="11" rx="3" fill="#454c56"/>'
  }else if(type==='FAN'){
   body='<circle cx="40" cy="31" r="29" fill="#12171e" stroke="#788593" stroke-width="3"/>'+Array.from({length:9},(_,i)=>'<path d="M40 31 Q18 18 29 9 Q37 6 36 14Z" fill="#566476" transform="rotate('+40*i+' 40 31)"/>').join('')+'<circle cx="40" cy="31" r="8" fill="#89949b"/>'
  }else if(type==='ECU'||type.startsWith('RELAY')){
   body='<rect x="13" y="8" width="54" height="38" rx="6" fill="'+(type==='ECU'?'#989fa7':'#343945')+'"/><path d="M21 13h38M21 18h38M21 23h38" stroke="#727983" stroke-width="2"/><path stroke="#d7bb88" stroke-width="5" d="M22 46v9m12-9v9m12-9v9m12-9v9"/>'
  }else{
   body='<rect x="33" y="5" width="14" height="52" rx="4" fill="#acb7bd"/><rect x="26" y="14" width="28" height="28" rx="6" fill="#333b43"/><path fill="#161c26" d="M44 21l17-10 6 10-17 10z"/><path stroke="'+(type==='INJ'?'#33c993':'#aaa')+'" stroke-width="4" d="M31 9h18M31 51h18"/>'
  }
  return '<svg class="partArt" viewBox="0 0 80 62" aria-hidden="true">'+body+'</svg>'
 }
 function thumb(item,cls=''){
  return '<button class="partThumb '+cls+'" data-uid="'+item.uid+'" title="'+item.name+' · '+item.origin+'">'+icon(item)+'<span>'+item.origin+' · '+item.uid.slice(2)+'</span></button>'
 }
 function list(el,items){
  const html=items.map(p=>thumb(p,p.uid===chosen?'current':'')).join('')
  if(el._html===html)return
  el._html=html;el.innerHTML=html||'<span class="trayEmpty">Перетащите деталь сюда</span>'
 }
 function bins(){
  const box=!$('box').hidden&&!opened
  const host=opened?dock:box?$('items'):home.parentNode
  if(shelf.parentNode!==host){
   if(opened)dock.insertBefore(shelf,$('partInfo'))
   else if(box)host.append(shelf)
   else home.after(shelf)
   shelf.classList.toggle('embedded',opened||box)
   shelf.classList.toggle('expanded',opened||box)
  }
  const items=stock.tray()
  $('trayLabel').textContent='ЛОТОК · '+items.length
  $('shelfBtn').textContent='Лоток компонентов · '+items.length
  list($('bins'),items)
  trayWidth()
  for(const el of $('bins').querySelectorAll('[data-uid]')){
   const pair=box&&[...pairing].find(([,uid])=>uid===el.dataset.uid)
   if(pair)el.dataset.loose=pair[0]
   else delete el.dataset.loose
  }
 }
 function receive(){
  bins();shelf.classList.add('expanded','dropOver')
  layoutDevices()
 }
 $('bins').onclick=e=>{
  if(opened)return
  const el=e.target.closest('[data-uid]'),item=stock.items.get(el?.dataset.uid)
  if(el?.dataset.loose)return selectPart(el.dataset.loose)
  if(item&&selectedUnit&&sensors[item.origin])return inspectUnit(item.origin)
  if(item)open(item.origin,item.uid)
 }
 // Сверху остаётся живая сцена, снизу — подписанные гнёзда и лоток.
 const fixed={BATP:[1485,405],BATN:[1281,405],ECU:[270,460],PUMP:[495,-3020]}
 function pos(id){
  if(/^(COIL|SPARK)/.test(id))return [socketsX[+id.at(-1)-1],362]
  const found=mountButtons.find(m=>m.id===id)
  return fixed[id]||(found?[found.x,found.y]:null)
 }
 function focus(){
  if(!opened)return
  const p=pos(seat)||(parts[seat]?[1363,282]:[836,435])
  const w=$('world'),s=$('scene'),h=dock.getBoundingClientRect().top
  // На коротком экране нижняя часть сцены занята лотком.
  // Правый ряд кнопок остаётся доступен и при осмотре снятой детали.
  const top=$('safeArea').getBoundingClientRect().top
  s.style.setProperty('--shop-center',(top+Math.max(4,(h-top-124)/2))+'px')
  const width=/^(COIL|SPARK|INJ)/.test(seat)?580:parts[seat]?420:610
  const k=Math.max(.55,Math.min(4.5,s.clientWidth*1672/(width*w.clientWidth),h*941/(340*w.clientHeight)))
  const center=width===580?750:p[0]
  aim(center,p[1],k);ty-=(s.clientHeight-h)/(2*w.clientHeight)
  view()
 }
 function markers(){
  if(!opened)return
  const r=$('world').getBoundingClientRect()
  for(const el of document.querySelectorAll('.shopPoint')){
   const [x,y]=pos(el.dataset.slot)
   el.style.left=r.left+(tx+x*scale/1672)*r.width+'px'
   el.style.top=r.top+(ty+y*scale/941)*r.height+'px'
  }
 }
 // Снятые детали обслуживаются теми же физическими щупами, что и схема.
 function leads(){probes66.queue()}
 $('partInfo').addEventListener('scroll',leads)
 new ResizeObserver(leads).observe($('partInfo'))
 // Питание стенда снимается при уходе с детали. Установленное
 // реле никогда не наследует напряжение испытательного источника.
 function unplugBench(){
  if(selected()){selected().benchHeld=false;selected().benchVolts=0}
 }
 function clearPins(){pins=[];probes66.queue()}
 function liftPin(j){if(pins.length){pins[j]=null;details()}}
 function bench(){
  if(!opened||!active()||!pins.length)return
  if(!pins[0]||!pins[1])return 'OL'
  if(active().benchVolts&&pins.some(p=>p==='85'||p==='86'))return 'LIVE'
  const r=stock.resistance(chosen,...pins)
  return r===null?'—':isFinite(r)?(r>=1000?r/1000+' kΩ':r+' Ω'):'OL'
 }
 function contact(pin,which=probe){
  if(!active()||!active().electric.pins.includes(pin))return
  if(!pins.length){probes66.rest(0);probes66.rest(1)}
  pins[which]=pin;probe=1-which
  if($('meter').hidden)instrument('meter')
  mm.j=3;choose66(3);details()
 }
 function details(){
  const item=active(),info=$('partInfo')
  info.hidden=!item
  if(!item){jumper();return}
  if(item.type.startsWith('FUSE'))order.inspected?.add(item.uid)
  const result=bench()
  const msg=result==='—'?'Для этой пары проверка Ω не предусмотрена':pins[0]&&pins[1]?'M66 · '+result:'Коснитесь двух выводов для измерения Ω'
  const history=item.history.slice().reverse().map(e=>'<div>'+e.step+' · '+e.action+' · '+e.seat+'</div>').join('')
  info.innerHTML='<button id="infoClose" aria-label="Закрыть осмотр">×</button>'+icon(item)+
   '<strong>'+item.name+' · '+item.uid+'</strong><div>'+item.origin+' → Лоток · '+item.price+' ₽ · '+(item.isNew?'новая':'штатная')+'</div>'+
   '<div>Подходит · '+item.compatible.join(', ')+'</div>'+
   '<div class="pinRow">'+item.electric.pins.map(n=>'<button data-testpin="'+n+'" class="'+(pins[0]===n?'hotPin':pins[1]===n?'coldPin':'')+'">'+n+'</button>').join('')+'</div>'+
   '<div class="testResult">'+msg+'</div><details><summary>История · '+item.history.length+'</summary>'+history+'</details>'
  if(['ECT','IAT','RAD','LEVEL'].includes(item.origin)){
   const level=item.origin==='LEVEL',field=level?'float':'temp',label=level?'Поплавок, %':'Температура, °C'
   const ctrl=document.createElement('label')
   ctrl.textContent=label
   const input=document.createElement('input')
   input.type='number';input.min=level?0:-40;input.max=level?100:130;input.value=item[field]??(level?62:25)
   input.onchange=()=>{item[field]=Math.min(+input.max,Math.max(+input.min,+input.value));details();paint66()}
   ctrl.append(input);info.querySelector('.pinRow').before(ctrl)
  }
  if(item.type.startsWith('RELAY')){
   const v=item.benchVolts||0
   const line=document.createElement('div')
   line.className='relayBench'
   line.innerHTML='<label>Питание 86–85 <select id="benchSupply"></select></label><span></span>'
   info.querySelector('.pinRow').before(line)
   if(item.type==='RELAY5')line.insertAdjacentHTML('beforeend','<small>85 ─ ▧ ─ 86　30 ─┬─╱ 87　└─╱ 87b</small>')
   const select=line.querySelector('select')
   for(const n of [0,4,5,6,7,8,9,12,14])select.add(new Option(n+' В',n))
   select.value=v
   const current=item.faults.has(1)?0:v/item.electric.ohms
   const held=relayState(item,v,item.benchHeld)
   line.querySelector('span').textContent=' · '+Math.round(current*1000)+' мА · '+item.electric.pins.slice(3).map(pin=>'30–'+pin+' '+(relayClosed(item,held,pin)?'замкнуто':'разомкнуто')).join(' · ')
   select.onchange=()=>{
    item.benchVolts=+select.value
    item.benchHeld=relayState(item,item.benchVolts,item.benchHeld)
    details();paint66()
   }
  }
  $('infoClose').onclick=()=>{unplugBench();chosen='';clearPins();refresh();paint66()}
  jumper()
  info.querySelectorAll('[data-testpin]').forEach(el=>el.onclick=()=>contact(el.dataset.testpin))
 }
 function select(id,uid=''){
  // Заменённый датчик из другого варианта впуска доступен для осмотра.
  // Установка в текущий впуск всё равно проходит проверку совместимости.
  if(!visible(id))id=airMode
  unplugBench();seat=id;chosen=uid;clearPins();note='';tag=''
  $('repairGroup').value=groupOf(id)
  $('repairSeat').replaceChildren(...members().map(k=>new Option(name(k),k)))
  $('repairSeat').value=seat
  refresh();focus();paint66()
  $('rackSeats').querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function open(id='COIL1',uid=''){
  if(selectedUnit)inspectUnit('')
  if(servicing())leaveEngine()
  if(inline)restoreBox()
  if($('car').hidden)page('car')
  $('shelf').classList.remove('expanded')
  opened=true;dock.hidden=false;document.body.classList.add('repairing')
  select(id,uid)
 }
 function close(){
  if(!opened)return
  cancel();unplugBench();clearPins();chosen='';opened=false;dock.hidden=true
  document.body.classList.remove('repairing')
  document.querySelectorAll('.shopPoint').forEach(el=>el.remove())
  bins();paint66();layoutDevices()
 }
 function refresh(){
  bins()
  if(!opened)return
  const slot=stock.slots.get(seat),p=slot.part,item=active()
  const next=JSON.stringify([seat,chosen,stock.stamp,ign,engine,p&&[...p.faults],pins,strict()])
  if(next===tag||drag)return
  tag=next
  const places=members(),row=$('rackSeats'),scroll=row.scrollLeft
  row.innerHTML=places.map(id=>{
   const s=stock.slots.get(id),part=s.part
   const can=item&&!stock.check('install',id,item.uid)
   const pins=s.pins.map(()=>'<i></i>').join('')
   const connector=s.plug?'<span class="socket '+(s.connected?'':'unplugged')+'">'+pins+'</span>':''
   return '<button class="partSeat '+(seat===id?'current ':'')+(can?'accept':'')+'" data-slot="'+id+'">'+connector+
    (part?icon(part):'<span class="partHole">'+pins+'</span>')+
    '<span>'+id+'</span><small>'+(part?part.uid:'Свободно')+'</small></button>'
  }).join('')
  row.scrollLeft=scroll
  document.querySelectorAll('.shopPoint').forEach(el=>el.remove())
  for(const id of places.filter(k=>pos(k)&&(places.length<=4||k===seat))){
   const el=document.createElement('button')
   el.className='shopPoint';el.dataset.slot=id;el.textContent=id;el.classList.toggle('chosen',id===seat)
   document.body.append(el)
  }
  markers()
  $('repairKey').textContent=ign?'Ключ → 0':'Ключ → I'
  const fixed=p?.mechanical==='закреплена'
  const status=slot.connected?'разъём подключён':p?p.mechanical:'свободно'
  $('repairTitle').textContent=seat+' · '+(parts[seat]?.title||name(seat))+' · '+status
  function button(id,hidden,label,action){
   const b=$(id);b.hidden=hidden;b.textContent=label
   b.disabled=!!stock.check(action,seat,item?.uid&&action==='install'?item.uid:undefined)
  }
  button('repairPlug',!p||!slot.plug,slot.connected?'Отключить':'Подключить','plug')
  button('repairLock',!p||!slot.fastener,fixed?'Освободить':'Закрепить','lock')
  button('repairTake',!p,'В лоток','remove')
  button('repairPut',!!p||!item,'Установить '+(item?.uid||''),'install')
  button('repairBuy',!!p,'Новая · '+slot.price+' ₽','new')
  $('repairInspect').hidden=!(sensors[seat]||['EVAP','EGR','FAN'].includes(seat)||seat.startsWith('INJ'))
  $('repairFault').hidden=!p||kind()!==0
  $('repairFault').textContent=p?.faults.size?'Убрать дефект':'Задать дефект'
  $('repairFault').disabled=ign
  const misses=cylinders.flatMap((c,i)=>!runningCyl(c,i)?[i+1]:[])
  $('repairNote').textContent=note||(ign?engine===2?'Пропуски · '+(misses.join(', ')||'нет'):'Перед снятием поверните ключ в 0':
   !p?item?stock.check('install',seat,item.uid)||'Перетащите деталь в гнездо':'Выберите деталь в лотке':stock.check('remove',seat)||'Перетащите деталь в лоток')
  $('trayLabel').textContent='ЛОТОК · '+stock.tray().length
  details()
 }
 function act(action,id=seat,uid){
  const old=stock.at(id)
  const err=operate(action,id,uid)
  if(err){note=err;tag='';refresh();return}
  select(id,action==='remove'?old.uid:'')
  if(action==='remove')$('trayList').querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 for(const [id,action] of Object.entries({repairPlug:'plug',repairLock:'lock',repairTake:'remove',repairBuy:'new',repairPut:'install'}))
  $(id).onclick=()=>act(action,seat,action==='install'?chosen:undefined)
 $('repairFault').onclick=()=>{if(kind()===0&&!ign){stock.toggleFault(seat);note='';draw()}}
 $('repairInspect').onclick=()=>inspectUnit(seat)
 $('repairSheet').onclick=()=>loom.fromSeat(seat)
 $('repairClose').onclick=close
 $('repairKey').onclick=()=>{note='';setKey(ign?0:1)}
 $('repairGroup').onchange=e=>select(groups[e.target.value].list.find(visible),chosen)
 $('repairSeat').onchange=e=>select(e.target.value,chosen)
 // Захват указателя остаётся на исходной кнопке. До отпускания не
 // меняем реестр и не пересоздаём её при периодическом обновлении ЭБУ.
 function target(e){return e.target.closest('#trayList [data-uid],.partSeat,.shopPoint')}
 function cancel(){
  const d=drag;drag=null;ghost.hidden=true;ghost.replaceChildren()
  if(d?.el.hasPointerCapture(d.pointer))d.el.releasePointerCapture(d.pointer)
  $('partTray').classList.remove('receiving')
 }
 document.addEventListener('pointerdown',e=>{
  if(!opened)return
  muted=false
  const el=target(e)
  if(!el||drag||e.button!==0||!e.isPrimary)return
  const id=el.dataset.slot,item=id?stock.at(id):stock.items.get(el.dataset.uid)
  if(!item)return
  drag={el,id,uid:item.uid,pointer:e.pointerId,x:e.clientX,y:e.clientY}
  el.setPointerCapture(e.pointerId)
 },true)
 document.addEventListener('pointermove',e=>{
  const d=drag
  if(!d||d.pointer!==e.pointerId)return
  if(!d.moving&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return
  if(!d.moving){
   d.moving=true;muted=true
   d.error=d.id?stock.check('remove',d.id,d.uid):''
   if(d.error){$('repairNote').textContent=d.error;return}
   ghost.innerHTML=thumb(stock.items.get(d.uid))
   ghost.hidden=false
   if(d.id)$('partTray').classList.add('receiving')
  }
  ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'
 },true)
 document.addEventListener('pointerup',e=>{
  const d=drag
  if(!d||d.pointer!==e.pointerId)return
  const t=document.elementFromPoint(e.clientX,e.clientY)
  cancel()
  if(!d.moving||d.error)return
  if(d.id&&t?.closest('#partTray'))act('remove',d.id,d.uid)
  else if(!d.id&&t?.closest('[data-slot]'))act('install',t.closest('[data-slot]').dataset.slot,d.uid)
  else $('repairNote').textContent='Перенос отменён'
 },true)
 document.addEventListener('click',e=>{
  if(!opened)return
  if(muted&&e.detail){muted=false;e.stopPropagation();e.preventDefault();return}
  const el=target(e)
  if(el?.dataset.slot)select(el.dataset.slot,chosen)
  else if(el?.dataset.uid){
   const p=stock.items.get(el.dataset.uid)
   select(p.compatible.includes(seat)?seat:p.origin,p.uid)
  }
 },true)
 for(const type of ['pointercancel','lostpointercapture'])document.addEventListener(type,e=>{if(drag?.pointer===e.pointerId)cancel()},true)
 for(const ev of ['cancelgestures','visibilitychange'])document.addEventListener(ev,cancel)
 for(const ev of ['blur','pagehide','orientationchange'])window.addEventListener(ev,cancel)
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
 window.addEventListener('resize',()=>{cancel();focus()})
 new ResizeObserver(()=>{if(opened){focus();layoutDevices()}}).observe(dock)
 return {open,close,refresh,bins,receive,pos,thumb,bench,contact,clearPins,liftPin,markers,leads,benchReady:()=>!!(pins[0]&&pins[1]&&pins[0]!==pins[1]),benchPair:()=>chosen+' · '+pins.join(' / ')}
})()
