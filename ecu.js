// λ = масса воздуха / (14,7 × масса бензина). Калибровка для
// безнагрузочного учебного двигателя. Коррекции в долях, на экране в %.
const mix={
 reset(){Object.assign(this,{heat:0,ratio:1,st:0,lt:0,closed:false,o2:.45,delay:.45,
   efficiencies:[1,1,1,1],retard:0})},
 bound(v,l,h){return Math.min(h,Math.max(l,v))},
 step(s,dt){
  const run=engine===2,f=machine.fault
  this.heat+=((run?1:0)-this.heat)*(1-Math.exp(-dt/(s.next.heater?7:45)))
  inputs.cat=f.cat?0:1
  this.closed=run&&s.hot&&s.gas<84&&inputs.check('O2A',s.edges)&&s.signals.O2A>=0&&s.signals.O2A<1.05
  if(!run){this.st=0;this.efficiencies.fill(1);return}
  const trim=s.signals.O2A<.45?1:-1
  this.st=this.closed?this.bound(this.st+dt*trim*.075,-.25,.25):0
  if(this.closed){
   const learned=this.st*.04*dt
   this.lt=this.bound(this.lt+learned,-.25,.25)
   this.st-=learned
  }
  const iat=s.control.IAT,ect=s.control.ECT
  const throttle=this.bound((s.control.TPS-4)/.9,0,100)
  const base=(2.5+.06*s.gas)
  const maf=s.rpm*(.0034+s.gas*.000107)
  const map=32+s.gas*.66
  const estimated=airMode==='MAF'?s.control.MAF/Math.max(.15,maf):s.control.MAP/map
  const cold=this.bound((70-ect)/250,0,.32)
  machine.width=this.bound((2.5+throttle*.06)*this.bound(estimated,.45,1.8)*293/(273+iat)*
   (1+cold+(s.gas>=84?.12:0))*(1+this.st+this.lt),.8,18)
  const air=293/(295+(coolant-24)*.17)*(f.vacuum?1.31:1)
  let sum=0
  for(let n=1;n<=4;n++){
   const delivery=(s.edges['INJ'+n].i>.25?fuel.flow(n)*machine.width/base:0)+(stock.at('INJ'+n)?.leak?.45:0)
   const lambda=this.bound(air/Math.max(.05,delivery*Math.sqrt(s.pressure/3.5)),.4,2)
   sum+=s.cylinders[n-1]?lambda:1.75
   this.efficiencies[n-1]=this.bound(1-.8*(lambda-1)**2,.2,1)
  }
  this.ratio=sum/4
  // Транспортная задержка и инерционность чувствительного элемента.
  this.o2+=(this.delay-this.o2)*(1-Math.exp(-dt/.16))
  this.delay=.45-.38*Math.tanh((this.ratio-1)*65)
  const knock=(f.knock||s.gas>70&&this.ratio>1.12)&&inputs.check('KS',s.edges)
  this.retard=this.bound(this.retard+(knock?6:-1)*dt,0,12)
 },
 rows(){return [['Контур',this.closed?'Замкнут':'Открыт'],['λ',this.ratio.toFixed(3)],
  ['STFT',(100*this.st).toFixed(1)+' %'],['LTFT',(100*this.lt).toFixed(1)+' %'],
  ['Коррекция УОЗ',this.retard.toFixed(1)+'°'],['Лямбда 2',reading('O2B')]]}
}
mix.reset()
wiring.hooks.push(()=>mix.reset())
Object.assign(machine.options,{vacuum:'Подсос воздуха',cat:'Снижение эффективности катализатора',knock:'Детонация'})
