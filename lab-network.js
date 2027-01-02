// Состояние динамических элементов отделено от чертежа и от автомобиля.
// Единицы СИ, кроме явно указанных мкФ, мм², °C и об/мин.
const labNetwork=(()=>{
 const {data,pin,pins}=labParts,clip=(x,l,h)=>Math.max(l,Math.min(h,x))
 const ntc=t=>2500*Math.exp(3500*(1/(273.15+clip(t,-70,200))-1/298.15))
 function runtime(){return {time:0,state:{},last:null}}
 function step(board,rt,dt,probe){
  const parts=new Map(board.parts.map(p=>[p.id,p])),keys=board.parts.flatMap(p=>pins(p).map((_,i)=>pin(p,i)))
  const ix=new Map(keys.map((k,i)=>[k,i])),nodes=keys.map((_,i)=>i)
  const t=rt.time+=dt,st=k=>rt.state[k]??={}, state=rt.state
  let out
  // Пересчитываем контакты после срабатывания реле, пробоя и отключения защиты.
  for(let pass=0;pass<10;pass++){
   const edges=[],sources=[],rails={},links={},diodes=[]
   function add(a,b,r,E=0,id,role=''){
    if(!ix.has(a)||!ix.has(b)||a===b||!Number.isFinite(r+E))return
    const edge={a:ix.get(a),b:ix.get(b),r:clip(r,.000001,1e10),E,id,role}
    edges.push(edge);return edge
   }
   function diode(a,b,limit,r,id){
    const d={a,b,limit,r,id,k:id+'_'+a}
    diodes.push(d)
    if(st(d.k).conduct)d.e=add(a,b,r,-limit,id)
   }
   for(const p of board.parts){
    const {id,type:k,nom:q,fault:f}=p,d=data[k],s=st(id),n=i=>pin(p,i),port=(a,b,r,E,role)=>add(n(a),n(b),r,E,id,role)
    const loss=f==='resist'?p.extra??1.8:0,ratio=p.level/100,active=board.power
    if(f==='open')continue
    if(f==='short'){port(0,pins(p).length-1,.003);continue}
    switch(d.kind){
     case 'source':case 'pulse':
      if(active){
       sources.push(n(0))
       port(0,1,(p.r||.000001)+loss,d.kind==='pulse'?((t*q)%1<ratio?5:0):q*(f==='low'?.72:1),'source')
      }
      break
     case 'earth':
      if(rails[k])add(n(0),rails[k],.0002,0,id)
      else rails[k]=n(0)
      break
     case 'junction':for(let i=1;i<pins(p).length;i++)port(0,i,.001+loss);break
     case 'plug':{
      const mate=parts.get(p.mate)
      if(mate?.mate===id&&mate.n===p.n&&mate.id>id&&mate.fault!=='open')
       for(let i=0;i<p.n;i++)add(n(i),pin(mate,i),.002+loss+(mate.fault==='resist'?1.8:0),0,id)
      break
     }
     case 'block':case 'fuse':
      if(f!=='blown')for(let i=0;i<pins(p).length;i+=2)if(!p.tripped?.[i])port(i,i+1,(p.r||.003)+loss,0,'fuse'+i)
      break
     case 'relay':
      if(f!=='coil')port(2,1,q,0,'coil')
      if(k==='rr')port(1,2,680)
      if(k==='rd')diode(n(1),n(2),.65,.04,id)
      for(let i=3;i<d.pins.length;i++)if(f!=='out'+(i-2)&&((f==='weld'||!!s.closed)!==(d.pins[i]==='87a')))port(0,i,((i===4?p.contact2:p.contact)??.004)+loss,0,'contact')
      break
     case 'switch':{
      const on=f==='weld'||(k==='thermo'?p.level>=q:k==='pushNC'?!p.on:p.on)
      if(on)port(0,1,.003+loss)
      if((k==='selector'&&!on)||(k==='key'&&p.start&&on))port(0,2,.003+loss)
      break
     }
     case 'bulb':
      if(k==='dualBulb'){port(0,2,144/5);port(1,2,144/q)}
      else port(0,1,144/q)
      break
     case 'motor':{
      const stall=p.r||q*.4,r=stall+Math.max(0,q-stall)*Math.abs(s.speed||0)
      port(0,1,f==='jam'?(p.r||q*.22):f==='worn'?r+2:r)
      break
     }
     case 'load':port(0,1,q+loss);break
     case 'coil':port(2,3,4700);if(s.closed&&f!=='coil')port(0,1,q,0,'primary');break
     case 'resistor':
      if(k==='pot'){port(0,1,q*ratio);port(1,2,q*(1-ratio))}
      else port(0,1,loss+(k==='ntc'?ntc(p.level)*q/2500:k==='ptc'?q*(1+.004*(p.level-25)):k==='var'?q*ratio:q))
      break
     case 'diode':diode(n(0),n(1),k==='zener'?.65:q,k==='led'?450:.05,id)
      if(k==='zener')diode(n(1),n(0),q,.08,id)
      break
     case 'cap':port(1,0,dt?dt/(q*1e-6):.0001,s.charge||0,'cap');break
     case 'transistor':port(1,2,k==='mos'?1e7:1200)
      if(s.closed)port(0,2,.08)
      break
     case 'sensor':{
      const value=q+(f==='offset'?10:0)
      if(k==='temp')port(0,1,ntc(value))
      else if(k==='level')port(0,1,20+280*clip(1-value/100,0,1))
      else if(k==='ckp'||k==='lambda'){
       const turn=t*value/60%1
       port(1,0,k==='ckp'?560:500,active?(k==='lambda'?.1+.8/(1+Math.exp(50*(value-1))):turn<58/60?Math.sin(turn*120*Math.PI)*value*.004:0):0)
      }else{
       const g=k==='app'?3:2
       port(0,g,5000)
       if(s.supply>1){
        const v=k==='hall'||k==='cmp'?((t*value/(k==='cmp'?120:1))%1<.5?1:0):.1+.8*clip(value/100,0,1)
        port(g,1,80,s.supply*v)
        if(k==='app')port(g,2,80,s.supply*v*.5)
       }
      }
      break
     }
     case 'ecu':
      port(0,2,150);port(1,2,5000);port(2,3,.04);port(10,11,120)
      if(s.closed){
       port(3,4,1,5);port(4,5,2500);port(6,3,10000)
       if(s.command&&f!=='out1')port(7,2,.04)
       if(s.command&&f!=='out2')port(0,8,.04)
       if(t*10%1<q/100)port(9,2,.08)
       const bit=t*2%1<.25?1:0
       port(3,10,15,2.5+bit);port(3,11,15,2.5-bit)
      }
      break
     case 'meter':if(k!=='ohm'&&!p.tripped?.[0])port(0,1,k==='amp'?.01:k==='jumper'?.005:1e7,0,k==='jumper'?'fuse0':'meter')
    }
   }
   for(const w of board.wires){
    if(w.fault==='open')continue
    const r=(w.material==='Al'?.0282:.0175)*w.length/w.area+(w.fault==='resist'?w.extra??2:0)
    links[w.id]=add(w.a,w.b,r,0,w.id)
    if(w.fault==='short')add(w.b,w.to||rails.body||sources[0],.008,0,w.id,'short')
   }
   if(probe?.r)add(probe.a,probe.b,probe.r,0,'probe')
   // Один локальный ноль на связный остров. Измерять разность между
   // независимыми источниками без обратного пути нельзя.
   const parent=nodes.slice(),root=i=>{while(i!==parent[i])i=parent[i];return i}
   for(const e of edges)parent[root(e.a)]=root(e.b)
   const fixed={},refs=new Set()
   for(const a of sources){const i=ix.get(a),j=root(i);if(!refs.has(j)){refs.add(j);fixed[i]=0}}
   const volts=solve(nodes,edges,fixed),V=Object.fromEntries(keys.map((k,i)=>[k,volts[i]]))
   const dv=(a,b)=>V[a]==null||V[b]==null||root(ix.get(a))!==root(ix.get(b))?null:V[a]-V[b]
   function ohms(a,b){
    if(!ix.has(a)||!ix.has(b))return Infinity
    if(a===b)return 0
    if(Math.abs(dv(a,b))>.05)return NaN
    const i=ix.get(a),j=ix.get(b)
    if(root(i)!==root(j))return Infinity
    const test=solve(nodes,edges.map(e=>({...e,E:0})),{[j]:0},{a:i,b:j,amp:.001})
    return test[i]*1000
   }
   function diodeDrop(a,b){
    if(!ix.has(a)||!ix.has(b))return Infinity
    if(Math.abs(dv(a,b))>.05)return NaN
    // Тестовый источник M66, 1 мА. Сохраняем параллельные пути и выводим
    // обратносмещённые переходы из активного набора по знаку тока.
    const paths=edges.filter(e=>!diodes.some(d=>d.e===e)).map(e=>({...e,E:0}))
    const i=ix.get(a),j=ix.get(b)
    let on=diodes.map(d=>({a:ix.get(d.a),b:ix.get(d.b),r:d.r,E:-d.limit}))
    for(let k=0;k<=diodes.length;k++){
     const u=solve(nodes,[...paths,...on],{[j]:0},{a:i,b:j,amp:.001})
     const keep=on.filter(d=>u[d.a]-u[d.b]+d.E>=-1e-10)
     if(keep.length===on.length)return u[i]!=null&&u[i]>=-1e-9&&u[i]<=2?Math.max(0,u[i]):Infinity
     on=keep
    }
    return Infinity
   }
   const result={}
   for(const e of edges){
    e.drop=(volts[e.a]??0)-(volts[e.b]??0)
    e.I=volts[e.a]==null?0:(e.drop+e.E)/e.r
    if(Math.abs(e.I)<1e-8)e.I=0
    const a=result[e.id]??={watts:0,I:0}
    a.watts+=e.I*e.I*e.r
    if(Math.abs(e.I)>Math.abs(a.I))a.I=e.I
   }
   out={V,dv,ohms,diodeDrop,links,result,edges,state,t}
   let change=false
   function set(s,k,v){if((s[k]??false)!==v){s[k]=v;change=true}}
   for(const d of diodes)set(st(d.k),'conduct',d.e?d.e.I>=-1e-7:dv(d.a,d.b)>d.limit)
   for(const p of board.parts){
    const s=st(p.id),v=(a,b)=>dv(pin(p,a),pin(p,b))||0,k=p.type,d=data[k]
    if(d.kind==='relay')set(s,'closed',p.fault!=='coil'&&p.fault!=='open'&&Math.abs(v(2,1))>(s.closed?4.5:8))
    if(k==='coil')set(s,'closed',v(2,3)>2)
    if(d.kind==='transistor')set(s,'closed',(k==='pnp'?-1:1)*v(1,2)>(k==='mos'?2.5:.6))
    if(d.kind==='sensor'&&pins(p).length>=3){
     const supply=clip(v(0,pins(p).length-1),0,6)
     if(Math.abs(supply-(s.supply||0))>.001)set(s,'supply',supply)
    }
    if(d.kind==='ecu'){
     set(s,'closed',v(0,2)>8&&v(1,2)>8)
     set(s,'command',k==='cool'?v(5,3)<1.2:v(6,3)>2.5||v(5,3)>2.5)
    }
   }
   if(change)continue
   for(const e of edges.filter(e=>e.role.startsWith('fuse'))){
    const p=parts.get(e.id),i=e.role.slice(4),s=st(e.id)
    const heat=(s[e.role]||0)+dt*((e.I/(p.nom||10))**2-1)
    if(heat>.12){(p.tripped??={})[i]=true;change=true}
   }
   if(!change)break
  }
  for(const e of out.edges)if(e.role.startsWith('fuse')){
   const s=st(e.id);s[e.role]=Math.max(0,(s[e.role]||0)+dt*((e.I/(parts.get(e.id).nom||10))**2-1))
  }
  for(const item of [...board.parts,...board.wires]){
   const s=st(item.id),a=out.result[item.id]||{I:0,watts:0}
   s.heat=clip((s.heat||0)+dt*(a.watts*.8-(s.heat||0)*.14),0,500)
   if(!item.type)continue
   const k=item.type,d=data[k],v=out.dv(pin(item,0),pin(item,1))
   if(k==='cap'&&dt)s.charge=v||0
   if(d.kind==='motor'){
    const target=item.fault==='jam'||item.fault==='open'?0:clip(v/12,-1,1)*(item.fault==='worn'?.6:1)
    s.speed=(s.speed||0)+(target-(s.speed||0))*(1-Math.exp(-dt*6))
    s.angle=((s.angle||0)+dt*950*s.speed)%360
   }
   if(k==='hz'&&v!=null){
    if(v>1&&!s.high){s.hz=s.edge==null?null:1/(t-s.edge||Infinity);s.edge=t}
    s.high=v>1
    if(t-s.edge>2)s.hz=0
   }
  }
  rt.last=out;return out
 }
 return {runtime,step}
})()
