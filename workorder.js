// В наряде нет поля с «правильным id». Ответы собираются независимо
// из всего справочника. Каждая строка сопоставляется максимум с одной причиной.
const workForm={
 fields:[
  ['group','Обнаруженная неисправность · система'],['component','Компонент или участок'],
  ['defect','Характер дефекта'],['method','Метод диагностики'],['work','Выполненные работы'],
  ['result','Результат проверки']
 ],
 label(component){
  const names={
   ALT:'Генератор',BAT:'Аккумулятор',starter:'Стартер',filter:'Топливный фильтр',
   vacuum:'Впуск',cat:'Катализатор',phase:'Привод ГРМ',
   w_pm:'Масса насоса',w_p87:'Питание насоса',w_85:'Управление K2',w_f87:'Питание вентилятора',
   w_g2:'Масса ЭБУ',w_b11:'Провод питания F11'
  }
  if(names[component])return names[component]
  if(component.startsWith('X.'))return component+' · '+sensors[component.slice(2).split('/')[0]][0]
  if(component.startsWith('CAN'))return 'Блок '+component.slice(3)
  const name=parts[component]?.title||stock.slots.get(component)?.name
  return component+(name?' · '+name:'')
 },
 choices(key){
  if(key==='result')return ['Не подтверждено','Исправно','Дефект остался']
  return [...new Set(lessons.catalog.flatMap(x=>key==='method'?x.methods:x[key]))]
   .sort((a,b)=>a.localeCompare(b,'ru',{numeric:true}))
 },
 html(){
  return order.answers.map((row,i)=>`<fieldset class="jobRow"><legend>Диагноз ${i+1}</legend>
   ${this.fields.map(([k,label])=>`<label>${label}
     <select data-row="${i}" data-answer="${k}"><option value="">Выберите…</option>
     ${this.choices(k).map(v=>`<option value="${v}" ${row[k]===v?'selected':''}>${k==='component'?this.label(v):v}</option>`).join('')}</select>
   </label>`).join('')}</fieldset>`).join('')
 },
 bind(){
  for(const el of document.querySelectorAll('[data-answer]'))el.onchange=()=>{
   order.answers[+el.dataset.row][el.dataset.answer]=el.value
   order.result='';order.accepted=false
   $('jobStatus').replaceChildren()
  }
 },
 // Показание HOLD учитывается для исходной пары и момента захвата.
 meter(z,uid){
  return measurements.rows.some(r=>r.validForDiagnosis&&r.observed?.includes(z.id)&&
   (!r.bench||uid&&r.bench.startsWith(uid+' · ')))
 },
 evidence(z,i,method){
  const uid=order.initial[i],p=stock.items.get(uid)
  if(!method||!z.methods?.includes(method))return false
  if(method==='Мультиметр M66')return this.meter(z,uid)
  if(method==='Диагностическая перестановка')
   return p?.history.some(h=>h.action==='Установка'&&h.seat!==z.seat)
  if(method==='Осмотр вставки')return order.inspected.has(uid)
  if(method==='Осмотр проводки')return order.inspected.has(z.id)
  return order.observations.some(event=>event.method===method&&event.observed.includes(z.id))
 },
 // Для сопоставления важны и узел, и вид отказа. Порядок ввода произволен.
 matches(z,i){
  return order.answers.some(row=>row.group===z.group&&row.component===z.component&&
    row.defect===z.defect&&this.evidence(z,i,row.method))
 },
 complete(){
  return order.list.every((z,i)=>this.matches(z,i)&&order.fixed(i)&&
   order.answers.some(row=>row.component===z.component&&row.work===z.work&&row.result==='Исправно'))
 }
}
