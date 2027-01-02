// Дополнительное поле GL-16. Точки подключены непосредственно к матрице.
// Повторные изображения одной детали выбирают один и тот же экземпляр.
const distribution={
 routes:{
  PUMP:['BAT','w_bat','w_b5','F5','w_p30','K2','w_p87','PUMP','w_pm','w_g1a','w_g1b'],
  K2:['BAT','w_bat','KEY','w_b2','F2','w_86','K2.coil','w_85','ECM.ECP','K2.85','ECM.EGND','w_g2','w_g1b'],
  FAN:['BAT','w_bat','w_b8','F8','w_f30','K3','w_f87','FAN','w_fm','w_g1b'],
  K3:['BAT','w_bat','KEY','w_b2','F2','w_386','K3.coil','w_385','ECM.ECF','K3.85','ECM.EGND','w_g2','w_g1b']
 },
 trace(id){
  if(strict())id=''
  this.traced=id
  const root=$('winRoot'),path=this.routes[id]||(id&&typeof labTransfer!=='undefined'?labTransfer.spec(id)?.route:null)
  const set=new Set(path),pins=new Set()
  if(path)for(const item of path){
   const edge=electrical().edges[item]
   if(edge){pins.add(edge.a);pins.add(edge.b)}
   if(item.includes('.'))set.add(item.split('.')[0])
  }
  for(const g of root.querySelectorAll('[data-part],[data-wire],[data-node],[data-dist]')){
   const hit=pins.has(+g.dataset.mapPin)||set.has(g.dataset.wire||g.dataset.part||g.dataset.dist)
   g.style.opacity=!path||hit?'1':'.13'
  }
  $('mapStop').hidden=!path
 },
 choose(id){
  const route=typeof labTransfer!=='undefined'&&labTransfer.spec(id),key=route?id:''
  const seat=({BAT:'BATP'})[id]||id.replace(/^C(\d)$/,'COIL$1').replace(/^I(\d)$/,'INJ$1').replace(/^P(\d)$/,'SPARK$1')
  if(!stock.slots.has(seat))return
  const part=stock.slots.get(seat)
  const desc=parts[seat]?.title||part.name
  const relay=route?.k
  const control=relay==='K2'||relay==='K3'?relay:relay+'.command'
  if(relay&&!this.routes[control])this.routes[control]=['BAT','w_bat','KEY','w_b2','F2',relay+'.86',relay+'.coil',relay+'.85','w_g2','w_g1b']
  const trace=key&&!strict()?'<button id="traceLoad">Проследить цепь</button> '+(relay?'<button id="traceCoil">Управление '+relay+'</button>':''):''
  desk.show(seat+' · '+desc,'<p>'+part.pins.join(' · ')+'</p>'+trace+'<p><button id="mapLocate">На автомобиле</button> <button id="mapSheet">Подробный лист</button></p><div id="mapCopy"></div>')
  $('mapLocate').onclick=()=>{
   desk.close();lab.full(false)
   if(parts[seat]){inlineBox();selectPart(seat)}
   else if(seat==='PUMP')focusPump()
   else if(seat==='FAN')focusCooling()
   else shop.open(seat)
  }
  $('mapSheet').onclick=()=>{desk.close();lab.full(false);loom.fromSeat(seat)}
  if(trace){
   $('traceLoad').onclick=()=>{desk.close();this.trace(['K2','K3'].includes(key)?route.id:key)}
   if(relay)$('traceCoil').onclick=()=>{desk.close();this.trace(control)}
   window.benchLab?.offer(key,$('mapCopy'))
  }
 },
 mount(root,el,txt){
  this.cells=[]
  const ink='#32485c',blue='#0e689a',red='#bc482b'
  const rect=(g,x,y,w,h,fill,stroke='#ccd8e1')=>el('rect',{x,y,width:w,height:h,rx:9,fill,stroke,'stroke-width':1.4},g)
  const line=(g,d,c)=>el('path',{d,stroke:c,'stroke-width':2.8,fill:'none'},g)
  const pin=(g,x,y,n,label)=>{
   const node=el('g',{'data-node':'D'+n,'data-map-pin':n,style:'cursor:crosshair'},g)
   el('circle',{cx:x,cy:y,r:13,class:'hitPin',fill:'transparent'},node)
   const pad=el('circle',{cx:x,cy:y,r:5,stroke:ink,'stroke-width':2,fill:'#fff'},node)
   txt(x,y-10,label,11,ink,node);el('title',{},node).textContent=names[n]
   return {n,node,pad}
  }
  const layer=el('g',{id:'distribution'},root)
  rect(layer,1402,0,882,1000,'#eaf0f5')
  txt(1843,33,'GL-16    /    РАСПРЕДЕЛЕНИЕ ПИТАНИЯ',17,ink,layer)
  for(const [j,id] of ids.entries()){
   const relay=!!relayPins[id],i=relay?j-18:j
   const x=1426+i%3*282,y=relay?56+Math.floor(i/3)*163:402+Math.floor(i/3)*98
   const group=el('g',{'data-dist':id,transform:'translate('+x+' '+y+')',style:'cursor:pointer'},layer)
   const title=parts[id].title
   rect(group,0,0,269,relay?150:88,'#fff')
   txt(12,21,partLabel(id)+'   /   '+title,12,ink,group,'start').style.fontWeight=700
   const cell={id,group,pins:[],blades:[]}
   this.cells.push(cell)
   if(relay){
    const [a,b,c,d,e]=relayPins[id]
    const main=id==='K1'
    const feed=['30','F5','F8','F11','F13','F14'][i]
    const out=['F3 / F4','Насос','Вентилятор','Втягив.','Сигнал','Стекло'][i]
    txt(12,60,feed,12,red,group,'start');txt(187,60,out,11,ink,group,'start')
    line(group,'M37 56H66M166 56H182',red)
    line(group,'M66 116H166',blue);rect(group,96,106,38,20,'#fff',blue)
    txt(12,120,'F2',11,ink,group,'start');txt(187,120,i<3?'ЭБУ':'Ключ',11,ink,group,'start')
    line(group,'M34 116H66M166 116H182',blue)
    for(const [n,u,v,l] of [[a,66,56,30],[d,166,56,87],[c,66,116,86],[b,166,116,85]])cell.pins.push(pin(group,u,v,n,l))
    cell.blades.push([line(group,'',red),id,'M66 56L166 56','M66 56L148 37'])
    if(main){
     cell.pins.push(pin(group,166,88,e,'87b'))
     line(group,'M66 56V88M166 88H182',red)
     cell.blades.push([line(group,'',red),'K1b','M66 88H166','M66 88L148 73'])
     txt(187,92,'F6 / 7 / 12',11,ink,group,'start')
    }
   }else{
    const [a,b]=fusePins[id],via=parts[id].via
    const src=via==='K1'?([3,4].includes(i+1)?'K1.87':'K1.87b'):via==='15'?'15':'30'
    txt(9,62,src,11,red,group,'start')
    txt(195,62,/^K[2-6]$/.test(via)?via+'.30':id==='F7'?'Резерв':'Нагрузка',11,ink,group,'start')
    line(group,'M54 58H90M159 58H188',red)
    rect(group,91,47,68,22,'#fff','#869caf')
    cell.pins.push(pin(group,74,58,a,'1'),pin(group,174,58,b,'2'))
    cell.blades.push([line(group,'','#22759a'),id,'M91 58H159','M91 58H113M137 58H159'])
   }
  }
  $('mapStop').onclick=()=>this.trace('')
 },
 refresh({edges,V}){
  if(strict()&&this.traced)this.trace('')
  for(const {id,pins,blades,group} of this.cells){
   group.dataset.present=installed(id)?'1':'0'
   group.firstChild.setAttribute('fill',installed(id)?'#fff':'#d7e0e7')
   for(const [path,key,on,off] of blades){
    path.setAttribute('d',(strict()?installed(id):edges[key].on)?on:off)
   }
   for(const {node,n,pad} of pins){
    const blocked=blockedPin(n)
    node.dataset.reference=blocked?'1':'0'
    pad.setAttribute('stroke-dasharray',blocked?'2 2':'none')
    pad.setAttribute('stroke',strict()?'#758599':V[n]==null?'#8191a0':V[n]>.5?'#df6817':'#3583bc')
    pad.setAttribute('fill',probes66.node(0)===n?'#ed5353':probes66.node(1)===n?'#111':'white')
   }
  }
 }
}
