// 24 квыб/с на канал, синхронные выборки с углом, максимум 4 секунды.
// Все отсчёты относятся к прошедшему шагу сетевого решателя.
// Между шагами угол интерполируем с последней рассчитанной скоростью.
const traces={
 rate:24000,capacity:96000,raw:[new Float32Array(96000),new Float32Array(96000)],
 angle:new Float64Array(96000),times:new Float64Array(96000),
 reset(){
  this.clear();this.mult=[1,1];this.inv=[false,false];this.y=[-1,1];this.names=[]
  this.ref=null;this.overlay=false;this.library??=[];this.libraryError=''
 },
 clear(){
  this.display=null;this.total=0;this.next=null;this.single=false;this.until=0;this.offset=0;this.key=''
  this.trigger=-1;this.previous=null;this.singleCompleted=false
 },
 get count(){return Math.min(this.capacity,this.total)},
 get oldest(){return this.total-this.count},
 get active(){return !!(kit.sc?.on&&kit.sc?.run&&!$('scopeDev')?.closest('.floater')?.hidden)},
 hold(){
  // Между двумя кадрами уже могли поступить свежие отсчёты.
  // HOLD привязывается к окну, видимому в момент нажатия.
  const d=this.display
  if(kit.sc.run&&d&&d.a>=this.oldest)this.offset=Math.max(0,this.total-d.a-d.n)
  kit.sc.run=false
 },
 start(single=false){
  this.clear();this.single=single;kit.sc.run=true;kit.sc.on=true
 },
 step(s,dt){
  if(!this.active)return
  const sc=kit.sc,channels=[sc.ch1,sc.ch2],key=[...channels,kit.gnd].join('|')
  if(key!==this.key){
   const single=this.single
   this.clear();this.single=single;this.key=key;this.names=channels
  }
  const start=s.bench?s.time:network.time,end=start+dt,ti=sc.trigCh-1
  if(this.next==null||this.next<start-1/this.rate)this.next=start
  for(;this.next<end-1e-10;this.next+=1/this.rate){
   const t=this.next,j=this.total%this.capacity
   this.times[j]=t;this.angle[j]=s.bench?0:machine.degrees+(t-start)*s.rpm*6
   for(let i=0;i<2;i++){
    const v=kit.scope(s,channels[i],t)
    this.raw[i][j]=v==null?NaN:v
   }
   this.total++
   if(this.single){
    const value=this.raw[ti][j]*this.gain(ti)
    if(!this.until&&Number.isFinite(this.previous)&&this.edge(this.previous,value)){
     this.trigger=this.total-1;this.until=this.total+Math.round(.8*this.width())
    }
    this.previous=value
    if(this.until&&this.total>=this.until){
     sc.run=false;this.single=false;this.singleCompleted=true;break
    }
   }
  }
 },
 gain(i){return this.mult[i]*(this.inv[i]?-1:1)},
 edge(a,b){const {level,slope}=kit.sc;return slope>0?a<level&&b>=level:a>level&&b<=level},
 width(){return Math.round(10*this.divisions[kit.sc.s]*this.rate)},
 at(i,x){return this.raw[i][x%this.capacity]},
 frame(){
  const sc=kit.sc,n=Math.min(this.count,this.width()),ti=sc.trigCh-1
  if(n<2)return null
  let a=this.total-n-Math.min(this.offset,this.count-n)
  const mean=[0,1].map(i=>{
   if(!kit.ac[i])return 0
   let sum=0,k=0
   for(let j=a;j<a+n;j++){const v=this.at(i,j);if(Number.isFinite(v)){sum+=v;k++}}
   return sum/(k||1)
  })
  const val=(i,j)=>(this.at(i,j)-mean[i])*this.gain(i)
  // Привязка только к реально записанному фронту с запасом данных справа.
  if(sc.run&&!this.single){
   const lead=Math.floor(n*.2)
   for(let j=a+lead;j>Math.max(this.oldest+lead,a-n+lead);j--)
    if(this.edge(val(ti,j-1),val(ti,j))){a=j-lead;break}
  }
  const raw=[0,1].map(i=>Array.from({length:n},(_,x)=>val(i,a+x)))
  this.display={a,n}
  return raw
 },
 // Линейная интерполяция моментов пересечения порога. Разрывы трассы
 // разделяют серии, пропущенная выборка не считается нулевым напряжением.
 analyze(a,rate=this.rate){
  let lo=Infinity,hi=-Infinity
  for(const x of a)if(Number.isFinite(x)){lo=Math.min(lo,x);hi=Math.max(hi,x)}
  if(lo===Infinity)return null
  let first=-1,last=-1,high=0,fall=-1,n=0
  const mid=(lo+hi)/2
  if(hi-lo>.0001)for(let i=1;i<a.length;i++){
   const x=a[i-1],y=a[i]
   if(!isFinite(x)||!isFinite(y)){first=last=fall=-1;n=high=0;continue}
   if((x<mid)===(y<mid))continue
   const j=i-1+(mid-x)/(y-x)
   if(y>x){
    if(first<0)first=j
    if(fall>last&&last>=0){high+=fall-last;n++}
    last=j
   }else fall=j
  }
  const period=n?(last-first)/n/rate:0,duty=n?100*high/(last-first):0
  return {lo,hi,first,amp:hi-lo,period,hz:period?1/period:0,duty,pulse:period*duty/100}
 },
 delta(x,y,n){
  const a=this.display.a,idx=z=>(a+Math.round(z*(n-1)/100))%this.capacity
  return {ms:(y-x)*(n-1)*10/this.rate,deg:this.angle[idx(y)]-this.angle[idx(x)]}
 },
 draw(ctx,w,h,vd){
  const sc=kit.sc,frame=this.frame()
  if(!frame){$('scMetrics').textContent='Ожидание выборок';return}
  const n=frame[0].length,report=[],base=i=>h*((this.names[i]==='ДПКВ'?.5:.79)+kit.zero[i]/8)
  const paint=(i,a,color,alpha)=>{
   ctx.beginPath();ctx.strokeStyle=color;ctx.globalAlpha=alpha
   let gap=true
   for(let j=0;j<a.length;j++){
    const v=a[j]
    if(!Number.isFinite(v)){gap=true;continue}
    const x=j*w/(n-1),y=base(i)-v*h/8/vd[i]
    if(gap)ctx.moveTo(x,y);else ctx.lineTo(x,y)
    gap=false
   }
   ctx.stroke();ctx.globalAlpha=1
  }
  const stats=frame.map(a=>this.analyze(a))
  for(let i=0;i<2;i++){
   const enabled=i?sc.c2:sc.c1,a=frame[i],m=stats[i],v=a[Math.floor(n/2)]
   $(i?'scRead2':'scRead').textContent=!enabled?'OFF':kit.sc.run&&(kit.gnd==null||(window.benchLab?.active?labDevices.signal(kit.gnd):electrical().V[kit.gnd])==null)?'Нет GND':Number.isFinite(v)?v.toFixed(2)+' V '+(kit.ac[i]?'AC':'DC'):'—'
   $(i?'scMeas2':'scMeas1').textContent=!enabled?'':m?m.lo.toFixed(2)+'…'+m.hi.toFixed(2)+' В':'Нет опоры'
   if(!enabled)continue
   if(this.overlay&&this.ref){
    const ref=this.ref.data[i].slice(0,n)
    const good=ref.filter(Number.isFinite)
    const dc=kit.ac[i]?good.reduce((x,y)=>x+y,0)/(good.length||1):0
    paint(i,ref.map(x=>x===null?NaN:(x-dc)*this.gain(i)),'#627363',.6)
   }
   paint(i,a,i?'#1971c2':'#e03131',1)
   if(m)report.push('CH'+(i+1)+' · '+m.amp.toFixed(2)+' В п-п'+(m.hz?' · '+m.hz.toFixed(2)+' Гц · T '+(m.period*1000).toFixed(3)+' мс · '+m.duty.toFixed(1)+'% · τ '+(m.pulse*1000).toFixed(3)+' мс':''))
  }
  const ti=sc.trigCh-1
  ctx.strokeStyle='#b6871e';ctx.setLineDash([6,3]);ctx.beginPath()
  const line=y=>{ctx.moveTo(0,y);ctx.lineTo(w,y)}
  line(base(ti)-sc.level*h/8/vd[ti])
  if(kit.cursors){
   for(const c of kit.cursor){ctx.moveTo(c*w/100,0);ctx.lineTo(c*w/100,h)}
   for(const v of this.y)line(base(ti)-v*h/8/vd[ti])
   const d=this.delta(...kit.cursor,n)
   report.push('ΔT '+d.ms.toFixed(3)+' мс · ΔV '+(this.y[1]-this.y[0]).toFixed(2)+' В · Δφ '+d.deg.toFixed(1)+'°')
  }
  if(stats.every(m=>m&&m.first>=0)&&sc.c1&&sc.c2){
   const phase=this.delta(...stats.map(m=>m.first*100/(n-1)),n).deg
   report.push('Первые фронты CH2 − CH1 · '+phase.toFixed(1)+'° КВ')
  }
  ctx.stroke();ctx.setLineDash([])
  kit.stats=report.join('\n')
  $('scMetrics').textContent=kit.stats
  $('scMeas3').textContent=(n/this.rate*100).toFixed(2)+' мс/дел · '+(this.single?'SINGLE':sc.run?'RUN':'STOP')
 },
 record(){
  // Загрузка записи и обновление экрана происходят в разные моменты.
  // Приоритет у видимого кадра. Если он уже вытеснен из кольца или
  // ещё не отрисован, берём окно из тех же фактических выборок.
  const d=this.display
  if(!d||d.a<this.oldest||d.a+d.n>this.total){
   if(!this.frame())return null
  }
  const {a,n}=this.display
  const data=[...this.raw,this.times,this.angle].map(src=>Array.from({length:n},(_,i)=>{
   const x=src[(a+i)%this.capacity];return Number.isFinite(x)?x:null
  }))
  return {names:this.names,rate:this.rate,data,s:kit.sc.s,ground:kit.gnd,title:new Date().toLocaleString('ru')}
 },
 save(){
  const r=this.record()
  if(!r)return
  this.library.unshift(r);this.library.splice(4)
  try{localStorage.setItem('autolab.traces.1',JSON.stringify(this.library));this.libraryError=''}
  catch{this.libraryError='Библиотека сохранена только в памяти.'}
 },
 load(i){
  const r=this.library[i]
  this.clear();this.names=r.names;kit.sc.run=false;kit.sc.s=r.s
  this.total=r.data[0].length
  ;[...this.raw,this.times,this.angle].forEach((a,k)=>a.set(r.data[k].map(x=>x??NaN)))
  this.key='memory';this.loaded=(this.loaded||0)+1
 },
 download(name,blob){
  if(!blob)return
  // Сохраняем активацию пользователя при выгрузке с планшета.
  // Ссылка принадлежит активному диалогу, если он открыт. Освобождаем
  // адрес Blob после того, как браузер успел принять файл.
  const a=document.createElement('a'),address=typeof blob==='string'?blob:URL.createObjectURL(blob)
  a.href=address;a.download=name;a.hidden=true
  const root=document.querySelector('dialog[open]')||document.body
  root.append(a)
  try{a.click()}finally{
   a.remove()
   if(typeof blob!=='string')setTimeout(()=>URL.revokeObjectURL(address),30000)
  }
 },
 csv(){
  const r=this.record()
  if(!r)return
  const text=['t_s,CH1_V,CH2_V,crank_deg',...r.data[2].map((t,j)=>[t,r.data[0][j],r.data[1][j],r.data[3][j]].join(','))]
  this.download('AutoLab.csv',new Blob([text.join('\n')],{type:'text/csv'}))
 },
 options(){
  const sc=kit.sc
  return '<section>'+[0,1].map(i=>`<p>CH${i+1} <button onclick="traces.inv[${i}]=!traces.inv[${i}];kit.options()">Инверсия ${this.inv[i]?'✓':'–'}</button>
   <select onchange="traces.mult[${i}]=+this.value">${[1,10,100].map(m=>'<option value="'+m+'" '+(this.mult[i]===m?'selected':'')+'>×'+m+'</option>').join('')}</select></p>`).join('')+
   '<button onclick="traces.start(true);desk.close()">SINGLE</button> <button onclick="traces.hold();kit.options()">STOP</button> <button onclick="traces.start();desk.close()">RUN</button>'+
   (sc.run?'':'<p>Сдвиг назад <input type="range" min="0" max="'+Math.max(0,this.count-2)+'" value="'+this.offset+'" oninput="traces.offset=+this.value"></p>')+
   this.y.map((y,i)=>'<label>V'+(i+1)+' <input type="number" step=".1" value="'+y+'" onchange="traces.y['+i+']=+this.value"></label>').join('')+
   '<p><button onclick="traces.save();kit.options()">Сохранить</button> <button onclick="traces.csv()">CSV</button> <button onclick="traces.download(\'AutoLab.png\',document.getElementById(\'scopeCv\').toDataURL(\'image/png\'))">PNG</button></p>'+
   '<p>Библиотека · последние 4 записи</p>'+this.libraryError+this.library.map((r,i)=>`<p>${attempts.esc(r.title)} · ${attempts.esc(r.names.join(' / '))}
   <button onclick="traces.load(${i});desk.close()">Открыть</button><button onclick="traces.ref=traces.library[${i}];traces.overlay=true;desk.close()">Наложить</button></p>`).join('')+
   (this.overlay?'<button onclick="traces.overlay=false;desk.close()">Убрать эталон</button>':'')+'</section>'
 }
}
traces.reset()
try{const saved=JSON.parse(localStorage.getItem('autolab.traces.1')||'[]')
 if(Array.isArray(saved))traces.library=saved.filter(r=>r?.rate===traces.rate&&Array.isArray(r.data)&&r.data.length===4&&r.data.every(a=>Array.isArray(a)&&a.length<=12000&&a.length===r.data[0].length&&a.length>1&&a.every(x=>x===null||Number.isFinite(x)))&&Array.isArray(r.names)&&Number.isInteger(r.s)&&r.s>=0&&r.s<=6).slice(0,4)
}catch{}
wiring.hooks.push(()=>traces.reset())
