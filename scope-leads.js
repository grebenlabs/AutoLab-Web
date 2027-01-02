// Проекция не хранит измерений. Оба канала и опора адресуют сеть через kit.
// Касание гнезда или рукоятки выбирает вход, перенос назначает его при отпускании.
const scopeRig={
 keys:['ch1','ch2','gnd'],pose:[],drag:null,
 init(){
  const root=this.root=document.createElementNS('http://www.w3.org/2000/svg','svg')
  root.id='scopeLeads'
  root.innerHTML=this.keys.map((_,i)=>probes66.art(i+2)).join('')
  document.body.append(root)
  this.keys.forEach((key,i)=>{
   const b=$('pin'+key),g=$('tip'+(i+2)).querySelector('.grabTip')
   root.prepend($('lead'+(i+2)))
   const name=key.toUpperCase()
   g.setAttribute('aria-label','Осциллограф · '+name)
   for(const el of [g,b]){
    el.onpointerdown=e=>this.start(e,el,key,i,el===b)
    el.onkeydown=e=>{
     if(e.key==='Delete'||e.key==='Backspace')this.release(key)
     if(e.key==='Enter'||e.key===' '){e.preventDefault();this.select(key,i)}
    }
   }
  })
  for(const name of ['blur','pagehide','orientationchange','resize'])window.addEventListener(name,()=>this.cancel())
  for(const name of ['visibilitychange','cancelgestures','viewchange'])document.addEventListener(name,()=>this.cancel())
  const scope=$('scopeDev').closest('.floater')
  scope.addEventListener('panelhide',()=>this.cancel())
  new MutationObserver(()=>{jumper();this.queue()}).observe(scope,{attributes:true,attributeFilter:['style','hidden']})
  this.queue()
 },
 release(key){
  if(key==='gnd')kit.gnd=null
  else kit.sc[key]='@-1'
  kit.select='';kit.labels();probes66.dismiss();this.queue()
 },
 select(key,i){
  kit.select=kit.select===key?'':key;kit.labels()
  const b=$('unclip'),p=this.pose[i]
  if(!p||!kit.select)return
  b.textContent=key.toUpperCase()+' · Отсоединить'
  let pressed=false
  b.onpointerdown=()=>pressed=true;b.onpointercancel=()=>pressed=false
  b.onclick=e=>{if(pressed||!e.detail)this.release(key)}
  probes66.place(b,p.x,p.y)
 },
 start(e,el,key,i,port){
  if(this.drag||probes66.motion||!e.isPrimary||e.button!==0)return
  e.stopPropagation();e.preventDefault()
  const p=this.pose[i],x0=e.clientX,y0=e.clientY
  const d=this.drag={i,el,id:e.pointerId,angle:p?.angle||0}
  el.setPointerCapture(e.pointerId)
  el.onpointermove=v=>{
   if(v.pointerId!==d.id||!d.active&&Math.hypot(v.clientX-x0,v.clientY-y0)<5)return
   d.active=true
   const x=v.clientX+(port?0:p.x-x0),y=v.clientY+(port?0:p.y-y0)
   d.snap=probes66.nearest(v,x,y,false,probes66.targets().filter(t=>!t.bench))
   d.x=d.snap?.x??x;d.y=d.snap?.y??y
   this.queue()
  }
  el.onpointerup=v=>{
   if(d.id!==v.pointerId)return
   if(d.active)el.onpointermove(v)
   this.cancel()
   if(!d.active)this.select(key,i)
   else if(d.snap){kit.select=key;pick(d.snap.n)}
  }
  el.onlostpointercapture=el.onpointercancel=()=>this.cancel()
 },
 cancel(){
  const d=this.drag
  if(!d)return
  this.drag=null
  d.el.onpointermove=d.el.onpointerup=d.el.onpointercancel=d.el.onlostpointercapture=null
  if(d.el.hasPointerCapture(d.id))d.el.releasePointerCapture(d.id)
  $('contactLens').hidden=true
  this.queue()
 },
 queue(){
  if(!this.root||this.frame)return
  this.frame=requestAnimationFrame(()=>{this.frame=null;this.render()})
 },
 render(){
  const scope=$('scopeDev').closest('.floater'),box=$('boxLeads')
  const visible=!scope.hidden&&$('rack').hidden&&!$('car').hidden&&(!servicing()||window.benchLab?.active)
  this.root.style.display=visible?'block':'none'
  if(box)box.style.display=visible?'':'none'
  if(!visible)return
  const m=scope.getBoundingClientRect(),size=Math.max(.56,Math.min(.88,m.width/440))
  const list=probes66.targets(),pins=[kit.node(kit.sc.ch1),kit.node(kit.sc.ch2),kit.gnd]
  const pts=pins.map(n=>list.find(t=>t.n===n))
  const side=m.left>innerWidth-m.right?-1:1,room=Math.max(m.left,innerWidth-m.right)
  for(const [i,key] of this.keys.entries()){
   const j=i+2,lead=$('lead'+j),tip=$('tip'+j),d=this.drag
   const source=$('pin'+key).getBoundingClientRect()
   const sx=source.left+source.width/2,sy=source.top+source.height*.5
   const held=d?.i===i&&d.active,target=pts[i]
   const dest=target&&kit.bob[pins[i]]&&box&&!held?box:this.root
   if(lead.parentNode!==dest)dest.prepend(lead)
   let x,y,angle
   if(held)({x,y,angle}=d)
   else if(target){
    x=target.x;y=target.y
    angle=probes66.angle(i!==0,x,y,size*152,m,pts[i===0?1:0])
    if(pts.some((v,k)=>v&&k<i&&v.x===x&&v.y===y))angle+=32
   }else{
    x=room>100?(side>0?m.right+24+i*32:m.left-24-i*32):sx
    y=room>100?sy-60:m.top>size*162+28?m.top-160*size:m.bottom+6
    y=Math.min(innerHeight-155*size-32,Math.max(14,y));angle=0
   }
   const dx=-size*Math.sin(angle*Math.PI/180),dy=size*Math.cos(angle*Math.PI/180)
   this.pose[i]={x,y,angle,dx,dy}
   tip.setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(${size})`)
   tip.dataset.leadChannel=i;tip.classList.toggle('picked',!!held)
   tip.querySelector('.grabTip').setAttribute('aria-pressed',String(kit.select===key))
   const ex=x+151*dx,ey=y+151*dy,low=Math.min(innerHeight-5,Math.max(sy,ey)+45+i*11)
   const dir=ex>sx?1:-1
   const curve=`M${sx} ${sy} C${sx+dir*15} ${low} ${ex+dx*55} ${low} ${ex} ${ey}`
   for(const path of lead.children)path.setAttribute('d',curve)
   // Маркер GL-31 принадлежит только видимому подключённому гнезду.
   if(dest===box)lead.dataset.leadChannel=i
   else delete lead.dataset.leadChannel
  }
 }
}
