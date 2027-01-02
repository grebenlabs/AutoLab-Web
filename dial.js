// Порядок на шкале не зависит от индексов режима в электрической модели.
const switch66={
 order:[0,1,2,9,3,4,5,6,7,10,11,8],
 text:['OFF','V~','V⎓','Ω','•)))','▷|','mA','A','OFF','mV','Hz','Duty'],
 angle(k){return (this.order.indexOf(k)-5.5)*26},
 choose(k){
  if(k===mm.k)return
  if($('click66').checked)try{
   ac66??=new (window.AudioContext||window.webkitAudioContext)()
   ac66.resume()
   const osc=ac66.createOscillator(),gain=ac66.createGain(),t=ac66.currentTime
   osc.type='triangle';osc.frequency.value=1650
   osc.frequency.exponentialRampToValueAtTime(190,t+.019)
   gain.gain.value=.066;gain.gain.exponentialRampToValueAtTime(.0001,t+.024)
   osc.connect(gain);gain.connect(ac66.destination);osc.start(t);osc.stop(t+.025)
  }catch{}
  choose66(k)
 },
 mount(unit){
  const dial=unit.querySelector('.dial')
  dial.tabIndex=0;dial.role='slider';dial.setAttribute('aria-label','Переключатель M66')
  dial.setAttribute('aria-valuemin','0');dial.setAttribute('aria-valuemax','11')
  this.text.forEach((s,i)=>{
   const a=this.angle(i)*Math.PI/180,el=document.createElement('div')
   el.className='legend';el.textContent=s;el.dataset.mode=i
   Object.assign(el.style,{left:50+36.5*Math.sin(a)+'%',top:59.75-18.25*Math.cos(a)+'%',minWidth:'14cqw',lineHeight:'13cqw',textAlign:'center',padding:0,touchAction:'none'})
   el.onclick=()=>this.choose(i);unit.append(el)
  })
  let pid=null,last=null
  const rotate=e=>{
   if(pid!==e.pointerId)return
   const r=dial.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=r.top+r.height/2-e.clientY
   if(Math.hypot(x,y)<.13*r.width)return
   const a=Math.atan2(x,y)*180/Math.PI
   // Небольшой гистерезис на границе и механические ограничители в крайних OFF.
   if(last!==null&&(Math.abs(last-a)<15||Math.abs(last-a)>290))return
   if(Math.abs(a)>166)return
   const k=this.order[Math.max(0,Math.min(11,Math.round(a/26+5.5)))]
   last=this.angle(k);this.choose(k)
  }
  dial.onpointerdown=e=>{
   if(pid!==null||e.button!==0||!e.isPrimary)return
   pid=e.pointerId;last=null;dial.setPointerCapture(pid);rotate(e)
  }
  dial.onpointermove=rotate
  dial.onpointerup=dial.onpointercancel=dial.onlostpointercapture=e=>{if(pid===e.pointerId)pid=null}
  dial.onkeydown=e=>{
   const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[e.key]
   if(!step)return
   e.preventDefault();this.choose(this.order[this.order.indexOf(mm.k)+step]??mm.k)
  }
 },
 init(){
  const click=$('click66')
  try{click.checked=localStorage.getItem('autolab.click66')!=='0'}catch{}
  click.onchange=()=>{try{localStorage.setItem('autolab.click66',click.checked?'1':'0')}catch{}}
 }
}
