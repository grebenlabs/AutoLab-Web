// Снимок хранит точки и режим в момент измерения. При HOLD перенос
// щупов меняет текущую цепь, но не подпись ранее зафиксированного отсчёта.
const measurements={
 rows:[],
 capture(m){
  if(window.benchLab?.active)return {...m,validForDiagnosis:false,pair:'Электротехнический стенд'}
  const at=k=>names[$(k).selectedIndex]
  const mode=['OFF','AC','DC','Ω','Прозвонка','Диод','мА','10 А','OFF','mV','Hz','Duty'][mm.k]
  const nodes=[probes66.node(0),probes66.node(1)]
  const bench=mm.k===3&&window.shop?.bench()!==undefined?window.shop?.benchPair?.():null
  const pair=mm.sample?'Учебный стенд':probes66.joined()?'Наконечники соединены':bench||at('pos')+' / '+at('neg')
  const validForDiagnosis=!mm.sample&&!mm.minmax&&mm.relative==null&&!probes66.joined()&&!!m.val&&
   !['LIVE','FUSE','LEAd','—'].includes(m.val)&&(bench?shop.benchReady():nodes[0]!==nodes[1]&&nodes.every(n=>!probes66.loose(n)))
  const s=electrical()
  const row={...evidence.snapshot(s),...m,mode,pair,nodes,bench,validForDiagnosis,port:ports[mm.j],state:engine===2?'работает':engine===1?'пуск':ign?'ключ I':'ключ 0'}
  const z=evidence.pick((order.list||[]).filter((z,i)=>evidence.meter(z,order.initial[i],row,s)),order.focus)
  row.observed=z?[z.id]:[]
  return row
 },
 save(){
  if(window.benchLab?.active)return
  const m=measure66()
  const reading=mm.freeze&&!['LIVE','FUSE','LEAd'].includes(m.val)?mm.freeze:this.capture(m)
  if(!reading.val)return
  this.rows.unshift(reading)
  this.refresh()
 },
 refresh(){
  for(const node of document.querySelectorAll('[data-readings]'))node.textContent='Журнал · '+this.rows.length
 },
 hint(m){
  if(strict())return m.msg
  if(!m.val)return 'Выберите режим. Для датчиков с опорой 5 В начните с постоянного напряжения.'
  if(m.val==='LIVE')return 'Снимите питание. Перед измерением сопротивления проверьте отсутствие напряжения на обоих выводах.'
  if(m.val==='FUSE')return 'Уберите шунт из цепи и проверьте подключение перед заменой защиты.'
  if(m.val==='LEAd')return 'Выберите красное гнездо '+ports[mm.k===7?0:mm.k===6?1:3]+'. Чёрный провод остаётся в COM.'
  if(m.val==='OL'&&mm.n>=0)return 'Выберите AUTO или больший предел. Если OL сохраняется в режиме Ω, проверьте целостность цепи.'
  if(mm.k===2&&parseFloat(m.val)<0)return 'На красном щупе потенциал ниже, чем на чёрном. Проверьте полярность и выбранную точку массы.'
  if(mm.k===6||mm.k===7)return 'Амперметр подключается последовательно с нагрузкой. Соединение клемм АКБ шунтом создаёт короткое замыкание.'
  return m.msg
 },
 html(){
  return this.rows.map(r=>`<section><b>${r.val}</b> · ${r.mode} · ${r.port}<br>${r.pair}<br><small>${r.at.toFixed(1)} с · ${r.state} · ${r.label}</small></section>`).join('')||'<p>Откройте M66 или контакты датчика и выберите «Записать».</p>'
 },
 view(){
  if($('mDialog').open)$('mDialog').close()
  desk.show('Журнал M66 · '+this.rows.length,this.html())
  $('desk').scrollTop=0
 }
}
wiring.hooks.push(()=>{measurements.rows=[];measurements.refresh()})
