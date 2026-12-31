// Учебные параметры для 1.6 MPI. Температуры в °C, токи в А,
// сопротивления в Ом, напряжения в В. Регулятор без внешнего сервера.
const physics={
 battery(b){
  const cold=Math.max(0,20-b.temp),wear=1-b.soh
  const v=Math.max(0,11.7+.9*b.soc-b.polar-(b.bad?2.1:0)-.003*cold)*Math.min(1,b.soc/.04)
  const r=b.r*(2-b.soc)*(1+wear*6+cold*.024)+(b.bad?.09:0)
  return {v,r,ah:b.capacity*b.soh*Math.max(.4,1-.009*cold)}
 },
 storage(s,b,i,dt){
  const leak=.0015*2**((b.temp-20)/15)
  const dq=dt*(i*(i<0?.9:1)+leak)/3600
  b.soc=Math.min(1,Math.max(0,b.soc-dq/this.battery(b).ah))
  b.polar+=(Math.max(0,i)*.002-b.polar)*(1-Math.exp(-dt/3))
  b.temp+=(thermal.ambient+Math.min(45,i*i*s.edges.BAT.r*.2)-b.temp)*(1-Math.exp(-dt/1400))
 },
 alternator(rpm,f,b){
  const limit=Math.max(0,Math.min(110,(rpm-250)*.12))*(f.bridge?.52:1)
  const target=f.overcharge?15.8:f.undercharge?12.2:f.bridge?13.5:14.1
  return {limit,target:target+Math.min(.35,Math.max(-.22,.006*(24-b.temp)))}
 },
 // Для данной топологии сеть линейна. Второе решение со снижением ЭДС
 // на 1 В задаёт отклик всех узлов. Интерполяция при ограничении тока
 // сохраняет баланс в каждой точке, в том числе на плохой массе.
 regulate(nodes,active,alt,limit){
  const v=solve(nodes,active,{5:0})
  if(!alt.on||v[alt.a]==null||v[alt.b]==null)return v
  const i=(v[alt.a]-v[alt.b]+alt.E)/alt.r
  if(i<=limit+1e-7)return v
  alt.E--
  const low=solve(nodes,active,{5:0})
  const slope=i-(low[alt.a]-low[alt.b]+alt.E)/alt.r
  const d=slope>1e-7?(i-limit)/slope:0
  alt.E+=1-d
  for(let k=0;k<v.length;k++)if(v[k]!=null)v[k]+=d*(low[k]-v[k])
  return v
 },
 ripple(s,t){
  if(s.edges.DIODE.i<.1)return 0
  const a=.09*Math.min(1,s.edges.DIODE.i/12)
  const phase=t*s.rpm*Math.PI*.6
  return a*Math.sin(phase)+(s.bridge?.57*Math.sin(phase/3):0)
 },
 compression(n){return machine.fault['compression'+n]?.36:1},
 control(p,mode,ref,rpm,gas,pair){
  // Замены нужны только регуляторам ЭБУ. Электрические измерения и
  // исходные каналы остаются на реальных узлах (включая обрыв).
  const value={},substitutes=[]
  const use=(id,valid,fallback,unit)=>{
   value[id]=valid?p[id]:fallback
   if(!valid)substitutes.push(['Подстановка '+id,fallback.toFixed(1)+' '+unit])
  }
  use('ECT',p.ECT!=null&&p.ECT>=-45&&p.ECT<155,65,'°C')
  use('IAT',p.IAT!=null&&p.IAT>=-45&&p.IAT<125,22,'°C')
  use('APP',pair&&p.APP!=null,0,'%')
  use('TPS',pair&&p.TPS!=null,4,'%')
  use(mode,ref>4&&ref<5.4&&p[mode]!=null,mode==='MAF'?rpm*(.0034+gas*.000107):32+gas*.66,mode==='MAF'?'г/с':'кПа')
  return {value,substitutes}
 }
}
Object.assign(machine.options,{terminal:'Окисление клеммы +',earth:'Плохая масса АКБ',
 bridge:'Диодный мост генератора',undercharge:'Недозаряд',overcharge:'Перезаряд',
 altCable:'Обрыв B+ генератора',altEarth:'Плохая масса генератора',
 solenoid:'Обрыв втягивающего',contacts:'Контакты втягивающего',noStart:'Нет команды запуска',
 startCable:'Обрыв кабеля стартера',dirty:'Загрязнение дросселя',exhaust:'Ограничение выпуска',
 ...Object.fromEntries([1,2,3,4].map(i=>['compression'+i,'Компрессия снижена · '+i]))})
