// Щупы M66. Геометрия хранится в экранных пикселях. Электрический контакт
// хранится только в pos/neg, поэтому сдвиг схемы не меняет ветвь измерения.
const probes66={
 keys:['pos','neg'],motion:null,free:['TIP.R','TIP.B'],pose:[],pending:false,
 node(j){if(window.benchLab?.active)return labDevices.ports[j];return $(this.keys[j]).selectedIndex},
 loose(n){if(window.benchLab?.active)return n<0;return n===network.pin['TIP.R']||n===network.pin['TIP.B']},
 joined(){return this.loose(this.node(0))&&this.node(0)===this.node(1)},
 rest(j){if(window.benchLab?.active){labDevices.ports[j]=-1-j;labDevices.pending=false;return} $(this.keys[j]).selectedIndex=network.pin[this.free[j]]},
 both(together){
  if(window.benchLab?.active){this.rest(0);this.rest(1);draw();return}
  window.shop?.clearPins()
  this.rest(0);this.rest(1)
  if(together)$('neg').selectedIndex=this.node(0)
  kit.select='';probe=0;mm.sample=0;mm.freeze=null;draw();this.queue()
 },
 release(j){
  if(this.joined())this.rest(1-j)
  this.rest(j)
 },
 art(j){
  const c=j===3?['#071d50','#114998','#7cceff','#177ae2','#083c76']:j===1||j===4?['#06070a','#232832','#555b64','#191e26','#090c10']:['#60060f','#b40b19','#ff6563','#ed1d29','#850511']
  const grad=(id,list)=>`<linearGradient id="${id}">${list.map((v,i)=>`<stop offset="${i/(list.length-1)}" stop-color="${v}"/>`).join('')}</linearGradient>`
  const body='url(#rubber'+j+')'
  const ridges=Array.from({length:16},(_,i)=>`<path d="M-6.1 ${54+4*i}q6 1.8 12.2 0" fill="none" stroke="#000" opacity=".34" stroke-width="1.6"/><path d="M-5.8 ${55+4*i}q6 1.5 11.6 0" stroke="#fff" opacity=".22" fill="none"/>`).join('')
  return `<defs>${grad('rubber'+j,c)}${grad('steel'+j,['#343b47','#92a2b3','#fafcff','#bec6d2','#51606e'])}</defs>
  <g id="lead${j}" fill="none" stroke-linecap="round">
    <path stroke="#010509" opacity=".52" stroke-width="8" transform="translate(1 2)"/>
    <path stroke="${c[0]}" stroke-width="6.4"/><path stroke="${c[3]}" stroke-width="4.7"/>
    <path stroke="${c[2]}" stroke-width="1.4" transform="translate(-.65 -.9)"/>
  </g>
  <g id="tip${j}" fill="${body}" stroke="#120e18" stroke-opacity=".38" stroke-width=".65">
   <g id="handle${j}" fill="${body}"><path d="M0 0 L1.6 5 V26 H-1.6 V5Z" fill="url(#steel${j})"/>
   <path d="M-1.7 23 Q-2.7 24 -4 33 L-6 39 H6 L4 33 Q2.7 24 1.7 23Z"/>
   <path d="M-6 43 Q-7 47 -6 55 V113 Q-7.5 126 -5.8 133 L-2.7 152 H2.7 L5.8 133 Q7.5 126 6 113 V55 Q7 47 6 43Z"/>
   <rect x="-10.3" y="38" width="20.6" height="7.5" rx="3.3"/>
   <path d="M-9 40Q0 37.5 9 40" fill="none" stroke="white" opacity=".6"/>
   <g stroke-opacity="1">${ridges}</g>
   <path d="M-6.5 118 H6.5 V121 H-6.5Z" fill="url(#steel${j})"/>
   <path d="M-4 49 V116" stroke="#fff" opacity=".26" stroke-width="1.6"/>
   <path d="M-5 135H5 M-4.4 139H4.4 M-3.8 143H3.8 M-3.3 147H3.3" stroke-width="1.8"/>
   </g><rect class="grabTip" data-grip="${j}" x="-16" y="22" width="32" height="120" rx="13" fill="transparent" stroke="none" tabindex="0" role="button" aria-label="${j?'Чёрный':'Красный'} щуп M66"/>
  </g>`
 },
 init(){
  const rig=document.createElementNS('http://www.w3.org/2000/svg','svg')
  rig.id='probeRig'
  rig.innerHTML=this.art(1)+this.art(0)+'<circle id="tipSnap" fill="none" stroke="#ffca59" stroke-width="2.5" r="13" visibility="hidden"/>'
  const lens=document.createElement('div'),release=document.createElement('button')
  lens.id='contactLens';release.id='unclip';lens.hidden=release.hidden=true
  document.body.append(rig,lens,release)
  for(const name of ['resize','blur','orientationchange','pagehide'])window.addEventListener(name,()=>this.dismiss())
  document.addEventListener('pointerdown',e=>{if(!release.contains(e.target))this.dismiss()},true)
  document.addEventListener('visibilitychange',()=>{this.dismiss();this.cancel()})
  // Оба провода должны проходить под рукоятками.
  rig.insertBefore($('lead0'),$('tip1'))
  for(const el of rig.querySelectorAll('.grabTip')){
   const j=+el.dataset.grip
   el.onpointerdown=e=>this.begin(e,el,j)
   el.onkeydown=e=>{
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();this.release(j);draw()}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();probe=j;kit.select='';this.queue()}
   }
  }
  for(const ev of ['cancelgestures','viewchange','restorelayout'])document.addEventListener(ev,()=>this.cancel())
  $('meter').addEventListener('panelhide',()=>this.cancel())
  window.addEventListener('blur',()=>this.cancel())
  window.addEventListener('resize',()=>this.cancel())
  // Следим также за независимой панорамой GL-16 и перемещением листов.
  const watcher=new MutationObserver(()=>this.queue())
  for(const id of ['carWin','circuit','meter','car','rack','partInfo']){
   const item=id==='circuit'?$(id).closest('.floater'):$(id)
   watcher.observe(item,{attributes:true,attributeFilter:['class','style','hidden']})
  }
  for(const id of ['winRoot','diagSvg'])if($(id))watcher.observe($(id),{attributes:true,subtree:true,attributeFilter:['transform','viewBox'],childList:true})
  $('desk').addEventListener('close',()=>this.cancel())
  this.queue()
 },
 // В диалоге измерений показываем рукоятки на клавишах VΩ и COM.
 // При переносе верхний слой dialog должен содержать и саму иглу.
 strip(parent){
  for(const [j,key] of ['V','COM'].entries()){
   const b=parent.querySelector('[data-tool="'+key+'"]')
   // Миниатюра не зависит от видимости полноразмерного SVG. В частности,
   // браузер не обязан рисовать краску из defs скрытого прибора.
   const rubber=j?'#151921':'#c6111e',shine=j?'#838e9a':'#ff7374'
   b.insertAdjacentHTML('afterbegin',`<svg class="probeThumb" aria-hidden="true" viewBox="0 0 154 24">
    <path d="M119 12H152" stroke="#1b2228" stroke-width="6"/><path d="M119 11H152" stroke="#e0e6ea" stroke-width="3"/>
    <path fill="${rubber}" stroke="${j?'#bdc9d4':'#6e0c11'}" stroke-width="2" d="M2 9L25 5H104V2H113V6L128 10V14L113 18V22H104V19H25L2 15Z"/>
    <path d="M20 9H100M108 4V20" stroke="${shine}" stroke-width="3"/>
    <path d="M28 5V19M35 5V19M42 5V19M49 5V19M56 5V19M63 5V19M70 5V19M77 5V19M84 5V19M91 5V19M98 5V19" stroke="#0006" stroke-width="2"/>
   </svg>`)
   b.title='Перетащите на контакт или нажмите для выбора'
   let moved=false
   b.onpointerdown=e=>{
    moved=false
    this.begin(e,b,j,true,()=>{
     moved=true
     $('desk').append($('probeRig'))
     if($('meter').hidden)instrument('meter')
    })
   }
   b.addEventListener('click',e=>{if(moved&&e.detail)e.stopImmediatePropagation()},true)
  }
 },
 queue(){
  scopeRig.queue()
  if(this.pending||!$('probeRig'))return
  this.pending=true;requestAnimationFrame(()=>{this.pending=false;this.render()})
 },
 // Колодки, точки обеих схем, контакты монтажного блока и лотка.
 // Возвращаем центр площадки только при доступности с текущей стороны.
 targets(){
  if(window.benchLab?.active)return labDevices.targets()
  const result=[]
  const add=(el,n,u=.5,v=.5,bench='')=>{
   if(!el||(!bench&&(!Number.isInteger(n)||blockedPin(n))))return
   const r=el.getBoundingClientRect()
   if(!r.width||!r.height)return
   const x=r.left+u*r.width,y=r.top+v*r.height
   if(x<0||y<0||x>innerWidth||y>innerHeight)return
   const top=document.elementsFromPoint(x,y).find(o=>!o.closest('#probeRig,#scopeLeads'))
   if(!top||!el.contains(top)&&!el.parentElement?.matches('[data-pin],[data-map-pin]'))return
   if(el.parentElement?.matches('[data-pin],[data-map-pin]')&&!el.parentElement.contains(top))return
   result.push({x,y,n,bench})
  }
  if(this.motion?.dialog){
   for(const el of $('desk').querySelectorAll('[data-socket]'))add(el,+el.dataset.socket)
   return result
  }
  for(const el of document.querySelectorAll('[data-backpin]'))add(el,+el.dataset.backpin)
  for(const el of document.querySelectorAll('[data-testpin]'))add(el,null,.5,.5,el.dataset.testpin)
  for(const el of document.querySelectorAll('#aux-box:not([hidden]) .xPort'))add(el.querySelector('i'),+el.dataset.pin)
  for(const el of document.querySelectorAll('#carWin.open [data-map-pin],#diagSvg [data-pin]')){
   add(el.querySelector('circle')||el,Number(el.dataset.pin??el.dataset.mapPin))
  }
  if(inline)for(const id of ids){
   const ps=fusePins[id]||relayPins[id]
   ps.forEach((n,i)=>add($('cell'+id),n,...(fusePins[id]?[[.154,.5],[.846,.5]]:socketLayout(id))[i]))
  }
  for(const el of document.querySelectorAll('#scene .point:not([hidden])'))add(el,+el.id.slice(2))
  return result
 },
 anchor(j,m){
  const u=j?.60:.20+mm.j*.2
  return {x:m.left+m.width*u,y:m.bottom-1}
 },
 dock(j,m,size){
  const side=m.left>innerWidth-m.right?-1:1
  const gap=Math.min(46,Math.max(31,m.width*.17))
  let x=side===1?m.right+gap*(j+.85):m.left-gap*(j+.85)
  let y=m.top+m.height*.45-size*58
  const joined=this.joined()
  if(joined)x=side===1?m.right+gap*1.35:m.left-gap*1.35
  if(Math.max(m.left,innerWidth-m.right)<gap*2){
   x=m.left+m.width*(joined?.5:j?.36:.64)
   y=m.top>size*165?m.top-160*size:m.bottom+8
  }
  return {x:Math.min(innerWidth-20,Math.max(20,x)),y:Math.max(12,Math.min(innerHeight-size*158-25,y)),
    angle:joined?(j?14:-14):side*(j?-3:3)}
 },
 angle(j,x,y,len,m,other){
  const close=other&&Math.abs(x-other.x)<len*1.6&&Math.abs(y-other.y)<len*.5
  const angle0=close&&x!==other.x?(x<other.x?27:-27):(j?36:-36)
  let best=Infinity,angle=angle0
  for(const a of [angle0,angle0*1.85,-angle0,-angle0*1.85,180-angle0,180+angle0,0,180]){
   const rad=a*Math.PI/180
   let penalty=Math.abs(a-angle0)*.05
   for(const t of [.3,.55,.8,1]){
    const px=x-Math.sin(rad)*len*t,py=y+Math.cos(rad)*len*t
    // На соседних площадках разводим рукоятки по разные стороны.
    if(other&&Math.abs(x-other.x)<len*2&&Math.abs(y-other.y)<len*.5&&
       (px-(x+other.x)/2)*(x-other.x)<0)penalty+=16
    if(px<12||py<12||px>innerWidth-12||py>innerHeight-32)penalty+=120
    if(px>m.left-6&&px<m.right+6&&py>m.top&&py<m.bottom)penalty+=15
   }
   if(penalty<best){best=penalty;angle=a}
  }
  return angle
 },
 render(){
  const root=$('probeRig')
  const m=$('meterView').getBoundingClientRect()
  const dialog=this.motion?.dialog&&this.motion.active
  const show=dialog||m.width>0&&!$('meter').hidden&&$('rack').hidden&&!$('car').hidden&&(!servicing()||window.benchLab?.active)&&$('meter').parentNode===$('scene')
  root.style.display=show?'block':'none'
  if(!show){this.dismiss();return}
  const size=dialog?.64:Math.max(.68,Math.min(1.34,m.width/218,innerHeight/460))
  const list=this.targets(),drag=this.motion
  const bench=!window.benchLab?.active&&window.shop?.bench()!==undefined
  const attached=[0,1].map(j=>{
   const pin=bench?document.querySelector('#partInfo .'+(j?'coldPin':'hotPin'))?.dataset.testpin:null
   return list.find(t=>bench?pin&&t.bench===pin:t.n===this.node(j))
  })
  for(let j=0;j<2;j++){
   const target=attached[j]
   const held=drag?.j===j&&drag.active
   $('tip'+j).style.display=$('lead'+j).style.display=dialog&&!held?'none':''
   if(dialog&&!held)continue
   const p=held?drag:target||this.dock(j,m,size)
   const {x,y}=p,a=p.angle??this.angle(j,x,y,size*152,m,attached[1-j]),rad=a*Math.PI/180
   const dx=-Math.sin(rad)*size,dy=Math.cos(rad)*size
   this.pose[j]={x,y,angle:a,dx,dy}
   const group=$('tip'+j)
   group.setAttribute('transform',`translate(${x} ${y}) rotate(${a}) scale(${size})`)
   group.classList.toggle('picked',!!held)
   group.querySelector('.grabTip').setAttribute('aria-pressed',String(j===probe))
   const plug=this.anchor(j,m)
   if(dialog){
    const button=drag.el.getBoundingClientRect()
    plug.x=button.left+button.width*.5;plug.y=button.bottom
   }
   const endX=x+dx*151,endY=y+dy*151
   const sag=Math.min(innerHeight-9,Math.max(plug.y,endY)+Math.min(75,24+Math.abs(plug.x-endX)*.12))
   // Вывод из гнезда сначала идёт вниз, огибая корпус, затем плавно
   // провисает к тыльной стороне щупа. Кривые имеют общую касательную.
   const dir=endX>plug.x?1:-1
   const edge=dialog?plug.x+dir*25:dir>0?m.right+12:m.left-12
   // В узком зазоре у края экрана ограничиваем обе опорные точки
   // Безье. Их середина удерживает касательную в месте стыка кривых.
   const inside=x=>Math.max(6,Math.min(innerWidth-6,x))
   const bend=plug.x+dir*6
   const turn=(inside(2*(plug.x+(edge-plug.x)*.84)-bend)+bend)/2
   const hump=Math.max(plug.y+8,sag-j*7)
   const lead=`M${plug.x} ${plug.y} C${plug.x} ${hump} ${bend} ${hump} ${turn} ${hump} S${inside(endX+dx*65)} ${Math.min(innerHeight-1,endY+dy*65)} ${endX} ${endY}`
   for(const path of $('lead'+j).children)path.setAttribute('d',lead)
  }
  const snap=$('tipSnap')
  snap.setAttribute('visibility',drag?.snap?'visible':'hidden')
  if(drag?.snap){snap.setAttribute('cx',drag.x);snap.setAttribute('cy',drag.y)}
 },
 dismiss(){if($('unclip'))$('unclip').hidden=true},
 // Палец выбирает рукоятку. Разрыв возможен только отдельной командой.
 selectTip(j){
  if(window.benchLab?.active)labDevices.pending=true
  probe=j;kit.select='';kit.labels();this.queue()
  const p=this.pose[j],b=$('unclip')
  if(!p)return
  b.textContent=(j?'COM':'V')+' · Отсоединить'
  // WebKit может направить совместимый click кнопке, появившейся под пальцем.
  let pressed=false
  b.onpointerdown=()=>pressed=true
  b.onpointercancel=()=>pressed=false
  b.onclick=e=>{if(e.detail&&!pressed)return;this.release(j);window.shop?.liftPin(j);this.dismiss();draw();this.queue()}
  this.place(b,p.x,p.y)
  // Кнопка не должна перекрывать рукоятку при повторном переносе.
  const grip=$('tip'+j).querySelector('.grabTip').getBoundingClientRect(),r=b.getBoundingClientRect()
  if(r.bottom>grip.top&&r.top<grip.bottom&&r.left<grip.right&&r.right>grip.left){
   b.style.left=(grip.left>innerWidth-grip.right?Math.max(3,grip.left-r.width-9):Math.min(innerWidth-r.width-3,grip.right+9))+'px'
  }
 },
 place(el,x,y){
  el.hidden=false
  el.style.left=Math.max(4,Math.min(innerWidth-el.offsetWidth-4,x-el.offsetWidth/2))+'px'
  el.style.top=(y>el.offsetHeight+55?y-el.offsetHeight-42:Math.min(innerHeight-el.offsetHeight-6,y+45))+'px'
 },
 // Координаты центров уже включают масштаб автомобиля или чертежа.
 // В плотном ряду не допускаем пересечения областей притяжения.
 nearest(v,x,y,dialog=false,list=this.targets()){
  const socket=dialog?document.elementFromPoint(x,y)?.closest('[data-socket]')?.dataset.socket:null
  const touch=v.pointerType==='touch',radius=touch?28:18
  let nearest=null,best=Infinity
  for(const t of list){
   const d=socket===String(t.n)?0:Math.min(Math.hypot(x-t.x,y-t.y),Math.hypot(v.clientX-t.x,v.clientY-t.y)+1)
   if(d<best){nearest=t;best=d}
  }
  const lens=$('contactLens')
  if(!nearest||best>radius){lens.hidden=true;return null}
  const pin=nearest
  const others=list.filter(t=>t!==pin&&(t.n!==pin.n||t.bench!==pin.bench))
  const spacing=Math.min(Infinity,...others.map(t=>Math.hypot(pin.x-t.x,pin.y-t.y)))
  if(best>Math.max(4,.47*spacing)){lens.hidden=true;return null}
  const host=dialog?$('desk'):document.body
  if(lens.parentNode!==host)host.append(lens)
  lens.replaceChildren()
  const pad=document.createElement('div')
  pad.className='lensField'
  for(const t of [pin,...others]){
   const dx=2.2*(t.x-pin.x),dy=2.2*(t.y-pin.y)
   if(Math.hypot(dx,dy)>43)continue
   const dot=document.createElement('i')
   dot.style.transform='translate('+dx+'px,'+dy+'px)'
   pad.append(dot)
  }
  lens.append(pad,pin.label||pin.bench||names[pin.n])
  this.place(lens,pin.x,pin.y)
  return pin
 },
 begin(e,el,j,fromPort=false,onMove=null){
  if(this.motion||scopeRig.drag||e.button!==0)return
  if(!fromPort)e.preventDefault()
  e.stopPropagation()
  const p=this.pose[j]||{x:e.clientX,y:e.clientY,angle:j?35:-35}
  const dialog=!!el.closest('#probeStrip')
  const a=this.motion={j,el,dialog,id:e.pointerId,x:p.x,y:p.y,angle:dialog?(j?36:-36):p.angle,active:false}
  const startX=e.clientX,startY=e.clientY
  const offX=fromPort?0:p.x-startX,offY=fromPort?0:p.y-startY
  el.setPointerCapture(e.pointerId)
  el.onpointermove=v=>{
   if(v.pointerId!==a.id)return
   if(!a.active){
    if(Math.hypot(v.clientX-startX,v.clientY-startY)<4)return
    a.active=true;onMove?.();probe=j;kit.select=''
   }
   const x=v.clientX+offX,y=v.clientY+offY
   const radius=v.pointerType==='touch'?29:18
   let nearest=this.nearest(v,x,y,dialog)
   const other=this.pose[1-j]
   if(!dialog&&!nearest&&other&&window.shop?.bench()===undefined&&this.loose(this.node(1-j))&&Math.min(Math.hypot(other.x-x,other.y-y),Math.hypot(other.x-v.clientX,other.y-v.clientY))<radius)
    nearest={x:other.x,y:other.y,join:true}
   a.snap=nearest;a.x=nearest?.x??x;a.y=nearest?.y??y
   this.queue()
  }
  el.onpointerup=v=>{
   if(v.pointerId!==a.id)return
   // Последний pointermove может быть объединён браузером с отпусканием.
   if(a.active)el.onpointermove(v)
   const target=a.snap
   this.cancel()
   if(!a.active){if(!fromPort)this.selectTip(j);return}
   if(target?.join)this.both(true)
   else if(target?.bench)shop.contact(target.bench,j)
   else if(target)pinSelect(j,target.n)
   else if(this.joined())this.both(false)
   else draw()
   if(dialog)desk.readPins()
  }
  el.onpointercancel=el.onlostpointercapture=()=>this.cancel()
 },
 cancel(){
  const a=this.motion
  if(!a)return
  this.motion=null;$('contactLens').hidden=true
  if(a.dialog&&$('probeRig').parentNode===$('desk'))document.body.append($('probeRig'))
  a.el.onpointermove=a.el.onpointerup=a.el.onpointercancel=a.el.onlostpointercapture=null
  if(a.el.hasPointerCapture(a.id))a.el.releasePointerCapture(a.id)
  this.queue()
 }
}
