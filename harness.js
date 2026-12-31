// Повреждение принадлежит участку. Вмешательство действует на сопротивление
// либо на дополнительную ветвь решателя, а не на показание прибора.
const loom={
 kinds:{ok:'Исправен',open:'Обрыв',resist:'Переходное сопротивление',ground:'На массу',
  plus:'На питание',cross:'Между цепями',bounce:'Периодический контакт',oxide:'Окисление',thermal:'Отказ при нагреве'},
 reset(){this.bad={};this.temp={};this.until={};this.selected=''},
 set(k,type,other){
  const e=electrical().edges
  if(!e[k]?.wire||!Object.hasOwn(this.kinds,type))return false
  if(type==='cross'&&(!e[other]?.wire||e[k].b===e[other].b||other===k))return false
  if(type==='ok')delete this.bad[k]
  else this.bad[k]={type,other}
  delete this.until[k];delete this.temp[k]
  return true
 },
 move(k){this.until[k]=network.time+2;draw()},
 delta(k,t){
  const type=this.bad[k]?.type
  if(!type)return 0
  const hot=this.temp[k]||24,loose=t<this.until[k]
  if(type==='open'||type==='bounce'&&(loose||t%3>=2.55))return Infinity
  if(type==='thermal'&&hot>=62)return Infinity
  return type==='resist'?.72:type==='oxide'?(loose?.09:1.35)*(1+.005*(hot-24)):type==='thermal'?.16:0
 },
 stamp(add,edges){
  for(const [k,{type,other}] of Object.entries(this.bad)){
   const e=edges[k]
   const b=type==='plus'?'BUS':type==='ground'?'G2':type==='cross'?edges[other]?.b:null
   if(e&&b!=null)add('defect.'+k,e.b,b,.035,true,'повреждение изоляции')
  }
 },
 step(s,dt){
  for(const k in this.bad){
   const e=s.edges[k]
   if(!e)continue
   // Джоулев нагрев и охлаждение к местной температуре, τ=22 с.
   const prev=this.temp[k]??24,ambient=24+Math.max(0,coolant-24)*.64
   const equilibrium=ambient+Math.min(200,e.i**2*e.r*5)
   this.temp[k]=prev+(equilibrium-prev)*(1-Math.exp(-dt/22))
  }
 },
 controls(k){
  let html='<button id="shakeWire">Пошевелить жгут · 2 с</button>'
  if(kind()!==0)return html
  const e=electrical().edges
  const option=(v,label,cur)=>'<option value="'+v+'" '+(v===cur?'selected':'')+'>'+label+'</option>'
  return html+'<section><label>Дефект <select id="wireDamage">'+Object.entries(this.kinds).map(([t,n])=>option(t,n,this.bad[k]?.type)).join('')+
    '</select></label> <label id="adjacent">Вторая цепь <select id="wirePeer">'+Object.keys(e).filter(j=>e[j].wire&&e[k].b!==e[j].b).map(j=>option(j,j,this.bad[k]?.other)).join('')+
    '</select></label> <button id="wireApply">Применить</button></section>'
 },
 bind(k){
  $('shakeWire').onclick=()=>{this.move(k);desk.close()}
  if(!$('wireDamage'))return
  const refresh=()=>$('adjacent').hidden=$('wireDamage').value!=='cross'
  $('wireDamage').onchange=refresh;refresh()
  $('wireApply').onclick=()=>{
   this.set(k,$('wireDamage').value,$('wirePeer').value);draw();wiring.show(k)
  }
 },
 // Координаты целей берутся из мастерской, контакты переходов из графа.
 part(k){
  const name=k.replace(/^(ECM|BOB|X|plug)\./,'').split(/[./]/)[0]
  if(stock.slots.has(name))return name
  const seat={BAT:'BATP',w_bat:'BATP',w_g1b:'BATN',w_pm:'PUMP',w_p87:'PUMP',w_p30:'K2',w_85:'K2',w_86:'K2',
   w_f87:'K3',w_fm:'K3',w_pwr:'ECU',EPWR:'ECU',EGND:'ECU',ECP:'ECU',ECF:'ECU',SGND:'ECU',VREF:'ECU',
   APP2:'APP',TPS2:'TPS',HTR:'O2A',ETB:'TPS'}[name]
  if(seat)return seat
  const m=/^(?:w_|[ET])([iIcC])([1-4])/.exec(name)
  if(m)return (m[1].toLowerCase()==='i'?'INJ':'COIL')+m[2]
  if(/^w_b\d+$/.test(name))return 'F'+name.slice(3)
  return ''
 },
 go(k,index){
  const j=index??wiring.pages.findIndex(list=>list.includes(k))
  if(j<0)return
  if($('desk').open)desk.close()
  if(document.body.classList.contains('repairing'))shop.close()
  this.selected=k;lab.open('circuit',true)
  $('sheet').selectedIndex=12+j;$('sheet').onchange()
 },
 fromSeat(id){
  const k=id.startsWith('SPARK')?'COIL'+id.at(-1):id==='BATP'?'w_bat':id==='BATN'?'w_g1b':id
  this.go(k)
 },
 search(){
  desk.show('Найти на схеме','<input id="wireQuery" type="search" placeholder="F5, K2, ДПКВ, GL-31" autocomplete="off"><div id="wireList"></div>')
  const list=$('wireList'),q=$('wireQuery'),s=electrical()
  const update=()=>{
   list.replaceChildren()
   const term=q.value.trim().toUpperCase()
   const keys=[...new Set(wiring.pages.flat())].filter(k=>s.edges[k])
   keys.sort((a,b)=>Number(b.toUpperCase()===term)-Number(a.toUpperCase()===term))
   for(const k of keys){
    const e=s.edges[k],label=[k,parts[k]?.title||'',names[e.a],'→',names[e.b]].join(' ')
    if(!label.toUpperCase().includes(term))continue
    const b=document.createElement('button');b.textContent=label;b.onclick=()=>this.go(k);list.append(b)
   }
   if(!list.childElementCount)list.textContent='Участок не найден'
  }
  q.oninput=update;update();q.focus()
 },
 links(e){
  const id=this.part(e.id),s=electrical().edges
  const html=id&&(!['MAP','MAF'].includes(id)||id===airMode)?`<button id="onVehicle" onclick="desk.close();lab.open('circuit',false);shop.open('${id}')">На автомобиле · ${id}</button>`:''
  const buttons=[]
  wiring.pages.forEach((page,i)=>{
   if(i===$('sheet').selectedIndex-12)return
   const k=page.find(k=>s[k]&&k!==e.id&&[s[k].a,s[k].b].some(n=>e.a===n||e.b===n))
   if(k)buttons.push(`<button data-next="${i}" onclick="loom.go('${k}',${i})">${$('sheet').options[i+12].text} · ${k}</button>`)
  })
  return html+(buttons.length?'<details><summary>Продолжение цепи · '+buttons.length+'</summary>'+buttons.join('')+'</details>':'')
 }
}
loom.reset()
wiring.hooks.push(()=>loom.reset())
