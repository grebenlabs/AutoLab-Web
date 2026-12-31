// Объём бака 55 л. Подача в мл/с, податливость рампы 2,6 мл/бар.
// Перепуск регулятора возвращается в бак. После выключения остаётся
// запас давления, поэтому обесточенный насос и нулевое давление не тождественны.
const fuel={
 reset(){this.pressure=this.out=this.delivery=0;this.until=2;this.override=0},
 manual(){
  if(!ign)return
  if(this.request()){this.until=this.override=0;test=false}
  else {this.override=network.time+3;test=true}
 },
 prime(){this.until=network.time+2},
 // Отсчёт идёт по времени модели. Без импульсов вращения команда
 // при прокрутке не выдаётся. Внешний тест G1 ограничен таймером.
 request(state=network.state){
  if(!ign)return false
  if(network.time+1e-8<this.override)return true
  if(!engine)return test&&network.time+1e-8<this.until
  return machine.speed()>0&&!!state.ckp
 },
 flow(n){return stock.at('INJ'+n)?.clog?.32:1},
 step(s,dt){
  const u=Math.max(0,s.edges.PUMP.u||0),f=machine.fault
  const head=u*.46*(stock.at('PUMP')?.worn?.38:1)
  const lph=s.result.I>0&&inputs.fuel>0?u*8/(f.filter?12:1):0
  let inject=0,leak=0
  for(let n=1;n<=4;n++){
   if(stock.at('INJ'+n)?.leak)leak+=1.2
   if(s.edges['INJ'+n].i>.25)inject+=3.8*this.flow(n)*s.rpm/120*machine.width/1000
  }
  const m=Math.ceil(dt/.02),h=dt/m
  for(let i=0;i<m;i++){
   const p=this.pressure
   // Даже с пустым баком остаток в рампе расходуется форсунками.
   this.out=Math.min(p*2.6/h,(inject+leak)*Math.sqrt(p/3.5))
   this.delivery=head?lph/3.6*Math.max(0,1-p/head):0
   const reverse=lph?0:p*(f.checkValve?.85:.002)
   const bypass=Math.max(0,p-(f.regulator?1.2:3.5))*95
   this.pressure=Math.max(0,p+(this.delivery-this.out-reverse-bypass)*h/2.6)
   inputs.fuel=Math.max(0,inputs.fuel-this.out*h/550)
  }
 },
 details(){return ['Бак '+(inputs.fuel*.55).toFixed(2)+' л · рампа '+this.pressure.toFixed(2)+' бар',
  'Подача '+(this.delivery*3.6).toFixed(1)+' л/ч · расход '+(this.out*3.6).toFixed(2)+' л/ч']}
}
Object.assign(machine.options,{filter:'Засор фильтра',checkValve:'Негерметичный обратный клапан',regulator:'Регулятор открыт'})
wiring.hooks.push(()=>fuel.reset())
