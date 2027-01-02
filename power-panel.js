// Лаборатория доступна только в песочнице. Редактируем параметры
// реального графа автомобиля, не создавая отдельную модель для панели.
;(()=>{
 const panel=document.createElement('dialog')
 panel.id='powerLab'
 panel.innerHTML=`
 <form method="dialog"><button aria-label="Закрыть">×</button><strong>Бортовая сеть</strong> · AutoLab 0.9.8</form>
 <div class="netRead" id="netRead"></div>
 <section>
 <h3>АКБ и генератор</h3>
 <div class="netFields">
 <label>Заряд, %<input id="netSoc" type="number" min="0" max="100" step="0.01"></label>
 <label>Ёмкость, А·ч<input id="netCapacity" type="number" min="5" max="150"></label>
 <label>R АКБ, мОм<input id="netR" type="number" min="1" max="300"></label>
 <label>SOH, %<input id="netSoh" type="number" min="10" max="100"></label>
 <label>АКБ, °C<input id="netTemp" type="number" min="-40" max="70" step="any"></label>
 <label>Утечка при 12,6 В, мА<input id="netLeak" type="number" min="0" max="5000"></label>
 <label>Время модели<select id="netScale"><option>1</option><option>5</option><option>30</option></select></label>
 </div><div class="netRow">
 <label><input id="netBad" type="checkbox"> Дефект АКБ</label>
 <label><input id="netAlt" type="checkbox"> Отказ генератора</label>
 <button id="netApply">Применить</button></div>
 <p>Ток АКБ со знаком минус означает зарядку. Настройки заряда применяются при изменении поля. Ускорение влияет на разряд и нагрев вставок.</p>
 </section>
 <section><h3>Участок цепи</h3>
 <select id="netEdge" aria-label="Участок цепи"></select>
 <div class="netRead" id="edgeRead"></div>
 <div class="netRow">
 <select id="netFault" aria-label="Изменение участка"><option value="normal">Восстановить</option><option value="open">Обрыв</option><option value="r">Добавить R</option><option value="short">КЗ на массу</option><option value="leak">Утечка на массу</option></select>
 <label>Ом <input id="netOhm" type="number" min=".001" max="100000" value="0.5" step="any"></label>
 <button id="netSet">Изменить</button></div>
 <p>Утечка или КЗ соединяет второй вывод выбранного участка с G2. Для плюса насоса выберите K2 87 → X1/1. Изменения жгута сохраняются при замене детали.</p>
 <div id="netList"></div></section>
 <section><h3>Реле и потребители</h3>
 <div class="netRow"><select id="netRelay" aria-label="Реле"></select>
 <select id="netType" aria-label="Состояние реле">
 <option value="">Исправно</option><option value="1">Обрыв обмотки</option><option value="2">Подгоревшие контакты</option>
 <option value="wear">Повышенное R контактов</option><option value="weld">Залипание</option>
 <option data-dual value="open87">Обрыв 87</option><option data-dual value="open87b">Обрыв 87b</option>
 <option data-dual value="both">Обрыв обоих выходов</option><option data-dual value="wear87">Потери 87</option><option data-dual value="wear87b">Потери 87b</option></select>
 <button id="netSetRelay">Задать</button></div>
 <p id="netCoil"></p><div id="netLoads" class="netRow"></div>
 <p>Для отключения питания или управления выберите в списке участков провод 86 или 85 нужного реле.</p></section>
 <div class="netRow" id="netKeys"><button data-key="0">Ключ 0</button><button data-key="1">Зажигание</button><button data-key="2">Пуск</button>
 <span id="netMessage" role="status"></span></div>`
 document.body.append(panel)
 const style=document.createElement('style')
 style.textContent=`
 #powerLab{box-sizing:border-box;width:min(640px,96vw);max-height:92dvh;margin:auto;padding:0 14px;color:#ebf4ff;background:#131d2a;border:1px solid #52647a;border-radius:15px;overflow:auto;overscroll-behavior:contain;font:14px system-ui;touch-action:pan-y}
 #powerLab::backdrop{background:#040810ad}
 #powerLab form,#netKeys{position:sticky;top:0;z-index:2;background:#131d2a;padding:14px 0;line-height:32px}
 #powerLab form button{float:right;font-size:22px;padding:2px 10px}
 #powerLab strong{font-size:19px}
 #powerLab section{display:block;position:static;background:#1c2a3b;margin-top:10px;padding:12px;border-radius:10px}
 #powerLab h3{margin:0 0 9px;font-size:15px}
 #powerLab p{margin:8px 0;color:#b1c2d7;font-size:13px}
 #powerLab .netRead{color:#72efd6;font:600 14px/1.6 monospace;padding:6px 0;overflow-wrap:anywhere}
 #powerLab .netRow{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
 #powerLab .netFields{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(108px,1fr));margin-bottom:10px}
 #powerLab :is(input,select,button){position:static;max-width:100%;min-width:0;border-radius:6px;background:#2a3e54;border:1px solid #58718b;color:white;padding:6px;font:inherit}
 #powerLab label{display:block;color:#c6d8e9;font-size:13px}
 #powerLab .netFields :is(input,select),#netEdge{width:100%}
 #powerLab input[type=number]{width:90px;font-size:16px}
 #powerLab button:hover,#powerLab button.on,#powerLab #netApply,#powerLab #netSet,#powerLab #netSetRelay{color:#1b2734;background:#ffc064}
 #powerLab #netKeys{top:auto;bottom:0}#netList,#netMessage{color:#ffbf77;font-size:12px;overflow-wrap:anywhere}
 `
 document.head.append(style)
 const edge=()=>electrical().edges[$('netEdge').value]
 const fmt=x=>x==null?'—':x.toFixed(3)
 const output=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s}
 function sync(){
  draw();window.refreshPower()
 }
 const relay=()=>$('netRelay').value
 const selectRelay=()=>{
  for(const opt of panel.querySelectorAll('[data-dual]'))opt.hidden=opt.disabled=relay()!=='K1'
  const p=stock.at(relay())
  $('netSetRelay').disabled=!p
  $('netType').value=String(p?.faults.values().next().value??'')
 }
 for(const id in relayPins)$('netRelay').add(new Option(id,id))
 $('netRelay').onchange=selectRelay
 $('netSetRelay').onclick=()=>{
  const p=stock.at(relay()),v=$('netType').value
  if(!p)return
  p.faults.clear()
  if(v)p.faults.add(Number(v)||v)
  sync()
 }
 for(const [id,label] of Object.entries({K3:'Вентилятор',K5:'Сигнал',K6:'Обогрев',F15:'Розетка',F16:'Дворники'})){
  const el=document.createElement('button')
  el.textContent=label;el.dataset.load=id
  el.onclick=()=>{if(commands.has(id))commands.delete(id);else commands.add(id);sync()}
  $('netLoads').append(el)
 }
 for(const el of panel.querySelectorAll('[data-key]'))el.onclick=()=>{setKey(+el.dataset.key);window.refreshPower()}
 $('netApply').onclick=()=>{
  const b=network.battery
  for(const id of ['netSoc','netCapacity','netR','netSoh','netTemp','netLeak']){
   const el=$(id)
   if(!el.value||!el.reportValidity()){el.focus();return}
  }
  if($('netSoc').dataset.changed){b.soc=+$('netSoc').value/100;b.polar=0;delete $('netSoc').dataset.changed}
  b.soh=+$('netSoh').value/100;b.temp=+$('netTemp').value;b.parasitic=+$('netLeak').value/1000
  b.capacity=+$('netCapacity').value;b.r=+$('netR').value/1000
  b.bad=$('netBad').checked;network.alternator=!$('netAlt').checked
  network.scale=+$('netScale').value
  sync()
 }
 $('netSoc').oninput=()=>{$('netSoc').dataset.changed='1'}
 $('netSet').onclick=()=>{
  const e=edge(),mode=$('netFault').value,r=+$('netOhm').value
  if(['r','leak'].includes(mode)&&!(r>=.001&&r<=100000))return $('netOhm').reportValidity()
  if(mode==='normal'){
   network.changes.delete(e.id);network.shunts.delete(e.b)
   if(e.id==='w_p87'){f.delete(3);f.delete(5)}
   if(e.id==='w_pm')f.delete(4)
   if(e.id==='w_85')f.delete(7)
  }
  if(mode==='open'||mode==='r')network.changes.set(e.id,mode==='open'?Infinity:r)
  if(mode==='short'||mode==='leak')network.shunts.set(e.b,mode==='short'?.012:r)
  sync()
 }
 $('netEdge').onchange=()=>window.refreshPower()
 window.refreshPower=()=>{
  if(!panel.open)return
  const {edges,V,bus,pressure,switches}=electrical(),e=edge(),k=relay()
  output('netRead','АКБ '+fmt(V[0])+' В · '+fmt(edges.BAT.i)+' А · '+(100*network.battery.soc).toFixed(3)+' % · Шина '+fmt(bus)+' В · Генератор '+fmt(edges.ALT.i)+' А')
  output('edgeRead',names[e.a]+' → '+names[e.b]+' · '+(e.on?Number(e.r.toPrecision(4))+' Ом':'разомкнуто')+' · '+fmt(e.i)+' А · ΔU '+fmt(e.u)+' В')
  output('netCoil',(stock.at(k)?.uid||'Снято')+' · 86–85 '+fmt(edges[k+'.coil'].u)+' В · '+fmt(edges[k+'.coil'].i)+' А · 30–87 '+(switches[k]?'замкнуто':'разомкнуто')+(k==='K1'?' · 30–87b '+(switches.K1b?'замкнуто':'разомкнуто'):'') )
  output('netList',[...[...network.changes].map(([id,r])=>id+' '+(r===Infinity?'обрыв':'+'+r+' Ом')),...[...network.shunts].map(([n,r])=>names[n]+' → G2 '+r+' Ом')].join(' · '))
  output('netMessage',(network.trips.length?'Сработал '+network.trips.at(-1)+' · ':'')+speed()+' об/мин · '+pressure.toFixed(2)+' бар')
  for(const el of panel.querySelectorAll('[data-load]'))el.classList.toggle('on',commands.has(el.dataset.load))
 }
 $('powerMenu').onclick=()=>{
  if(kind()!==0)return
  const b=network.battery
  $('netSoc').value=(b.soc*100).toFixed(2);delete $('netSoc').dataset.changed
  $('netSoh').value=Math.round(b.soh*100);$('netTemp').value=b.temp.toFixed(2);$('netLeak').value=Math.round(b.parasitic*1000)
  $('netCapacity').value=b.capacity;$('netR').value=b.r*1000
  $('netAlt').checked=!network.alternator;$('netBad').checked=b.bad;$('netScale').value=network.scale
  const box=$('netEdge'),old=box.value
  box.replaceChildren()
  for(const e of Object.values(electrical().edges)){
   if(e.id==='M66'||e.id.startsWith('short.'))continue
   const title=parts[e.id]?.title||({'w_bat':'Клемма +','w_g1b':'Клемма −','w_p87':'Питание насоса','w_pm':'Масса насоса','w_85':'Управление K2','w_86':'Питание K2'})[e.id]||e.kind
   box.add(new Option(title+' · '+names[e.a]+' → '+names[e.b]+' ('+e.id+')',e.id))
  }
  box.value=old||'w_p87';selectRelay();panel.showModal();window.refreshPower()
 }
})()
