// Выносим конкретную ветвь из GL-16. Заводские выводы и номера плеч берём
// из монтажного блока. Команду ЭБУ на стенде даёт независимый ключ.
const labTransfer=(()=>{
 const P=labParts,E=labExamples
 const circuits={
  F1:['ECU','load','w_pwr'],F2:['IGN','load'],F3:['INJ1','inj','w_i1p'],
  F4:['COIL1','coil','w_c1p'],F5:['PUMP','pump','w_p87','w_pm'],F6:['HTR','heater','w_o2h'],
  F7:['','node'],F8:['FAN','fan','w_f87','w_fm'],F9:['OBD','load','OBD.plus','OBD.mass'],
  F10:['DASH','load'],F11:['SOL','valve'],F12:['EVAP','valve'],F13:['HORN','horn'],
  F14:['HEAT','heater'],F15:['SOCKET','load'],F16:['WIPER','motor'],F17:['LEFT','bulb55'],F18:['RIGHT','bulb55']
 }
 function identify(key){
  if(key==='K1')return 'F4'
  if(/^C[1-4]$/.test(key))return 'F4'
  if(/^I[1-4]$/.test(key))return 'F3'
  if(circuits[key])return key
  return Object.keys(circuits).find(id=>circuits[id][0]===key||parts[id].via===key)
 }
 function spec(key){
  const f=identify(key)
  if(!f)return
  const via=parts[f].via,k=via.startsWith('K')?via:'',main=k==='K1',second=main&&!['F3','F4'].includes(f)
  let [id,type,plus,minus]=circuits[f]
  if(/^[IC][1-4]$/.test(key)){
   id=(key[0]==='C'?'COIL':'INJ')+key[1]
   plus='w_'+key.toLowerCase()+'p'
  }
  const coil=type==='coil',cyl=+id.slice(-1),inj=type==='inj'
  if(coil)minus='w_c'+cyl+'g'
  if(inj)minus='w_i'+cyl
  const branch=k==='K2'?'w_p30':k==='K3'?'w_f30':k+'.30'
  const hot=k==='K2'?'w_86':k==='K3'?'w_386':k+'.86',cold=k==='K2'?'w_85':k==='K3'?'w_385':''
  const route=['BAT','w_bat',via==='15'?'KEY':'','w_b'+f.slice(1),f,k,second?'K1b':'',k?branch:'',plus,id,key,minus,coil?'C'+cyl:inj?'I'+cyl:'',f==='F5'?'w_g1a':'','w_g1b'].filter(Boolean)
  return {f,k,main,second,id,plus,minus,via,type,cyl,coil,inj,branch,hot,cold,route}
 }
 function build(key,bad){
  const s=spec(key)
  if(!s)return
  const {f,k,main,second,id,plus,minus,via,type,cyl,coil,inj,branch,hot,cold}=s
  const edges=electrical().edges,b=E.blank(key+' · '+parts[f].title+' · GL-16')
  b.power=true
  function part(t,x,y,opt={}){
   const p=P.make(t,'p'+(b.parts.length+1),x,y,opt)
   b.parts.push(p);return p
  }
  const pin=P.pin
  const colors={rd:0,sw:1,br:2,ws:3,bl:4,gn:6,ge:7,or:8,vi:9,gr:10}
  function line(a,z,color=0,key='',via=[]){
   const e=edges[key],m=e?.wire,w=E.wire('w'+(b.wires.length+1),a,z,color,via)
   if(m){
    w.area=m.area;w.length=m.length;w.label=key
    w.color=P.palette[colors[m.color]??color]
    w.stripe=P.palette[colors[m.stripe]]||''
    const loss=e.r-.0175*w.length/w.area
    if(bad&&!e.on)w.fault='open'
    else if(bad&&loss>1e-6){w.fault='resist';w.extra=loss}
    if(bad&&m.state==='Шунт')w.fault='short'
   }else if(e){
    w.length=e.r*w.area/.0175;w.label=key
   }else w.length=.12
   b.wires.push(w)
   return w
  }
  function fuse(f,x,y){
   return part('fuse',x,y,{nom:parts[f].amp,label:f,fault:bad&&!edges[f].on?'blown':'',r:edges[f].r})
  }
  const bat=part('bat12',0,125,{turn:3,nom:bad?edges.BAT.E:12.6,r:bad?edges.BAT.r:.018})
  const pos=pin(bat,1),neg=pin(bat,0)
  const prot=fuse(f,main?575:216,-92)
  const relay=k&&part(main?'dual':'no',main?235:475,-64,{label:k,nom:edges[k+'.coil'].r})
  const ctl=(k||via==='15')&&part('sw',k?475:474,k?240:-92,{label:k?'Команда '+k:'Зажигание',on:true})
  const load=part(type,1020,65,{turn:coil?0:1,label:id||'Резерв'})
  const ground=(a,x,wire='')=>line(a,neg,2,wire,[[x,420],[0,420]])
  let entry=pin(prot,0),supply=pin(prot,1)
  if(k){
   const r=i=>pin(relay,i),p=stock.at(k)
   relay.contact=bad?edges[k].r:.006
   if(bad){
    if(!p||p.faults.has('both'))relay.fault='open'
    else if(!edges[k+'.coil'].on)relay.fault='coil'
    else if(p.faults.has('weld'))relay.fault='weld'
    else if(p.faults.has('open87'))relay.fault='out1'
    else if(p.faults.has('open87b'))relay.fault='out2'
    if(main)relay.contact2=edges.K1b.r
   }
   if(main){
    line(r(second?4:3),entry,0,'w_b'+f.slice(1),[[412,second?-64:-92],[412,-92]])
    entry=r(0)
   }else{
    line(supply,r(0),0,branch)
    supply=r(3)
   }
   const ignition=fuse('F2',218,103)
   line(pos,pin(ignition,0),0,'w_b2',[[102,47],[102,103]])
   line(pin(ignition,1),r(2),7,hot,[[main?358:622,103],[main?358:622,-34]])
   line(r(1),pin(ctl,0),4,cold,[[main?119:351,-34],[main?119:351,240]])
   ground(pin(ctl,1),656).via=[[656,240],[656,420],[0,420]]
  }else if(ctl){
   line(supply,pin(ctl,0));supply=pin(ctl,1)
  }
  const feed=line(pos,entry,0,main?branch:'w_b'+f.slice(1),[[0,-92]])
  if(bad&&!edges.w_bat.on)feed.fault='open'
  if(!id){line(supply,pin(load,0));return b}
  const actual=edges[id],slot=stock.slots.get(id)
  const normal=slot?.ohms||actual?.r||load.nom
  load.nom=type==='bulb55'?144/normal:coil?normal+2.2:normal
  // 0,31 Ом у FAN — сопротивление остановленного ротора. В работе
  // противо-ЭДС прибавляет до 1 Ом при 2000 об/мин, как в power.js.
  if(type==='fan'){load.r=normal;load.nom=normal+1}
  if(bad){
   const component=stock.at(id)
   if(slot&&(!component||slot.plug&&!slot.connected||!stock.good(id)))load.fault='open'
   if(component?.jam)load.fault='jam'
   if(component?.worn)load.fault='worn'
   if((type==='pump'||type==='fan')&&!actual.on)load.fault='open'
  }
  if(type==='fan'||type==='pump'){
   const a=part('plug',768,20,{n:2,label:type==='pump'?'X1':'X FAN'})
   const z=part('mate',768,210,{n:2,mate:a.id,label:'Колодка'})
   a.mate=z.id
   if(bad&&!slot.connected){a.mate='';z.mate='';if(slot.part&&stock.good(id))load.fault=''}
   line(supply,pin(a,0),0,plus,[[641,-92],[641,20]])
   line(pin(z,0),pin(load,0),0,'',[[664,210],[664,-187],[1020,-187]])
   line(pin(load,1),pin(z,1),2,'',[[1020,210]])
   ground(pin(a,1),887,minus).via=[[887,20],[887,420],[0,420]]
  }else{
   line(supply,pin(load,0),0,plus,[[coil?852:1020,-92]])
   ground(pin(load,1),coil?932:1020,minus)
   if(coil){
    const pulse=part('pulse',1300,65)
    line(pin(pulse,1),pin(load,2),7,'w_c'+cyl,[[1420,65],[1420,-94],[1147,-94],[1147,48]]).signal=true
    line(pin(load,3),pin(pulse,0),2,'w_c'+cyl+'s')
    ground(pin(pulse,0),1222)
   }
  }
  if(bad&&!edges.w_g1b.on)bat.fault='open'
  return b
 }
 return {spec,build}
})()
