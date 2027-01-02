// Измерительные точки — индексы сети. Отдельных «вольт» в схеме нет.
const wiring={
 colors:{rd:'красный',br:'коричневый',sw:'чёрный',ge:'жёлтый',gn:'зелёный',bl:'синий',ws:'белый',or:'оранжевый',gy:'серый',vi:'фиолетовый'},
 palette:{rd:'#e03131',br:'#975f41',sw:'#20242a',ge:'#ffd43b',gn:'#2f9e44',bl:'#1971c2',ws:'#eef2f5',gy:'#8d99a6',or:'#f76707',vi:'#7048e8'},
 specs:{},replaced:[],target:'V',hooks:[],
 reset(){this.replaced=[];this.target='V';this.hooks.forEach(h=>h())},
 wire(e,r){
  const k=e.id,m=this.specs[k]||{},ground=/gnd|_g|pm|\.G/.test(k)
  const area=m.mm||(/bat|g1b|starter/i.test(k)?16:k.startsWith('w_b')?2.5:.75)
  const fault=({w_p87:3,w_pm:4,w_85:7})[k]
  const short=['ground','plus','cross'].includes(loom.bad[k]?.type)||network.shunts.has(e.b)||k==='w_p87'&&f.has(5)
  return {id:k,from:e.a,to:e.b,color:m.c||(ground?'br':k.startsWith('w_b')?'rd':'bl'),stripe:m.s||'',
   // Геттеры читают ток после решения матрицы этого же снимка.
   get current(){return e.i},get voltage(){return e.u},
   get state(){return !e.on?'Разомкнуто':short?'Шунт':e.r>r+1e-8?'Повышено сопротивление':'Соединено'},
   area,length:r*area/.0175,ohms:e.r,harness:m.sec||(ground?'Массы':k.startsWith('CAN')?'CAN':k.startsWith('X.')?'Датчики':'Моторный'),
   insulation:short?'Повреждена':'Целая',fault,possible:Object.values(loom.kinds).slice(1),temperature:loom.temp[k]??24}
 },
 repair(id){
  const w=electrical().edges[id]?.wire
  if(!w||ign)return false
  loom.set(id,'ok');network.changes.delete(id);network.shunts.delete(w.to)
  if(w.fault!=null)f.delete(w.fault)
  if(id==='w_p87')f.delete(5)
  this.replaced.push(id);draw();return true
 },
 show(id){
  loom.selected=id
  const e=electrical().edges[id],w=e.wire
  if(w&&network.changes.has(id))order.inspected?.add(id)
  const ink=w?this.palette[w.color]:'#99b2ce',band=this.palette[w?.stripe]||ink
  const main='<h3>'+names[e.a]+' → '+names[e.b]+'</h3>'
  desk.show('Участок · '+id,main+'<div style="height:12px;border:1px solid #8795a5;border-radius:8px;background:linear-gradient('+ink+' 36%,'+band+' 36% 64%,'+ink+' 64%)"></div>'+
    (w?'<p>'+w.harness+' · '+this.colors[w.color]+(w.stripe?' / '+this.colors[w.stripe]:'')+' · '+w.area+' мм² · '+w.length.toFixed(2)+' м</p>':'<p>'+e.kind+'</p>')+
    (!strict()?'<p>'+(e.on?e.r.toPrecision(4)+' Ом':'Разомкнуто')+' · '+e.i.toFixed(4)+' А · ΔU '+(e.u?.toFixed(3)??'—')+' В</p>'+(w?'Изоляция · '+w.insulation:''):'')+
    '<div>'+desk.pin(e.a,'A')+desk.pin(e.b,'B')+'</div>'+
    (w&&!strict()?'<p>Контакт · '+w.temperature.toFixed(1)+' °C</p>':'')+
    (w?loom.controls(id):'')+loom.links(e)+
    (w?'<button id="wireRenew"  '+(ign?'disabled':'')+'>Заменить участок</button> '+(ign?'Ключ в 0':''):''))
  if(w)loom.bind(id)
  if(w)$('wireRenew').onclick=()=>{if(this.repair(id))desk.close()}
 },
 motion(i,flow){
  return !flow||strict()||!i?'animation:none;opacity:0':'opacity:.88;animation-duration:'+(1.85/(1+Math.log1p(Math.abs(i)*10))).toFixed(3)+'s;animation-direction:'+(i<0?'reverse':'normal')
 },
 // Листы формируются по ветвям, поэтому добавленные разъёмы автоматически
 // включаются в подходящий раздел. На странице — до пяти переходов.
 groups:[
 ['АКБ и распределение питания',/^(REST|BAT|w_bat|w_g1b|w_b\d+$|F\d+$)/],
 ['Замок зажигания',/^(KEY|IGN|F2$|w_b2$|K1|w_bat)/],
 ['Управление двигателем',/^(w_pwr|IGN|ECU|K1|REF|EPWR|w_g2|w_sgnd)/],
 ['Питание ЭБУ',/^(w_bat|w_b[12]$|F[12]$|KEY|w_pwr|IGN|ECU|K1|w_g)/],
 ['Система запуска',/^(w_bat|w_b11|F11|K4|SOL|START|w_g1b)/],
 ['Генератор и зарядка',/^(altCable|altEarth|ALT|DIODE|BAT|w_bat|w_g1b)/],
 ['Топливная система',/^(w_b5|F5|K2|w_p|w_8|PUMP|LEVEL|X\.LEVEL)/],
 ['Форсунки',/^(F3|w_b3$|INJ|TI|w_i)/],
 ['Зажигание',/^(F4|w_b4$|COIL|Gate|TC|w_c)/],
 ['ДПКВ и ДПРВ',/^(X\.)?(CKP|CMP)/],
 ['Температура',/^(X\.)?(ECT|RAD|IAT)/],
 ['Измерение воздуха',/^(X\.)?(MAP|MAF)/],
 ['Электронный дроссель',/^(X\.)?(APP|TPS|ETB)/],
 ['Лямбда-зонды',/^(X\.)?(O2|HTR|F6|w_o2)/],
 ['Охлаждение',/^(F8|w_b8|K3|w_f|FAN|w_38)/],
 ['OBD-II',/^(F9|w_b9|OBD|CAN\.19)/],
 ['CAN',/^CAN/],
 ['Приборная панель',/^(DASH|F10|w_b10|CAN\.17|X\.OIL|OIL)/],
 ['Наружное освещение',/^(F1[78]$|w_b1[78]$|LEFT|RIGHT|KEY)/],
 ['Дополнительные потребители',/^(F1[2-6]$|w_b1[2-6]$|K[56]|WIPER|SOCKET|HEAT|EVAP|EGR|HORN)/],
 ['Точки массы',/^(w_g|w_pm|w_fm|w_sgnd|OBD\.mass|ECM.[ES]GND|CAN\.\d\dG)/],
 ['Монтажный блок',/^(F\d+$|K\d|w_b\d+$|w_8|w_p30|w_f30)/],
 ['GL-31',/^BOB/],['Разъём ЭБУ',/^ECM/],['Остальные участки',/./]
 ],
 init(){
  const todo=new Set(Object.keys(electrical().edges))
  this.pages=[]
  for(const [title,pattern] of this.groups){
   const keys=[...Object.keys(electrical().edges)].filter(k=>title==='Остальные участки'?todo.has(k):pattern.test(k))
   keys.forEach(k=>todo.delete(k))
   for(let i=0;i<keys.length;i+=5){
    this.pages.push(keys.slice(i,i+5))
    $('sheet').add(new Option(title+(keys.length>5?' · '+(1+i/5):'')))
   }
  }
 },
 page(index,edges,flow){
  return this.pages[index].map((id,j)=>{
   const e=edges[id];if(!e)return ''
   const w=e.wire,y=49+j*71
   const pt=(x,i)=>'<g data-pin="'+i+'"><circle cx="'+x+'" cy="'+y+'" r="13" stroke="#fdfcf8" stroke-width="2" fill="'+(strict()?'#34445a':electrical().V[i]==null?'#66707d':electrical().V[i]>.25?'#dd9b29':'#2585bd')+'"/><text x="'+x+'" y="'+(y+32)+'">'+names[i].slice(0,21)+'</text></g>'
   const line='M120 '+y+'H620'
   const marked=loom.selected===id
   const extra=w?(' · '+w.area+' мм² · '+w.color.toUpperCase()+(w.stripe?'/'+w.stripe.toUpperCase():'')):parts[id]?.amp?' · '+parts[id].amp+' А':''
   const meta=parts[id]?.title||e.kind
   return '<g data-route="'+id+'">'+(marked?'<rect x="151" y="'+(y-34)+'" width="437" height="65" rx="10" fill="#194864" stroke="#74daf5"/>':'')+'<text x="370" y="'+(y+24)+'">'+meta+extra+'</text><path stroke="transparent" stroke-width="35" d="'+line+'"/><path stroke="'+(this.palette[w?.color]||'#8aabc2')+'" stroke-width="9" d="'+line+'"/><path stroke="'+(this.palette[w?.stripe]||'transparent')+'" stroke-width="3" d="'+line+'"/><path class="amps" stroke="white" stroke-width="3" style="'+this.motion(e.i,flow)+'" d="'+line+'"/><text x="370" y="'+(y-14)+'">'+id+' · '+(strict()?e.kind:e.i.toFixed(4)+' A · '+(e.on?e.r.toPrecision(3)+' Ω':'разрыв'))+'</text></g>'+pt(120,e.a)+pt(620,e.b)
  }).join('')
 }
}
// Общий диалог для осмотра, без рамок вокруг корпусов приборов.
const desk={
 create(){
  const dlg=document.createElement('dialog');dlg.id='desk'
  dlg.innerHTML='<header><b id="deskTitle"></b><button id="deskX">×</button></header><div id="deskBody"></div>'
  document.body.append(dlg);$('deskX').onclick=()=>this.close()
  dlg.addEventListener('click',e=>{const b=e.target.closest('[data-socket]');if(b)this.connect(+b.dataset.socket)})
 },
 show(title,html){
  $('deskTitle').textContent=title;$('deskBody').innerHTML=html
  if(!$('desk').open)$('desk').showModal()
 },
 close(){$('desk').close()},
 pin(n,label){return '<button data-socket="'+n+'" title="'+names[n]+'">'+label+'</button>'},
 connect(n){const scope=kit.select;pick(n);if(!scope&&$('meter').hidden)instrument('meter');desk.readPins()}
}
