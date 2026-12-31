// Переносные приборы используют штатный диспетчер жестов. Каждой паре
// принадлежит отдельный набор узлов. Перенос корпуса его не меняет.
const extras={
 labels:{lamp:'Контрольная лампа',jumper:'Перемычка 10 А',boost:'Пусковое устройство',gauge:'Манометр рампы',clamp:'Токовые клещи',box:'Breakout Box'},
 positions:{},devices:{},
 reset(){
  if(this.devices.box)breakout.selected=-1
  this.pins={lamp:[0,5],jumper:[0,5],boost:[0,5]}
  this.wire='w_pm';this.sign=1
  for(const panel of Object.values(this.devices)){panel.el.hidden=true;panel.toggle()}
 },
 choices(){return Object.entries(this.labels).map(([k,name])=>`<button onclick="extras.open('${k}')">${name} ↗</button>`).join('')},
 open(k){
  if($('desk').open)desk.close()
  if(!this.devices[k]){
   const el=document.createElement('section')
   el.className='floater bare aux';el.hidden=true;el.id='aux-'+k
   const j=Object.keys(this.labels).indexOf(k)
   this.positions[el.id]=k==='box'?[.5,.25]:[.36+.27*(j%2),.03+.39*Math.floor(j/2)]
   const buttons=this.pins[k]?[0,1].map(i=>`<button data-contact="${i}" onclick="extras.choose('${k}',${i})"></button>`).join(''):''
   const wires=Object.values(electrical().edges).filter(e=>e.wire)
   const select=k==='clamp'?`<select aria-label="Провод" onchange="extras.wire=this.value;extras.update()">${wires.map(e=>'<option '+(e.id===this.wire?'selected':'')+'>'+e.id+'</option>').join('')}</select>
    <button onclick="extras.sign*=-1;extras.update()">↔</button>`:''
   if(k==='box')breakout.mount(el)
   else el.innerHTML=`<header>${this.labels[k]} <button aria-label="Скрыть" onclick="extras.hide('${k}')">×</button></header>
   <output></output><div>${buttons}${select}</div>
   ${
    k==='clamp'?'':`<button data-switch onclick="extras.toggle('${k}')"></button>`}`
   $('scene').append(el)
   this.devices[k]=dragPanel(el,el.id)
  }
  const panel=this.devices[k]
  panel.el.hidden=false
  if(k==='clamp')panel.el.querySelector('select').value=this.wire
  this.update();panel.toggle()
 },
 hide(k){
  const panel=this.devices[k]
  panel.el.hidden=true;panel.toggle()
  if(kit.select.startsWith('tool:'+k))kit.select=''
 },
 choose(k,i){
  // При переносе зажима нагрузка снимается до нового включения.
  kit.load[k]=false;kit.select='tool:'+k+':'+i
  this.update();draw()
 },
 attach(i){
  if(!Number.isInteger(i)||i<0||i>=names.length||probes66.loose(i))return true
  const [,k,n]=kit.select.split(':')
  this.pins[k][+n]=i;kit.select='';this.update();return true
 },
 toggle(k){
  const l=kit.load
  if(k==='jumper'&&l.trip){l.trip=l.jumper=false}
  else if(!this.pins[k]||this.pins[k][0]!==this.pins[k][1]){
   if(this.pins[k])l[k+'Pins']=[...this.pins[k]]
   l[k]=!l[k]
  }
  draw();this.update()
 },
 // При повторной записи textContent WebKit заменяет текстовый узел
 // под пальцем и может отменить click между pointerdown и pointerup.
 // У этих кнопок и индикаторов только одна текстовая подпись.
 caption(el,text){
  if(!el.firstChild)el.append(document.createTextNode(text))
  else if(el.firstChild.data!==text)el.firstChild.data=text
 },
 update(){
  const l=kit.load
  for(const [k,{el}] of Object.entries(this.devices)){
   if(el.hidden)continue
   if(k==='box'){breakout.update(el);continue}
   const s=electrical(),e=s.edges,out=el.querySelector('output')
   const sw=el.querySelector('[data-switch]')
   if(sw)this.caption(sw,k==='jumper'&&l.trip?'Заменить вставку':l[k]?'Отключить':'Подключить')
   const a=this.pins[k]
   if(a)el.querySelectorAll('[data-contact]').forEach((b,i)=>{
    const prefix=kit.select==='tool:'+k+':'+i?'● ':i?'− ':'+ '
    this.caption(b,prefix+names[a[i]])
   })
   if(k==='clamp'){
    const w=e[this.wire]
    this.caption(out,w?(w.i*this.sign).toFixed(3)+' А':'Нет проводника')
    continue
   }
   const power=e.testLamp.i**2*27
   if(k==='lamp')out.style.setProperty('--glow',Math.min(1,power/6).toFixed(3))
   this.caption(out,k==='jumper'&&l.trip?'FUSE':!l[k]?'Отключено':
    k==='gauge'?s.pressure.toFixed(2)+' бар · '+(fuel.delivery*3.6).toFixed(1)+' л/ч':
    k==='lamp'?Math.abs(e.testLamp.u||0).toFixed(2)+' В · '+power.toFixed(2)+' Вт':
    ((k==='boost'?e.booster:e.bridge).i).toFixed(2)+' А')
  }
 }
}
extras.reset()
wiring.hooks.push(()=>extras.reset())
