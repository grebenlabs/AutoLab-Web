// Четырёхтактный MPI. Один источник угла и оборотов для Godot, ЭБУ и приборов.
const machine={
 order:[1,3,4,2],
 reset(){
  Object.assign(this,{degrees:0,rpm:0,torque:0,load:0,fill:0,advance:8,width:2.5,
   vibration:0,misses:[0,0,0,0],cycle:[0,0,0,0],work:[0,0,0,0],fault:{},stable:0,elapsed:0})
  this.silence()
 },
 get angle(){return this.degrees%720},
 get cylinder(){return this.order[Math.floor(this.angle/180)]},
 get starterLoad(){return (this.fault.heavy?2.25:1)+Math.max(0,20-coolant)*.006},
 crank(i){return Math.max(0,(i-50)*2.1/this.starterLoad)},
 speed(){return engine===1?Math.round(this.rpm):engine===2?Math.round(this.rpm||820):0},
 stop(){this.rpm=this.vibration=this.elapsed=this.stable=this.torque=0;this.work.fill(0);this.silence()},
 step(s,dt){
  if(!engine)return
  this.elapsed+=dt
  const run=engine===2
  this.load=s.gas/100*(this.fault.exhaust?.52:1)
  this.fill=.4*(.25+.7*this.load)*293/(273+s.control.IAT)
  this.advance=8+Math.min(s.rpm/200,23)-this.load*5-mix.retard
  if(!run)this.width=(2.5+.06*s.gas)*(1+Math.min(.65,Math.max(0,(45-s.control.ECT)/145)))
  const ok=s.cylinders
  this.stable=run&&ok.every(Boolean)&&s.rpm>580?this.stable+dt:0
  this.vibration=run?(.5+ok.filter(x=>!x).length*2):1
  // Интегрирование с шагом не более 1 мс. Раздельные такты расширения
  // передают импульсы на общий маховик с моментом инерции 0,17 кг·м².
  const n=Math.ceil(dt*1000),h=dt/n
  let sum=0
  for(let j=0;j<n;j++){
   const k=this.cylinder-1,phase=this.angle%180
   const drag=10+this.rpm*.013+(this.fault.heavy?9:0)+(this.fault.exhaust?2+this.rpm*.001:0)
   const target=820+Math.max(0,24-s.control.ECT)*3.5
   const idle=Math.min(43,Math.max(0,20.7+(target-this.rpm)*.065))
   const pulse=ok[k]&&run?mix.efficiencies[k]*(1-mix.retard*.01)*(idle+88*this.load)*Math.sin(phase*Math.PI/180)*Math.PI/2:0
   this.work[k]=ok[k]?pulse:0;sum+=pulse
   if(run)this.rpm=Math.min(6450,Math.max(0,this.rpm+(pulse-drag)*h*60/(.17*2*Math.PI)))
   else this.rpm+=(this.crank(s.edges.START.i)-this.rpm)*(1-Math.exp(-h/.085))
   this.degrees+=this.rpm*h*6
   if(k!==this.cylinder-1&&run)(ok[k]?this.cycle:this.misses)[k]++
  }
  this.torque=sum/n
  this.audioStep(s,dt)
 },
 // Короткий шум выхлопа с затуханием после каждого рабочего такта.
 silence(){if(this.master)this.master.gain.value=0},
 audioStep(s,dt){
  const c=this.audio
  if(!this.enabled||!c||document.hidden||network.scale!==1)return this.silence()
  this.master.gain.value=.065
  const period=30/Math.max(100,this.rpm)
  if(this.next<c.currentTime){this.next=c.currentTime;this.idx=Math.floor(this.angle/180)}
  while(this.next<c.currentTime+Math.min(dt,.3)){
   const k=this.order[this.idx++%4]-1
   if(s.cylinders[k]&&engine===2||engine===1){
    const src=c.createBufferSource()
    src.buffer=this.puff;src.playbackRate.value=.9+k*.045+this.load*.25
    src.connect(this.master);src.start(this.next)
   }
   this.next+=period
  }
 },
 toggle(){
  if(!this.audio){
   const c=this.audio=new AudioContext()
   this.master=c.createGain();this.master.connect(c.destination)
   this.puff=c.createBuffer(1,Math.floor(c.sampleRate*.09),c.sampleRate)
   const y=this.puff.getChannelData(0)
   for(let i=0;i<y.length;i++){
    const t=i/c.sampleRate
    y[i]=(Math.sin(2*Math.PI*t*(115-480*t))+.14*(Math.random()-.5))*Math.exp(-55*t)
   }
   this.next=this.idx=0
  }
  this.audio.resume();this.enabled=!this.enabled;this.silence();this.menu()
 },
 options:{heavy:'Повышенное сопротивление вращению',starter:'Изношенный стартер'},
 fuelButtons(){
  return [['FAN','jam','Клин вентилятора'],['FAN','worn','Износ вентилятора'],['PUMP','worn','Износ насоса'],...[1,2,3,4].flatMap(n=>[['INJ'+n,'leak','Течь №'+n],['INJ'+n,'clog','Засор №'+n]])].map(([id,f,label])=>{
   const p=stock.at(id)
   return p?'<button class="'+(p[f]?'on':'')+'" onclick="const p=stock.at(\''+id+'\');p.'+f+'=!p.'+f+';machine.menu()">'+label+'</button>':''
  }).join('')
 },
 menu(){
  desk.show('1.6 MPI · 16V','<section><output id="machineData"></output></section><button onclick="machine.toggle()">Звук · '+(this.enabled?'вкл':'выкл')+'</button>'+
   (kind()===0?'<section>Условия стенда · воздух, °C <input type="number" min="-40" max="50" value="'+thermal.ambient+'" onchange="thermal.ambient=Math.max(-40,Math.min(50,+this.value))"><br>'+Object.entries(this.options).map(([v,n])=>`<button class="${this.fault[v]?'on':''}" onclick="if(\'${v}\'===\'overcharge\')machine.fault.undercharge=false;if(\'${v}\'===\'undercharge\')machine.fault.overcharge=false;if(\'${v}\'===\'open\')machine.fault.closed=false;if(\'${v}\'===\'closed\')machine.fault.open=false;machine.fault['${v}']=!machine.fault['${v}'];draw();machine.menu()">${n}</button>`).join('')+this.fuelButtons()+'</section>':''))
  this.update()
 },
 update(){
  if(!$('desk')?.open||!$('machineData'))return
  $('machineData').textContent=[this.speed()+' об/мин · '+this.torque.toFixed(1)+' Н·м',
   'Коленвал '+this.angle.toFixed(1)+'° · распредвал '+(((this.angle+720-timing.offset())%720)/2).toFixed(1)+'°',
   '1–3–4–2 · цилиндр '+this.cylinder+' · такты '+this.cycle.join(' / '),
   'Наполнение '+this.fill.toFixed(3)+' л · УОЗ '+this.advance.toFixed(1)+'° · '+this.width.toFixed(2)+' мс',
   timing.stage(electrical()),...this.details(),...fuel.details(),
   'λ '+mix.ratio.toFixed(3)+' · '+(mix.closed?'замкнутый':'открытый')+' контур · STFT '+(mix.st*100).toFixed(1)+'% · LTFT '+(mix.lt*100).toFixed(1)+'%'].join('\n')
 },
 details(){return []}
}
machine.reset()
wiring.hooks.push(()=>machine.reset())
