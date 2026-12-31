// Пассивный переходник GL-31. Каждый банан выведен в отдельный узел.
// Даже при переносе и коммутации измерительный провод остаётся в гнезде.
const breakout={
 modes:['direct','harness','ecu','through'],
 titles:['Отсоединён','Только жгут','Только ЭБУ','Сквозной'],
 label(k){
  const labels={EPWR:'Питание ЭБУ',EGND:'Масса ЭБУ',SGND:'Масса датчиков',VREF:'Опора 5 В',
   ECP:'Управление насосом',ECF:'Управление вентилятором',APP2:'Педаль, канал 2',TPS2:'Заслонка, канал 2'}
  if(/^EC[1-4]$/.test(k))return 'Катушка '+k[2]
  if(/^EI[1-4]$/.test(k))return 'Форсунка '+k[2]
  return labels[k]||sensors[k]?.[0]||k
 },
 pin(i){return network.pin['BOB.'+inputs.ecu[i]]},
 // Кнопка i и корпус используют один вывод BOB. К контактам до или
 // после переходника подключаемся только при явном выборе стороны.
 switchMode(mode){
  if(ign||!this.modes.includes(mode))return false
  inputs.mode=mode;this.selected=-1
  draw();extras.update();probes66.queue()
  return true
 },
 pinout(side='box'){
  const mode=inputs.mode,active=mode!=='direct'
  const sides={box:'Гнёзда GL-31',harness:'Колодка жгута XЭБУ',ecu:'Выводы ЭБУ'}
  const index=this.modes.indexOf(mode)
  const contact=(k,i)=>side==='harness'?network.pin['J.'+k]:side==='ecu'?network.pin[k]:this.pin(i)
  const names=inputs.ecu.map((k,i)=>{
   const label=`<b>${String(i+1).padStart(2,'0')} · ${k}</b> <small>${this.label(k)}</small>`
   return active?desk.pin(contact(k,i),label):`<span>${label}</span>`
  }).join('')
  desk.show('GL-31 · Распиновка ЭБУ',
   `<p>${this.titles[index]} · переключение при ключе 0</p>`+
   this.modes.map((k,i)=>`<button data-commute="${k}" class="${index===i?'on':''}" ${ign?'disabled':''}>${i?this.titles[i]:'Снять блок'}</button>`).join('')+
   (active?`<p><label>Точка подключения <select id="boxSide">${Object.entries(sides).map(([v,n])=>
     `<option value="${v}" ${v===side?'selected':''}>${n}</option>`).join('')}</select></label></p><div id="probeStrip"></div>`:'')+
   `<section id="boxContacts">${names}</section>`)
  for(const b of $('desk').querySelectorAll('[data-commute]'))b.onclick=()=>{
   if(this.switchMode(b.dataset.commute))this.pinout()
  }
  if(active){
   $('boxSide').onchange=e=>this.pinout(e.target.value)
   desk.strip();desk.readPins()
  }
 },
 cable(){
  // Шланги и металлические вводы нарисованы в координатах корпуса,
  // чтобы при увеличении не терять форму и блики.
  const tube=(d,i)=>['#050608','#16191b','#25282a','#353a3c','#6d7475'].map((color,n)=>
    `<path d="${d}" stroke="${color}" stroke-width="${[18,15,11,6,1.2][n]}" transform="translate(0 ${[2,1,0,-2,-4][n]})" opacity="${n===4?.6:1}"/>`).join('')
  const gland=x=>`<g transform="translate(${x},0)">
    <rect x="-12" y="31" width="24" height="25" fill="url(#xRub)" rx="5"/>
    ${Array.from({length:4},(_,j)=>`<path d="M-12 ${35+4*j}h24" stroke="#090a0b" stroke-width="2"/>`).join('')}
    <path d="M-16 51l5-3h22l5 3v14h-32Z" fill="url(#xMetal)" stroke="#171a1c"/>
    <path d="M-16 53h32m-32 6h32" stroke="#191918" stroke-width="2"/>
    <path d="M-18 59h36v8h-36Z" fill="url(#xRub)"/></g>`
  return `<svg aria-hidden="true" viewBox="0 0 438 70" class="xHarness"><defs>
   <linearGradient id="xRub"><stop stop-color="#111"/><stop offset=".32" stop-color="#464b4c"/><stop offset=".7" stop-color="#222628"/><stop offset="1"/></linearGradient>
   <linearGradient id="xMetal"><stop stop-color="#404247"/><stop offset=".12" stop-color="#a5a39a"/><stop offset=".22" stop-color="#eceada"/><stop offset=".29" stop-color="#848379"/><stop offset=".61" stop-color="#b1b1a7"/><stop offset=".65" stop-color="#585854"/><stop offset=".9" stop-color="#7a7a72"/><stop offset="1" stop-color="#26282a"/></linearGradient>
   </defs><g fill="none">${tube('M122 55 C122 3 52 1 36 57 L32 85')}${tube('M309 54 C296 3 118 -15 91 82')}${tube('M309 52 C309 3 397 -7 402 44 L405 75')}</g>${gland(122)}${gland(309)}</svg>`
 },
 mount(el){
  this.selected=-1
  const sockets=inputs.ecu.map((k,i)=>`<button class="xPort" data-pin="${this.pin(i)}" data-index="${i}" title="${i+1} · ${k} · ${this.label(k)}" aria-label="${i+1} · ${k} · ${this.label(k)}"><i></i><span>${String(i+1).padStart(2,'0')}</span></button>`).join('')
  el.innerHTML=this.cable()+`<div class="xCase"><div class="xInset">
   <div class="xBrand"><b>GREBEN<small>LABS</small></b><strong>BREAK-OUT BOX</strong><em>GL-31</em>
    <button aria-label="Скрыть переходник" class="xClose" onclick="extras.hide('box')">×</button></div>
   <div class="xSockets">${sockets}<button class="xIndex" title="Распиновка" aria-label="Распиновка ЭБУ" onclick="kit.box()">i</button></div>
   <div class="xControls"><button data-link="1">Жгут</button><output aria-live="polite"></output><button data-link="2">ЭБУ</button></div>
   </div></div>`
  for(const b of el.querySelectorAll('[data-link]'))b.onclick=()=>{
   if(ign)return lab.toast('Переключение переходника при ключе 0')
   this.switchMode(this.modes[this.modes.indexOf(inputs.mode)^(+b.dataset.link)])
  }
  for(const b of el.querySelectorAll('.xPort')){
   b.onpointerenter=ev=>{if(ev.pointerType==='mouse'){this.selected=+b.dataset.index;this.update(el)}}
   b.onclick=()=>{
    this.selected=+b.dataset.index
    if(inputs.mode==='direct')lab.toast(ign?'Установите ключ в 0 для подключения':'Подключите жгут или ЭБУ')
    else desk.connect(+b.dataset.pin)
    this.update(el);probes66.queue()
   }
  }
  // Корпус создаётся один раз. Один наблюдатель обновляет положение
  // подключённых щупов при переносе и повороте устройства.
  const leads=document.createElementNS('http://www.w3.org/2000/svg','svg')
  leads.id='boxLeads';leads.setAttribute('aria-hidden','true')
  document.body.append(leads)
  const move=new MutationObserver(()=>{probes66.queue();this.queueLeads()})
  for(const item of [el,$('scopeDev').closest('.floater'),$('rack'),$('car'),$('shelf')])
   if(item)move.observe(item,{attributes:true,attributeFilter:['style','class','hidden']})
  this.update(el)
 },
 // Три шнура осциллографа. Электрический контакт хранится в kit, а
 // при изменении масштаба или ориентации меняется только его проекция.
 queueLeads(){
  if(this.pending)return
  this.pending=requestAnimationFrame(()=>{this.pending=0;this.leads()})
 },
 leads(){
  const rig=$('boxLeads'),box=$('aux-box'),scope=$('scopeDev').closest('.floater')
  const visible=!box.hidden&&!scope.hidden&&$('rack').hidden&&!$('car').hidden&&!servicing()
  const pins=[kit.node(kit.sc.ch1),kit.node(kit.sc.ch2),kit.gnd]
  if(!visible||!pins.some(n=>kit.bob[n])){rig.replaceChildren();return}
  const a=scope.getBoundingClientRect(),b=box.getBoundingClientRect()
  // На узком экране не кладём провод поверх дисплея или ручек другого
  // прибора. Цветные кольца и адреса при наложении остаются на месте.
  const side=b.left-a.right>=20?1:a.left-b.right>=20?-1:0
  if(!side){rig.replaceChildren();return}
  const scale=b.width/438,src=a.width/365
  const colors=[['#6f0a12','#da1d28','#ff9591'],['#08285a','#1c6ccc','#86caff'],['#06090d','#20242a','#828c91']]
  const socket=i=>box.querySelector(`[data-pin="${pins[i]}"] i`)
  const routes=[]
  for(let i=0;i<3;i++){
   const to=socket(i)
   if(!to)continue
   const r=to.getBoundingClientRect()
   const x=r.left+r.width/2,y=r.top+r.height/2
   // Не тянем шнур поверх скрытого гнезда или постороннего прибора.
   const top=document.elementsFromPoint(x,y).find(n=>!n.closest('#probeRig'))
   if(!to.parentElement.contains(top))continue
   routes.push({i,x,y})
  }
  routes.sort((r,t)=>side*(t.x-r.x))
  let plugs=''
  const cords=routes.map(({i,x,y})=>{
   const [base,color,shine]=colors[i]
   const row=routes.filter(r=>Math.abs(r.y-y)<scale)
   const level=row.findIndex(r=>r.i===i)-(row.length-1)/2
   const startX=side>0?a.right:a.left
   const startY=$('pinch1').getBoundingClientRect().top+(12+[0,-23,23][i])*src
   const edge=(side>0?b.left:b.right)-side*10*scale
   const run=Math.abs(edge-startX)
   const high=y-(23-level*5.2)*scale
   const bend=Math.min(run*.39,125)
   const plug=x-side*19*scale
   const foot=`M${startX} ${startY} C${startX+side*bend} ${startY+run*.48} ${edge-side*bend} ${high} ${edge} ${high} H${plug} Q${x} ${high} ${x} ${y}`
   // Окантовка, изоляция и блик на каждом из трёх проводов. Наконечник
   // занимает центр гнезда и оставляет читаемой подпись под ним.
   const line=(stroke,w,d=0)=>`<path d="${foot}" stroke="${stroke}" stroke-width="${w*scale}" transform="translate(0 ${d*scale})"/>`
   plugs+=`<g data-lead-channel="${i}" transform="translate(${x} ${y}) scale(${scale})">
     <circle r="8" fill="#121316"/><circle r="6.3" fill="${color}"/>
     <rect x="-4.2" y="-14" width="8.4" height="15" rx="3" fill="${color}" stroke="${base}"/>
     <path d="M-2 -12V2" stroke="${shine}" stroke-width="1.5" opacity=".8"/>
     <path d="M-4 -9H4M-4 -6H4" stroke="${base}" opacity=".72"/>
    </g><g transform="translate(${startX} ${startY}) scale(${side*src} ${src})">
     <rect x="-4" y="-7" width="10" height="14" rx="2" fill="#262931" stroke="#0c0d0e"/>
     <rect x="-2" y="-5" width="9" height="10" rx="2" fill="${color}"/>
     <path d="M-1 -3H5" stroke="${shine}"/>
    </g>`
   return line('#0006',5.9,1.4)+line(base,5)+line(color,3.8)+line(shine,1,-1)
  }).join('')
  rig.innerHTML=cords+plugs
 },
 update(el){
  const mode=this.modes.indexOf(inputs.mode)
  for(const b of el.querySelectorAll('[data-link]')){
   b.disabled=!!ign
   b.setAttribute('aria-pressed',String(!!(mode&+b.dataset.link)))
  }
  const i=this.selected,k=inputs.ecu[i]
  let msg=!mode?(ign?'Ключ в 0':'Выберите подключение'):this.titles[mode]
  if(k&&mode)msg=(i+1)+' · '+k+' · '+this.label(k)
  const out=el.querySelector('output')
  if(out.textContent!==msg)out.textContent=msg
  const m=[$('meter').hidden?-1:probes66.node(0),$('meter').hidden?-1:probes66.node(1)]
  const ch=$('scopeDev').closest('.floater').hidden?[]:[kit.node(kit.sc.ch1),kit.node(kit.sc.ch2),kit.gnd]
  const key=[mode,...m,...ch].join(',')
  if(el.dataset.routeKey===key)return
  el.dataset.routeKey=key;this.queueLeads()
  for(const b of el.querySelectorAll('.xPort')){
   const n=+b.dataset.pin
   b.dataset.lead=m[0]===n?'red':m[1]===n?'black':ch[0]===n?'red':ch[1]===n?'blue':ch[2]===n?'black':''
   b.setAttribute('aria-disabled',String(!mode))
  }
 }
}
