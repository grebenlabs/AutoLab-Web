// Угол на экране экстраполируем от последней точки интегрирования.
// При изменении оборотов фаза диска не перескакивает на другой зуб.
const timing={
 phase(t,rpm){return ((machine.angle+(t-network.time)*rpm*6)%720+720)%720},
 offset(){return machine.fault.phase?24:0},
 hall(t,rpm){return (this.phase(t,rpm)+720-this.offset())%720<288},
 vr(t,rpm){
  const slot=this.phase(t,rpm)%360/6
  if(slot>=58||machine.fault.disk&&Math.floor(slot)===24)return 0
  return this.amplitude(rpm)*Math.sin(2*Math.PI*slot)
 },
 amplitude(rpm){return Math.min(18,rpm/180)*(machine.fault.gap?.12:1)},
 valid(rpm){return !machine.fault.disk&&(!rpm||this.amplitude(rpm)>.32)},
 stage(s){
  if(!s.next.ckp)return 'Нет ДПКВ'
  if(!s.rpm)return 'Ожидание прокрутки'
  if(!s.next.cmp)return 'Резерв · попарный впрыск'
  if(this.offset())return 'Рассогласование валов'
  return 'Фазированный впрыск'
 },
 // Попарная стратегия без сигнала Холла даёт две половинные дозы.
 active(t,s,inj,i){
  const pair=inj&&!s.next.cmp
  const zero=machine.order.indexOf(i)*180+(inj?-360+this.offset():-machine.advance)
  const span=pair?360:720
  const delta=(this.phase(t,s.rpm)-zero+1440)%span
  const width=(inj?machine.width/(pair?2:1):3.5)*s.rpm*.006
  return inj?delta<width:delta>span-width
 }
}
Object.assign(machine.options,{disk:'Повреждён зуб 25',gap:'Зазор ДПКВ увеличен',phase:'Фазы ГРМ +24°'})
