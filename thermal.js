// Два тепловых аккумулятора, мощности в кВт, теплоёмкости в кДж/К.
// Термостат дозирует долю потока в радиатор, остаток идёт по малому кругу.
const thermal={
 fanRpm:0,reset(){this.fanRpm=0;this.ambient=24;this.rad=coolant=this.ambient;this.open=this.flow=0},
 step(s,dt){
  const f=machine.fault,r=engine===2
  // 2400 об/мин при расчётной нагрузке. При выбеге поток воздуха
  // сохраняется без тока в отключённой обмотке. При клине остаётся пусковой ток.
  const motor=stock.at('FAN')
  const target=motor&&!motor.jam&&s.edges.FAN.on?Math.max(0,Math.min(2850,s.edges.FAN.u*191))*(motor.worn?.38:1):0
  this.fanRpm=!motor||motor.jam?0:target+(this.fanRpm-target)*Math.exp(-dt/(target? .42:1.13))
  if(this.fanRpm<1)this.fanRpm=0
  this.open=f.closed?0:f.open?1:Math.max(0,Math.min(1,(coolant-82)/13))
  this.flow=f.impeller?0:Math.min(1.6,s.rpm/1100)
  const generated=r?7+machine.torque*s.rpm/9550*.36:0
  const transfer=(coolant-this.rad)*(.004+this.flow*this.open*.95)
  const air=(this.rad-this.ambient)*(.06+this.fanRpm*.00012+inputs.speed*.002)*(f.radiator?.14:1)
  this.rad+=dt*(transfer-air)/10
  coolant+=dt*(generated-transfer-(coolant-this.ambient)*.035)/43
  coolant=Math.min(coolant,145)
 }
}
Object.assign(machine.options,{open:'Термостат открыт',closed:'Термостат закрыт',impeller:'Отказ помпы',radiator:'Загрязнение радиатора',fan:'Обрыв двигателя вентилятора'})
machine.details=()=>['ОЖ '+coolant.toFixed(1)+' °C · выход '+thermal.rad.toFixed(1)+' °C',
 'Большой круг '+Math.round(100*thermal.open)+'% · вентилятор '+electrical().fan.toFixed(2)+' А · '+Math.round(thermal.fanRpm)+' об/мин']
wiring.hooks.push(()=>thermal.reset())
