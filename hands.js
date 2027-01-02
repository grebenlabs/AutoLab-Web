// Снятие и возврат над сценой. До успешного отпускания экземпляр
// остаётся на прежнем месте даже при потере захвата или повороте экрана.
window.hands=(()=>{
 const tools=document.createElement('div'),tip=document.createElement('div')
 tools.id='handTools';tip.id='handHint';tip.role='status'
 tools.hidden=tip.hidden=true;document.body.append(tools,tip)
 let drag,selected,timer,marked,blocked
 function near(box,el){
  const r=el.getBoundingClientRect()
  box.hidden=false
  box.style.left=Math.max(4,Math.min(innerWidth-box.offsetWidth-4,r.x+r.width/2-box.offsetWidth/2))+'px'
  box.style.top=Math.max(4,r.top>box.offsetHeight+50?r.top-box.offsetHeight-9:r.bottom+9)+'px'
 }
 function hint(el,text){
  clearTimeout(timer);marked?.classList.remove('handNext')
  marked=el;marked.classList.add('handNext');tip.textContent=text;near(tip,el)
  timer=setTimeout(()=>{tip.hidden=true;el.classList.remove('handNext')},1800)
 }
 function select(id,el){
  const slot=stock.slots.get(id)
  if(!slot)return inspectUnit(id)
  const {part,connected,fastener,plug}=slot
  selected={id,el};tools.replaceChildren(id)
  function button(text,action){
   const b=document.createElement('button');b.textContent=text;b.dataset.action=action
   // Мобильный браузер после сильного движения иногда подавляет click.
   // Касание завершаем в pointerup. Отложенный click не должен попасть
   // в новый набор кнопок, появившийся после смены состояния детали.
   let down=null
   b.onpointerdown=e=>{
    if(e.isPrimary&&e.pointerType==='touch')down=[e.pointerId,e.clientX,e.clientY]
   }
   b.onpointercancel=()=>down=null
   b.onpointerup=e=>{
    const a=down;down=null
    if(a&&a[0]===e.pointerId&&Math.hypot(e.clientX-a[1],e.clientY-a[2])<9)act()
   }
   b.addEventListener('touchend',e=>e.preventDefault(),{passive:false})
   b.onclick=e=>{if(e.pointerType!=='touch')act()}
   function act(){
    if(action==='close')return tools.hidden=true
    if(action==='inspect'){tools.hidden=true;return inspectUnit(id)}
    const error=operate(action,id,part.uid)
    if(error)return hint(connected?tools.querySelector('[data-action=plug]'):b,error)
    select(id,el)
   }
   tools.append(b)
  }
  const coil=id.startsWith('COIL'),inj=id.startsWith('INJ')
  const k=(coil?'C':'I')+id.at(-1)
  const contacts=inputs.pins[id]?.map(a=>a.h)||(coil?[k+'+',k+'G',k+'-',k+'S']:inj?[k+'+',k+'-']:id==='FAN'?['FAN+','FAN-']:null)
  if(contacts){
   const row=document.createElement('div')
   row.className='backPins'
   row.append(connected?'С тыла ':'Жгут ')
   for(const [j,key] of contacts.entries()){
    const n=network.pin[key]
    if(n==null)continue
    const b=document.createElement('button')
    b.dataset.backpin=n;b.textContent=j+1;b.title=names[n];b.setAttribute('aria-label',names[n])
    b.onclick=()=>desk.connect(n)
    row.append(b)
   }
   tools.append(row)
  }
  if(part&&plug)button(connected?'Снять разъём':'Подключить','plug')
  if(part&&fastener){
   const release=part.mechanical==='закреплена'
   button(fastener==='Резьба'?release?'Выкрутить':'Вкрутить':fastener+' · '+(release?'отпустить':'закрепить'),'lock')
  }
  if(part&&!connected&&(!fastener||part.mechanical==='освобождена'))tools.append('Потяните за '+id)
  if(!part)tools.append('Верните деталь из лотка')
  if(sensors[id]||drives[id])button('Осмотр','inspect')
  button('×','close');near(tools,el);probes66.queue()
 }
 function cancel(){
  if(!drag)return
  const d=drag;drag=null
  $('partFloat').hidden=true;$('partFloat').replaceChildren();$('shelf').classList.remove('dropOver')
  document.querySelectorAll('.dest').forEach(el=>el.classList.remove('dest'))
  if(d.el.hasPointerCapture(d.pid))d.el.releasePointerCapture(d.pid)
 }
 function destination(el,item){
  const top=el?.closest('[data-cyl]')
  return top?item.type+(+top.dataset.cyl+1):el?.closest('[data-mount]')?.dataset.mount
 }
 document.addEventListener('pointerdown',e=>{
  blocked=null
  if(!e.target.closest('#handTools,.mounted,#probeRig,#scopeLeads,.floater,.device'))tools.hidden=true
  // При работе с измерителем касание катушки открывает тыльные выводы,
  // не отключая разъём и не переводя камеру в режим демонтажа.
  const top=e.target.closest('[data-cyl]')
  if(top&&!servicing()&&(!$('meter').hidden||!$('scopeDev').closest('.floater').hidden)){
   e.stopImmediatePropagation();e.preventDefault()
   select('COIL'+(+top.dataset.cyl+1),top);return
  }
  if(drag){cancel();return}
  if(!e.isPrimary||e.button!==0||!$('repairDock').hidden||!$('box').hidden)return
  const el=e.target.closest('#bins [data-uid],[data-mount]')
  if(!el)return
  const id=el.dataset.mount,item=id?stock.at(id):stock.items.get(el.dataset.uid)
  if(!item)return
  drag={el,id,item,x:e.clientX,y:e.clientY,pid:e.pointerId}
  el.setPointerCapture(e.pointerId)
 },true)
 document.addEventListener('pointermove',e=>{
  const d=drag
  if(!d||e.pointerId!==d.pid)return
  const {item,id,el}=d,g=$('partFloat')
  if(!d.active){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return
   blocked=el
   const err=id&&stock.check('remove',id,item.uid)
   if(err){
    cancel();select(id,el)
    return hint(tools.querySelector(stock.slots.get(id).connected?'[data-action=plug]':'[data-action=lock]')||el,err)
   }
   d.active=true;tools.hidden=true
   if(id)shop.receive()
   else for(const target of document.querySelectorAll('[data-mount],[data-cyl]')){
    if(!stock.check('install',destination(target,item),item.uid))target.classList.add('dest')
   }
   g.innerHTML=shop.thumb(item);g.hidden=false
  }
  g.style.left=e.clientX+'px';g.style.top=e.clientY+'px'
 },true)
 document.addEventListener('pointerup',e=>{
  const d=drag
  if(!d||d.pid!==e.pointerId)return
  const t=document.elementFromPoint(e.clientX,e.clientY)
  cancel()
  if(!d.active)return
  const {id,item}=d
  const seat=id||destination(t,item)
  if(!seat||(id&&!t?.closest('#shelf')))return hint(d.el,'Перенос отменён')
  const err=operate(id?'remove':'install',seat,item.uid)
  if(err)return hint(d.el,err)
  if(!id&&t.closest('[data-mount]'))select(seat,t.closest('[data-mount]'))
  if(servicing())renderEngine()
 },true)
 document.addEventListener('click',e=>{
  if(blocked&&blocked.contains(e.target)){e.stopImmediatePropagation();e.preventDefault();blocked=null}
 },true)
 for(const name of ['pointercancel','lostpointercapture'])document.addEventListener(name,e=>{if(e.pointerId===drag?.pid)cancel()},true)
 for(const event of ['resize','blur','orientationchange','pagehide','visibilitychange','viewchange','cancelgestures'])
  (['blur','resize','orientationchange','pagehide'].includes(event)?window:document).addEventListener(event,()=>{cancel();tools.hidden=true},event!=='blur')
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){cancel();tools.hidden=true}})
 return {select,hint,follow(){
  if(!selected||tools.hidden)return
  if(selected.el.hidden)tools.hidden=true
  else near(tools,selected.el)
 }}
})()
