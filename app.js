'use strict';
(async()=>{
const $=s=>document.querySelector(s), main=$('#main'), nav=$('#tabs'), dialog=$('#dialog');
const key='personal-plan-local-1', esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const el=(s,html)=>{ $(s).innerHTML=html };
let timer;
function message(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',4500)}
const paths=['conditions','exercises','meals','foods'];
let db;
try{db=globalThis.BUNDLED||Object.fromEntries(await Promise.all(paths.map(async k=>{const r=await fetch('./'+k+'.json');if(!r.ok)throw Error();return [k,await r.json()]})))}
catch{main.innerHTML='<h1>Не удалось открыть справочники</h1><p>Для первого запуска откройте ссылку приложения при подключённом интернете. Если вы открыли файл из архива, используйте отдельную копию для просмотра.</p>';return}
try{ photos=db.pictures||await (await fetch('./pictures.json')).json() }catch{ photos={} }
const api=createPlanner(db),C=db.conditions,F=db.foods,G=C.groups,meals=Object.fromEntries(db.meals.map(m=>[m.id,m]));
const today=()=>{let t=new Date();return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const weekday=d=>(new Date(d+'T12:00Z').getUTCDay()+6)%7, monday=()=>api.addDays(today(),-weekday(today()));
const nice=(s,year=false)=>new Date(s+'T12:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'UTC'}).replace(' г.','');
const num=n=>(Math.round(n*10)/10).toLocaleString('ru-RU'),dayNames=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'],days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const goal={loss:'Похудеть и укрепить мышцы',keep:'Сохранить вес',gain:'Набрать вес'},levels={new:'Начинаю или возвращаюсь',mid:'Тренируюсь регулярно',advanced:'Опытный уровень'},equip={home:'Дома без инвентаря',db:'Дом и гантели',gym:'Тренажёрный зал'},sport={easy:'Лёгкая',moderate:'Умеренная',hard:'Высокая'},diet={all:'Обычное питание',veg:'Вегетарианство с яйцами и молочными продуктами',fast:'Постное без животных продуктов'},price={1:'Экономно',2:'Средний бюджет',3:'Любой бюджет'},priority=['Устраивает','Важно','Акцент'];
const options={sex:{f:'Женский',m:'Мужской'},goal,active:{yes:'Да',no:'Нет'},level:levels,equipment:equip,intensity:sport,diet,budget:price,activity:{1.2:'1,2 · Почти всё время сижу',1.375:'1,375 · Лёгкая активность',1.55:'1,55 · Умеренно активный день',1.725:'1,725 · Много физической работы'},op:C.surgery};
const lists={symptoms:C.symptoms,diseases:C.diseases,pain:C.pain,bans:C.bans,allergies:C.allergens,dislike:F};
const boolKeys=['exam','cleared','rulesChecked','controlled','unmapped','healthChecked','confirm'];
const ranges={age:[1,105],height:[90,245],weight:[25,320],target:[25,320],maxWeight:[0,300],maxPulse:[0,230]};
const numbers={sessions:[1,2,3,4,5,6],duration:[35,45,60,75,90],meals:[3,4,5,6],cooking:[10,15,25,35,45],budget:[1,2,3],activity:[1.2,1.375,1.55,1.725]};
const blank=()=>({sex:'',age:'',height:'',weight:'',target:'',goal:'loss',percent:15,level:'new',active:'',activity:1.2,job:'',sleep:'23:00',wake:'07:00',usual:'',symptoms:[],diseases:[],pain:[],bans:[],op:'none',exam:false,cleared:false,rulesChecked:false,controlled:false,unmapped:false,maxWeight:0,maxPulse:0,opDate:'',healthChecked:false,confirm:false,priorities:{},sessions:3,duration:60,equipment:'gym',intensity:'moderate',start:monday(),from:'08:00',to:'20:00',meals:4,cooking:45,budget:3,diet:'all',allergies:[],dislike:[]});
function valid(p){
 if(!p||Object.keys(blank()).some(k=>!Object.hasOwn(p,k)))return false;
 const every=(obj,fn)=>Object.entries(obj).every(([k,v])=>fn(p[k],v,k));
 return every(ranges,(v,[a,b])=>Number.isFinite(v)&&v>=a&&v<=b)&&Number.isInteger(p.age)&&
 every(numbers,(v,arr)=>arr.includes(v))&&every(options,(v,dict)=>Object.hasOwn(dict,v)&&['number','string'].includes(typeof v))&&
 every(lists,(v,dict)=>Array.isArray(v)&&v.every(i=>typeof i==='string'&&Object.hasOwn(dict,i)))&&
 boolKeys.every(k=>typeof p[k]==='boolean')&&p.confirm&&p.healthChecked&&
 ['sleep','wake','from','to'].every(k=>typeof p[k]==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(p[k]))&&
 ['job','usual'].every(k=>typeof p[k]==='string'&&p[k].length<=300)&&
 api.dateOK(p.start)&&!weekday(p.start)&&(p.opDate===''||api.dateOK(p.opDate))&&
 ({loss:[10,15,20],gain:[5,7,10],keep:[0]})[p.goal].includes(p.percent)&&
 p.priorities&&Object.entries(p.priorities).every(([k,v])=>Object.hasOwn(G,k)&&[0,1,2].includes(v))
}
const empty=()=>({version:1,profile:null,choice:{},picks:{},logs:[],diary:[],mass:[],change:0,pictures:true});
let data=empty(),damaged=false,temporary=false;
function parse(raw){
 const s=JSON.parse(raw),inRange=(n,a,b)=>typeof n==='number'&&n>=a&&n<=b,check=v=>{if(!v)throw Error('Формат данных не подходит')};
 check(s.version===1&&valid(s.profile)&&typeof s.pictures==='boolean'&&[-200,-100,0,100,200].includes(s.change));
 const real=d=>api.dateOK(d)&&d<=today();
 for(const arr of [s.diary,s.mass,s.logs])check(Array.isArray(arr)&&arr.length<=5000&&arr.every(x=>real(x.date))&&new Set(arr.map(x=>x.date)).size===arr.length);
 for(const l of s.logs)check(api.dateOK(l.plan)&&[1,2].includes(l.block)&&[1,2,3,4,5].includes(l.week)&&Number.isInteger(l.day)&&inRange(l.day,0,6)&&l.date===api.addDays(l.plan,(l.block-1)*35+(l.week-1)*7+l.day)&&inRange(l.pain,0,10)&&inRange(l.effort,1,10)&&typeof l.exercise==='string'&&Object.hasOwn(api.byId,l.exercise)&&(!l.reviewed||l.reviewed===true));
 for(const f of s.diary)check(['k','p','f','c'].every(k=>inRange(f[k],0,20000))&&typeof f.desc==='string'&&f.desc.length<=300);
 for(const f of s.mass)check(inRange(f.kg,25,320));
 check(Object.entries(s.choice).every(([k,v])=>/^[0-6]$/.test(k)&&[0,1].includes(v)));
 check(Object.entries(s.picks).every(([k,v])=>/^[12]-[1-5]-[0-6]-[a-z]+$/.test(k)&&typeof v==='string'&&Object.hasOwn(api.byId,v)));
 return Object.fromEntries(Object.keys(empty()).map(k=>[k,s[k]]))
}
let people=[],active=-1,nickname='',adding=false,serial='';
const entry=()=>people[active];
const label=()=>entry()?.name||'Мой профиль';
const cleanName=t=>String(t||'').trim().replace(/\s+/g,' ').slice(0,40);
const unique=(t,skip=-1)=>{
 const name=cleanName(t)||(people.length?'Клиент '+(people.length+1):'Мой профиль');
 let z=name,i=2;
 while(people.some((a,n)=>n!==skip&&a.name.toLowerCase()===z.toLowerCase()))z=name.slice(0,31)+' ('+(i++)+')';
 return z
};
function readBook(str){
 const v=JSON.parse(str);
 if(v.version===1)return {active:0,people:[{name:cleanName(v.label)||'Мой профиль',data:parse(str)}]};
 if(v.version!==2||!Array.isArray(v.people)||!v.people.length||!Number.isInteger(v.active)||v.active<0||v.active>=v.people.length)throw Error();
 return {active:v.active,people:v.people.map(item=>{
  if(typeof item.name!=='string'||!cleanName(item.name))throw Error();
  return {name:cleanName(item.name),data:parse(JSON.stringify(item.data))}
 })}
}
try{
 serial=localStorage.getItem(key)||'';
 if(serial){try{const book=readBook(serial);people=book.people;active=book.active;data=entry().data}catch{damaged=true}}
}catch{temporary=true}
const allJSON=()=>JSON.stringify({version:2,active,people});
function save(){
 try{
  if(!damaged&&(localStorage.getItem(key)||'')!==serial)throw Error();
  const next=people.length?allJSON():'';
  if(next)localStorage.setItem(key,next);else localStorage.removeItem(key);
  serial=next;temporary=false;return true
 }catch{temporary=true;message('Не удалось сохранить. Закройте лишние вкладки и выгрузите копию перед выходом.');return false}
}
function switchTo(i){
 active=i;data=entry()?.data||empty();damaged=false;draft=null;adding=false;tab='home';
 if(dialog.open)dialog.close();save();rebuild();if(p)resetDate();render()
}
function peoplePanel(){
 modal('Мои профили',`<p>Для себя и для клиентов. Каждый план, меню и дневник хранится отдельно на этом устройстве.</p>${primary('newPerson','+ Добавить человека')}
 <div class="people">${people.map((a,i)=>button('person',`<span class="avatar">${esc(a.name[0].toUpperCase())}</span><span>${esc(a.name)}<small>${i===active?'Сейчас открыт':'Открыть профиль'}</small></span>${icon(i===active?'check':'arrow')}`,i,'person')).join('')}</div>
 ${p?button('rename','Изменить имя')+button('exportAll','Копия всех профилей'):''} ${button('import','Добавить из копии')}
 <p>Используйте псевдонимы и вносите сведения о здоровье с согласия человека. У всех, кто откроет приложение на этом устройстве, есть доступ ко всем профилям. Отдельных паролей нет.</p>`)
}
let p=data.profile,plan,draft,step=0,tab='home',week=1,day=0,block=1,foodDay=0;
function resetDate(){
 const i=Math.max(0,api.dayDiff(today(),p.start));block=i>=35?2:1;
 week=i>=70?5:1+Math.floor(i%35/7);day=i>=70?6:i%7;foodDay=day
}
function rebuild(){p=data.profile;plan=p?api.build(p,today(),data.change):null}
rebuild();if(p)resetDate();
const button=(a,title,v='',cls='soft')=>`<button type="button" class="${cls}" data-act="${a}" data-value="${esc(v)}">${title}</button>`;
const primary=(a,title,v='')=>button(a,title,v,'primary');
const note=(s,cls='')=>`<div class="notice ${cls}">${s}</div>`;
const heading=(cap,title)=>`<div class="kicker">${cap}</div><h1>${title}</h1>`;
const optionsHTML=(obj,v)=>Object.entries(obj).map(([k,a])=>`<option value="${k}" ${String(v)===k?'selected':''}>${esc(a.name||a)}</option>`).join('');
const input=(k,name,type='text',v=draft?.[k]??'',extra='required')=>`<label class="field">${name}<input name="${k}" type="${type}" value="${esc(v)}" ${extra} ${type==='text'?'maxlength="300"':''}></label>`;
const numeric=(k,name,optional=false)=>input(k,name,'number',optional&&!draft[k]?'':draft[k],`min="${optional?1:ranges[k][0]}" max="${ranges[k][1]}" step="${k==='age'||k==='maxPulse'?1:0.1}" inputmode="decimal" ${optional?'':'required'}`);
const select=(k,name,obj=options[k],v=draft[k])=>`<label class="field">${name}<select required name="${k}">${v===''?'<option value="">Выберите</option>':''}${optionsHTML(obj,v)}</select></label>`;
const seq=(k,name,end='')=>select(k,name,Object.fromEntries(numbers[k].map(n=>[n,n+end])));
const tick=(k,name,required='')=>`<label class="tick"><input type="checkbox" name="${k}" ${draft[k]?'checked':''} ${required}>${esc(name)}</label>`;
const checks=(k,title)=>`<fieldset><legend>${title}</legend><div class="checks">${Object.entries(lists[k]).map(([id,a])=>`<label class="tick"><input name="${k}" type="checkbox" value="${id}" ${draft[k].includes(id)?'checked':''}>${esc(a.name||a)}</label>`).join('')}</div></fieldset>`;
const section=(cap,content,open=false)=>`<details class="card" ${open?'open':''}><summary>${cap}</summary>${content}</details>`;
const submit=title=>`<button type="submit" class="primary">${title} ${icon('arrow')}</button>`;
const policy='Анкета и дневник остаются в этом браузере на этом устройстве. Сервер не получает ваши ответы. После очистки данных браузера записи могут исчезнуть. В профиле можно сохранить копию или удалить записи. Защитите устройство паролем.';
function welcome(){
 return `<article class="welcome editorial"><div><div class="kicker light">Тренировки и питание</div><h1>Ваш план на&nbsp;пять недель</h1><p>Выберите мышцы, которые хотите укрепить. Получите расписание занятий и два варианта меню на каждый день.</p>
 ${button('edit','Заполнить анкету '+icon('arrow'),'','peach')}</div>
 ${heroArt()}</article>
 <div class="features">${[['lock','Сначала здоровье','Проверим ограничения до расчёта нагрузки.'],['workout','Зал или дом','Подберём упражнения и замены под ваш инвентарь.'],['food','Меню и покупки','Рассчитаем порции с учётом времени и бюджета.']].map(([i,t,s])=>`<article>${icon(i)}<div><h3>${t}</h3><span>${s}</span></div></article>`).join('')}</div>
 <p class="muted">${policy}</p><div class="actions">${button('people','Я тренер')+button('import','Загрузить копию')+button('about','Как всё устроено')}</div>`
}
const percentSelect=()=>select('percent','На сколько изменить питание относительно расхода',({loss:{10:'−10%',15:'−15%',20:'−20%'},gain:{5:'+5%',7:'+7%',10:'+10%'},keep:{0:'На уровне расхода'}})[draft.goal]);
const mapHTML=()=>`<div class="muscle-map">${bodyMap(draft.priorities)}<div><div class="legend">${priority.map((s,i)=>`<span class="lv${i}">${s}</span>`).join('')}</div>
 ${Object.entries(G).map(([k,v])=>`<div class="muscle-line"><b>${v}</b> <div>${priority.map((q,i)=>`<button aria-label="${v}, ${q}" aria-pressed="${(draft.priorities[k]||0)===i}" type="button" data-act="priority" data-value="${k}${i}" class="lv${i}"></button>`).join('')}</div></div>`).join('')}</div></div>`;
function questionnaire(){
 const contents=[
 ()=>`<article class="card">${input('nickname','Имя или псевдоним','text',nickname,'placeholder="Например, Саша"')}<small>Тренер может завести отдельный профиль для каждого человека. Сохраняйте чужие данные только с согласия владельца.</small><div class="fields">${select('sex','Пол')+numeric('age','Возраст, лет')+numeric('height','Рост, см')+numeric('weight','Вес, кг')+numeric('target','Желаемый вес, кг')+select('goal','Цель')}</div><div id="percent">${percentSelect()}</div><small>Если хотите похудеть, начните с небольшого снижения на 10–15%. Если хотите набрать вес, можно начать с прибавки в 5%.</small><p>Вес меняется в целом. Выбранные мышцы можно укреплять, но нельзя выбирать, откуда уйдёт жир.</p></article>
 <article class="card"><h2>Обычный день</h2>${select('active','За последние 3 месяца вы занимались хотя бы 3 раза в неделю по 30 минут с заметной нагрузкой?')+select('level','Уровень подготовки')+select('activity','Как много вы двигаетесь за день?')+input('job','График и характер работы','text',draft.job,'placeholder="Например, за компьютером с 9 до 18"')}<div class="fields">${input('sleep','Засыпаю','time')+input('wake','Просыпаюсь','time')}</div>${input('usual','Как обычно питаетесь','text',draft.usual,'placeholder="Например, три раза в день, обедаю на работе"')}<small>Текст сохраняется для дневника. Для расчёта выберите ограничения на следующих шагах.</small></article>`,
 ()=>`${note('При боли в груди, потере сознания или выраженной одышке сейчас нужна экстренная помощь. Прекратите нагрузку.','warn')}
 <article class="card">${checks('symptoms','Что беспокоит сейчас или было недавно?')+checks('diseases','Диагнозы и состояния')+checks('pain','Где возникает боль?')}<p>Если ничего из перечисленного нет, оставьте пункты пустыми.</p></article>
 <article class="card"><h2>Операции и обследования</h2>${select('op','Операция')+input('opDate','Дата операции, если была','date',draft.opDate,'max="'+today()+'"')}${tick('cleared','Врач разрешил тренироваться с учётом перечисленных состояний')+tick('exam','При диастазе врач или физиотерапевт осмотрел меня и разрешил занятия')+tick('controlled','Врач подтвердил, что давление под контролем')}</article>
 <article class="card">${checks('bans','Что запретил врач?')}<p>Пределы укажите только по назначению врача. Если предела нет, оставьте поле пустым.</p><div class="fields">${numeric('maxWeight','Вес снарядов, кг',true)+numeric('maxPulse','Пульс, уд/мин',true)}</div>${tick('unmapped','Есть другие ограничения или несколько операций, которые нельзя указать здесь')+tick('rulesChecked','Я уточнил(а) и внёс(ла) все ограничения специалиста')+tick('healthChecked','Я проверил(а) все пункты о здоровье','required')}</article>`,
 ()=>`<article class="card"><div class="fields">${seq('sessions','Занятий в неделю')+seq('duration','Время на занятие',' мин')}</div>${select('equipment','Оборудование')+select('intensity','Желаемая нагрузка')+input('start','Начало цикла, понедельник','date')}<small>Время включает разминку и спокойное завершение занятия. Если у вас только одно занятие в неделю, каждую группу мышц получится нагрузить один раз.</small></article><article class="card"><h2>Какие мышцы хотите укрепить?</h2><p>Красным отметьте, над чем хотите работать больше всего. Жёлтым — что тоже важно. Зелёным оставьте то, что устраивает. Нажмите на рисунок или цвет рядом с названием.</p><div id="map">${mapHTML()}</div></article>`,
 ()=>`<article class="card">${seq('meals','Приёмов пищи в день')}<div class="fields">${input('from','Первый приём','time')+input('to','Последний приём','time')}</div>${select('diet','Тип питания')+seq('cooking','Время на одно блюдо',' мин')+select('budget','Бюджет на продукты')}<p>Цены в магазинах различаются, поэтому бюджет примерный. Время на готовку указано для уже сваренной фасоли, нута и других бобовых.</p></article>
 <article class="card">${checks('allergies','Пищевые аллергии и исключения')}<p>При тяжёлой аллергии обсудите выбор со специалистом. Проверьте состав и следы аллергенов на упаковках.</p></article>
 ${section('Какие продукты убрать из меню?',checks('dislike','Исключить продукты'))}
 <article class="card"><p>${policy}</p>${tick('confirm','Ответы верны. Понимаю, что приложение не заменяет врача.','required')}</article>`
 ];
 return `<div class="steps">${[0,1,2,3].map(i=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div>${heading('Анкета · '+(step+1)+' из 4',['О вас и вашей цели','Здоровье и ограничения','Тренировки','Ваше питание'][step])}
 <form id="survey">${contents[step]()}<div class="actions sticky">${button(step?'prev':'cancel',step?'Назад':'Отмена')+submit(step===3?'Составить план':'Дальше')}</div></form>`
}
function collect(){
 const form=$('#survey'),fd=new FormData(form);if(fd.has('nickname'))nickname=cleanName(fd.get('nickname'));
 for(const k of Object.keys(draft))if(form.elements.namedItem(k)){
  if(Object.hasOwn(lists,k))draft[k]=fd.getAll(k);
  else if(boolKeys.includes(k))draft[k]=fd.has(k);
  else if(Object.hasOwn(ranges,k)||Object.hasOwn(numbers,k)||k==='percent') draft[k]=Number(fd.get(k));
  else draft[k]=fd.get(k)
 }
 if(draft.op==='none')draft.opDate=''
}
function finish(){
 if(!valid(draft)){message('Проверьте поля и ответы о здоровье.');return}
 if(adding||!entry()){data=empty();const name=unique(nickname);people.push({name,data});active=people.length-1}
 else entry().name=unique(nickname||label(),active);
 data.profile=draft;draft=null;adding=false;data.picks={};data.choice={};data.change=0;save();rebuild();resetDate();tab='home';render()
}
const wday=(d=day)=>api.addDays(p.start,(block-1)*35+(week-1)*7+d);
const session=(d=day)=>api.workout(p,week,d,data.logs,data.picks,block);
const hasLog=d=>data.logs.find(l=>l.date===wday(d));
const stopped=()=>data.logs.find(x=>x.pain>=4&&!x.reviewed);
const training=d=>api.schedules[p.sessions].includes(d);
const phase=['Знакомство с техникой','Добавляем подходы','Добавляем повторения','Самая активная неделя','Лёгкая неделя для отдыха'];
const names={all:'Всё тело',top:'Спина, грудь и руки',low:'Ноги и ягодицы',move:'Лёгкое кардио'};
const macros=v=>`<div class="stats">${[['k','ккал'],['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г']].map(([k,label])=>`<div><b>${k==='k'?num(Math.round(v[k])):num(v[k])}</b><small>${label}</small></div>`).join('')}</div>`;
function strip(food=false){
 const active=food?foodDay:day;
 return `<div class="weekstrip">${days.map((v,i)=>`<button data-act="${food?'foodday':'day'}" data-value="${i}" aria-pressed="${active===i}" class="${training(i)&&!food?'dot':''} ${!food&&hasLog(i)?'done':''}">${v}<b>${food?['А','Б'][data.choice[i]||0]:Number(wday(i).slice(8))}</b></button>`).join('')}</div>`
}
const firstLogs=()=>data.logs.filter(l=>l.plan===p.start&&l.block===1&&training(l.day));
const mayProgress=()=>firstLogs().length===p.sessions*5&&firstLogs().every(l=>l.pain===0&&l.effort<=7);
const exerciseLine=w=>w.rest?'День восстановления':w.stopped?'Пауза в нагрузке':names[w.mode]+' · '+w.time+' мин';
const list=(arr)=>`<ul>${arr.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`;
function guard(){
 return `${heading('Здоровье','Сначала консультация')}<article class="card">${list(plan.stop)}<p>Приложение не заменяет врача. Тренировки и автоматический расчёт питания приостановлены.</p>${primary('edit','Проверить ответы')}</article>${storagePanel()}`
}
const safety=()=>note('Остановитесь при боли, головокружении, необычной одышке или слабости. При боли в груди, обмороке или выраженной одышке вызовите экстренную помощь. '+(p.diseases.includes('diast')?'При диастазе прекратите упражнение и при появлении валика по средней линии живота. Обсудите технику со специалистом. ':'')+'Не задерживайте дыхание. Приложение не заменяет врача.','warn');
const jump=(a,t)=>button('tab',t+' '+icon('arrow'),a,'link');
function home(){
 const w=session(),m=plan.menu?.week?.[foodDay][data.choice[foodDay]||0],ended=api.dayDiff(today(),p.start)>=70;
 return `<div class="line"><div>${heading('Цикл '+block+' · Неделя '+week+' из 5',ended?'Циклы завершены':wday()===today()?'Сегодня':dayNames[day])}</div><b>${nice(wday())}</b></div>
 ${ended?note('Чтобы начать новый период, обновите анкету и понедельник старта. История сохранится.') :''}
 ${strip()}
 <div class="duo"><article class="hero"><div class="kicker light">${hasLog(day)?'Занятие отмечено':phase[week-1]}</div>
 <h2>${stopped()?'Пауза в нагрузке':exerciseLine(w)}</h2>
 <p>${stopped()||w.stopped?'Сначала уточните ограничения у специалиста.':w.rest?'Оставьте день свободным от силовых упражнений. Оцените сон и восстановление.':w.rows.length?w.rows.slice(0,3).map(r=>r.exercise.name).join(' · ')+(w.rows.length>3?' и ещё '+(w.rows.length-3):''):w.cardio?.name||''}</p>
 ${button('tab','Расписание '+icon('arrow'),'workout','peach')}</article>
 <article class="card"><div class="line"><h2>Питание</h2>${icon('meal')}</div>${m?macros(m)+'<p>'+dayNames[foodDay]+' · Рацион '+(data.choice[foodDay]?'Б':'А')+' · '+p.meals+(p.meals>=5?' приёмов':' приёма')+'</p>':'<p>'+(plan.diet[0]||plan.menu?.error||'Проверьте анкету')+'</p>'}${jump('food','Меню и покупки')}</article></div>
 <article class="card"><div class="line"><h2>Цель и приоритеты</h2>${jump('profile','Анкета')}</div><div class="compact-map"><div>${bodyMap(p.priorities)}</div><div><h3>${goal[p.goal]}</h3><p>${num(p.weight)} → ${num(p.target)} кг</p>${[2,1,0].map(n=>`<p><b class="lv${n}">${priority[n]}</b><br>${api.groups.filter(k=>(p.priorities[k]||0)===n).map(k=>G[k]).join(', ')||'—'}</p>`).join('')}</div></div></article>${jump('diary','Открыть дневник')}`
}
const limits=()=>[p.maxWeight?'Общий вес отягощения не более '+num(p.maxWeight)+' кг. Учитывайте обе гантели.':'',p.maxPulse?'Пульс не выше '+p.maxPulse+' уд/мин. Измеряйте его сами. При достижении предела остановитесь.':'',p.bans.length?'Запреты врача — '+p.bans.map(k=>C.bans[k].toLowerCase()).join(', ')+'.':''].filter(Boolean).join(' ');
function volume(){
 const rows=api.schedules[p.sessions].map(d=>session(d)).filter(s=>!s.stopped);
 const totals=api.groups.map(g=>[g,rows.filter(w=>w.rows.some(r=>r.exercise.groups.includes(g))).length,rows.reduce((s,w)=>s+w.rows.filter(r=>r.exercise.groups.includes(g)).reduce((a,r)=>a+r.sets,0),0)]);
 return section('Какие мышцы работают за неделю',`<p>Учитываем и помощь в других движениях. Один подход тяги может задействовать несколько мышц. Подход — это несколько повторений подряд. Для самых важных мышц добавляем подход, если позволяют время и здоровье.</p>
 <table><thead><tr><th>Мышцы</th><th>Дней</th><th>Подходов</th></tr></thead><tbody>${totals.map(([g,n,s])=>`<tr><td class="lv${p.priorities[g]||0}">${G[g]}</td><td>${n}</td><td>${s}</td></tr>`).join('')}</tbody></table>
 ${totals.some(([g,n])=>n<2)?note('Меньше двух занятий для некоторых групп. Проверьте длительность и частоту. При медицинских ограничениях оставьте пропуски и обсудите их со специалистом.'):'<p>Все группы задействованы минимум дважды.</p>'}
 <p>Для роста мышц часто ориентируются примерно на 10 подходов в неделю. Новичку достаточно начать с меньшего. Когда мышца только помогает в движении, она получает меньше нагрузки. Дыхание тоже не заменяет силовую работу.</p>`)
}
function comparison(w){
 return section('Сравнить программу и замены',`<p>Слева вариант без ограничений, справа ваш план. Выполняйте только движения из своего плана.${p.diseases.includes('diast')&&p.equipment==='gym'?' Гиперэкстензию исключили. Для спины выбрана тяга с опорой грудью.':''}</p><table class="compare"><thead><tr><th>Основная программа</th><th>Изменённая</th><th>Что и почему изменилось</th></tr></thead><tbody>${w.rows.map(r=>`<tr class="${r.reason?'changed':''}"><td>${r.original?.name||'—'}</td><td>${r.exercise.name}</td><td>${r.reason||'Без изменений'}</td></tr>`).join('')+w.absent.map(a=>`<tr class="changed"><td>${a.x.name}</td><td>Пропуск</td><td>${a.why}</td></tr>`).join('')}</tbody></table>`,!!w.restricted||w.sore)
}
function rowHTML(r,i){
 const x=r.exercise;
 return `<details class="card exercise" ${!i?'open':''}><summary>${data.pictures&&photos[x.pictures?.at(-1)]?'<img class="thumb" src="'+photos[x.pictures.at(-1)]+'" alt="">':''}<span class="index">${i+1}</span><span>${x.name}<small>${r.sets} ${r.sets===1?"подход":"подхода"} по ${r.reps}${/^\d+$/.test(r.reps)?" раз":""} · отдых ${r.rest} с · усилие ${r.effort}/10</small></span></summary>
 <div class="xbody">${data.pictures?exercisePicture(x):''}<div><b class="lv${p.priorities[r.g]||0}">${x.groups.map(g=>G[g]).join(', ')}</b><p>${x.tech}</p>${r.reason?note(r.reason):''}
 ${r.alternatives.length?button('swap',icon('swap')+' Заменить',i):'<small>Другой подходящей замены нет. При дискомфорте пропустите упражнение.</small>'}</div></div></details>`
}
function work(){
 const w=session(),l=hasLog(day);
 const head=`${heading('План на 5 недель','Тренировки')}<div class="switch">${[1,2].map(n=>button('block','Цикл '+n,n,block===n?'chosen':'')).join('')}</div>
 <div class="line"><b>Неделя ${week} из 5</b><span>Выберите номер недели</span></div><div class="weeks">${phase.map((s,i)=>button('week',String(i+1),i+1,week===i+1?'chosen':'')).join('')}</div>
 <div class="line"><b>${phase[week-1]}</b><span>${nice(wday(0))} – ${nice(wday(6))}</span></div>${strip()}<div class="daykey"><span>Занятие</span><span>Выполнено</span><span>Без точки — отдых</span></div>
 ${section('Как меняется нагрузка',`<ol>${phase.map((s,i)=>`<li>${s}. Примерно ${[8,9,10,12,8][i]} повторений.</li>`).join('')}</ol><p>На пятой неделе уменьшаем объём. Во втором цикле добавляем одно повторение или 2 секунды удержания, если отмечены все занятия первого цикла, усилие не выше 7 и не было боли или ограничений. Вес автоматически не увеличивается.</p><p>Усилие от 1 до 10. На 3–4 легко говорить, 5–6 означает заметную работу с запасом, 7 — тяжело, 10 — предел. Не работайте до предела. Минуты учитывают переходы и отдых. При нехватке времени уберите последнее движение, сохраните заминку.</p>`)}
 ${block===2?note(mayProgress()&&!w.restricted&&!w.rest?'Второй цикл с небольшой прибавкой.':'Следующий цикл. Без подтверждённого восстановления и при ограничениях прибавки нет.') :''}
 <h2>${dayNames[day]}, ${nice(wday())}</h2>`;
 if(stopped())return head+note('В дневнике отмечена боль от 4 из 10. Нагрузку приостановили. Обратитесь к врачу и обновите ограничения.','warn')+jump('diary','Открыть запись')+safety();
 if(w.rest)return head+'<article class="card"><h2>День восстановления</h2><p>Силовой нагрузки сегодня нет. Отметьте самочувствие перед следующим занятием.</p>'+button('next','Следующая тренировка '+icon('arrow'))+'</article>'+volume()+safety();
 if(w.stopped)return head+note('Подходящего занятия сейчас нет. Уточните у врача или физиотерапевта, какие движения допустимы.','warn')+safety();
 return head+`<div class="line"><b>${exerciseLine(w)}</b><b>Усилие ${w.effort}/10</b></div>
 ${limits()?note(limits(),'warn'):''}${w.sore?note('После последней оценки снизили нагрузку. Упражнения, вызвавшие боль, исключены. Если боль не прошла, отложите занятие и обратитесь к врачу.','warn'):''}
 ${safety()}
 <p class="efforthelp">${w.effort<=4?'Занимайтесь легко. Вы должны говорить полными фразами.':w.effort<=6?'В конце подхода у вас должны оставаться силы ещё на несколько повторений.':'Работайте с запасом. Снизьте вес, если не получается сохранить технику.'} Нажмите на упражнение, чтобы увидеть движения и подсказки.</p><article class="card"><h3>Разминка · ${w.warm} мин</h3><p>${w.cardio?'Начните спокойно. Первые 5 минут — '+w.cardio.name+'. Ещё 5 минут мягко подвигайте руками и ногами в разрешённых направлениях. Последние 5 минут повторите первые движения без веса.':'Только согласованные со специалистом движения. 5 минут мягких движений в доступных суставах, затем 10 минут репетиции разрешённых упражнений без веса.'}</p></article>
 ${w.rows.map(rowHTML).join('')}
 ${w.minutes?`<article class="card"><h3>Кардио · ${w.minutes} мин</h3><div class="xbody">${data.pictures?exercisePicture(w.cardio):''}<p>${w.cardio.name}. ${w.cardio.tech} Темп разговорный, усилие до ${Math.min(w.effort,4)}/10.</p></div></article>`:!w.cardio?note('Подходящего кардио в базе нет. Обсудите доступный вариант со специалистом.'):'<p>Кардио можно провести отдельно в другой день в комфортном темпе.</p>'}
 <article class="card"><h3>Заминка · ${w.cool} мин</h3><p>Постепенно замедлите движения, снимите сопротивление. Спокойно дышите до восстановления обычного ритма.</p>
 ${w.date<=today()?primary('log',l?'Изменить оценку':'Оценить занятие '+icon('check')):'<p>Оценить занятие можно с '+nice(w.date)+'.</p>'}</article>
 ${w.mode==='move'?'':comparison(w)}${volume()}`
}
function logDialog(){
 const w=session(),l=hasLog(day);
 if(w.rest||w.stopped||stopped()||w.date>today())return;
 const arr=w.rows.map(r=>r.exercise);if(w.cardio)arr.push(w.cardio);
 modal('Как прошло занятие?',`<form id="log"><p>${nice(w.date)} · Оцените всё занятие. При боли укажите упражнение, на котором она появилась.</p>
 ${select('exercise','Упражнение или самое трудное движение',Object.fromEntries(arr.map(x=>[x.id,x.name])),l?.exercise||'')+select('effort','Усилие от 1 до 10',Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1])),l?.effort??'')+select('pain','Боль от 0 до 10',{0:'0 · Боли нет',...Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1]))},l?.pain??'')}
 <p>При боли остановитесь. При сохраняющейся боли обратитесь к врачу. После оценки от 4 дальнейшие занятия приостановятся до консультации.</p>${submit('Сохранить оценку')}</form>`)
}
function formula(){
 const t=plan.targets;if(!t)return '';
 const rate=p.goal==='keep'?'без изменения':(p.goal==='loss'?'дефицит ':'профицит ')+p.percent+'%';
 return section('Откуда взялись калории и порции',`<p>Ориентир на день</p>${macros(t)}
 <ol><li>В покое организм тратит энергию на дыхание, работу сердца и другие процессы. Это основной обмен. Считаем по формуле Миффлина — Сан-Жеора. 10 × ${num(p.weight)} + 6,25 × ${num(p.height)} − 5 × ${p.age} ${p.sex==='m'?'+ 5':'− 161'} = <b>${num(t.base)} ккал</b>.</li>
 <li>Чтобы учесть движение, умножаем эту цифру на коэффициент из анкеты. Чем больше вы двигаетесь, тем он выше. ${num(t.base)} × ${String(p.activity).replace('.',',')} ≈ <b>${num(t.total)} ккал</b>.</li>
 <li>Цель на день. Берём расход, ${rate}${data.change?', поправка '+(data.change>0?'+':'')+data.change+' ккал':''}. Получается <b>${num(t.k)} ккал</b> с округлением. Снижение ограничено 10–20%, набор 5–10%, нижняя граница — основной обмен.</li>
 <li>Белок. ${num(t.mass)} кг × ${num(t.pf)} = ${num(t.p)} г. ${t.mass!==p.weight?'Для расчёта взят целевой вес при индексе массы тела от 30 (вес в кг, делённый на рост в метрах в квадрате).':''} Это примерно ${num(t.p/p.meals)} г за приём.</li>
 <li>Жиры. Берём большее из 0,8 × ${num(p.weight)} = ${num(t.minFat)} г и 29% энергии ÷ 9. Углеводы получают остаток. (${t.k} − ${num(t.p)} × 4 − ${num(t.f)} × 9) ÷ 4 ≈ ${num(t.c)} г.</li>
 </ol><p>В грамме белков и углеводов примерно по 4 ккал, в грамме жиров — 9. Для продуктов берём энергию из справочника. Из-за клетчатки, методов расчёта и округления итог может отличаться. Порция равна значению на 100 г, умноженному на массу в граммах и делённому на 100.</p>
 <p>План делит окно питания на равные промежутки. Цель для каждого варианта — уложиться в ±5% энергии и ±10% белка. Уточните результат через 2–3 недели по дневнику.</p>`)
}
const cols=v=>['p','f','c','k'].map(k=>`<td>${num(k==='k'?Math.round(v[k]):v[k])}</td>`).join('');
const thead='<th>Б, г</th><th>Ж, г</th><th>У, г</th><th>ккал</th>';
const weight=v=>v.items.reduce((a,i)=>a+i.g,0);
function recipe(r){
 const m=meals[r.id];
 return `<details class="card recipe" id="${m.id}"><summary>${icon(m.kind==='b'?'sun':'meal')}<span>${r.time} · ${m.name}<small>${num(Math.round(r.k))} ккал · ${m.minutes} мин · ${['','экономно','средняя стоимость','дороже'][m.budget]}</small></span></summary>
 <p>Б — белки, Ж — жиры, У — углеводы. Значения для указанной массы.</p>
 <table class="foodtable"><thead><tr><th>Продукт, г</th>${thead}</tr></thead><tbody>${r.items.map(it=>`<tr><td>${F[it.id].name}<small>${it.g} г · ${F[it.id].unit}</small></td>${cols(it)}</tr>`).join('')}</tbody><tfoot><tr><td>${weight(r)} г</td>${cols(r)}</tr></tfoot></table>
 <h3>Как приготовить</h3><ol>${m.steps.map(s=>'<li>'+s+'</li>').join('')}</ol>
 <p>Вес указан до сборки блюда. Количество воды меняет его выход.</p></details>`
}
function food(){
 const alt=data.choice[foodDay]||0,m=plan.menu?.week?.[foodDay][alt];
 const h=heading('План на неделю','Питание');
 if(!m)return h+note(esc(plan.menu?.error||plan.diet.join(' ')),'warn')+formula()+primary('edit','Проверить анкету');
 return `${h}${strip(true)}<div class="line"><h2>${dayNames[foodDay]}</h2>${button('shop',icon('cart')+' Покупки')}</div>
 <div class="switch">${[0,1].map(n=>button('choice','Рацион '+(n?'Б':'А'),n,n===alt?'chosen':'')).join('')}</div>
 <article class="card"><small>За день · цель ${num(plan.targets.k)} ккал и ${num(plan.targets.p)} г белка</small>${macros(m)}
 <table class="foodtable"><thead><tr><th>Время и блюдо</th>${thead}</tr></thead><tbody>${m.meals.map(r=>`<tr><td><button class="dishlink" data-act="dish" data-value="${r.id}"><b>${r.time} · ${weight(r)} г</b>${meals[r.id].name}</button></td>${cols(r)}</tr>`).join('')}</tbody><tfoot><tr><td>Итого</td>${cols(m)}</tr></tfoot></table>
 <small>Б — белки, Ж — жиры, У — углеводы. Нажмите на блюдо, чтобы увидеть продукты и рецепт.</small></article>
 ${p.allergies.length?note('Аллергены из анкеты исключены по справочнику. Состав и следы аллергенов на упаковках проверяйте отдельно.','warn'):''}
 <h2>Продукты и приготовление</h2>${m.meals.map(recipe).join('')}
 ${formula()}${button('source','Справочник продуктов')+jump('diary','Как обычно питаетесь')}`
}
function shopping(){
 const bag=api.shopping(plan.menu.week,data.choice);
 modal('Покупки на неделю',`<p>Сумма по выбранным рационам с понедельника по воскресенье. У бобовых и консервов указан вес без жидкости, у фруктов и овощей — съедобная часть. Для покупки учтите очистку и упаковку.</p>
 <div class="shopping">${Object.keys(bag).sort((a,b)=>F[a].name.localeCompare(F[b].name,'ru')).map(k=>`<label class="tick"><input type="checkbox"><span>${F[k].name}<small>${F[k].unit}</small></span><b>${num(bag[k])} г</b></label>`).join('')}</div>`)
}
const newer=(a,b)=>b.date.localeCompare(a.date);
const mean=(arr,k)=>arr.reduce((s,v)=>s+v[k],0)/arr.length;
function trend(){
 const m=[...data.mass].sort(newer).filter(l=>api.dayDiff(today(),l.date)<=20&&l.date>=p.start);
 const a=m.filter(l=>api.dayDiff(today(),l.date)<7),b=m.filter(l=>api.dayDiff(today(),l.date)>=7);
 if(!plan.targets||!a.length||!b.length||api.dayDiff(m[0].date,m.at(-1).date)<13||a.length<2||b.length<2)return '<p>Для сравнения нужны минимум две записи за последние 7 дней и две за 7–20 дней до сегодня, с интервалом от 14 календарных дней в текущем плане.</p>';
 const d=mean(a,'kg')-mean(b,'kg');
 return `<p>Средний вес до последней недели — ${num(mean(b,'kg'))} кг, за 7 дней — ${num(mean(a,'kg'))} кг. Разница ${d>0?'+':''}${num(d)} кг.</p>
 <p>Если вес стабилен, хотя вы соблюдаете план 2–3 недели, можно попробовать шаг в 100 ккал в сторону цели. При неожиданном изменении веса обратитесь к специалисту. Поправка считается от исходной цели и ограничена пределами расчёта.</p>
 <div class="chips">${[-200,-100,0,100,200].map(n=>button('adjust',(n>0?'+':'')+n,n,n===data.change?'chosen':'soft')).join('')}</div>`
}
function diary(){
 const avg=data.diary.length?Object.fromEntries(['k','p','f','c'].map(k=>[k,mean(data.diary,k)])):null;
 return `${heading('Динамика и самочувствие','Дневник')}
 ${stopped()?note('Оценка боли '+stopped().pain+'/10. Прекратите тренировку и обратитесь к врачу. После консультации обновите анкету и отметьте полученный допуск.','warn')+button('review','После консультации'):''}
 <article class="card"><h2>Тренировки</h2>${data.logs.length?data.logs.slice().sort(newer).map(l=>`<p><b>${nice(l.date,true)} · ${api.byId[l.exercise].name}</b><br>Усилие ${l.effort}/10 · боль ${l.pain}/10${l.reviewed?' · повторный допуск':''}</p>`).join(''):'<p>После занятия откройте его в расписании и оцените усилие и боль. По ответам изменятся следующие тренировки.</p>'}${jump('workout','К расписанию')}</article>
 <article class="card"><h2>Вес, кг</h2>${data.mass.slice().sort(newer).map(l=>`<div class="logline"><span>${nice(l.date,true)}</span><b>${num(l.kg)} кг</b>${button('delMass','Убрать',l.date,'link')}</div>`).join('')}
 ${button('mass','Записать вес')}${trend()}</article>
 <article class="card"><h2>Как вы обычно питаетесь</h2>${avg?`<p>Среднее за ${data.diary.length} дн.</p>${macros(avg)}${plan.targets?'<p>Цель на день '+num(plan.targets.k)+' ккал и '+num(plan.targets.p)+' г белка. Сравните с привычными порциями.</p>':''}`:'<p>Запишите фактические итоги нескольких обычных дней. Одна запись на день. По ним посчитаем среднее.</p>'}
 ${button('intake','Добавить день')}${data.diary.slice().sort(newer).map(f=>`<div class="logline"><b>${nice(f.date,true)}</b>${button('intake','Изменить',f.date,'link')+button('delIntake','Убрать',f.date,'link')}</div>${esc(f.desc)}${macros(f)}`).join('')}</article>`
}
const dateField=v=>input('date','Дата записи','date',v,'required max="'+today()+'"');
function intake(date){
 const v=data.diary.find(x=>x.date===date)||{};
 modal('Обычный день',`<form id="intake">${dateField(v.date||today())+input('desc','Что я ел(а)','text',v.desc||'','')}<div class="fields">${[['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г'],['k','Калории, ккал']].map(([k,t])=>input(k,t,'number',v[k]??'','min="0" max="'+(k==='k'?20000:1000)+'" step="0.1" inputmode="decimal" '+(k==='k'?'':'required'))).join('')}</div><p>Если не знаете калорийность, оставьте поле пустым. Рассчитаем по 4, 9 и 4 ккал на грамм. Запись за эту дату заменит предыдущую.</p>${submit('Сохранить день')}</form>`)
}
const storagePanel=()=>`<article class="card"><h2>${esc(label())}</h2>${button('people',icon('profile')+' Все профили и добавление клиента')}<p>${policy} Копия содержит сведения о здоровье в открытом виде. Храните её в защищённом месте.</p><div class="actions">${button('export','Копия профиля')+button('import','Добавить из копии')+button('erase','Удалить этот профиль','','danger')+(people.length>1?button('eraseAll','Удалить все профили','','danger'):'')}</div></article>`;
function profile(){
 return `${heading('Личные настройки','Профиль')}
 <article class="card"><h2>${goal[p.goal]}</h2><p>${p.age} лет · ${num(p.height)} см · ${num(p.weight)} кг → ${num(p.target)} кг</p>
 <p>${esc(p.job)} · Сон ${p.sleep} – ${p.wake}<br>${esc(p.usual)}</p><p>${equip[p.equipment]} · до ${p.duration} мин<br>${api.schedules[p.sessions].map(i=>days[i]).join(', ')} · с ${nice(p.start,true)}</p><p>${diet[p.diet]} · ${p.from} – ${p.to}</p>${primary('edit','Изменить анкету')}
 <p>Новые ответы пересчитают расписание и рационы. Выбранные замены и поправка калорий сбросятся. Дневник сохранится.</p></article>
 <article class="card"><h2>Упражнения и продукты</h2><p>${db.exercises.length} движений и ${db.meals.length} рецептов в базе. При подборе учитываются ваши ограничения.</p><div class="actions">${button('pictures',data.pictures?'Скрыть картинки':'Показать картинки')+button('catalog','Доступные упражнения')+button('source','Продукты на 100 г')+button('about','Методика')+button('install','Установка')}</div></article>${storagePanel()}`
}
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()});
function modal(title,html){
 dialog.innerHTML=`<div class="line"><h2>${title}</h2><button class="close" type="button" aria-label="Закрыть" data-act="close">${icon('close')}</button></div>${html}`;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
function render(up=true){
 if(!temporary)$('#toast').textContent='';
 const blocked=plan?.stop.length;
 el('#who',damaged||draft?'':p?button('people','<span class="avatar">'+esc(label().slice(0,1).toUpperCase())+'</span><span class="personname">'+esc(label())+'</span><small>Сменить</small>'+icon('swap'),'','selector'):'');
 nav.hidden=!!draft||!p||!!blocked;
 nav.innerHTML=nav.hidden?'':Object.entries({home:'Главная',workout:'Занятия',food:'Питание',diary:'Дневник',profile:'Профиль'}).map(([k,t])=>button('tab',icon(k)+t,k,tab===k?'active':'')).join('');
 main.innerHTML=(temporary?note('Хранилище недоступно. Записи могут исчезнуть. Сделайте копию перед выходом.','warn'):'')+(damaged?note('Не удалось прочитать сохранённую анкету. Сначала сохраните исходный файл или очистите записи.','warn')+button('raw','Скачать исходный файл')+button('import','Загрузить копию')+button('erase','Очистить','','danger'):draft?questionnaire():!p?welcome():blocked?guard():({home,workout:work,food,diary,profile})[tab]());
 if(up){window.scrollTo(0,0);main.focus({preventScroll:true})}
}
let ready=false;
const offlineLabel=()=>$('#offline').textContent=ready?'✓ Доступно офлайн':globalThis.BUNDLED?'Локальная копия':'Установка';
function archive(raw){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=url;a.download='Мой план '+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
document.addEventListener('change',e=>{
 if(e.target.name==='goal'&&draft){draft.goal=e.target.value;draft.percent=({gain:7,keep:0,loss:15})[draft.goal];el('#percent',percentSelect())}
});
$('#import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>12000000)throw Error();
  const book=readBook(await file.text());
  if(!confirm('Добавить профили из копии ('+book.people.length+')? '+(damaged?'Нечитаемая запись будет заменена.':'Открытые записи останутся на месте.')))return;
  const offset=people.length;for(const item of book.people)people.push({name:unique(item.name),data:item.data});
  switchTo(offset+book.active);if(!temporary)message('Копия загружена. Проверьте ограничения.')
 }catch{message('Не удалось загрузить копию. Нужен JSON этого приложения с правильными данными.')}
 finally{e.target.value=''}
};
function prioritize(k,v){draft.priorities[k]=v;el('#map',mapHTML())}
document.addEventListener('click',e=>{
 const muscle=e.target.closest('[data-muscle]');
 if(muscle&&draft&&step===2){let k=muscle.dataset.muscle;prioritize(k,((draft.priorities[k]||0)+1)%3);return}
 const a=e.target.closest('[data-act]');if(!a)return;
 const {act,value:v}=a.dataset,n=Number(v);
 switch(act){
 case 'install':return modal('Установка на телефон',`${globalThis.BUNDLED?note('Это копия для просмотра. Для установки откройте HTTPS-ссылку на приложение.'):note(ready?'Справочники и приложение сохранены для работы без сети.':'Откройте страницу по HTTPS при включённом интернете и дождитесь отметки «Доступно офлайн».')}<h3>iPhone</h3><p>Откройте сайт в Safari. Нажмите «Поделиться», затем «На экран Домой». Если есть пункт «Открывать как веб-приложение», включите его. Нажмите «Добавить».</p><h3>Android</h3><p>В Chrome откройте меню ⋮, выберите «Добавить на главный экран» и «Установить». Запустите с иконки при включённом интернете, затем попробуйте без сети.</p><p>Сначала установите, затем заполните анкету. Браузер и установленная копия могут хранить записи отдельно.</p>`);
 case 'about':return modal('Как работает план',`<p>Приложение для взрослых. Анкета использует общие принципы предварительной оценки ACSM и PAR-Q+. Это не официальный опросник и не медицинский допуск.</p><p>Порядок упражнений зависит от приоритетов. Время и ограничения могут сократить объём. Сначала освойте технику. При изменении самочувствия прекратите занятие и обновите анкету до следующей тренировки.</p><p>ВОЗ рекомендует взрослым ориентироваться на 150–300 минут умеренной активности в неделю и силовую нагрузку минимум дважды. При отсутствии противопоказаний добавляйте привычную ходьбу постепенно. Это ориентир, а не требование выполнить всё сразу.</p><p>Расход и порции приблизительны. В меню не оцениваются все витамины и минералы. Справочник продуктов показывает способ взвешивания. Учитывайте состав на упаковке.</p><p>Иллюстрации показывают общий вид движения. Смотрите на подсказки к своему варианту. Выбирайте вес с тренером.</p><p><a target="_blank" rel="noreferrer" href="https://github.com/MarvinNazari/exercise-images">Изображения упражнений · CC0</a></p><p>Расчёты выполняются на устройстве. Ссылки ниже требуют интернета.</p><p><a target="_blank" rel="noreferrer" href="https://www.who.int/europe/news-room/fact-sheets/item/physical-activity">ВОЗ</a> · <a target="_blank" rel="noreferrer" href="https://acsm.org/wp-content/uploads/2026/03/Resistance-Training-Position-Stand-infographic.pdf">ACSM</a> · <a target="_blank" rel="noreferrer" href="https://pubmed.ncbi.nlm.nih.gov/2305711/">Миффлин и соавторы</a> · <a target="_blank" rel="noreferrer" href="https://fdc.nal.usda.gov/">USDA</a> · <a target="_blank" rel="noreferrer" href="https://github.com/yuhonas/free-exercise-db">Free Exercise DB</a></p>`);
 case 'home':if(draft)return;tab='home';if(p)resetDate();break;
 case 'tab':tab=v;if(v==='home')resetDate();break;
 case 'people':return peoplePanel();
 case 'person':return switchTo(n);
 case 'rename':{
  const name=prompt('Как подписать этот профиль?',label());if(!cleanName(name))return;
  entry().name=unique(name,active);save();dialog.close();render();return
 }
 case 'newPerson':dialog.close();adding=true;nickname='';draft=blank();step=0;break;
 case 'edit':adding=false;nickname=entry()?.name||'';draft=p?JSON.parse(JSON.stringify(p)):blank();step=0;draft.healthChecked=draft.confirm=false;if(p)draft.rulesChecked=draft.cleared=draft.controlled=draft.exam=false;break;
 case 'cancel':draft=null;adding=false;break;
 case 'prev':collect();step--;break;
 case 'priority':return prioritize(v.slice(0,-1),Number(v.slice(-1)));
 case 'close':return dialog.close();
 case 'day':day=foodDay=n;return render(false);
 case 'week':week=n;return render(false);
 case 'block':block=n;return render(false);
 case 'next':for(let i=0;i<7;i++){day++;if(day===7){day=0;week++;if(week>5){week=1;block=block===1?2:1}}if(training(day))break}break;
 case 'swap':{
  const r=session().rows[n];if(!r)return;
  return modal('Замена для группы «'+G[r.g]+'»',r.alternatives.map(x=>`<article class="card"><h3>${x.name}</h3><p>${x.tech}</p>${button('swapTo','Выбрать',r.key+'~'+x.id)}</article>`).join(''))
 }
 case 'swapTo':{const [k,id]=v.split('~');data.picks[k]=id;dialog.close();save();render(false);return message('Упражнение заменено. Проверьте подходы и время занятия.')}
 case 'log':return logDialog();
 case 'review':if(!confirm('Врач повторно разрешил заниматься, а все ограничения обновлены в анкете? При текущей боли не продолжайте.'))return;
  data.logs.filter(l=>l.pain>=4).forEach(l=>l.reviewed=true);save();break;
 case 'foodday':foodDay=n;return render(false);
 case 'choice':data.choice[foodDay]=n;save();return render(false);
 case 'dish':{const d=document.getElementById(v);d.open=true;d.scrollIntoView({block:'start'});return}
 case 'shop':return shopping();
 case 'source':return modal('Справочник на 100 г',`<p>Б — белки, Ж — жиры, У — углеводы. Ссылки откроют карточку USDA FoodData Central или таблицу для гречки.</p><table class="foodtable"><thead><tr><th>Ингредиент</th>${thead}</tr></thead><tbody>${Object.values(F).sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(f=>`<tr><td><a href="${f.url||'https://fdc.nal.usda.gov/food-details/'+f.fdc+'/nutrients'}" target="_blank" rel="noreferrer">${f.name}</a><small>${f.unit} · ${f.fdc||'Скурихин'}</small></td>${cols(f)}</tr>`).join('')}</tbody></table>`);
 case 'catalog':{
  const r=api.restrictions(p);
  if(stopped())return modal("Занятия приостановлены",safety());const x=db.exercises.filter(x=>!api.reason(p,x,r,data.logs.filter(l=>l.pain).map(l=>l.exercise)));
  return modal('Доступные движения','<p>Справочник техники. Количество подходов и последовательность смотрите в расписании.</p>'+Object.entries({...G,cardio:'Кардио'}).map(([k,t])=>x.some(y=>y.groups[0]===k)?section(t,x.filter(y=>y.groups[0]===k).map(y=>'<h3>'+y.name+'</h3>'+(data.pictures?exercisePicture(y):'')+'<p>'+y.tech+'</p>').join('')):'').join(''))
 }
 case 'zoom':{const x=api.byId[v];if(dialog.open){modal(x.name,exercisePicture(x,true)+button('catalog','Вернуться к списку'))}else modal(x.name,exercisePicture(x,true));return}
 case 'pictures':data.pictures=!data.pictures;save();return render(false);
 case 'intake':return intake(v);
 case 'mass':return modal('Записать вес',`<form id="mass">${dateField(today())+input('kg','Масса тела, кг','number','','required step="0.1" min="25" max="320" inputmode="decimal"')}<p>Сравнивайте измерения в одинаковых условиях. За день сохраняется последнее значение.</p>${submit('Сохранить')}</form>`);
 case 'delMass':case 'delIntake':{const k=act==='delMass'?'mass':'diary';if(confirm('Убрать запись от '+nice(v)+'?')){data[k]=data[k].filter(l=>l.date!==v);save();render(false)}return}
 case 'adjust':{
 const candidate=api.build(p,today(),n);
 if(!candidate.menu?.week)return message('Не удалось подобрать два меню с этой поправкой.');
 const delta=candidate.targets.k-api.build(p,today(),0).targets.k;
 if(n&&Math.abs(delta-n)>1)return message('Поправка выходит за границы расчёта. Выберите меньший шаг.');
 data.change=n;plan=candidate;save();render(false);return message('Новая цель '+plan.targets.k+' ккал. Порции и покупки пересчитаны.')
 }
 case 'exportAll':return archive(allJSON());
 case 'export':return archive(JSON.stringify({...data,label:label()},null,2));
 case 'raw':return archive(localStorage.getItem(key));
 case 'import':if(dialog.open)dialog.close();return $('#import').click();
 case 'erase':
 if(damaged){if(confirm('Очистить повреждённое хранилище?')){try{localStorage.removeItem(key);serial='';damaged=false;render()}catch{message('Браузер заблокировал удаление.')}}return}
 if(!confirm('Удалить профиль «'+label()+'» вместе с его анкетой, дневником и планами? Отменить удаление нельзя.'))return;
 people.splice(active,1);switchTo(people.length?0:-1);if(!temporary)message('Профиль удалён с устройства. Скачанные копии сохранены.');return;
 case 'eraseAll':
 if(!confirm('Удалить ВСЕ профили и записи в этом приложении на устройстве? Это действие нельзя отменить.'))return;
 if(prompt('Для подтверждения напишите УДАЛИТЬ')!=='УДАЛИТЬ')return;
 people=[];switchTo(-1);if(!temporary)message('Все данные удалены. Скачанные файлы сохраняются.');return;
 default:return
 }
 render()
});
document.addEventListener('submit',e=>{
 e.preventDefault();const form=e.target;
 if(form.id==='survey'){
  collect();
  if(step===2&&(!api.dateOK(draft.start)||weekday(draft.start)!==0)){message('Для начала недели выберите понедельник.');form.elements.start.focus();return}
  if(step===0&&draft.age<18){draft.healthChecked=true;draft.confirm=true;finish();return}
  if(step===1&&api.screen({...draft,confirm:true},today()).stop.length){draft.confirm=true;finish();return}
  if(step<3){step++;render()}else finish();return
 }
 const fd=new FormData(form),value=k=>Number(fd.get(k)),date=fd.get('date');
 const put=(key,row)=>{data[key]=data[key].filter(l=>l.date!==row.date);data[key].push(row)};
 if(form.id==='log'){
 const w=session();if(w.stopped||w.date>today()||stopped())return;
 put('logs',{date:w.date,plan:p.start,block,week,day,exercise:fd.get('exercise'),pain:value('pain'),effort:value('effort')});tab='diary'
 }else if(form.id==='intake'){
 const f={date,desc:fd.get('desc'),p:value('p'),f:value('f'),c:value('c')};
 f.k=value('k')||api.round(4*f.p+9*f.f+4*f.c);put('diary',f)
 }else if(form.id==='mass')put('mass',{date,kg:value('kg')});
 dialog.close();save();render()
});
render();
if(!globalThis.BUNDLED&&'serviceWorker' in navigator){
 try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;ready=true;offlineLabel()}catch{ready=false;offlineLabel()}
}else offlineLabel();
})();
