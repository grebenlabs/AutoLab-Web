// Локальная история класса. Ограничение настроек от случайного изменения,
// без серверной аутентификации. Данные страницы может удалить её владелец.
const attempts={
 rows:[],variant:false,showSolution:false,teacherSeed:null,code:'',warning:'',
 load(){
  try{
   const state=JSON.parse(localStorage.getItem('autolab.attempts.1')||'{}')
   this.rows=Array.isArray(state.rows)?state.rows:[]
   this.code=state.code||'';this.showSolution=!!state.showSolution
  }catch{this.warning='Журнал доступен только до закрытия страницы.'}
 },
 save(){
  try{localStorage.setItem('autolab.attempts.1',JSON.stringify({rows:this.rows,code:this.code,showSolution:this.showSolution}))}
  catch{this.warning='Нет места в браузере. Сохраните наряд в файл.'}
 },
 // Объект не содержит ссылок на изменяемые элементы машины.
 report(o,passed){
  const end=Date.now(),frozen=JSON.parse(JSON.stringify({
   serial:o.serial,previous:o.previous,mode:o.mode,strict:o.strictExam,passed,
   started:o.date.getTime(),end,duration:end-o.date.getTime(),seed:o.seed,
   complaint:o.list.map(z=>z.title),solution:o.list.map(z=>z.cause),
   answers:o.answers,notes:o.notes,diagnosed:o.diagnosed(),cost:o.cost,score:o.score,
   penalties:o.penalties,tries:o.tries,bill:o.bill,summary:o.summary(),
   installed:[...stock.slots].map(([seat,s])=>[seat,s.part?.uid]),
   measurements:measurements.rows,observations:o.observations,control:o.control
  }))
  return frozen
 },
 archive(o,passed){
  if(!o.list?.length||o.final||this.saved===o.serial)return
  const row=this.report(o,passed)
  this.rows.unshift(row);this.rows.length=Math.min(60,this.rows.length)
  this.saved=o.serial;this.save()
  if(passed)o.final=row
 },
 esc(x){return String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')},
 view(r,menu=''){
  const esc=x=>this.esc(x),show=r.passed&&(!r.strict||this.showSolution)
  desk.show('Заказ-наряд · '+r.serial,menu+'<section><b>'+(r.passed?'Завершён':'Попытка прервана')+'</b> · '+
   new Date(r.end).toLocaleString('ru')+' · '+Math.floor(r.duration/1000)+' с<br>'+r.complaint.map(esc).join('<br>')+
   (r.strict&&!r.passed?'':'<br>Seed · '+esc(r.seed))+'</section>'+
   r.answers.map((row,i)=>'<section>Диагноз '+(i+1)+'<br>'+workForm.fields.map(([k,label])=>label+' · '+esc(row[k])).join('<br>')+'</section>').join('')+
   '<section>Контроль · '+esc(r.control?.info)+'<br>'+esc(r.notes.comment)+'</section>'+
   '<div id="jobStatus"><output>'+(r.passed?'Ремонт принят':'Не сдано')+' · '+Number(r.score)+'%</output>'+
   // Восстанавливаем только текст из снимка, без вставки HTML из хранилища.
   esc(r.summary.replace(/<\/div>/g,'\n').replace(/<[^>]*>/g,'')).replaceAll('\n','<br>')+'</div>'+
   (show?'<details><summary>Решение</summary>'+r.solution.map(esc).join('<br>')+'</details>':'')+
   '<button id="jobFile">Сохранить наряд</button><button onclick="attempts.history()">История</button>'+
   (r===order.final?'<button onclick="order.restart()">Повторить · новая попытка</button>':'<button onclick="order.menu()">К текущему заказу</button>'))
  $('jobFile').onclick=()=>{
   const data={...r}
   if(!show){delete data.solution;delete data.observations;delete data.measurements;delete data.control}
   if(r.strict&&!r.passed)delete data.seed
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
   a.download=r.serial+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
 },
 history(){
  desk.show('История попыток','<button onclick="order.menu()">К наряду</button>'+this.warning+
   (this.rows.map((r,i)=>'<section><button onclick="attempts.view(attempts.rows['+i+'])">'+this.esc(r.serial)+'</button> · '+
    new Date(r.end).toLocaleString('ru')+' · '+(r.passed?Number(r.score)+'%':'Прервана')+'</section>').join('')||'<p>Нет закрытых попыток.</p>'))
 },
 settings(){
  desk.show('Преподаватель','<p>Строгий экзамен. Настройки действуют в этом браузере. Владелец устройства может очистить локальные данные.</p>'+
   '<label>'+(this.code?'Код преподавателя':'Задайте локальный код')+'<input type="password" id="teacherCode" autocomplete="off"></label>'+
   '<label>Seed следующей попытки <input type="number" id="teacherSeed" min="0" max="4294967295" placeholder="Случайный"></label>'+
   '<label><input id="solution" type="checkbox" '+(this.showSolution?'checked':'')+'> Решение после сдачи</label>'+
   '<button id="teacherSave">Применить</button><button onclick="order.menu()">Отмена</button><output id="teacherMsg"></output>')
  $('teacherSave').onclick=()=>{
   const c=$('teacherCode').value,v=$('teacherSeed')
   if(c.length<4||this.code&&c!==this.code){$('teacherMsg').textContent='Проверьте код, минимум 4 символа.';return}
   if(!v.reportValidity())return
   this.code=c;this.teacherSeed=v.value===''?null:v.valueAsNumber;this.showSolution=$('solution').checked
   this.save();order.menu()
  }
 }
}
attempts.load()
