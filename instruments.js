// Узлы физического прибора участвуют в расчёте наряду со штатными нагрузками.
const kit={
 reset(){
  this.load={lamp:false,jumper:false,boost:false,gauge:false,a:0,b:5,trip:false}
  this.stats='';this.select='';this.gnd=5;this.zero=[0,0];this.ac=[false,false];this.cursor=[20,70];this.cursors=false
  if(this.sc){Object.assign(this.sc,this.base);this.labels()}
 },
 attach(add){
  const k=this.load
  const [a,b]=k.lampPins||[k.a,k.b],[c,d]=k.jumperPins||[k.a,k.b],[pos,neg]=k.boostPins||[0,5]
  add('testLamp',a,b,27,k.lamp,'лампа')
  add('bridge',c,d,.025,k.jumper&&!k.trip,'перемычка 10 А')
  add('booster',neg,pos,.012,k.boost,'пусковое устройство',13)
 },
 // Гармоники накладываем только на контакты с реальным питанием.
 wave(s,n,t){
  const p=network.pin,v=s.V[n]
  if(v==null)return 0
  if(n===p['ETB-']&&s.edges['ETB.cmd'].on&&s.edges.ETB.i>.1)
   return (t*200)%1<s.pwm?s.V[p.EGND]+s.edges.ETB.i*.05/s.pwm:s.V[p['ETB+']]
  if(n===0||n===p.BUS||n===p['D+']||n===p['ALT.OUT'])return v+physics.ripple(s,t)
  // На отводе и на колодке пульсация приходит со стороны питания F1.
  if(n===p['J.EPWR']||n===p.EPWR){
   const e=s.edges
   return e.F1.on&&e.w_pwr.on&&(n!==p.EPWR||e['ECM.EPWR'].on)?v+physics.ripple(s,t):v
  }
  if(busCAN.lines?.has(n))return busCAN.wave(s,n,t)
  if(n===3)return v+(s.result.I>.1?.15*Math.sin(t*s.result.I*310):0)
  const port=this.bob?.[n]
  if(port){
   const cable=s.edges['BOB.'+port]
   if(!cable?.on||s.V[cable.b]==null)return v
   return v+this.wave(s,cable.b,t)-s.V[cable.b]
  }
  const src=this.sources?.[n]
  if(!src)return v
  const {name,id,edge}=src
  // При обрыве нагрузки нет периодической составляющей, но возможен
  // статический потенциал через соседние ветви или выключенный ключ.
  if(edge&&(!s.edges[edge]?.on||Math.abs(s.edges[edge].i)<1e-8))return v
  if(id&&(!inputs.check(id,s.edges)||['plus','ground','invalid','offset'].includes(inputs.fault(id))))return v
  const ground=s.V[edge?p.EGND:p.SGND]
  if(ground==null)return v
  if(id==='VSS')return ground+(inputs.speed&&(t*inputs.speed/3.6*6)%1<.5?.96:.01)*s.ref
  if(id==='KS')return inputs.knock(t,s.rpm)+ground
  if(!s.rpm||id==='CMP'&&!s.next.cmp)return v
  return network.signal(s,name,t)+ground
 },
 // Именованный канал и физический щуп указывают на один узел.
 // Ноль вольт и плавающий контакт различаются на обоих приборах.
 node(id){return id.startsWith('@')?+id.slice(1):this.aliases[id]},
 scope(s,id,t){
  const n=this.node(id)
  if(s.V[n]==null||s.V[this.gnd]==null)return null
  return this.wave(s,n,t)-this.wave(s,this.gnd,t)
 },
 live(s,a,b){
  // Вблизи перехода переменного напряжения через ноль одного мгновенного
  // отсчёта недостаточно для безопасного переключения на омметр.
  if(Math.abs(s.V[a])>.1||Math.abs(s.V[b])>.1)return true
  return (this.sources[a]||this.sources[b]||this.bob[a]||this.bob[b])&&this.rms(a,b)>.1
 },
 period(s,a,b){
  // Общая модель сигнала с осциллографом. Измеряем фронты и долю
  // высокого уровня в серии, не переводим обороты в показания напрямую.
  if(this.cycle?.state===s&&a===this.cycle.a&&b===this.cycle.b)return this.cycle.value
  const rate=24000,n=12000,v=this.samples??=new Float32Array(n)
  for(let i=0;i<n;i++){
   const t=network.time+i/rate
   v[i]=this.wave(s,a,t)-this.wave(s,b,t)
  }
  const value=traces.analyze(v,rate)
  this.cycle={state:s,a,b,value};return value
 },
 rms(a,b){
  const s=electrical(),values=[]
  let m=0
  for(let i=0;i<512;i++){
   const t=network.time+i*.000193,x=this.wave(s,a,t)-this.wave(s,b,t)
   values.push(x);m+=x/512
  }
  return Math.sqrt(values.reduce((r,x)=>r+(x-m)**2,0)/512)
 },
 route(i){
  const k=this.select
  if(k?.startsWith('tool:'))return extras.attach(i)
  if(!k)return false
  if(k==='gnd')this.gnd=i
  else this.sc[k]='@'+i
  this.select='';this.labels();return true
 },
 labels(){
  for(const k of ['ch1','ch2','gnd']){
   const v=this.sc[k]||'@'+this.gnd
   $('pin'+k).textContent=(k===this.select?'● ':'')+(v.startsWith('@')?names[+v.slice(1)]:v)
  }
 },
 init(sc){
  this.sc=sc;this.base={...sc};this.sources={}
  const p=network.pin
  this.bob=Object.fromEntries(inputs.ecu.map(k=>[p['BOB.'+k],k]))
  this.aliases={'Педаль':p.APP,'ДАД':p.MAP,'ДМРВ':p.MAF,'ОЖ':p.ECT,'Воздух':p.IAT,
   'Лямбда 2':p.O2B,'CAN-H':p.CANH,'CAN-L':p.CANL,'ШИМ дросселя':p['ETB-'],'АКБ':0,'Генератор':p['D+'],'Насос':3,'Дроссель':p.TPS}
  for(const [id,name] of Object.entries({CMP:'ДПРВ',CKP:'ДПКВ',O2A:'Лямбда 1',KS:'KS',VSS:'VSS'})){
   this.aliases[name]=p[id]
   const pin=inputs.pins[id].find(x=>x.key==='S')
   for(const key of [id,'J.'+id,pin.d,pin.h])this.sources[p[key]]={id,name}
  }
  for(const k of ['I','C'])for(let i=1;i<=4;i++){
   const name=(k==='I'?'Форсунка ':'Катушка ')+i
   this.aliases[name]=p[k+i+'-']
   for(const key of [k+i+'-','E'+k+i,'J.E'+k+i])this.sources[p[key]]={name,edge:'T'+k+i}
  }
  this.labels()
  for(const k of ['ch1','ch2','gnd']){
   const b=$('pin'+k)
   b.onpointerdown=e=>{
    e.stopPropagation()
    b.setPointerCapture(e.pointerId)
    const ghost=$('probe66')
    const events=new AbortController()
    const stop=()=>{
     events.abort()
     ghost.hidden=true
     b.onpointermove=b.onpointerup=b.onpointercancel=b.onlostpointercapture=null
     if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId)
    }
    for(const ev of ['cancelgestures','visibilitychange'])document.addEventListener(ev,stop,{signal:events.signal})
    $('scopeDev').closest('.floater').addEventListener('panelhide',stop,{signal:events.signal})
    b.onpointermove=p=>{
     if(p.pointerId!==e.pointerId)return
     ghost.hidden=false;ghost.style.cssText='left:'+p.clientX+'px;top:'+p.clientY+'px;background:'+b.style.background
    }
    b.onpointercancel=b.onlostpointercapture=stop
    b.onpointerup=p=>{
     if(p.pointerId!==e.pointerId)return
     stop()
     const t=document.elementFromPoint(p.clientX,p.clientY)?.closest('[data-map-pin],[data-pin],.point,[data-seat]')
     this.select=this.select===k?'':k
     if(t){
      const n=t.dataset.seat?socketAt(t.dataset.seat,p.clientX,p.clientY):Number(t.dataset.mapPin??t.dataset.pin??t.id.slice(2))
      if(n!=null){this.select=k;pick(n)}
     }
     this.labels()
    }
   }
  }
 },
 options(){
  desk.show('Осциллограф · каналы и курсоры',[0,1].map(i=>`<section>CH${i+1} <button onclick="kit.sc.c${i+1}=!kit.sc.c${i+1};kit.options()">${this.sc['c'+(i+1)]?'ON':'OFF'}</button> <button onclick="kit.ac[${i}]=!kit.ac[${i}];kit.options()">${this.ac[i]?'AC':'DC'}</button> Ноль <input type="range" min="-5" max="3" step=".25" value="${this.zero[i]}" oninput="kit.zero[${i}]=+this.value"></section>`).join('')+
   '<button onclick="kit.cursors=!kit.cursors;kit.options()">Курсоры · '+(this.cursors?'вкл':'выкл')+'</button>'+
   this.cursor.map((x,i)=>'<p>T'+(i+1)+' <input type="range" value="'+x+'" oninput="kit.cursor['+i+']=+this.value"></p>').join('')+'<output id="scResult"></output>'+traces.options())
 },
 box(side){breakout.pinout(side)},
 menu(){
  const k=this.load
  const pins=['a','b'].map(n=>'<label>'+n.toUpperCase()+' <select onchange="kit.load.'+n+'=+this.value;kit.load.lampPins=kit.load.jumperPins=null;draw()">'+names.map((a,i)=>probes66.loose(i)?'':'<option value="'+i+'" '+(i===k[n]?'selected':'')+'>'+a+'</option>').join('')+'</select></label>').join('')
  desk.show('Дополнительные приборы','<section>'+extras.choices()+'</section>'+pins+'<section>'+Object.entries({lamp:'Контрольная лампа',jumper:'Перемычка 10 А',boost:'Пусковое на АКБ',gauge:'Манометр рампы'}).map(([v,n])=>`<button class="${k[v]?'on':''}" onclick="kit.load.${v}=!kit.load.${v};draw();kit.menu()">${n}</button>`).join('')+'</section><output id="toolResult"></output><button onclick="kit.load.jumper=kit.load.trip=false;kit.menu()">Снять перемычку и заменить вставку</button>')
 },
 update(){
  if(!$('desk')?.open)return
  const k=this.load,s=electrical(),e=s.edges
  if($('toolResult'))$('toolResult').textContent=[
   k.lamp?'Лампа · '+(e.testLamp.i**2*27).toFixed(2)+' Вт':'',
   k.trip?'Вставка разомкнута':k.jumper?'Перемычка · '+e.bridge.i.toFixed(2)+' А':'',
   k.boost?'Пусковой ток · '+e.booster.i.toFixed(2)+' А':'',
   k.gauge?'Рампа · '+s.pressure.toFixed(2)+' бар':''].filter(Boolean).join('\n')
  if($('scResult'))$('scResult').textContent=this.stats||''
 }
}
kit.reset()
wiring.hooks.push(()=>kit.reset())
