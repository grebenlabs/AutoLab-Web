// Учебный разъём X. Первый вывод соответствует первой записи.
// Обозначение S — сигнал данного датчика, G и R — общие 31S и 5 В.
const inputs={
 layout:{CKP:'S G',CMP:'R S G',MAF:'KL15 G S R G',MAP:'R S G',IAT:'S G',ECT:'S G',
  APP:'R S G R APP2 G',TPS:'ETB+ ETB- R G S TPS2',O2A:'O2HA O2HB S G',O2B:'S G',KS:'S G',OIL:'S G',RAD:'S G',LEVEL:'S G',VSS:'R S G'},
 modes:{normal:'Исправен',open:'Обрыв',ground:'Сигнал на массу',plus:'Сигнал на питание',short5:'Замыкание опоры 5 В на массу',resist:'Сопротивление контакта',offset:'Смещение',invalid:'Недостоверный сигнал',bounce:'Прерывистый контакт',thermal:'Отказ от нагрева',plug:'Повреждение разъёма'},
 init(add){
  add('APP2');add('TPS2')
  this.pins={}
  for(const [id,spec] of Object.entries(this.layout)){
   this.pins[id]=spec.split(' ').map((key,i)=>{
    const node=({R:'VREF',G:'SGND',S:id})[key]||key
    const name=id+'/'+(id==='OIL'&&i?'корпус':i+1)
    const h='H.'+name,d='D.'+name
    add(h,'Жгут '+name);add(d,'Деталь '+name)
    return {key,node,h,d,name}
   })
  }
  this.ecu=['EPWR','EGND','VREF','SGND','ECP','ECF',...Object.keys(this.layout),'APP2','TPS2',...Array.from({length:4},(_,i)=>'EC'+(i+1)),...Array.from({length:4},(_,i)=>'EI'+(i+1))]
  for(const [i,n] of this.ecu.entries())add('J.'+n,'XЭБУ '+(i+1)+' · '+n)
  // Отдельные разъёмы на лицевой панели остаются адресуемыми
  // даже при отключении адаптера. Отсоединённый вход плавает.
  for(const [i,n] of this.ecu.entries())add('BOB.'+n,'GL-31 / '+(i+1)+' · '+n)
  this.reset()
 },
 reset(){this.bad={};this.mode='direct';this.fuel=62;this.speed=0;this.pedal=0;this.cat=1;this.down=.45},
 // Дефекты кристалла и смещения перемещаются с экземпляром. Дефект
 // контакта жгута остаётся в машине даже после установки нового узла.
 set(id,mode){
  const item=stock.at(id)
  if(item)item.sensorFault=undefined
  delete this.bad[id]
  if(mode==='normal')return
  if(['open','resist','plug','bounce','plus','ground'].includes(mode))this.bad[id]=mode
  else if(item)item.sensorFault=mode
 },
 fault(id){return this.bad[id]||stock.at(id)?.sensorFault||'normal'},
 build(ctx){
  const {add,param,run,drive,rpm,net,at,R}=ctx,t=net.time
  const link=this.mode==='direct'||this.mode==='through'
  for(const n of this.ecu)add('ECM.'+n,n,'J.'+n,.004,link&&linked('ECU'),'разъём')
  for(const n of this.ecu){
   const to=this.mode==='ecu'?n:'J.'+n
   add('BOB.'+n,'BOB.'+n,to,.008,this.mode!=='direct','разъём')
  }
  for(const [id,pins] of Object.entries(this.pins)){
   const enabled=!['MAF','MAP'].includes(id)||id===airMode
   const connected=enabled&&stock.slots.get(id).connected&&!!at(id)
   const m=this.fault(id),ok=enabled&&stock.good(id)&&!(m==='thermal'&&coolant>=65)
   const terminal=k=>pins.find(p=>p.key===k)?.d
   const sig=terminal('S'),g=terminal('G'),ref=terminal('R')
   const interrupted=m==='bounce'&&Math.floor(t*2)%2
   pins.forEach(({name,h,d,key,node})=>{
    const source=this.ecu.includes(node)?'J.'+node:node
    const signal=key==='S'
    add('X.'+name,source,h,.025,enabled&&!(signal&&m==='open'))
    add('plug.'+name,h,d,signal&&m==='resist'?50000:.01,connected&&m!=='plug'&&!(signal&&interrupted),'разъём')
    if(signal){
     add('fault.'+name,h,m==='plus'?'BUS':'G2',.04,m==='plus'||m==='ground','КЗ')
     if(ok&&(m==='offset'||m==='invalid'))add('bias.'+name,d,g,100,true,'смещение',m==='offset'?2.8:6)
    }
   })
   if(ref)add('short5.'+id,ref,g,.02,m==='short5','КЗ')
   if(id==='MAF')add('MAF.power',terminal('KL15'),g,120,ok,'расходомер')
   if(id==='O2A')add('HTR',terminal('O2HA'),terminal('O2HB'),R(id),ok&&linked('HTR'),'нагреватель')
   if(id==='TPS')add('ETB',terminal('ETB+'),terminal('ETB-'),R(id),ok&&linked('ETB'),'электродвигатель')
   if(['ECT','RAD','IAT','LEVEL','OIL'].includes(id)){
    add(id+'.pull','VREF',id,2200,drive,'подтяжка')
    const r=id==='LEVEL'?300-3*this.fuel:id==='OIL'?R(id):R(id)*Math.exp(3500*(1/(273.15+param[id])-1/298.15))
    add(id,sig,g,r,ok&&(id!=='OIL'||!run),'датчик')
   }else if(ref){
    const frac=({APP:.1+.008*param.APP,TPS:.1+.008*param.TPS,MAF:.08+param.MAF/100,MAP:.08+.008*param.MAP,
     CMP:rpm&&this.cam(t,rpm)?.98:.01,VSS:this.speed&&(t*this.speed/3.6*6)%1<.5?.96:.01})[id]
    function channel(k,out,r,v,ground){
     const x=Math.max(.005,Math.min(.98,r))
     const valid=ok&&(id!=='MAF'||ctx.st.mafPower)
     add(k+'.supply',v,out,5000*(1-x),valid,'датчик')
     add(k,out,ground,5000*x,valid,'датчик')
    }
    channel(id,sig,frac,ref,g)
    if(id==='APP'||id==='TPS'){
     const k=id+'2'
     channel(k,terminal(k),id==='TPS'?1-frac:frac/2,id==='APP'?pins[3].d:ref,id==='APP'?pins[5].d:g)
     add(k+'.input',k,'SGND',1e7,drive,'вход ЭБУ')
    }
   }else add(id,g,sig,id==='CKP'?R(id):1000,ok,'датчик',id==='CKP'?timing.vr(t,rpm):param[id])
   add(id+'.input',id,'SGND',ref?1000000:1e7,drive,'вход ЭБУ')
  }
 },
 // Задний зонд отражает накопление кислорода. При потере ёмкости
 // катализатора амплитуда колебаний приближается к первому зонду.
 sample(s,dt){
  if(!s.hot)return
  const raw=lambdaWave(network.time)
  const target=raw+(0.65-raw)*this.cat*.85
  this.down+=(target-this.down)*(1-Math.exp(-dt/(.06+this.cat*.75)))
 },
 knock(t,rpm){
  if(!rpm)return 0
  const elapsed=(t*rpm/30%1)*30/rpm
  return (machine.fault.knock?4:1)*(.03+rpm*.000022)*Math.exp(-elapsed/.004)*Math.sin(2*Math.PI*6300*elapsed)
 },
 cam(t,rpm){return timing.hall(t,rpm)},
 check(id,edges){
  const p=this.pins[id].find(x=>x.key==='S')
  return edges['ECM.'+id].on&&edges['X.'+p.name].on&&edges['plug.'+p.name].on&&(edges[id].on||id==='OIL')&&
   this.pins[id].filter(x=>['R','G'].includes(x.key)).every(x=>edges['X.'+x.name].on&&edges['plug.'+x.name].on&&edges['ECM.'+x.node].on)
 },
 menu(id='CKP'){
  const opt=(list,chosen)=>Object.entries(list).map(([v,n])=>'<option value="'+v+'" '+(v===chosen?'selected':'')+'>'+n+'</option>').join('')
  const config=kind()===0,ps=this.pins[id],connected=stock.slots.get(id).connected,enabled=!['MAF','MAP'].includes(id)||id===airMode
  const table=ps.map(({name,h,d,node})=>'<section><b>'+name+' · '+node+'</b><br>'+desk.pin(network.pin[h],connected?'Подключён':'Колодка')+(stock.at(id)?desk.pin(network.pin[d],'Деталь'):'')+desk.pin(network.pin[node],inputs.ecu.includes(node)?'ЭБУ '+(inputs.ecu.indexOf(node)+1):node)+'</section>').join('')
  desk.show('Разъёмы и сигналы','<select id="pinUnit">'+opt(Object.fromEntries(Object.keys(sensors).map(k=>[k,sensors[k][0]])),id)+'</select>'+
    '<button id="plugUnit" '+(ign||!stock.at(id)?'disabled':'')+'>'+(connected?'Отсоединить':'Подключить')+'</button><button id="pinKey">Ключ → '+(ign?'0':'I')+'</button>'+
    (config?'<p>Отказ <select id="badUnit">'+opt(Object.fromEntries(Object.entries(this.modes).filter(([k])=>k!=='short5'||this.layout[id].includes('R'))),this.fault(id))+'</select></p>':'')+
    (enabled?'':'<p>В этой конфигурации установлен '+airMode+'. Смените впуск при ключе в положении 0.</p>')+
    (!stock.at(id)?'<p>Снятая деталь измеряется из лотка, выберите «Детали и ремонт».</p>':'')+'<div id="probeStrip"></div>'+table+'<button id="serviceUnit">Детали и ремонт</button>'+
    (config?'<section>Топливо % <input type="range" id="levelInput" value="'+this.fuel+'"><br>Скорость 0–180 км/ч <input type="range" id="speedInput" max="180" value="'+this.speed+'"></section>':''))
  $('pinKey').onclick=()=>{setKey(ign?0:1);this.menu(id)}
  $('pinUnit').onchange=e=>this.menu(e.target.value)
  $('plugUnit').onclick=()=>{operate('plug',id);this.menu(id)}
  $('serviceUnit').onclick=()=>{desk.close();shop.open(id)}
  if(config){
   $('badUnit').onchange=e=>{this.set(id,e.target.value);draw()}
   $('levelInput').oninput=e=>this.fuel=+e.target.value
   $('speedInput').oninput=e=>this.speed=+e.target.value
  }
  desk.strip()
 }
}
wiring.hooks.push(()=>inputs.reset())
desk.strip=function(){
 const el=$('probeStrip')
 el.innerHTML='<button data-tool="V">VΩ</button><button data-tool="COM">COM</button><button data-tool="ch1">CH1</button><button data-tool="ch2">CH2</button><button data-tool="gnd">GND</button><output id="pinValue"></output><button onclick="measurements.save()">Записать</button><button data-readings onclick="measurements.view()">Журнал</button>'
 probes66.strip(el)
 measurements.refresh()
 el.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{const t=b.dataset.tool;probe=+(t==='COM');kit.select=['V','COM'].includes(t)?'':t;kit.labels();desk.readPins();if(kit.select)lab.open('scopeDev',true)})
}
desk.readPins=function(){
 if(!$('desk')?.open||!$('pinValue'))return
 const active=kit.select||(probe?'COM':'V')
 for(const b of $('probeStrip').querySelectorAll('[data-tool]'))b.classList.toggle('on',b.dataset.tool===active)
 for(const b of $('desk').querySelectorAll('[data-socket]')){
  b.classList.toggle('redTip',+b.dataset.socket===probes66.node(0))
  b.classList.toggle('blackTip',+b.dataset.socket===probes66.node(1))
 }
 const namesAt=key=>names[$(key).selectedIndex]
 $('pinValue').textContent=(mm.freeze?.val||measure66().val||'OFF')+' · '+(mm.freeze?'HOLD · '+mm.freeze.pair:namesAt('pos')+' / '+namesAt('neg'))
}
