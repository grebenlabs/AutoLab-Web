// Память ЭБУ сохраняется при выключении зажигания. Время берём из расчёта.
const diag={
 reset(){
  this.last=null;this.cable=true;this.clear();this.logs=[];this.selected=new Set([0,2,3,7,8]);this.bias=0;this.learned=false
 },
 clear(){this.watch=new Map()},
 check(k,x,txt,codes){
  g1.monitor('01',k,x,txt)
  const w=g1.memo['01'].get(k)
  if(!w){codes.delete(k);return}
  this.watch.set(k,w)
  if(x||w.confirmed)codes.set(k,txt+(x?w.confirmed?' · активная':' · ожидающая':' · сохранённая'))
  else codes.delete(k)
 },
 learn(){
  const s=electrical()
  if(engine||!s.next.pair||s.param.TPS==null||s.param.TPS>10)return
  this.bias=4-s.param.TPS;this.learned=true
 },
 log(rows){
  if(this.last===network.time)return
  this.last=network.time;this.logs.push(rows.map(r=>parseFloat(r[1])))
  if(this.logs.length>72)this.logs.shift()
 },
 graph(rows,btn){
  return rows.map(([n,v],i)=>{
   const on=this.selected.has(i),a=this.logs.map(r=>r[i]).filter(Number.isFinite)
   let graph=''
   if(on&&a.length>1){
    const lo=Math.min(...a),d=Math.max(.001,Math.max(...a)-lo)
    graph=`<svg width="100%" height="35" viewBox="0 0 310 35" preserveAspectRatio="none"><polyline fill="none" stroke="#19a5a1" stroke-width="2" points="${a.map((x,j)=>[j*310/(a.length-1),32-28*(x-lo)/d].join(',')).join(' ')}"/></svg>`
   }
   return '<div>'+btn('row'+i,(on?'✓ ':'+ ')+n)+(on?' '+v+graph:'')+'</div>'
  }).join('')
 }
}
diag.reset()
wiring.hooks.push(()=>diag.reset())
