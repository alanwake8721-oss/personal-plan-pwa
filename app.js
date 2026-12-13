'use strict';
(async()=>{
const $=s=>document.querySelector(s), main=$('#main'), nav=$('#tabs'), dialog=$('#dialog');
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const key='personal-plan-local-1', esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const el=(s,html)=>{ $(s).innerHTML=html };
let timer;
function message(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',4500)}
const paths=['conditions','exercises','meals','foods'];
let db;
try{db=globalThis.BUNDLED||Object.fromEntries(await Promise.all(paths.map(async k=>{const r=await fetch('./'+k+'.json');if(!r.ok)throw Error();return [k,await r.json()]})))}
catch{main.innerHTML='<h1>Не удалось открыть справочники</h1><p>Для первого запуска откройте ссылку приложения при подключённом интернете. Если вы открыли файл из архива, используйте отдельную копию для просмотра.</p>';return}
let pictureCopy=null;
const imagesReady=db.pictures?Promise.resolve(db.pictures):fetch('./pictures.json',{cache:'no-cache'}).then(async r=>{
 if(!r.ok)return {};
 if('serviceWorker' in navigator&&'caches' in globalThis)pictureCopy=r.clone();
 return r.json()
}).catch(()=>({}));
const earlyPictures=await Promise.race([imagesReady,new Promise(done=>setTimeout(()=>done(null),350))]);
photos=earlyPictures||{};
const api=createPlanner(db),C=db.conditions,F=db.foods,G=C.groups,meals=Object.fromEntries(db.meals.map(m=>[m.id,m]));
const today=()=>{let t=new Date();return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const weekday=d=>(new Date(d+'T12:00Z').getUTCDay()+6)%7, monday=()=>api.addDays(today(),-weekday(today()));
const nice=(s,year=false)=>new Date(s+'T12:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'UTC'}).replace(' г.','');
const num=n=>(Math.round(n*10)/10).toLocaleString('ru-RU'),dayNames=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'],days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const goal={loss:'Похудеть и укрепить мышцы',keep:'Сохранить вес',gain:'Набрать вес'},levels={new:'Начинаю или возвращаюсь',mid:'Тренируюсь регулярно',advanced:'Опытный уровень'},equip={home:'Дома без инвентаря',db:'Дом и гантели',gym:'Тренажёрный зал'},sport={easy:'Лёгкая',moderate:'Умеренная',hard:'Высокая'},diet={all:'Обычное питание',veg:'Вегетарианство с яйцами и молочными продуктами',fast:'Постное без животных продуктов'},price={1:'Экономно',2:'Средний бюджет',3:'Любой бюджет'},priority=['Устраивает','Важно','Акцент'];
const options={sex:{f:'Женский',m:'Мужской'},goal,active:{yes:'Да',no:'Нет'},level:levels,equipment:equip,intensity:sport,diet,budget:price,activity:{1.2:'1,2 · Почти всё время сижу',1.375:'1,375 · Лёгкая активность',1.55:'1,55 · Умеренно активный день',1.725:'1,725 · Много физической работы'},op:C.surgery};
const lists={ops:Object.fromEntries(Object.entries(C.surgery).filter(([id])=>id!=='none')),symptoms:C.symptoms,diseases:C.diseases,pain:C.pain,bans:C.bans,allergies:C.allergens,dislike:F};
const boolKeys=['steady','exam','cleared','rulesChecked','controlled','unmapped','healthChecked','confirm'];
const ranges={age:[1,105],height:[90,245],weight:[25,320],target:[25,320],maxWeight:[0,300],maxPulse:[0,230]};
const numbers={sessions:[1,2,3,4,5,6],duration:[35,45,60,75,90],meals:[3,4,5,6],cooking:[10,15,25,35,45],budget:[1,2,3],activity:[1.2,1.375,1.55,1.725]};
const blank=()=>({sex:'',age:'',height:'',weight:'',target:'',goal:'loss',percent:15,level:'new',active:'',activity:1.2,job:'',sleep:'23:00',wake:'07:00',usual:'',ops:[],healthNote:'',historyResolved:false,symptoms:[],diseases:[],pain:[],bans:[],op:'none',steady:false,exam:false,cleared:false,rulesChecked:false,controlled:false,unmapped:false,maxWeight:0,maxPulse:0,opDate:'',healthChecked:false,confirm:false,priorities:{},sessions:3,duration:60,equipment:'gym',intensity:'moderate',start:monday(),from:'08:00',to:'20:00',meals:4,cooking:45,budget:3,diet:'all',allergies:[],dislike:[]});
function valid(p){
 if(!p||Object.keys(blank()).some(k=>!own(p,k)))return false;
 const every=(obj,fn)=>Object.entries(obj).every(([k,v])=>fn(p[k],v,k));
 return every(ranges,(v,[a,b],k)=>k==='target'&&v===0||Number.isFinite(v)&&v>=a&&v<=b)&&Number.isInteger(p.age)&&
 every(numbers,(v,arr)=>arr.includes(v))&&every(options,(v,dict)=>own(dict,v)&&['number','string'].includes(typeof v))&&
 every(lists,(v,dict)=>Array.isArray(v)&&v.every(i=>typeof i==='string'&&own(dict,i)))&&
 boolKeys.every(k=>typeof p[k]==='boolean')&&typeof p.historyResolved==='boolean'&&
 ['sleep','wake','from','to'].every(k=>typeof p[k]==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(p[k]))&&
 ['job','usual','healthNote'].every(k=>typeof p[k]==='string'&&p[k].length<=300)&&
 api.dateOK(p.start)&&!weekday(p.start)&&(p.opDate===''||api.dateOK(p.opDate))&&
 ({loss:[10,15,20],gain:[5,7,10],keep:[0]})[p.goal].includes(p.percent)&&
 p.priorities&&Object.entries(p.priorities).every(([k,v])=>own(G,k)&&[0,1,2].includes(v))
}
const exerciseTypes={reps:'Повторения',each:'Повторения на каждую сторону',hold:'Удержание в секундах'};
const tagNames={external:'Есть вес или сопротивление тренажёра',grip:'Нужно держать рукоять или вес в руках',shoulder:'Нагрузка на плечи',overhead:'Руки поднимаются выше головы',armsupport:'Опора на руки',axial:'Нагрузка сверху вниз на позвоночник',hinge:'Наклон от бёдер',arch:'Прогиб спины',curl:'Сгибание корпуса вперёд',twist:'Разворот корпуса',pressure:'Сильное напряжение живота',strain:'Требует большого усилия',legload:'Опора на ноги стоя',knee:'Сгибание колена',deep:'Глубокое сгибание колена',hip:'Нагрузка на тазобедренный сустав',kneel:'Опора на колено',single:'Опора на одну ногу',floor:'Упражнение на полу',jump:'Прыжки',run:'Бег',neck:'Нагрузка на шею',advanced:'Для опытных'};
function extraValid(s){
 if(s.custom===undefined)s.custom=[];
 if(s.added===undefined)s.added={};
 if(!Array.isArray(s.custom)||!s.added||typeof s.added!=='object'||Array.isArray(s.added))return false;
 if(!s.custom.every(x=>typeof x.id==='string'&&/^mine[a-z0-9]{5,32}$/.test(x.id)&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=80&&typeof x.hint==='string'&&x.hint.trim()&&x.hint.length<=400&&typeof x.g==='string'&&own(G,x.g)&&typeof x.unit==='string'&&own(exerciseTypes,x.unit)&&typeof x.place==='string'&&own(equip,x.place)&&Array.isArray(x.tags)&&x.tags.every(k=>typeof k==='string'&&own(tagNames,k))))return false;
 const ids=new Set(s.custom.map(x=>x.id));
 return ids.size===s.custom.length&&Object.entries(s.added).every(([k,arr])=>/^[12]-[1-5]-[0-6]$/.test(k)&&Array.isArray(arr)&&arr.length<=6&&new Set(arr.map(x=>x.id)).size===arr.length&&arr.every(x=>
 typeof x.id==='string'&&(ids.has(x.id)||own(api.byId,x.id))&&Number.isInteger(x.sets)&&x.sets>=1&&x.sets<=4&&Number.isInteger(x.amount)&&x.amount>=1&&x.amount<=60&&[60,90,120,150,180].includes(x.rest)))
}
function manual(x){
 const t=new Set(x.tags);
 if(['legs','hips','calf'].includes(x.g))t.add('lower');
 if(['delts','chest','back','bi','tri'].includes(x.g))t.add('shoulder');
 if(x.g==='abs')t.add('pressure');
 if(x.place!=='home'){t.add('external');t.add('grip')}
 if(t.has('strain'))t.add('pressure');
 if(t.has('jump')||t.has('run'))t.add('impact');
 if(x.unit==='each')t.add('each');if(x.unit==='hold')t.add('static');
 return {custom:true,id:x.id,name:esc(x.title),plain:x.title,groups:[x.g],tech:esc(x.hint),equipment:x.place,tags:[...t],pictures:[]}
}
const itemById=id=>api.byId[id]||data.custom.map(manual).find(x=>x.id===id);
const logName=id=>itemById(id)?.name||'Сохранённое упражнение';
const manualRule=(x,w)=>{
 if(!x||!w||w.rest||w.stopped||w.mode==='move'||plan.stop.length||stopped())return 'На этот день нельзя добавить силовое упражнение.';
 if(x.groups[0]==='cardio')return 'Для этого упражнения откройте замену кардио.';
 if(x.custom&&w.restricted)return 'Сейчас в тренировку можно добавить только упражнения из нашей базы. У своего упражнения приложение не может проверить все ограничения. Его можно сохранить и обсудить со специалистом.';
 const reason=api.reason(p,x,api.restrictions(p),data.logs.filter(l=>l.pain).map(l=>l.exercise));
 if(reason)return reason;
 if(w.rows.some(r=>r.exercise.id===x.id))return 'Уже есть в занятии.';
 return ''
};
function addRow(w,a){
 const x=itemById(a.id),why=manualRule(x,w);if(why)return why;
 const hold=x.tags.includes('static')||x.id==='anti',each=x.tags.includes('each');
 const cap=(w.sore||w.week===5)?1:(w.restricted||p.level==='new'||p.active==='no')?2:4;
 if(a.sets>cap)return 'Для этого занятия максимум подходов — '+cap+'.';
 if(a.amount>(hold? (w.restricted?20:60):(w.restricted?12:20)))return 'Уменьшите число повторений или время удержания.';
 if(w.restricted&&a.rest<90)return 'Оставьте не менее 90 секунд на отдых.';
 const cost=Math.ceil(((hold?a.amount:a.amount*4)*(each?2:1)*a.sets+(a.sets-1)*a.rest+45)/60);
 const trim=Math.min(Math.max(0,w.minutes-5),Math.max(0,w.time+cost-p.duration));

 w.minutes-=trim;w.time-=trim;
 w.rows.push({exercise:x,key:w.code+'-extra',g:x.groups[0],sets:a.sets,reps:a.amount+(hold?' с':x.id==='breath'?' дыхательных циклов':'')+(each?' на сторону':''),rest:a.rest,effort:w.effort,manual:true,reason:'Добавлено вручную на этот день',original:null,alternatives:[]});
 w.time+=cost;
 w.absent=w.absent.filter(y=>!x.groups.includes(y.g));
 w.rows.forEach(r=>r.alternatives=r.alternatives.filter(y=>y.id!==x.id));
 return ''
}
function editsValid(s){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=(x,n)=>typeof x==='string'&&x.length<=n;
 const n=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 const id=x=>typeof x==='string'&&(own(api.byId,x)||/^mine[a-z0-9]{5,32}$/.test(x));
 const daysOK=(arr,fn)=>obj(arr)&&Object.entries(arr).every(([d,v])=>/^[12]-[1-5]-[0-6]$/.test(d)&&fn(v));
 const base=x=>obj(x)&&str(x.note,300)&&n(x.effort,1,10);
 const load=x=>base(x)&&n(x.sets,1,15)&&n(x.rest,0,900)&&n(x.amount,1,600)&&(x.warmReps===undefined||[0,15,20].includes(x.warmReps))&&(x.kg===null||Number.isFinite(x.kg)&&x.kg>=0&&x.kg<=1000);
 return daysOK(s.adjust,a=>obj(a)&&obj(a.items)&&Object.entries(a.items).every(([k,v])=>id(k)&&obj(v)&&(v.remove===true||load(v)))&&
  Array.isArray(a.order)&&a.order.length<=50&&a.order.every(id)&&(!a.cardio||base(a.cardio)&&id(a.cardio.id)&&n(a.cardio.minutes,0,180)))&&
  daysOK(s.coach,arr=>Array.isArray(arr)&&arr.length<=50&&arr.every(x=>obj(x)&&str(x.title,100)&&x.title.trim()&&str(x.note,300)&&['kg','sets','amount','rest','effort'].every(k=>x[k]===null||Number.isFinite(x[k])&&x[k]>=0&&x[k]<=1000)&&['reps','seconds','minutes'].includes(x.unit)))
}
function adjustments(code){return data.adjust[code]??={items:{},order:[]}}
const held=x=>x.tags.includes('static')||x.id==='anti';
const loaded=x=>x.tags.includes('external')&&!x.tags.includes('control')&&x.id!=='breath';
const dayCode=()=>block+'-'+week+'-'+day;
const maxEffort=w=>w.sore?w.effort:w.restricted?4:8;
const withinLimits=(a,w,x)=>a.effort<=maxEffort(w)&&(!a.kg||loaded(x)&&(!p.maxWeight||a.kg<=p.maxWeight))&&
 (!w.sore||a.sets<=1&&!a.kg)&&(!w.restricted||a.sets<=3&&a.rest>=90&&a.amount<=(held(x)?30:15));
function applyEdits(w){
 const a=data.adjust[w.code];if(!a)return;
 let seconds=0;
 w.rows=w.rows.filter(r=>{
  const x=r.exercise,v=a.items[x.id];if(!v)return true;
  const before=r.manual?Math.ceil(((held(x)?1:4)*parseInt(r.reps)*(x.tags.includes('each')?2:1)*r.sets+(r.sets-1)*r.rest+45)/60)*60:
    (x.tags.includes('each')?75:45)*r.sets+(r.sets-1)*r.rest+40;
  if(v.remove){seconds-=before;w.absent.push({x,g:r.g,why:'Убрано вручную'});return false}
  if(!withinLimits(v,w,x)){w.warning='После изменения ограничений или оценки в дневнике часть ваших настроек заменили на более лёгкий вариант.';return true}
  const tempo=(held(x)?1:4)*(x.tags.includes('each')?2:1);
  seconds+=v.sets===r.sets&&v.amount===parseInt(r.reps)?(v.rest-r.rest)*(v.sets-1):
   tempo*v.amount*v.sets+v.rest*(v.sets-1)+40-before;
  const warmReps=courseDose(x,w)?v.warmReps||0:0;
  if(warmReps)seconds+=warmReps*tempo+v.rest;
  Object.assign(r,{reps:r.reps.replace(/^\d+/,String(v.amount)),warmReps,sets:v.sets,kg:v.kg,rest:v.rest,effort:v.effort,note:v.note,edited:true});
  r.reason=[r.reason,'Настроено вручную'].filter(Boolean).join(' · ');
  return true
 });
 const rank=r=>{const i=a.order.indexOf(r.exercise.id);return i<0?100:i};
 w.rows.sort((x,y)=>rank(x)-rank(y));
 if(a.cardio&&a.cardio.id===w.cardio?.id){
  const c=a.cardio;
  if((!w.restricted&&!w.sore)||c.minutes<=w.minutes){
   w.time+=c.minutes-w.minutes;w.minutes=c.minutes;w.cardioNote=c.note;w.cardioEffort=Math.min(c.effort,4,w.effort)
  }else w.warning='Длительность кардио уменьшили с учётом ограничений.'
 }
 w.time=Math.max(w.warm+w.cool+w.minutes,w.time+Math.round(seconds/60))
}
const coachRows=()=>data.coach[dayCode()]||[];
const setCount=n=>n+(n===1?' подход':n<5?' подхода':' подходов');
const weightText=x=>x.kg!=null?' · '+x.kg.toLocaleString('ru-RU')+' кг':'';
const coachUnits={reps:'Повторения',seconds:'Секунды',minutes:'Минуты'};
function coachSheet(){
 const rows=coachRows(),locked=hasLog(day);
 return `<article class="card"><h2>План тренера</h2><small>${rows.length?'Согласованные упражнения':'Добавьте уже согласованные упражнения из каталога или впишите свои.'}</small>
 ${rows.map((r,i)=>`<div class="coachline" id="coach-${r.uid}">${r.moveId&&data.pictures&&photos[api.byId[r.moveId].pictures?.at(-1)]?'<img alt="" class="thumb" src="'+photos[api.byId[r.moveId].pictures.at(-1)]+'">':''}<h3>${i+1}. ${esc(r.title)}</h3><p>${[r.sets&&setCount(r.sets),r.amount&&coachUnits[r.unit]+' — '+r.amount,r.kg!=null&&r.kg.toLocaleString('ru-RU')+' кг',r.rest!=null&&'отдых '+r.rest+' с',r.effort&&'усилие '+r.effort+'/10'].filter(Boolean).join(' · ')}</p>${r.note?note(esc(r.note)):''}${locked?'':button('coachEdit','Изменить',i)}${rowMark(coachKey(r))}</div>`).join('')}
 ${locked?'<p>Занятие уже есть в дневнике.</p>':'<div class="actions">'+toolButton('coachLibrary','workout','Выбрать с фото','','primary')+button('coachEdit','+ Добавить упражнение','new')+'</div>'}</article>`
}
const editNumber=(key,title,val,min,max,optional=false)=>input(key,title,'number',val??'',`min="${min}" max="${max}" step="1" inputmode="numeric" ${optional?'':'required'}`);
const weightInput=kg=>input('kg','Общий вес, кг','text',kg==null?'':String(kg).replace('.',','),'inputmode="decimal" placeholder="Без веса"');
function coachLibrary(){
 const exclusions=api.restrictions(p);
 const skip=data.logs.filter(l=>l.pain).map(l=>l.exercise);
 const items=db.exercises.filter(x=>!api.reason(p,x,exclusions,skip)&&!coachRows().some(r=>r.moveId===x.id));
 modal('Упражнения для плана тренера',`<small>Только согласованные движения. Подходы и повторения указывает тренер.</small>
 <div class="pickTop"><input id="exerciseFilter" aria-label="Поиск упражнения" type="search" placeholder="Например, тяга или спина"><select id="groupFilter" aria-label="Группа мышц">${optionsHTML({all:'Все мышцы',...G,cardio:'Кардио'},'all')}</select><small id="foundCount"></small></div>
 <div class="libList">${items.map(x=>`<button type="button" class="libItem" data-act="coachPick" data-value="${x.id}" data-groups="${x.groups.join(' ')}">
 ${data.pictures&&photos[x.pictures?.[0]]?'<img loading="lazy" src="'+photos[x.pictures[0]]+'" alt="">':icon('workout')}
 <span><b>${x.name}</b><small>${x.groups.map(k=>G[k]||'Кардио').join(', ')}</small></span>${icon('arrow')}</button>`).join('')}</div>`);
 filterLibrary()
}
// Course 09.11, 01:22:24–01:23:19, graduation slides 4–6. Never overwrite an existing plan automatically.
function courseDose(x,w){
 if(!x||!w||w.restricted||w.sore||w.week===5||p.goal!=='loss'||p.equipment!=='gym')return null;
 const amount=({bench:20,raise:20,hyper:20,lat:20,low:20,fly:15,dcurl:20,biceps:20,ropes:20,seated:15,extension:15,prone:15,curl:15,out:15,calf:15})[x.id];
 if(!amount)return null;
 const warm=['bench','raise','hyper','calf'].includes(x.id)?0:amount;
 return {amount,warm}
}
function courseUI(r,w){
 const dose=courseDose(r.exercise,w);if(!dose)return '';
 const label=(dose.warm?'1 × '+dose.warm+' + ':'')+'3 × '+dose.amount;
 return `<details class="quickHelp" ${r.warmReps?'open':''}><summary>${glyph('workout')}По курсу · ${label}</summary>
 <small>Пример для снижения веса. Рабочий вес подберите заново с тренером. Не работайте до предела.</small>
 ${toolButton('courseDose','edit','Подставить схему',r.exercise.id)}
 ${select('warmReps','Лёгкий разминочный подход',{0:'Без дополнительного подхода',15:'1 × 15',20:'1 × 20'},r.warmReps||0)}</details>`
}
function editMovement(kind,id,ref=''){
 if(hasLog(day))return message('Это занятие уже в дневнике.');
 const manual=kind==='coach',cardio=kind==='cardio',w=manual?null:session();
 if(!manual&&(w.stopped||w.rest))return;
 const rows=manual?coachRows():w.rows;
 const index=manual?(id==='new'?-1:Number(id)):rows.findIndex(r=>r.exercise.id===id);
 const r=rows[index]||(ref?{moveId:ref,title:api.byId[ref].name,unit:api.byId[ref].groups[0]==='cardio'?'minutes':held(api.byId[ref])?'seconds':'reps'}:{}),x=cardio?w.cardio:r.exercise;
 if(!manual&&!x)return;
 const title=manual?(index<0?'Новое упражнение':'Изменить упражнение'):x.name;
 const cap=manual?10:cardio?Math.min(4,w.effort):maxEffort(w);
 const hold=!manual&&held(x),unit=manual?'Сколько за подход':hold?'Секунды':x.id==='breath'?'Вдохи и выдохи':x.tags.includes('each')?'Раз на сторону':'Повторения';
 const restricted=w?.restricted,showKg=manual||!cardio&&loaded(x);
 const fields=cardio?editNumber('minutes','Минуты',w.minutes,0,restricted||w.sore?w.minutes:180):
  editNumber('sets','Подходы',r.sets,1,w?.sore?1:restricted?3:15,manual)+
  editNumber('amount',unit,manual?r.amount:parseInt(r.reps),1,restricted?(hold?30:15):hold||manual?600:100,manual)+
  (showKg?weightInput(r.kg):'')+editNumber('rest','Отдых, с',r.rest,restricted?90:0,900,manual);
 const scope=!manual&&week<5?select('scope','Где изменить?',{one:'Только это занятие',cycle:'До конца этого цикла'},'one')+
  '<small>То же упражнение в тот же день недели. Проверьте лёгкую неделю.</small>':'';
 modal(title,`<form id="editMovement" data-kind="${kind}" data-id="${esc(id)}" data-ref="${r.moveId||''}">
 <small>${dayNames[day]}, ${nice(wday())} · Цикл ${block}, неделя ${week}</small>${index>=0&&!cardio?'<a class="toolsJump" href="#movementOrder" data-act="showOrder">'+glyph('cycle')+' Порядок и удаление</a>':''}
 ${manual&&r.moveId&&data.pictures?exercisePicture(api.byId[r.moveId]):''}
 ${!manual&&!cardio?courseUI(r,w):''}
 ${manual?input('title','Название упражнения','text',r.title||'','required placeholder="Введите название"')+select('unit','Как считать?',coachUnits,r.unit||'reps'):''}
 <div class="fields editfields">${fields+editNumber('effort','Усилие из 10',cardio?w.cardioEffort||cap:r.effort,1,cap,manual)}</div>
 ${showKg?'<small>Для гантелей укажите вес пары.'+(p.maxWeight?' Предел из анкеты — '+num(p.maxWeight)+' кг.':'')+'</small>':''}
 ${restricted&&!cardio?'<small>С учётом ограничений до 3 подходов, отдых от 90 с, усилие до '+cap+' из 10.</small>':''}
 ${input('note','Заметка','text',cardio?w.cardioNote||'':r.note||'','placeholder="Например, сиденье на отметке 4"')}
 ${scope}<div id="editError" role="alert"></div>
 <div class="pickerFooter">${button('close','Отмена')+submit('Сохранить')}</div></form>
 ${index>=0&&!cardio?`<div id="movementOrder" class="editTools"><b>Только в этом занятии</b><div class="actions">${(index?toolButton('shift','up','Выше',-1):'')+(index<rows.length-1?button('shift','↓ Ниже',1):'')+toolButton('removeMove','trash','Убрать',id,'danger')}</div>
 <small>Сначала сохраните изменения.</small></div>`:''}`)
}
function finishEdit(id,txt){
 dialog.close();const ok=save();render(false);
 const node=id&&$('#extra-'+id);
 if(node){node.open=true;node.scrollIntoView({block:'center'})}
 if(ok){const t=targetFor(burn(day));message(t?txt+' · Меню '+num(t.k)+' ккал':txt)}
}
function saveMovement(f){
 const {kind,id}=f.dataset,fd=new FormData(f),read=k=>String(fd.get(k)||'').trim();
 const warn=t=>{el('#editError',note(esc(t),'warn'));$('#editError').scrollIntoView({block:'center'})};
 if(hasLog(day))return warn('Выберите занятие без записи в дневнике.');
 const manual=kind==='coach',cardio=kind==='cardio';
 const n=k=>read(k)===''?null:Number(read(k).replace(',','.'));
 const a={note:read('note'),effort:n('effort')};
 if(cardio)Object.assign(a,{minutes:n('minutes'),id:session().cardio.id});
 else {
  Object.assign(a,{sets:n('sets'),rest:n('rest'),amount:n('amount'),kg:n('kg')});
  if(!manual&&read('warmReps'))a.warmReps=n('warmReps');
  if(read('kg')&&(!/^\d{1,4}([.,]\d{1,3})?$/.test(read('kg'))||a.kg>1000))return warn('Укажите вес в кг, например 7,5.');
  if(p.maxWeight&&a.kg>p.maxWeight)return warn('В анкете указан предел '+num(p.maxWeight)+' кг. Уменьшите вес.');
 }
 if(manual){
  a.title=read('title');a.unit=read('unit');if(f.dataset.ref&&a.title===api.byId[f.dataset.ref]?.name)a.moveId=f.dataset.ref;
  if(!a.title||a.title.length>100)return warn('Введите название до 100 знаков.');
  const rows=coachRows().slice();
  if(id==='new'&&rows.length>=50)return warn('В этом занятии уже 50 упражнений.');
  a.uid=id==='new'?uid():rows[Number(id)].uid;
  rows[id==='new'?rows.length:Number(id)]=a;
  data.coach[dayCode()]=rows;
  return finishEdit('','План тренера сохранён')
 }
 let count=0;
 for(let q=week;q<=(read('scope')==='cycle'?5:week);q++){
  const w=session(day,q);
  if(w.stopped||w.rest||data.logs.some(l=>l.date===w.date))continue;
  if(cardio){
   if(w.cardio?.id!==a.id||(w.sore||w.restricted)&&a.minutes>w.minutes||a.effort>Math.min(4,w.effort))continue;
   adjustments(w.code).cardio={...a}
  }else{
   const r=w.rows.find(r=>r.exercise.id===id);
   if(!r||!withinLimits(a,w,r.exercise))continue;
   adjustments(w.code).items[id]={...a}
  }
  count++
 }
 if(!count)return warn('Проверьте вес, усилие и объём с учётом ограничений в анкете и дневнике.');
 finishEdit(cardio?'cardio':id,read('scope')==='cycle'?'Занятий с изменениями — '+count:'Изменения сохранены')
}
function moveRow(delta){
 const f=$('#editMovement');if(!f||hasLog(day))return;
 const {kind,id}=f.dataset,manual=kind==='coach',rows=manual?coachRows():session().rows.map(r=>r.exercise.id);
 const i=manual?Number(id):rows.indexOf(id);
 if(i<0||!rows[i])return;
 if(delta===0){
  if(!confirm('Убрать упражнение только из этого занятия?'))return;
  if(manual)rows.splice(i,1);
  else if(session().rows[i].manual){
   data.added[dayCode()]=data.added[dayCode()].filter(a=>a.id!==id);
   delete adjustments(dayCode()).items[id]
  }else adjustments(dayCode()).items[id]={remove:true}
 }else{
  if(!rows[i+delta])return;
  [rows[i],rows[i+delta]]=[rows[i+delta],rows[i]];
  if(!manual)adjustments(dayCode()).order=rows
 }
 finishEdit(delta&&!manual?id:'',delta?'Порядок изменён':'Упражнение убрано')
}
function resetWorkout(){
 const code=dayCode();
 if(hasLog(day)||!confirm('Вернуть исходное занятие на '+nice(wday())+'? Ручные настройки, замены и добавления только этого дня будут отменены.'))return;
 delete data.adjust[code];delete data.added[code];
 for(const k of Object.keys(data.picks))if(k.startsWith(code+'-'))delete data.picks[k];
 save();render(false);message('Исходное занятие восстановлено')
}
function session(d=day,wk=week,cycle=block){
 const w=api.workout(p,wk,d,data.logs.map(l=>isCompleteLog(l)?l:{...l,incomplete:true}),data.picks,cycle);
 if(w.rest||w.stopped||!w.code)return w;
 w.omitted=[];
 for(const a of data.added[w.code]||[]){
  const why=addRow(w,a);
  if(why)w.omitted.push({id:a.id,why})
 }
 applyEdits(w);
 // A chosen coach entry takes precedence if automatic selection later returns the same movement.
 const manualIds=new Set((data.coach[w.code]||[]).map(r=>r.moveId).filter(Boolean));
 if(manualIds.size){
  w.rows=w.rows.filter(r=>!manualIds.has(r.exercise.id));
  if(manualIds.has(w.cardio?.id)){w.cardio=null;w.minutes=0}
  w.rows.forEach(r=>r.alternatives=r.alternatives.filter(x=>!manualIds.has(x.id)));
  w.cardioPool=w.cardioPool.filter(x=>!manualIds.has(x.id))
 }
 return w
}

const empty=()=>({version:1,profile:null,pantry:[],plates:{},solo:{},custom:[],added:{},adjust:{},coach:{},tracks:{},choice:{},picks:{},logs:[],diary:[],mass:[],change:0,pictures:true});
let data=empty(),damaged=false,temporary=false;
function parse(raw){
 const s=JSON.parse(raw),inRange=(n,a,b)=>typeof n==='number'&&n>=a&&n<=b,check=v=>{if(!v)throw Error('Формат данных не подходит')};
 if(s.profile&&s.profile.steady===undefined)s.profile.steady=false;
 if(s.profile){
  if(s.profile.ops===undefined)s.profile.ops=s.profile.op==='none'?[]:[s.profile.op];
  if(s.profile.historyResolved===undefined)s.profile.historyResolved=false;
  if(s.profile.healthNote===undefined)s.profile.healthNote='';
 }
 if(s.adjust===undefined)s.adjust={};
 if(s.coach===undefined)s.coach={};
 check(editsValid(s)&&checkPantry(s));
 check(extraValid(s)&&s.version===1&&valid(s.profile)&&typeof s.pictures==='boolean'&&[-200,-100,0,100,200].includes(s.change));
 const real=d=>api.dateOK(d)&&d<=today();
 check(checkTracks(s,real));
 for(const [code,rows] of Object.entries(s.coach)){
  rows.forEach((r,i)=>{
   if(r.uid===undefined)r.uid='old'+code.replaceAll('-','')+'n'+i;
   check(typeof r.uid==='string'&&/^[a-z0-9]{2,40}$/.test(r.uid))
  });
  check(new Set(rows.map(r=>r.uid)).size===rows.length&&rows.every(r=>r.moveId===undefined||typeof r.moveId==='string'&&own(api.byId,r.moveId)))
 }
 for(const arr of [s.diary,s.mass,s.logs])check(Array.isArray(arr)&&arr.length<=5000&&arr.every(x=>real(x.date))&&new Set(arr.map(x=>x.date)).size===arr.length);
 for(const l of s.logs)check(api.dateOK(l.plan)&&[1,2].includes(l.block)&&[1,2,3,4,5].includes(l.week)&&Number.isInteger(l.day)&&inRange(l.day,0,6)&&l.date===api.addDays(l.plan,(l.block-1)*35+(l.week-1)*7+l.day)&&inRange(l.pain,0,10)&&inRange(l.effort,1,10)&&typeof l.exercise==='string'&&(own(api.byId,l.exercise)||s.custom.some(x=>x.id===l.exercise))&&(!l.reviewed||l.reviewed===true));
 for(const f of s.diary)check(['k','p','f','c'].every(k=>inRange(f[k],0,20000))&&typeof f.desc==='string'&&f.desc.length<=300);
 for(const f of s.mass)check(inRange(f.kg,25,320));
 check(Object.entries(s.choice).every(([k,v])=>/^[0-6]$/.test(k)&&[0,1].includes(v)));
 check(Object.entries(s.picks).every(([k,v])=>/^[12]-[1-5]-[0-6]-[a-z]+$/.test(k)&&typeof v==='string'&&own(api.byId,v)));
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
 graph='weeks';trackExercise='';
 active=i;data=entry()?.data||empty();damaged=false;draft=null;adding=false;tab='home';
 if(dialog.open)dialog.close();save();rebuild();if(p)resetDate();render()
}
function peoplePanel(){
 modal('Мои профили',`<p>Для себя и для клиентов. Каждый план, меню и дневник хранится отдельно на этом устройстве.</p>${primary('newPerson','+ Добавить человека')}
 <div class="people">${people.map((a,i)=>button('person',`<span class="avatar">${esc(a.name[0].toUpperCase())}</span><span>${esc(a.name)}<small>${i===active?'Сейчас открыт':'Открыть профиль'}</small></span>${icon(i===active?'check':'arrow')}`,i,'person')).join('')}</div>
 ${p?button('rename','Изменить имя')+button('exportAll','Копия всех профилей'):''} ${button('import','Добавить из копии')}
 <p>Профили без пароля. Данные о здоровье вносите с согласия клиента.</p>`)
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
const symbols={
 search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
 edit:'M15 5l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15z',
 cycle:'M5 6h14a3 3 0 0 1 3 3v2M8 3 5 6l3 3m11 9H5a3 3 0 0 1-3-3v-2m14 2 3 3-3 3',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 15l3 3 5-5',
 reset:'M4 4v6h6M4 10A8.5 8.5 0 1 1 5 17',
 plus:'M12 5v14M5 12h14',users:'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M8.5 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8M16 4q6 3.5 0 7m2 3q4 1 4 6',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14M10 10v7m4-7v7',
 clock:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 2',
 target:'M12 3a9 9 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0M12 12l8-8',
 info:'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.4',
 pic:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l6-6 4 4 3-3 5 5M15 7a1 1 0 1 0 .01 0',
 pulse:'M2 12h5l3-8 4 16 3-8h5',
 scale:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M7 9q5-4 10 0M12 12l2-4',
 alert:'M10.5 4a1.7 1.7 0 0 1 3 0L22 19q1 2-2 2H4q-3 0-2-2zM12 10v4m0 3v.2',
 warm:'M3 17h18M6 17a6 6 0 0 1 12 0M12 4v3M5 7l2 2M19 7l-2 2M6 21h12',
 cool:'M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 0-3-3M4 16h8a3 3 0 1 1-3 3',
 phone:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M10.5 18h3',
 score:'M12 3a9 9 0 1 0 .01 0M8 14q4 5 8 0M9 9v1m6-1v1'
};
const glyph=k=>own(symbols,k)?`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`:icon(k);
const toolButton=(act,ic,txt,key='',style='soft')=>button(act,glyph(ic)+' '+txt,key,style);
const simpleInfo=(title,body,ic='info')=>`<details class="quickHelp ${ic==='alert'?'risk':''}"><summary>${glyph(ic)}${title}</summary>${body}</details>`;
const heading=(cap,title)=>`<h1>${title}</h1>`;
const optionsHTML=(obj,v)=>Object.entries(obj).map(([k,a])=>`<option value="${k}" ${String(v)===k?'selected':''}>${esc(a.name||a)}</option>`).join('');
const input=(k,name,type='text',v=draft?.[k]??'',extra='required')=>`<label class="field">${name}<input name="${k}" type="${type}" value="${esc(v)}" ${extra} ${type==='text'?'maxlength="300"':''}></label>`;
const numeric=(k,name,optional=false)=>input(k,name,'number',optional&&!draft[k]?'':draft[k],`min="${optional&&k!=='target'?1:ranges[k][0]}" max="${ranges[k][1]}" step="${k==='age'||k==='maxPulse'?1:0.1}" inputmode="decimal" ${optional?'':'required'}`);
const select=(k,name,obj=options[k],v=draft[k])=>`<label class="field">${name}<select required name="${k}">${v===''?'<option value="">Выберите</option>':''}${optionsHTML(obj,v)}</select></label>`;
const seq=(k,name,end='')=>select(k,name,Object.fromEntries(numbers[k].map(n=>[n,n+end])));
const pickLabel=(k,id)=>lists[k][id].name||lists[k][id];
const pickNames=(k,keys)=>keys.length?keys.map(id=>pickLabel(k,id)).join(' · '):'Ничего не выбрано';
const checks=(k,title)=>`<div class="picker">${button('picker',`<span><b>${title}</b><small id="picked-${k}">${esc(pickNames(k,draft[k]))}</small></span><i aria-hidden="true">⌄</i>`,k,'selectBox')}</div>`;
const fold=s=>String(s).toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
let pickState=null;
function openPicker(k,title){
 pickState={k,keys:new Set(draft[k])};
 modal(title,`<div class="pickTop"><input type="search" aria-label="Поиск по списку" id="finditem" placeholder="Начните вводить название"><div class="line"><small id="selectionCount"></small>${button('clearPicker','Снять выбор','','link')}</div></div><div class="menuOptions">${Object.keys(lists[k]).map(id=>button('toggleItem',`<span>${esc(pickLabel(k,id))}</span>${icon('check')}`,id,'pickrow')).join('')}</div>
 <p hidden id="noitems">Совпадений нет. Попробуйте другое слово или найдите пункт «Другое».</p>
 <div class="pickerFooter">${button('close','Отмена')+primary('applyPicker','Готово')}</div>`);
 markPicked()
}
function markPicked(){
 for(const b of dialog.querySelectorAll('.pickrow'))b.setAttribute('aria-pressed',String(pickState.keys.has(b.dataset.value)));
 $('#selectionCount').textContent='Выбрано — '+pickState.keys.size
}
function updateConditions(){
 const f=$('#survey');if(!f||step!==1)return;
 const ops=draft.ops;
 f.elements.opDate.closest('label').hidden=!ops.length;
 f.elements.opDate.disabled=!ops.length;
 f.elements.cleared.closest('label').hidden=!(ops.length||draft.diseases.some(k=>['heart','rhythm','metabolic'].includes(k)));
 f.elements.exam.closest('label').hidden=!draft.diseases.includes('diast');
 f.elements.controlled.closest('label').hidden=!draft.diseases.includes('bp');
}
const careField=(k,title,yes)=>select(k,title,{no:'Пока не знаю',yes},draft[k]?'yes':'no');
document.addEventListener('input',e=>{
 if(e.target.id==='pantryQuery')renderFoods(e.target.value);
 if(e.target.id==='foodSearch')renderFoods(e.target.value,true);
 if(e.target.form?.id==='productLabel')previewLabel(e.target.form);
 if(e.target.form?.id==='weighFood')previewWeight(e.target.form);
 if(e.target.id==='finditem'){
  const q=fold(e.target.value);let count=0;
  for(const a of dialog.querySelectorAll('.pickrow')){
   a.hidden=pickState?.k==='dislike'?!matchFood(a.textContent,foodTerms(q)):!fold(a.textContent).includes(q);if(!a.hidden)count++
  }
  $('#noitems').hidden=count>0
 }
 if(e.target.id==='exerciseFilter')filterLibrary();
 if(step===1&&draft&&e.target.closest('#survey'))updateConditions()
});
const section=(cap,content,open=false)=>`<details class="card" ${open?'open':''}><summary>${cap}</summary>${content}</details>`;
const submit=title=>`<button type="submit" class="primary">${title} ${icon('arrow')}</button>`;
const policy='Анкета и дневник остаются в этом браузере на этом устройстве. Сервер не получает ваши ответы. После очистки данных браузера записи могут исчезнуть. В профиле можно сохранить копию или удалить записи. Защитите устройство паролем.';
function welcome(){
 return `<article class="welcome editorial"><div><div class="kicker light">Тренировки и питание</div><h1>Ваш план на&nbsp;пять недель</h1><p>Тренировки, меню и прогресс.</p>
 ${button('edit','Заполнить анкету '+icon('arrow'),'','peach')}</div>
 ${heroArt()}</article>
 <div class="features">${[['lock','Ваши настройки','Подходы, вес и отдых'],['workout','Зал или дом','Упражнения под ваш инвентарь'],['food','Меню и покупки','Порции и список продуктов']].map(([i,t,s])=>`<article>${icon(i)}<div><h3>${t}</h3><span>${s}</span></div></article>`).join('')}</div>
 ${simpleInfo('Как хранятся данные','<p>'+policy+'</p>','lock')}<div class="actions">${button('people','Я тренер')+button('import','Загрузить копию')+button('about','Как всё устроено')}</div>`
}
const percentSelect=()=>select('percent','На сколько изменить питание относительно расхода',({loss:{10:'−10%',15:'−15%',20:'−20%'},gain:{5:'+5%',7:'+7%',10:'+10%'},keep:{0:'На уровне расхода'}})[draft.goal]);
const mapHTML=()=>`<div class="muscle-map">${bodyMap(draft.priorities)}<div><div class="legend">${priority.map((s,i)=>`<span class="lv${i}">${s}</span>`).join('')}</div>
 ${Object.entries(G).map(([k,v])=>`<div class="muscle-line"><b>${v}</b> <div>${priority.map((q,i)=>`<button aria-label="${v}, ${q}" aria-pressed="${(draft.priorities[k]||0)===i}" type="button" data-act="priority" data-value="${k}${i}" class="lv${i}"></button>`).join('')}</div></div>`).join('')}</div></div>`;
function questionnaire(){
 const contents=[
 ()=>`<article class="card quick">
 ${input('nickname','Имя или псевдоним','text',nickname,'placeholder="Можно оставить пустым"')}
 <div class="fields">${select('sex','Пол')+numeric('age','Возраст, лет')+numeric('height','Рост, см')+numeric('weight','Вес, кг')}</div>
 ${select('goal','Цель')+numeric('target','Желаемый вес, кг · по желанию',true)}
 ${select('active','За последние 3 месяца тренировались по 30 минут от 3 раз в неделю?')}
 <div class="fields">${select('level','Опыт')+select('activity','Активность без тренировок')}</div>
 <small>Для анкеты клиента нужно его согласие.</small></article>
 <details class="card optional"><summary>Режим дня и привычки</summary>
 ${input('job','Работа и график','text',draft.job,'placeholder="Например, за компьютером"')}
 <div class="fields">${input('sleep','Засыпаю','time')+input('wake','Просыпаюсь','time')}</div>
 ${input('usual','Привычное питание','text',draft.usual,'placeholder="Например, обедаю на работе"')}</details>`,
 ()=>`<article class="card quick"><small>Заполните при необходимости.</small>
 ${checks('diseases','Диагнозы и состояния')+checks('pain','Где болит?')+checks('bans','Какие движения исключить?')+checks('ops','Операции')}
 ${input('opDate','Последняя операция · дата по желанию','date',draft.opDate,'max="'+today()+'"')}
 ${careField('cleared','Допустимая нагрузка','Врач разрешил занятия с ограничениями из анкеты')+careField('exam','Нагрузка при диастазе','Подобрана со специалистом')+careField('controlled','Давление','Под контролем врача')}
 ${draft.symptoms.length?careField('historyResolved','Прежние отметки о самочувствии','Вопрос решён со специалистом'):''}
 <details class="optional" ${draft.maxWeight||draft.maxPulse||draft.healthNote||draft.unmapped?'open':''}><summary>Вес, пульс и другие ограничения</summary>
 <div class="fields">${numeric('maxWeight','Вес до, кг',true)+numeric('maxPulse','Пульс до, уд/мин',true)}</div>
 ${input('healthNote','Заметка для тренера','text',draft.healthNote,'placeholder="Например, тяжело долго стоять"')}
 <small>Исключите движения через список выше.</small>
 ${draft.unmapped?select('unmapped','Другие ограничения из прежней анкеты',{yes:'Учитывать при подборе',no:'Больше не актуальны'},'yes'):''}</details></article>`,
 ()=>`<article class="card quick">${select('equipment','Где занимаетесь?')}
 <div class="fields">${seq('sessions','Раз в неделю')+seq('duration','На занятие',' мин')}</div>
 <details class="optional" ${draft.intensity!=='moderate'||draft.start!==monday()?'open':''}><summary>Нагрузка и дата начала</summary>${select('intensity','Желаемая нагрузка')+input('start','Начало цикла, понедельник','date')}</details>
 </article>
 <article class="card"><h2 class="hasIcon">${glyph('target')} Какие мышцы укрепить?</h2><small>Нажмите на мышцу.</small>
 <div id="map">${mapHTML()}</div></article>
 <article class="card quick"><h2 class="hasIcon">${icon('meal')} Питание</h2>${checks('allergies','Аллергии и исключения')}
 <details class="optional"><summary>Меню, время и бюджет</summary>
 ${checks('dislike','Какие продукты убрать?')+seq('meals','Приёмов пищи в день')}
 <div class="fields">${input('from','Первый приём','time')+input('to','Последний приём','time')}</div>
 ${select('diet','Тип питания')+seq('cooking','Время на блюдо',' мин')+select('budget','Бюджет на продукты')}<div id="percent">${percentSelect()}</div></details>
 <small>При тяжёлой аллергии обсудите рацион с врачом. Проверяйте состав на упаковке.</small></article>
 <small>Данные хранятся в этом браузере.</small>`
 ];
 return `<div class="steps">${[0,1,2].map(i=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div>${heading('Анкета · '+(step+1)+' из 3',['О вас и вашей цели','Здоровье и ограничения','Тренировки и питание'][step])}
 <form id="survey">${contents[step]()}<div class="actions sticky">${button(step?'prev':'cancel',step?'Назад':'Отмена')+submit(step===2?'Составить план':'Дальше')}</div></form>`
}
function collect(){
 const form=$('#survey'),fd=new FormData(form);if(fd.has('nickname'))nickname=cleanName(fd.get('nickname'));
 for(const k of Object.keys(draft))if(form.elements.namedItem(k)){
  if(own(lists,k))draft[k]=fd.getAll(k);
  else if(boolKeys.includes(k)||k==='historyResolved')draft[k]=fd.get(k)==='yes';
  else if(own(ranges,k)||own(numbers,k)||k==='percent') draft[k]=Number(fd.get(k));
  else if(['sleep','wake','from','to'].includes(k))draft[k]=String(fd.get(k)).slice(0,5);
  else draft[k]=fd.get(k)
 }
 draft.op=draft.ops[0]||'none';
 if(draft.op==='none')draft.opDate='';
 draft.healthNote=draft.healthNote.trim();
 if(draft.goal==='keep')draft.target=draft.weight;
}
function finish(){
 if(!valid(draft)){message('Проверьте поля анкеты.');return}
 if(adding||!entry()){data=empty();const name=unique(nickname);people.push({name,data});active=people.length-1}
 else entry().name=unique(nickname||label(),active);
 data.profile=draft;draft=null;adding=false;data.choice={};data.change=0;save();rebuild();resetDate();tab='home';render()
}
const wday=(d=day)=>api.addDays(p.start,(block-1)*35+(week-1)*7+d);
const hasLog=d=>data.logs.find(l=>l.date===wday(d));
const stopped=()=>data.logs.find(x=>x.pain>=4&&!x.reviewed);
const training=d=>api.scheduledDays(p).includes(d);
const phase=['Знакомство с техникой','Добавляем подходы','Добавляем повторения','Самая активная неделя','Лёгкая неделя для отдыха'];
const names={all:'Всё тело',top:'Спина, грудь и руки',low:'Ноги и ягодицы',move:'Лёгкое кардио'};
const macros=v=>`<div class="stats">${[['k','ккал'],['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г']].map(([k,label])=>`<div><b>${k==='k'?num(Math.round(v[k])):num(v[k])}</b><small>${label}</small></div>`).join('')}</div>`;
// Outcomes are dated facts. A quick check never invents an effort or pain score.
const statusText={dot:'По плану',part:'Начато',done:'Выполнено',missed:'Пропуск',rest:'Отдых'};
const coachKey=r=>'m_'+r.uid;
const tracked=(w=session())=>{
 const rows=coachRows().map(r=>({key:coachKey(r),label:r.title,kg:r.kg}));
 if(w.rest||w.stopped||stopped())return rows;
 for(const r of w.rows)rows.push({key:'s_'+r.exercise.id,label:r.exercise.plain||r.exercise.name,kg:r.kg??null});
 if(w.cardio&&w.minutes)rows.push({key:'c_'+w.cardio.id,label:w.cardio.name,kg:null});
 return rows
};
function checkTracks(s,real){
 if(s.tracks===undefined)s.tracks={};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(!obj(s.tracks)||Object.keys(s.tracks).length>5000)return false;
 return Object.entries(s.tracks).every(([d,t])=>real(d)&&obj(t)&&['clear','part','done','missed'].includes(t.state)&&obj(t.items)&&Object.keys(t.items).length<=120&&
  Object.entries(t.items).every(([k,r])=>/^[scm]_[A-Za-z0-9_-]{1,70}$/.test(k)&&obj(r)&&typeof r.label==='string'&&r.label.length<=300&&['done','missed'].includes(r.state)&&(r.kg===null||Number.isFinite(r.kg)&&r.kg>=0&&r.kg<=1000)))
}
function dayState(date,scheduled){
 const t=data.tracks[date];
 if(t&&t.state!=='clear')return t.state;
 if(!t&&data.logs.some(l=>l.date===date))return 'done';
 return scheduled?'dot':'rest'
}
const hasPlan=(b,q,d)=>training(d)||!!data.coach[b+'-'+q+'-'+d]?.length;
const currentState=()=>dayState(wday(),hasPlan(block,week,day));
const isCompleteLog=l=>!data.tracks[l.date]||data.tracks[l.date].state==='done';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function saveTrack(rows,items,state){
 const date=wday();
 if(!state){
  const n=rows.filter(r=>items[r.key]?.state==='done').length;
  const skip=rows.filter(r=>items[r.key]?.state==='missed').length;
  state=!n&&!skip?'clear':n+skip<rows.length?'part':n?'done':'missed'
 }
 if(state==='clear'&&!hasLog(day))delete data.tracks[date];
 else data.tracks[date]={state,items}
}
function markTrack(value,source){
 const date=wday();
 if(date>today())return;
 const rows=tracked(),prev=data.tracks[date],items={};
 if(!rows.length&&!hasPlan(block,week,day)&&!prev&&!hasLog(day))return;
 for(const r of rows)if(prev?.items[r.key])items[r.key]=prev.items[r.key];
 if(value==='clear'){
  if(prev&&Object.keys(prev.items).length>1&&!confirm('Снять отметки за '+nice(date)+'? План и оценка самочувствия сохранятся.'))return;
  saveTrack(rows,{},'clear')
 }else{
  const [kind,key]=value.split(':');if(!['done','missed'].includes(kind))return;
  if(key){
   const r=rows.find(x=>x.key===key);if(!r)return;
   if(items[key]?.state===kind)delete items[key];
   else items[key]={label:r.label,kg:r.kg,state:kind};
   saveTrack(rows,items)
  }else{
   if(Object.values(items).some(r=>r.state!==kind)&&!confirm('Заменить отметки всех упражнений за '+nice(date)+'?'))return;
   if(kind==='missed'&&hasLog(day)&&!confirm('Изменить статус на «Пропуск»? Оценка самочувствия останется в дневнике.'))return;
   for(const r of rows)items[r.key]={state:kind,label:r.label,kg:r.kg};
   saveTrack(rows,items,kind)
  }
 }
 const y=source.getBoundingClientRect().top;
 const toggles=[...main.querySelectorAll('details')].map(e=>e.open);
 const ok=save();render(false);
 main.querySelectorAll('details').forEach((e,i)=>{if(i<toggles.length)e.open=toggles[i]});
 const next=[...main.querySelectorAll('[data-act=mark]')].find(e=>e.dataset.value===value)||$('#dayTrack');
 if(next){next.focus({preventScroll:true});window.scrollBy(0,next.getBoundingClientRect().top-y)}
 if(ok){const status=currentState(),n=Object.values(data.tracks[date]?.items||{}).filter(x=>x.state==='done').length;
  message(nice(date)+' · '+statusText[status]+(rows.length&&status!=='dot'?' · '+n+' из '+rows.length:''))}
}
const legend=()=>'<div class="daykey"><span>План</span><span>Готово</span><span>Пропуск</span><span>Отдых</span></div>';
const chartIcon='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 16v-4m6 4V8m6 8V3"/></svg>';
function dayTrack(w=session()){
 const date=wday(),s=currentState(),rows=tracked(w),t=data.tracks[date],list=Object.values(t?.items||{});
 const done=list.filter(x=>x.state==='done').length,skip=list.length-done,active=s!=='rest'&&date<=today();
 const total=Math.max(list.length,rows.length);
 const line=s==='part'?'Начато':s==='dot'&&date<today()?'Без отметки':statusText[s];
 const current=total&&list.length?' · '+done+' из '+total:'';
 const controls=active&&(rows.length||s==='done'||s==='missed')?(s==='done'||s==='missed'?toolButton('mark','reset','Снять отметку','clear','undoMark'):toolButton('mark','check',s==='part'?'Готово всё':'Выполнено','done','yesMark')+toolButton('mark','close','Пропуск','missed','noMark')):'';
 return `<section id="dayTrack" class="dayTrack ${s}" tabindex="-1">
 <div class="trackTitle"><strong>${nice(date)} · ${line}</strong>${button('progress',chartIcon+' Прогресс','','seeProgress')}</div>
 ${active&&current?`<div class="progressRule" aria-hidden="true"><i style="width:${100*done/total}%"></i><i style="width:${100*skip/total}%"></i></div><div class="trackNums">Выполнено ${done} из ${total}${skip?' · пропущено '+skip:''}</div>`:''}
 ${controls?'<div class="markActions">'+controls+'</div>':''}
 ${active&&s==='done'&&hasLog(day)&&!t?'<small>Есть общая оценка занятия.</small>':''}
 ${s!=='rest'&&!active?'<small>Отметить можно с '+nice(date)+'</small>':''}
 ${!rows.length&&active?'<small>'+(s==='done'?'Занятие отмечено целиком, упражнения не записаны.':'Сначала добавьте упражнения.')+'</small>':''}
 </section>`
}
function rowMark(key){
 if(wday()>today())return '';
 const v=data.tracks[wday()]?.items[key]?.state;
 const act=(s,title)=>`<button type="button" class="${s==='done'?'yesMark':'noMark'}" data-act="mark" data-value="${s}:${key}" aria-pressed="${s===v}">${icon(s==='done'?'check':'close')}${title}</button>`;
 return `<div class="rowMark">${act('done',v==='done'?'Выполнено':'Готово')+act('missed',v==='missed'?'Пропущено':'Пропуск')}</div>`
}
function strip(food=false){
 const active=food?foodDay:day;
 return `<div class="weekstrip">${days.map((v,i)=>{
  const date=wday(i),s=food?'':dayState(date,hasPlan(block,week,i));
  return `<button data-act="${food?'foodday':'day'}" data-value="${i}" aria-pressed="${active===i}" class="${s}" ${food?'':'aria-label="'+dayNames[i]+', '+nice(date)+' · '+statusText[s]+'"'}>${v}<b>${Number(date.slice(8))}</b></button>`
 }).join('')}</div>`+(food?'':legend())
}
const firstLogs=()=>data.logs.filter(l=>l.plan===p.start&&l.block===1&&training(l.day));
const mayProgress=()=>firstLogs().length===api.scheduledDays(p).length*5&&firstLogs().every(l=>isCompleteLog(l)&&l.pain===0&&l.effort<=7);
const exerciseLine=w=>w.rest?'День восстановления':w.stopped?'План тренера':(w.hips?'Верх тела сидя':names[w.mode])+' · '+w.time+' мин';
const list=(arr)=>`<ul>${arr.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`;
function limited(){
 const reasons=p.diseases.filter(k=>['heart','rhythm','metabolic'].includes(k)).map(k=>C.diseases[k].name);
 const intensity=reasons.length&&!p.cleared;
 if(tab==='workout'||tab==='home')return `${heading('Цикл '+block+' · Неделя '+week+' из 5','Конструктор занятий')}
 <div class="switch">${[1,2].map(n=>button('block','Цикл '+n,n,block===n?'chosen':'')).join('')}</div>
 <div class="weeks">${phase.map((s,i)=>button('week',String(i+1),i+1,week===i+1?'chosen':'')).join('')}</div>${strip()}
 <div class="line"><h2>${dayNames[day]}, ${nice(wday())}</h2><b>${hasPlan(block,week,day)?'Занятие':'Отдых'}</b></div>
 ${dayTrack()}${note((intensity?'<b>'+esc(reasons.join(', '))+'</b>':'')+list(plan.stop),'warn')}
 <div class="actions">${toolButton('healthEdit','edit',intensity?'Уточнить нагрузку':'Проверить ограничения','','primary')}${toolButton('import','upload','Из копии')}</div>
 ${coachSheet()}${energyStrip(session())}${sectionDetails()}${safety()}`;
 if(tab==='food')return food();
 if(tab==='profile')return heading('Мои данные','Профиль')+primary('healthEdit','Уточнить ограничения')+button('edit','Вся анкета')+pantryBar()+storagePanel();
 return diary()
}
const safety=()=>simpleInfo('При боли остановитесь','<p>'+'Остановитесь при боли, головокружении, необычной одышке или слабости. При боли в груди, обмороке или выраженной одышке вызовите экстренную помощь. '+(p.diseases.includes('diast')?'При диастазе прекратите упражнение и при появлении валика по средней линии живота. Обсудите технику со специалистом. ':'')+'Не задерживайте дыхание. Приложение не заменяет врача.'+'</p>','alert');
const jump=(a,t)=>button('tab',t+' '+icon('arrow'),a,'link');
const planOffset=()=>(block-1)*35+(week-1)*7+day;
function dayAt(offset){
 const b=1+Math.floor(offset/35),q=1+Math.floor(offset%35/7),d=offset%7;
 return {b,q,d,code:b+'-'+q+'-'+d,date:api.addDays(p.start,offset)}
}
function nearbyDay(){
 const start=planOffset();
 for(const step of [1,-1]){
  for(let i=start+step;i>=0&&i<70;i+=step){
   const {b,q,d}=dayAt(i);
   if(hasPlan(b,q,d))return i
  }
 }
 return start
}
function exerciseList(w){
 const current=planOffset(),offset=w.rest&&!coachRows().length&&!stopped()?nearbyDay():current;
 const {b,q,d,date,code}=dayAt(offset),alternative=offset!==current;
 const s=alternative?session(d,q,b):w;
 const plain=stopped()||s.stopped||s.rest,rows=[];
 for(const r of data.coach[code]||[])rows.push({anchor:'coach-'+r.uid,label:esc(r.title),x:r.moveId?api.byId[r.moveId]:null,info:[r.sets&&setCount(r.sets),r.amount&&r.amount+({seconds:' с',minutes:' мин',reps:' раз'}[r.unit])].filter(Boolean).join(' · ')+weightText(r),key:coachKey(r)});
 if(!plain){
  for(const r of s.rows)rows.push({anchor:'extra-'+r.exercise.id,label:r.exercise.name,info:(r.warmReps?'1 × '+r.warmReps+' + ':'')+r.sets+' × '+r.reps+weightText(r),key:'s_'+r.exercise.id,x:r.exercise});
  if(s.minutes&&s.cardio)rows.push({anchor:'extra-cardio',label:s.cardio.name,info:'Кардио · '+s.minutes+' мин',key:'c_'+s.cardio.id,x:s.cardio})
 }
 const head=alternative?(offset>current?'Следующая тренировка':'Последняя тренировка'):'Упражнения';
 const title=alternative?dayNames[d]+', '+nice(date):plain?'План тренера':exerciseLine(s);
 return `<article class="card planList">
  <button type="button" class="viewPlan" data-act="openMoves" data-value="${offset}"><span><strong>${head}${rows.length?' · '+rows.length:''}</strong><small>${title}</small></span>${icon('arrow')}</button>
  ${rows.map((r,i)=>{
   const pic=data.pictures&&photos[r.x?.pictures?.at(-1)],status=data.tracks[date]?.items[r.key]?.state;
   return `<button type="button" class="viewMove" data-act="openMoves" data-value="${offset}~${esc(r.anchor)}">
    ${pic?'<img alt="" class="thumb" src="'+pic+'">':'<span class="index">'+(i+1)+'</span>'}
    <span class="moveInfo"><b>${r.label}</b><small>${r.info}</small></span>
    ${status?'<span class="moveStatus '+status+'" aria-label="'+statusText[status]+'">'+icon(status==='done'?'check':'close')+'</span>':icon('arrow')}
   </button>`
  }).join('')}
  ${rows.length?'':button('openMoves',plain?'Открыть план тренера':'Открыть занятие',offset)}
 </article>`
}
function openMoves(value){
 const [raw,anchor]=value.split('~'),index=Number(raw);
 if(!Number.isInteger(index)||index<0||index>=70)return;
 const {b,q,d}=dayAt(index);
 block=b;week=q;day=foodDay=d;tab='workout';
 render();
 const move=anchor&&document.getElementById(anchor);
 if(move?.matches('details.exercise'))move.open=true;
 const target=move||$('#moveList')||$('.coachline')||$('.workTotal');
 if(!target)return;
 const aim=target.closest('.exerciseTrack')||target;
 const control=move?.querySelector('summary')||aim;
 control.focus({preventScroll:true});aim.scrollIntoView({block:'start'})
}
function home(){
 const w=session(),q=plateDay(day),m=q.all.length?q.totals:null,ended=api.dayDiff(today(),p.start)>=70;
 return `<div class="line"><h1>${ended?'Циклы завершены':wday()===today()?'Сегодня':dayNames[day]}</h1><span>Цикл ${block} · Неделя ${week}</span></div>
 ${ended?note('Чтобы начать новый период, обновите анкету и понедельник старта. История сохранится.') :''}
 ${strip()}${dayTrack(w)}
 <div class="duo listAndFood">${exerciseList(w)}
 <article class="card"><div class="line"><h2>Питание</h2>${icon('meal')}</div><small>${burnCaption(q.e)}${q.t?' · Цель '+num(q.t.k)+' ккал':''}</small>${m?macros(m)+'<p>'+dayNames[day]+' · '+(q.standalone?'Мои продукты':'Рацион '+(q.alt?'Б':'А'))+'</p>':'<p>'+esc(q.error||'Добавьте продукты')+'</p>'}${jump('food','Меню и покупки')}</article></div>
 <article class="card"><div class="line"><h2>Цель и приоритеты</h2>${jump('profile','Анкета')}</div><div class="compact-map"><div>${bodyMap(p.priorities)}</div><div><h3>${goal[p.goal]}</h3><p>${num(p.weight)}${p.target?' → '+num(p.target):''} кг</p>${[2,1,0].map(n=>`<p><b class="lv${n}">${priority[n]}</b><br>${api.groups.filter(k=>(p.priorities[k]||0)===n).map(k=>G[k]).join(', ')||'—'}</p>`).join('')}</div></div></article>${jump('diary','Открыть дневник')}`
}
const limits=()=>[p.maxWeight?'Общий вес отягощения не более '+num(p.maxWeight)+' кг. Учитывайте обе гантели.':'',p.maxPulse?'Пульс не выше '+p.maxPulse+' уд/мин. Измеряйте его сами. При достижении предела остановитесь.':'',p.bans.length?'Запреты врача — '+p.bans.map(k=>C.bans[k].toLowerCase()).join(', ')+'.':''].filter(Boolean).join(' ');
function volume(){
 const rows=api.scheduledDays(p).map(d=>session(d)).filter(s=>!s.stopped);
 const counts=(r,g)=>r.exercise.groups.includes(g)&&r.exercise.id!=='breath'&&!r.exercise.tags.includes('control');
 const totals=api.groups.map(g=>[g,rows.filter(w=>w.rows.some(r=>counts(r,g))).length,rows.reduce((s,w)=>s+w.rows.filter(r=>counts(r,g)).reduce((a,r)=>a+r.sets,0),0)]);
 return section(glyph('target')+' Мышцы за неделю',`<p>Учитываем и помощь в других движениях. Один подход тяги может задействовать несколько мышц. Подход — это несколько повторений подряд. Для самых важных мышц добавляем подход, если позволяют время и здоровье.</p>
 <table><thead><tr><th>Мышцы</th><th>Дней</th><th>Силовых подходов</th></tr></thead><tbody>${totals.map(([g,n,s])=>`<tr><td class="lv${p.priorities[g]||0}">${G[g]}</td><td>${n}</td><td>${s}</td></tr>`).join('')}</tbody></table>
 ${totals.some(([g,n])=>n<2)?note('Меньше двух занятий для некоторых групп. Проверьте длительность и частоту. При медицинских ограничениях оставьте пропуски и обсудите их со специалистом.'):'<p>Все группы задействованы минимум дважды.</p>'}
 ${['seatedcore','seatedreach','breath'].map(id=>{
 const n=rows.flatMap(d=>d.rows).filter(a=>a.exercise.id===id).reduce((sum,a)=>sum+a.sets,0);
 return n?'<p><b>'+({seatedcore:'Контроль корпуса',seatedreach:'Движение жима без веса',breath:'Дыхание'})[id]+'</b> · подходов за неделю — '+n+'. В силовые подходы выше они не входят.</p>':''
 }).join('')}
 <p>Если мышца только помогает в движении, нагрузка на неё меньше. В начале важнее техника и самочувствие.</p>`)
}
function comparison(w){
 return section(glyph('swap')+' Замены упражнений',`<p>Слева вариант без ограничений, справа ваш план. Выполняйте только движения из своего плана.${p.diseases.includes('diast')&&p.equipment==='gym'?' Гиперэкстензию исключили. Для спины выбрана тяга с опорой грудью.':''}</p><table class="compare"><thead><tr><th>Основная программа</th><th>Изменённая</th><th>Что и почему изменилось</th></tr></thead><tbody>${w.rows.map(r=>`<tr class="${r.reason?'changed':''}"><td>${r.original?.name||'—'}</td><td>${r.exercise.name}</td><td>${r.reason||'Без изменений'}</td></tr>`).join('')+w.absent.map(a=>`<tr class="changed"><td>${a.x.name}</td><td>Пропуск</td><td>${a.why}</td></tr>`).join('')}</tbody></table>`,false)
}
function rowHTML(r,i){
 const x=r.exercise;
 return `<div class="card exerciseTrack"><details class="exercise" id="extra-${x.id}" ><summary>${data.pictures&&photos[x.pictures?.at(-1)]?'<img class="thumb" src="'+photos[x.pictures.at(-1)]+'" alt="">':''}<span class="index">${i+1}</span><span>${x.name}<small>${r.warmReps?'Разминка 1 × '+r.warmReps+' · ':''}${r.sets} × ${r.reps}${weightText(r)} <span class="tinyTime">${glyph('clock')}${r.rest} с</span></small></span></summary>
 ${r.note?note(esc(r.note)):''}${!hasLog(day)?'<div class="actions editBar">'+toolButton('editMove','edit','Изменить',x.id)+(!r.manual&&r.alternatives.length?button('swap',icon('swap')+' Заменить',i):'')+'</div>':''}
 <div class="xbody">${data.pictures?exercisePicture(x):''}<div><b class="lv${p.priorities[r.g]||0}">${x.groups.map(g=>G[g]).join(', ')}</b>${simpleInfo('Техника · усилие '+r.effort+'/10','<p>'+x.tech+'</p>'+(r.reason?note(r.reason):''),'info')}
 ${!r.manual&&!r.alternatives.length?'':''}</div></div></details>${rowMark('s_'+x.id)}</div>`
}
function selectionSummary(w){
 const title=api.groups.filter(k=>p.priorities[k]===2&&(w.mode==='all'||w.rows.some(r=>r.g===k)||w.absent.some(a=>a.g===k)));
 if(!w.restricted&&!title.length||w.mode==='move')return '';
 const counts=title.map(k=>{
  const assigned=w.rows.filter(r=>r.g===k&&r.exercise.id!=='breath');
  const issue=w.absent.find(a=>a.g===k);
  const controlled=assigned.some(r=>r.exercise.tags.includes('control'));
  const detail=assigned.length?assigned.map(r=>r.exercise.name).join(' · '):'Отдельное упражнение не выбрано';
  const label=controlled?(k==='abs'?'Контроль корпуса без движения ног':'Отработка движения без отягощения'):!assigned.length?(issue?.why||'Зависит от расписания и ограничений'):'';
  return `<div class="focusLine"><b>${G[k]}</b><span>${detail}${label?'<small>'+esc(label)+'</small>':''}</span></div>`
 }).join('');
 const why=w.hips?'Выбрали движения сидя без силовой нагрузки на ноги. Не отталкивайтесь ногами. Если сидеть больно или боль усиливается, остановитесь.':'';
 const freq=w.hips&&p.sessions>3?'На этой неделе занятия сидя — '+api.scheduledDays(p).map(i=>days[i]).join(', ')+'. Между ними оставили дни для восстановления.':'';
 return `<details class="quickHelp focusBox"><summary>${glyph('target')}${title.length?'Ваши акценты':'Что изменилось'}</summary>
 ${counts}${why?'<p>'+why+' '+freq+'</p>':''}${w.restricted?sectionDetails():''}</details>`
}
function sectionDetails(){
 const lines=[
  ['Место',equip[p.equipment]],
  ['Состояния',p.diseases.map(k=>C.diseases[k].name).join(', ')],
  ['Боль',p.pain.map(k=>C.pain[k].name).join(', ')],
  ['Операции',api.operations(p).map(k=>C.surgery[k].name).join(', ')],['Заметка для тренера',p.healthNote],
  ['Запреты',p.bans.map(k=>C.bans[k]).join(', ')],
  ['Вес отягощения',p.maxWeight?'до '+num(p.maxWeight)+' кг':''],
  ['Пульс',p.maxPulse?'до '+num(p.maxPulse)+' уд/мин':'']
 ];
 return `<details class="optional"><summary>Что учтено при подборе</summary>${lines.filter(a=>a[1]).map(a=>'<p><b>'+a[0]+'</b><br>'+esc(a[1])+'</p>').join('')}${button('healthEdit','Уточнить ограничения')}</details>`
}
function missingSession(w){
 const shoulder=p.bans.includes('shoulder')||p.pain.includes('shoulder')||p.diseases.includes('shoulder');
 const limit=w.hips&&shoulder?'Одновременно ограничены нагрузка на ноги и движения плечом. Поэтому жимы и сведения рук не вошли в план.':'По вашим ответам подходящих движений для самостоятельной тренировки пока недостаточно.';
 return `<article class="card"><h2>Учитываем ограничения</h2><p>${limit}</p>
 <p>Проверьте выбранное оборудование и ограничения. Исправляйте только ошибки. Уточните у специалиста, какие движения доступны.</p>${sectionDetails()}${button('edit','Проверить анкету')}</article>`
}

function work(){
 const w=session(),l=hasLog(day);
 const head=`<div class="line workoutHeader"><h1>Занятия</h1>
 ${!w.rest&&!w.stopped&&!stopped()&&tracked(w).length?toolButton('openMoves','workout','Упражнения · '+tracked(w).length,planOffset(),'primary jumpMoves'):''}</div>
 <div class="periodSelectors"><div><small>Цикл</small><div class="switch">${[1,2].map(n=>button('block',String(n),n,block===n?'chosen':'')).join('')}</div></div>
 <div><small>Неделя</small><div class="weeks">${phase.map((s,i)=>button('week',String(i+1),i+1,week===i+1?'chosen':'')).join('')}</div></div></div>
 ${strip()}${dayTrack(w)}${energyStrip(w)}

 ${block===2?note(mayProgress()&&!w.restricted&&!w.rest?'Второй цикл с небольшой прибавкой.':'Следующий цикл. Без подтверждённого восстановления и при ограничениях прибавки нет.') :''}
 `;
 if(stopped())return head+note('Боль от 4 из 10. Отложите нагрузку и обратитесь к врачу.','warn')+jump('diary','Открыть запись')+coachSheet()+safety();
 if(w.rest)return head+(coachRows().length?coachSheet():exerciseList(w)+section('Записать план тренера на этот день',coachSheet()))+volume()+safety();
 if(w.stopped)return head+missingSession(w)+coachSheet()+safety();
 return head+`<div class="line effortLine"><b>${glyph('workout')} ${exerciseLine(w)}</b><b>${glyph('pulse')} До ${Math.max(...w.rows.map(r=>r.effort),w.minutes?(w.cardioEffort||Math.min(w.effort,4)):0)||w.effort}/10</b></div>

 ${w.warning?note(w.warning,'warn'):''}${w.time>p.duration?note('С вашими изменениями занятие займёт примерно '+w.time+' мин вместо '+p.duration+'.','warn'):''}

 ${w.hips?'<small>Сидя, без упора ногами. При боли остановитесь.</small>':''}
 ${limits()?note(limits(),'warn'):''}${w.sore?note('По дневнику снизили нагрузку. Если боль осталась, отложите занятие и обратитесь к врачу.','warn'):''}
 ${safety()}
 <details class="quickHelp warm"><summary>${glyph('warm')} Разминка · ${w.warm} мин</summary><p>${w.cardio?'Начните спокойно. Первые 5 минут — '+w.cardio.name+'. Ещё 5 минут мягко подвигайте руками и ногами в разрешённых направлениях. Последние 5 минут повторите первые движения без веса.':w.hips?'Устройтесь на сиденье с опорой для спины. Первые 5 минут плавно двигайте руками в удобном диапазоне. Затем 10 минут репетируйте доступные движения без веса, с паузами. Если сидеть неудобно или боль усиливается, остановитесь.':'5 минут мягких движений в доступных суставах, затем 10 минут репетиции разрешённых упражнений без веса.'}</p></details>
 <div id="moveList" class="workTotal" tabindex="-1"><span>${w.minutes?'Упражнения и кардио':'Упражнения'} · ${nice(w.date)}</span><b>${tracked(w).length}</b></div>
 ${coachRows().length?coachSheet():''}${w.rows.map(rowHTML).join('')}${(w.omitted||[]).map(o=>note(logName(o.id)+' · '+esc(o.why),'warn')+(l?'':button('dropExtra','Убрать из занятия',o.id))).join('')}${w.mode!=='move'&&!l?toolButton('chooseMore','plus','Добавить упражнение','','soft addMove'):''}
 ${w.cardio&&(w.minutes||!l)?`<article class="card" id="extra-cardio"><h3>Кардио · ${w.minutes} мин</h3>${w.cardioNote?note(esc(w.cardioNote)):''}${!l?toolButton('editCardio','edit','Изменить'):''}<div class="xbody">${data.pictures?exercisePicture(w.cardio):''}${w.minutes?simpleInfo(w.cardio.name,'<p>'+w.cardio.tech+' Темп разговорный, усилие до '+(w.cardioEffort||Math.min(w.effort,4))+'/10.</p>','pulse'):''}</div>${w.cardioPool.length>1&&!l?toolButton('pickCardio','swap','Заменить'):''}${w.minutes?rowMark('c_'+w.cardio.id):''}</article>`:!w.cardio?note('Подходящего кардио в базе нет. Обсудите доступный вариант со специалистом.'):'<p>Кардио можно провести отдельно в другой день в комфортном темпе.</p>'}
 <article class="card"><details class="quickHelp"><summary>${glyph('cool')} Заминка · ${w.cool} мин</summary><p>Снимите сопротивление. Двигайтесь медленнее, пока дыхание не восстановится.</p></details>
 ${!w.rows.length&&!w.minutes?'<p>Добавьте упражнение или верните исходное занятие.</p>':w.date<=today()?primary('log',l?'Изменить оценку':glyph('score')+' Оценить занятие'):'<p>Оценить занятие можно с '+nice(w.date)+'.</p>'}</article>
 ${selectionSummary(w)}
 ${!l&&(data.adjust[w.code]||data.added[w.code]?.length||Object.keys(data.picks).some(k=>k.startsWith(w.code+'-')))?toolButton('resetWorkout','reset','Вернуть исходное занятие','','link'):''}
 ${w.mode==='move'?'':comparison(w)}${volume()}
 ${section(glyph('cycle')+' Нагрузка по неделям',`<ol>${phase.map((s,i)=>`<li>${s}. Примерно ${[8,9,10,12,8][i]} повторений.</li>`).join('')}</ol><p>Это базовая схема приложения. В дипломном примере для снижения веса было 3 подхода по 15 или 20 повторений. Для соответствующих движений без ограничений есть шаблон в разделе «Изменить». Разминка идёт отдельно. На пятой неделе уменьшаем объём. Во втором цикле добавляем одно повторение или 2 секунды удержания, если отмечены все занятия первого цикла, усилие не выше 7 и не было боли или ограничений. Вес автоматически не увеличивается.</p><p>Усилие от 1 до 10. На 3–4 легко говорить, 5–6 означает заметную работу с запасом, 7 — тяжело, 10 — предел. Не работайте до предела. Минуты учитывают переходы и отдых. При нехватке времени уберите последнее движение, сохраните заминку.</p>`)}`
}
function logDialog(){
 const w=session(),l=hasLog(day);
 if(w.rest||w.stopped||stopped()||w.date>today())return;
 const arr=w.rows.map(r=>r.exercise);if(w.minutes&&w.cardio)arr.push(w.cardio);
 modal('Как прошло занятие?',`<form id="log"><p>${nice(w.date)} · Оцените всё занятие. При боли укажите упражнение, на котором она появилась.</p>
 ${select('exercise','Упражнение или самое трудное движение',Object.fromEntries(arr.map(x=>[x.id,x.plain||x.name])),l?.exercise||'')+select('effort','Усилие от 1 до 10',Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1])),l?.effort??'')+select('pain','Боль от 0 до 10',{0:'0 · Боли нет',...Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1]))},l?.pain??'')}
 <p>При боли остановитесь. При сохраняющейся боли обратитесь к врачу. После оценки от 4 дальнейшие занятия приостановятся до консультации.</p>${submit('Сохранить оценку')}</form>`)
}
function formula(t,e){
 if(!t)return '';
 const rate=p.goal==='keep'?'без изменения':(p.goal==='loss'?'дефицит ':'профицит ')+p.percent+'%';
 return section('Откуда взялись калории и порции',`<p>Ориентир на день</p>${macros(t)}
 <ol><li>В покое организм тратит энергию на дыхание, работу сердца и другие процессы. Это основной обмен. Считаем по формуле Миффлина — Сан-Жеора. 10 × ${num(p.weight)} + 6,25 × ${num(p.height)} − 5 × ${p.age} ${p.sex==='m'?'+ 5':'− 161'} = <b>${num(t.base)} ккал</b>.</li>
 <li>К расходу в обычный день добавляем только активную часть занятия сверх покоя. ${num(t.base)} × ${String(p.activity).replace('.',',')} + ${num(e.k)} ≈ <b>${num(t.total)} ккал</b>.</li>
 <li>Цель на день. Берём расход, ${rate}${data.change?', поправка '+(data.change>0?'+':'')+data.change+' ккал':''}. Получается <b>${num(t.k)} ккал</b> с округлением. Снижение ограничено 10–20%, набор 5–10%, нижняя граница — основной обмен.</li>
 <li>Белок. ${num(t.mass)} кг × ${num(t.pf)} = ${num(t.p)} г. ${t.mass!==p.weight?'Для расчёта взят целевой вес при индексе массы тела от 30 (вес в кг, делённый на рост в метрах в квадрате).':''} Это примерно ${num(t.p/p.meals)} г за приём.</li>
 <li>Жиры. Берём большее из 0,8 × ${num(p.weight)} = ${num(t.minFat)} г и 29% энергии ÷ 9. Углеводы получают остаток. (${t.k} − ${num(t.p)} × 4 − ${num(t.f)} × 9) ÷ 4 ≈ ${num(t.c)} г.</li>
 </ol><p>В грамме белков и углеводов примерно по 4 ккал, в грамме жиров — 9. Для продуктов берём энергию из справочника. Из-за клетчатки, методов расчёта и округления итог может отличаться. Порция равна значению на 100 г, умноженному на массу в граммах и делённому на 100.</p>
 <p>План делит окно питания на равные промежутки. Для готовых блюд без ваших добавок цель — уложиться в ±5% энергии и ±10% белка. Уточните результат через 2–3 недели по дневнику.</p>`)
}
const cols=v=>['p','f','c','k'].map(k=>`<td>${num(k==='k'?Math.round(v[k]):v[k])}</td>`).join('');
const thead='<th>Б, г</th><th>Ж, г</th><th>У, г</th><th>ккал</th>';
const weight=v=>v.items.reduce((a,i)=>a+i.g,0);
function recipe(r){
 const m=meals[r.id];
 return `<details class="card recipe" id="${m.id}"><summary>${icon(m.kind==='b'?'sun':'meal')}<span>${r.time} · ${m.name}<small>${num(Math.round(r.k))} ккал · ${m.minutes} мин · ${['','экономно','средняя стоимость','дороже'][m.budget]}</small></span></summary>

 <table class="foodtable"><thead><tr><th>Продукт, г</th>${thead}</tr></thead><tbody>${r.items.map(it=>`<tr><td>${F[it.id].name}<small>${it.g} г · ${F[it.id].unit}</small></td>${cols(it)}</tr>`).join('')}</tbody><tfoot><tr><td>${weight(r)} г</td>${cols(r)}</tr></tfoot></table>
 <h3>Как приготовить</h3><ol>${m.steps.map(s=>'<li>'+s+'</li>').join('')}</ol>
 <small>Взвешивайте продукты в том виде, который указан в таблице.</small></details>`
}
// Saved food entries belong to one person and a calendar date, independent of the recipe variant.
function checkPantry(s){
 if(s.pantry===undefined)s.pantry=[];
 if(s.plates===undefined)s.plates={};
 if(s.solo===undefined)s.solo={};
 if(!Array.isArray(s.pantry)||s.pantry.length>1500)return false;
 const ids=new Set(Object.keys(F));
 for(const x of s.pantry){
  if(!x||typeof x.id!=='string'||!/^food[a-z0-9]{5,32}$/.test(x.id)||ids.has(x.id)||typeof x.name!=='string'||!x.name.trim()||x.name.length>80||!validLabel(x))return false;
  ids.add(x.id)
 }
 const daily=(obj,fn)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length<=5000&&Object.entries(obj).every(([d,v])=>api.dateOK(d)&&fn(v));
 return daily(s.solo,v=>v===true)&&daily(s.plates,rows=>Array.isArray(rows)&&rows.length<=100&&rows.every(r=>r&&ids.has(r.id)&&Number.isFinite(r.g)&&r.g>0&&r.g<=5000&&Number.isInteger(r.slot)&&r.slot>=0&&r.slot<6))
}
function validLabel(x){
 return ['p','f','c','k'].every(k=>Number.isFinite(x[k])&&x[k]>=0&&x[k]<=(k==='k'?950:100))&&x.p+x.f+x.c<=101
}
function foodById(id){return own(F,id)?F[id]:data.pantry.find(x=>x.id===id)}
function serving(f,g){return Object.fromEntries(['k','p','f','c'].map(k=>[k,f[k]*g/100]))}
function burn(d,w=session(d)){
 return api.expenditure(p,stopped()?{stopped:true}:w,data.coach[block+'-'+week+'-'+d],data.tracks[wday(d)])
}
function targetFor(e){
 return plan.targets&&!e.limit?api.targets(p,data.change,e.k):null
}
function burnCaption(e){
 return e.skip?'Пропуск · 0 ккал':e.incomplete&&!e.parts.length?'Уточните длительность':e.limit?'Проверьте объём занятия':e.parts.length?'Тренировка ≈ '+e.k+' ккал': 'Без тренировки'
}
function energyStrip(w){
 const e=burn(day,w),t=targetFor(e);
 return `<button type="button" class="energyLink" data-act="tab" data-value="food">${glyph('pulse')}<span>${burnCaption(e)}<small>${t?'Цель питания · '+num(t.k)+' ккал':'Моё меню и продукты'}</small></span>${icon('arrow')}</button>`
}
function budgetDetails(e,t){
 return simpleInfo('Как считаем расход',`${e.parts.map(b=>`<div class="energyPart"><span>${esc(b.name)}<small>${num(b.min)} мин · ${num(b.met)} MET</small></span><b>≈ ${num(b.k)} ккал</b></div>`).join('')}
 <p>Оценка сверх покоя. Для каждого движения берём (MET − 1) × ${num(p.weight)} кг × минуты ÷ 60. MET показывает, во сколько раз движение энергозатратнее покоя.</p>
 <p>Считаем примерно по 4 секунды на повтор, по 6 на дыхательный цикл. Паузы и переходы не считаем. Удержания и кардио берём по времени. Смена веса сама по себе не показывает расход.</p>
 <p>В расчёте плана остаются все движения, кроме пропущенных. Для ручных записей берём 3 MET, при пустом поле подходов считаем один. Без длительности или повторений расход не учитываем.</p>
 ${t?'<p>Активность в анкете укажите без зала, чтобы не посчитать тренировку дважды. Калории в меню пересчитываются по плану дня. Запись съеденного в дневнике не меняется.</p>':''}
 <a target="_blank" rel="noreferrer" href="https://pacompendium.com/conditioning-exercise/">Справочник активности · 2024</a>`,'pulse')
}
function plateDay(d=foodDay,alt=data.choice[d]||0){
 const date=wday(d),e=burn(d),t=targetFor(e);
 const result=!t?null:e.k?api.resizeDay(p,t,d,plan.menu?.week?.[d]):plan.menu;
 const options=result?.week?.[d],auto=options?.[alt],standalone=!!data.solo[date]||!auto;
 const added=(data.plates[date]||[]).map((row,index)=>{
   const f=foodById(row.id);return {...row,index,food:f,...serving(f,row.g)}
 });
 const base=standalone?[]:auto.meals,all=[...base.flatMap(r=>r.items),...added.filter(a=>!excludedFood(a.id))];
 const error=e.limit?'Проверьте объём занятия. Автоматический расчёт порций приостановлен.':plan.diet?.[0]||result?.error||(plan.stop.length?'Доступен ручной подсчёт. Согласуйте рацион со специалистом.':'');
 return {date,d,e,t,alt,auto,options,standalone,added,base,all,totals:api.macros(all),error}
}
const foodSearchBar=()=>`<div class="findFoods"><label>${glyph('search')}<input type="search" aria-label="Найти блюдо или продукт" id="foodSearch" placeholder="Блюдо или продукт"></label>${toolButton('newFood','plus','Свой продукт')}</div><div id="foodHits"></div>`;
const pantryBar=()=>`<div class="actions">${toolButton('source','fresh','Продукты · '+(Object.keys(F).length+data.pantry.length))}${toolButton('newFood','plus','Свой продукт')}</div>`;
const mealLabels=['Завтрак','Обед','Ужин','Перекус','Перекус 2','Перекус 3'];
function groupMealLabel(n){
 const span=(api.clock(p.to)-api.clock(p.from)+1440)%1440;
 const t=(api.clock(p.from)+Math.round(n*span/(p.meals-1)))%1440;
 const cap={3:'012',4:'0132',5:'03142',6:'031452'}[p.meals];
 return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+' · '+mealLabels[+cap[n]]
}
function extrasView(q){
 const sections=Array.from({length:p.meals},(_,i)=>{
  const rows=q.added.filter(v=>Math.min(p.meals-1,v.slot)===i);
  if(!rows.length&&!q.standalone)return '';
  return `<div class="plateSection"><div class="line"><b>${groupMealLabel(i)}</b>${toolButton('pickFood','plus','Добавить',i,'link')}</div>
  ${rows.map(r=>`<button type="button" class="portionEntry" data-act="editFood" data-value="${r.index}"><span>${excludedFood(r.id)?'Исключено · ':''}${esc(r.food.name)} · ${num(r.g)} г<small>Б ${num(r.p)} · Ж ${num(r.f)} · У ${num(r.c)} г</small></span><b>${num(Math.round(r.k))} ккал</b>${glyph('edit')}</button>`).join('')}</div>`
 }).join('');
 return sections?`<article class="card"><h2>${q.standalone?'Мои приёмы пищи':'Добавлено к рациону'}</h2>${sections}</article>`:''
}
function mealBalance(q){
 const m=q.totals,diff=q.t?Math.round(q.t.k-m.k):0;
 const cap=q.t?(Math.abs(diff)<=5?'Меню близко к цели':diff>0?'До цели '+num(diff)+' ккал':'Выше цели на '+num(-diff)+' ккал'):'По продуктам за день';
 return `<article class="card mealBalance"><div class="line"><h2>${q.t?'Цель '+num(q.t.k)+' ккал':'Моё меню'}</h2>${glyph('meal')}</div>
 ${q.t?`<div class="kcalBar"><i style="width:${Math.min(100,100*m.k/q.t.k)}%"></i></div>`:''}<small>${cap}</small>
 ${macros(m)}${q.t?`<small>Цель в граммах · Б ${num(q.t.p)} · Ж ${num(q.t.f)} · У ${num(q.t.c)}</small>`:''}
 ${q.auto?`<div class="actions">${toolButton('soloFood',q.standalone?'reset':'edit',q.standalone?'Вернуть готовые блюда':'Собрать своё меню','','link')}</div>`:''}
 </article>`
}
function food(){
 const q=plateDay(),m=q.auto;
 return `<div class="line mealHeading"><h1>Питание</h1>${toolButton('shop','cart','Покупки')}</div>
 ${strip(true)}<div class="line"><b>${dayNames[foodDay]}, ${nice(q.date)}</b><span>Цикл ${block} · Неделя ${week}</span></div>
 <div class="burnRow">${glyph('pulse')}<b>${burnCaption(q.e)}</b>${toolButton('tab','workout','Занятие','workout','link')}</div>
 ${q.e.incomplete?'<small>У части упражнений нет времени или повторений.</small>':''}
 ${foodSearchBar()}
 ${q.error?note(esc(q.error),'warn'):''}
 ${!q.standalone?`<div class="switch">${[0,1].map(n=>button('choice','Рацион '+(n?'Б':'А'),n,n===q.alt?'chosen':'')).join('')}</div>`:''}
 ${mealBalance(q)}
 ${q.added.some(a=>excludedFood(a.id))?note('Среди ваших порций есть исключённые продукты. В итог и покупки они не входят.','warn'):''}
 ${q.added.length?'<small>Свои порции добавляются к готовым блюдам за эту дату. Их вес можно изменить.</small>':''}
 ${p.allergies.length?note('Сверяйте состав и следы аллергенов на упаковке. Продукты, добавленные вручную, проверяйте сами.','warn'):''}
 ${q.standalone?'':`<article class="card"><div class="line"><h2>Готовые блюда</h2>${toolButton('pickFood','plus','Продукт',0,'link')}</div>
 <table class="foodtable"><thead><tr><th>Время и блюдо</th>${thead}</tr></thead><tbody>${m.meals.map(r=>`<tr><td><button class="dishlink" data-act="dish" data-value="${r.id}"><b>${r.time} · ${weight(r)} г</b>${meals[r.id].name}</button></td>${cols(r)}</tr>`).join('')}</tbody><tfoot><tr><td>Блюда</td>${cols(m)}</tr></tfoot></table>
 <small>Б — белки · Ж — жиры · У — углеводы</small></article>`}
 ${extrasView(q)}
 <div class="actions">${toolButton('source','fresh','Продукты · '+(Object.keys(F).length+data.pantry.length))}${q.date<=today()&&q.all.length?toolButton('saveMeals','check','В дневник'):''}</div>
 ${!q.standalone?'<h2>Рецепты</h2>'+m.meals.map(recipe).join(''):''}
 ${budgetDetails(q.e,q.t)}${formula(q.t,q.e)}${jump('diary','Дневник')}`
}
function shopping(){
 const bag=new Map();let incomplete=0;
 for(let d=0;d<7;d++){
  const q=plateDay(d);if(!q.all.length)incomplete++;
  for(const a of q.all)bag.set(a.id,(bag.get(a.id)||0)+a.g)
 }
 modal('Покупки на неделю',`<p>${nice(wday(0))} – ${nice(wday(6))}</p>${incomplete?'<small>Дней без меню — '+incomplete+'</small>':''}
 <div class="shopping">${[...bag.keys()].sort((a,b)=>foodById(a).name.localeCompare(foodById(b).name,'ru')).map(k=>{const f=foodById(k);return `<label class="tick"><input type="checkbox"><span>${esc(f.name)}<small>${esc(own(F,k)?f.unit:'Свой продукт')}</small></span><b>${num(bag.get(k))} г</b></label>`}).join('')}</div>`)
}

let portionSlot=0,searchMeals=[];
function foodTerms(name){
 const clean=x=>fold(x).replace(/[^а-яa-z0-9]+/g,' ').trim();
 return clean(name).split(' ').map(v=>{
  if(/^кур(иц|ин|ят)/.test(v))return 'кур';
  if(/^говя/.test(v))return 'говя';
  if(/^свин/.test(v))return 'свин';
  if(/^инд(юш|ей)/.test(v))return 'инд';
  if(/^греч/.test(v))return 'греч';
  if(/^овся/.test(v))return 'овся';
  if(/^семг|^лосос/.test(v))return 'лосос';
  if(/^фисташ/.test(v))return 'фисташ';
  if(/^помидор|^томат/.test(v))return 'томат';
  if(/^спагетти|^паст[ау]$|^макарон/.test(v))return 'макарон';
  if(/^яйц|^яиц/.test(v))return 'яйц';
  if(/^груд/.test(v))return 'груд';
  return v.length>4?v.replace(/(ые|ая|ой|ое|ую|ый|ие|ов|а|у|ы|и|о)$/,''):v
 }).filter(Boolean)
}
function matchFood(name,terms){
 const words=foodTerms(name);
 return terms.every(t=>words.some(w=>w.startsWith(t)))
}
function category(k,f){
 if(!own(F,k))return 'Мои продукты';
 if(f.category)return f.category;
 if(f.tags.includes('meat'))return 'Мясо и птица';
 if(f.tags.includes('fish'))return 'Рыба и морепродукты';
 if(f.tags.some(t=>t==='egg'||t==='milk'))return 'Молочное и яйца';
 if(['kiwi','apple','berry','pear','orange','avo','straw'].includes(k))return 'Фрукты и ягоды';
 if(['oil','sun','seeds','flax','peanut','walnut','pepita'].includes(k))return 'Орехи и масла';
 if(['oats','rice','millet','quinoa','bulgur','pasta','cous','bread','crisp','lentil','chickpea','beans','whitebean','tofu','tempeh','edam','soya','gluten','buck'].includes(k))return 'Гарниры и хлеб';
 return 'Овощи и зелень'
}
function pantryItems(){
 return [...data.pantry.map(f=>[f.id,f]),...Object.entries(F)]
}
function renderFoods(query,mini=false){
 const q=foodTerms(query),box=mini?$('#foodHits'):$('#foundFoods');
 if(!box)return;
 if(mini&&!q.length){box.innerHTML='';return}
 const cat=mini?'':$('#foodGroup').value;
 const all=pantryItems().filter(([k,f])=>(!cat||category(k,f)===cat)&&matchFood(f.name+(k==='chicken'?' филе курицы':''),q));
 const hit=all.slice(0,mini?3:all.length).map(([k,f])=>`<button type="button" class="foodResult" data-act="weigh" data-value="${k}"><span><b>${esc(f.name)}</b><small>${excludedFood(k)?'Исключено · ':''}${own(F,k)?f.unit:'Свой продукт'} · Б ${num(f.p)} · Ж ${num(f.f)} · У ${num(f.c)}</small></span><b>${num(f.k)} ккал</b>${glyph('plus')}</button>`).join('');
 let recipes='',matches=0;
 if(mini){
  if(!searchMeals.length)for(let d=0;d<7;d++){
   const a=plateDay(d);if(!a.options||a.standalone)continue;
   a.options.forEach((v,i)=>v.meals.forEach(r=>searchMeals.push({d,i,r})))
  }
  const found=searchMeals.filter(({r})=>matchFood(meals[r.id].name+' '+r.items.map(x=>F[x.id].name).join(' '),q));
  matches=found.length;
  recipes=found.length?'<h3>В меню на неделю</h3>'+found.map(({d,i,r})=>`<button type="button" class="menuHit" data-act="viewRecipe" data-value="${d}-${i}-${r.id}"><span>${meals[r.id].name}<small>${days[d]}, ${nice(wday(d))} · ${i?'Б':'А'} · ${r.time} · ${Math.round(r.k)} ккал</small></span>${icon('arrow')}</button>`).join(''):'';
 }
 box.innerHTML=`<div class="foodMatches">${matches?'<div class="line"><small>Продукты · '+all.length+'</small>'+button('jumpRecipes','В меню · '+matches+' ↓','','link')+'</div>':''}<small>${all.length?'На 100 г'+(matches?'':' · '+all.length):'Продукт не найден'}</small>${hit}${mini&&all.length>3?button('allHits','Все совпадения · '+all.length):''}${recipes}${!all.length?toolButton('newFood','plus','Добавить свой продукт'):''}</div>`
}
function showPantry(slot=0,query=''){
 portionSlot=slot;
 const cats=['Мои продукты',...new Set(Object.entries(F).map(([k,f])=>category(k,f)))];
 modal('Продукты',`<div class="findFoods"><label>${glyph('search')}<input id="pantryQuery" type="search" aria-label="Поиск продукта" placeholder="Курица, рис, яблоко" value="${esc(query)}"></label>${toolButton('newFood','plus','Свой продукт')}</div>
 <select id="foodGroup" aria-label="Категория"><option value="">Все категории</option>${cats.map(c=>'<option>'+c+'</option>').join('')}</select>
 <div id="foundFoods"></div>`);
 renderFoods(query)
}
function newProduct(name){
 modal('Новый продукт',`<form id="productLabel"><small>С упаковки на 100 г</small>${input('title','Название','text',name,'required placeholder="Например, сырники"')}
 <div class="fields">${[['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г'],['k','Ккал с этикетки']].map(([key,title])=>input(key,title,'text','',`inputmode="decimal" ${key==='k'?'placeholder="Авто"':'required placeholder="0"'}`)).join('')}</div>
 <div id="portionPreview" aria-live="polite"></div><small>Если калории не указаны, умножим белки и углеводы на 4, жиры на 9.</small>
 ${submit('Сохранить продукт')}</form>`)
}
function decimal(v){
 const a=String(v??'').trim();
 return /^\d{1,5}([.,]\d{1,3})?$/.test(a)?Number(a.replace(',','.')):NaN
}
function readLabel(f){
 const fd=new FormData(f),name=fd.get('title').trim();
 const [p,fat,c]=['p','f','c'].map(k=>decimal(fd.get(k)));
 const k=fd.get('k').trim()?decimal(fd.get('k')):api.round(4*p+9*fat+4*c);
 return {name,p,f:fat,c,k}
}
function previewLabel(form,saveNow=false){
 const label=readLabel(form);
 if(!validLabel(label)||label.k===0&&label.p+label.f+label.c>0)return el('#portionPreview','<small>Проверьте значения на 100 г. Введите 0, если компонента нет.</small>');
 el('#portionPreview',macros(label));
 if(!saveNow)return;
 if(!label.name||label.name.length>80)return el('#portionPreview','Введите название до 80 символов.');
 if(data.pantry.length>=1500)return el('#portionPreview','В профиле уже 1 500 своих продуктов.');
 const dup=data.pantry.find(x=>fold(x.name)===fold(label.name));
 if(dup)return el('#portionPreview','Название уже есть. Уточните марку или жирность.');
 const id='food'+uid();data.pantry.unshift({...label,id});save();render(false);weigh(id,-1,true)
}
function excludedFood(id){
 if(!own(F,id))return false;
 const f=F[id];
 return p.dislike.includes(id)||f.tags.some(t=>p.allergies.includes(t)||(p.diet!=='all'&&['meat','fish'].includes(t))||(p.diet==='fast'&&['milk','egg'].includes(t)))||p.allergies.includes('seeds')&&id==='sun'
}
function weigh(id,index=-1,created=false){
 const date=wday(foodDay),prev=data.plates[date]?.[index],f=foodById(id);
 if(!f)return;
 const known=own(F,id),warn=excludedFood(id);
 const source=known?`<a target="_blank" rel="noreferrer" href="${f.url||'https://fdc.nal.usda.gov/food-details/'+f.fdc+'/nutrients'}">${f.fdc?'USDA · '+f.fdc:'Справочник'}</a>`:'По вашей этикетке';
 modal(esc(f.name),`<form id="weighFood" data-id="${id}" data-index="${index}">
 ${created?note('Сохранено в «Мои продукты».'):''}<small>${source} · на 100 г · ${num(f.k)} ккал</small>
 ${warn?note('Входит в ваши исключения. Выберите другой продукт.','warn'):p.allergies.length?note('Сверьте аллергены на этикетке. Состав продукта может отличаться.','warn'):''}
 ${input('grams','Вес, г'+(known?' · '+f.unit:''),'text',prev?.g??100,'inputmode="decimal" required')}
 <div id="portionPreview" aria-live="polite"></div>
 ${select('slot',dayNames[foodDay]+', '+nice(date),Object.fromEntries(Array.from({length:p.meals},(_,n)=>[n,groupMealLabel(n)])),Math.min(p.meals-1,prev?.slot??portionSlot))}
 <div class="actions">${warn?'':submit(prev?'Сохранить порцию':'Добавить в меню')}${prev?toolButton('dropFood','trash','Убрать',index,'danger'):button('source','К продуктам')}</div></form>`);
 previewWeight($('#weighFood'))
}
function previewWeight(f,store=false){
 const id=f.dataset.id,index=Number(f.dataset.index),g=decimal(f.elements.grams.value),slot=Number(f.elements.slot.value);
 if(!(g>0&&g<=5000))return el('#portionPreview','Укажите вес больше 0 и до 5 000 г.');
 el('#portionPreview',macros(serving(foodById(id),g)));
 if(!store||excludedFood(id))return;
 const rows=data.plates[wday(foodDay)]??=[];
 if(index<0&&rows.length>=100)return el('#portionPreview','Уже 100 порций на эту дату.');
 rows[index<0?rows.length:index]={id,g,slot};finishPlate('Порция добавлена в меню')
}
function finishPlate(msg){
 dialog.close();tab='food';day=foodDay;const ok=save();render();if(ok)message(msg)
}
function mealsToLog(){
 const q=plateDay();
 if(q.date>today()||!q.all.length)return;
 if(Object.values(q.totals).some(v=>v>20000))return message('Проверьте размер порций.');
 const prev=data.diary.find(x=>x.date===q.date);
 if(!confirm((prev?'Заменить запись питания за ':'Записать как съеденное за ')+nice(q.date)+' · '+num(q.totals.k)+' ккал?'))return;
 const desc=[...q.base.map(x=>meals[x.id].name),...q.added.filter(x=>!excludedFood(x.id)).map(x=>x.food.name+' '+num(x.g)+' г')].join(', ').slice(0,300);
 data.diary=data.diary.filter(x=>x!==prev);data.diary.push({date:q.date,desc,...q.totals});
 if(save())message('Питание записано в дневник')
}


const newer=(a,b)=>b.date.localeCompare(a.date);
const mean=(arr,k)=>arr.reduce((s,v)=>s+v[k],0)/arr.length;
function trend(){
 const m=[...data.mass].sort(newer).filter(l=>api.dayDiff(today(),l.date)<=20&&l.date>=p.start);
 const a=m.filter(l=>api.dayDiff(today(),l.date)<7),b=m.filter(l=>api.dayDiff(today(),l.date)>=7);
 if(!plan.targets||!a.length||!b.length||api.dayDiff(m[0].date,m.at(-1).date)<13||a.length<2||b.length<2)return '<small>Сравнение доступно после двух недель замеров.</small>';
 const d=mean(a,'kg')-mean(b,'kg');
 return `<p>Средний вес до последней недели — ${num(mean(b,'kg'))} кг, за 7 дней — ${num(mean(a,'kg'))} кг. Разница ${d>0?'+':''}${num(d)} кг.</p>
 <p>Если вес стабилен, хотя вы соблюдаете план 2–3 недели, можно попробовать шаг в 100 ккал в сторону цели. При неожиданном изменении веса обратитесь к специалисту. Поправка считается от исходной цели и ограничена пределами расчёта.</p>
 <div class="chips">${[-200,-100,0,100,200].map(n=>button('adjust',(n>0?'+':'')+n,n,n===data.change?'chosen':'soft')).join('')}</div>`
}
let graph='weeks',trackExercise='';
function weekChart(){
 const weeks=phase.map((_,q)=>{
  const first=api.addDays(p.start,(block-1)*35+q*7);
  const a=days.map((_,d)=>dayState(api.addDays(first,d),hasPlan(block,q+1,d)));
  const count=s=>a.filter(v=>v===s).length;
  return {first,n:7-count('rest'),done:count('done'),missed:count('missed'),part:count('part'),a}
 });
 const sum=k=>weeks.reduce((n,r)=>n+r[k],0),scale=Math.max(1,...weeks.map(r=>r.n));
 const head=`<div class="trackTitle"><h3>Цикл ${block}</h3><div class="pickCycle">${[1,2].map(n=>`<button data-act="graphCycle" data-value="${n}" aria-pressed="${block===n}">${n}</button>`).join('')}</div></div>
 <div class="chartHeadline">${sum('done')} из ${sum('n')} тренировок</div>
 <p class="chartDesc">Пропущено ${sum('missed')} · Начато ${sum('part')}</p>`;
 return head+`<div class="weekBars">${weeks.map((r,q)=>{
  const label='Неделя '+(q+1)+'. Выполнено '+r.done+' из '+r.n+', пропущено '+r.missed+', начато '+r.part;
  return `<button type="button" class="weekBar" data-act="jumpWeek" data-value="${q+1}" aria-label="${label}. Открыть неделю"><b>${r.done}/${r.n}</b>
  <span class="meter"><span style="height:${r.n/scale*100}%">${['done','missed','part'].map(k=>'<i class="'+k+'" style="height:'+r[k]/(r.n||1)*100+'%"></i>').join('')}</span></span>
  <small>${q+1} нед.</small></button>`
 }).join('')}</div><div class="barKey"><span class="done">Готово</span><span class="missed">Пропуск</span><span class="part">Начато</span><span>План</span></div>
 `
}
function weightChart(points){
 const pts=points.sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);
 if(!pts.length)return '<p>Здесь появится график после первой записи веса.</p>';
 const kg=v=>v.toLocaleString('ru-RU')+' кг';
 const first=pts[0],last=pts.at(-1),delta=api.round(last.kg-first.kg);
 const min=Math.min(...pts.map(x=>x.kg)),max=Math.max(...pts.map(x=>x.kg)),span=max-min||1;
 const cnt=Math.max(1,api.dayDiff(last.date,first.date));
 const xy=pts.map((r,i)=>[pts.length===1?150:18+264*api.dayDiff(r.date,first.date)/cnt,max===min?67:112-86*(r.kg-min)/span]);
 const pos=xy.map(pair=>pair.join(',')).join(' ');
 return `<div class="chartHeadline">${kg(last.kg)}</div><p class="chartDesc">${pts.length===1?'Первая запись · '+nice(last.date,true):'Изменение с '+nice(first.date,true)+' · '+(delta>0?'+':'')+kg(delta)}</p>
 <svg role="img" aria-label="Вес в килограммах. Минимум ${kg(min)}, максимум ${kg(max)}" class="weightPlot" viewBox="0 0 300 146">
 ${[26,69,112].map(y=>'<path d="M12 '+y+'H288" stroke="#ded9ed" stroke-dasharray="4 4"/>').join('')}
 ${pts.length>1?'<polyline points="'+pos+'" stroke="#5536bb" stroke-width="3" stroke-linejoin="round" fill="none"/>':''}
 ${xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===pts.length-1?5:3.5}" stroke="white" stroke-width="1.5" fill="#5536bb"><title>${nice(pts[i].date,true)} · ${kg(pts[i].kg)}</title></circle>`).join('')}
 ${pts.length>1?`<text x="12" y="${xy[0][1]-10}">${num(first.kg)}</text><text x="288" text-anchor="end" y="${xy.at(-1)[1]-10}">${num(last.kg)}</text><text x="12" y="140">${nice(first.date)}</text><text x="288" text-anchor="end" y="140">${nice(last.date)}</text>`:`<text x="150" y="96" text-anchor="middle">${nice(last.date,true)}</text>`}</svg>
 <details class="optional"><summary>Значения по датам</summary>${pts.slice().reverse().map(v=>'<div class="line"><span>'+nice(v.date,true)+'</span><b>'+kg(v.kg)+'</b></div>').join('')}</details>
 <small>${pts.length<2?'Нужна ещё одна запись.':points.length>30?'Показаны последние 30 записей.':''}</small>`
}
function graphContent(){
 if(graph==='weeks')return weekChart();
 if(graph==='body')return weightChart(data.mass.map(r=>({...r})))+(plan.stop.length?'':button('mass',glyph('scale')+' Записать вес тела'));
 const weights=new Map();
 for(const [date,t] of Object.entries(data.tracks))for(const [id,r] of Object.entries(t.items)){
  if(r.state!=='done'||r.kg==null||t.state==='missed')continue;
  const key=id.startsWith('m_')?'coach_'+fold(r.label):id;
  if(!weights.has(key))weights.set(key,{label:r.label,points:[]});
  weights.get(key).points.push({date,kg:r.kg})
 }
 if(!weights.size)return '<p>Введите вес и нажмите «Готово» у упражнения.</p>'+jump('workout','К занятиям');
 const choices=Array.from(weights.values()).sort((a,b)=>a.label.localeCompare(b.label,'ru'));
 const idx=Math.max(0,choices.findIndex(x=>x.label===trackExercise));
 return select('loadGraph','Упражнение',Object.fromEntries(choices.map((x,i)=>[i,x.label])),idx)+weightChart(choices[idx].points)+'<small>Вес на момент отметки.</small>'
}
function progressPanel(){
 return `<article class="card progressPanel" id="progress"><h2>Прогресс</h2>
 <div class="graphTabs">${Object.entries({weeks:'Занятия',load:'Рабочий вес',body:'Вес тела'}).map(([v,t])=>`<button type="button" data-act="graph" data-value="${v}" aria-pressed="${graph===v}">${t}</button>`).join('')}</div>
 <div id="chartBody">${graphContent()}</div></article>`
}
function history(){
 const dates=[...new Set([...data.logs.map(l=>l.date),...Object.keys(data.tracks)])].sort().reverse();
 const rows=dates.map(date=>{
  const t=data.tracks[date],l=data.logs.find(r=>r.date===date);
  const s=dayState(date,false),items=Object.values(t?.items||{});
  if(!l&&s==='rest')return '';
  const count=items.filter(i=>i.state==='done').length;
  const offset=api.dayDiff(date,p.start);
  const body=items.map(x=>`<p>${x.state==='done'?'✓':'–'} ${esc(x.label)}${x.state==='missed'?' · пропуск':weightText(x)}</p>`).join('');
  return `<div class="historyRow"><div class="trackTitle"><b>${nice(date,true)}</b><span class="historyState ${s}">${s==='rest'?'Без отметки':statusText[s]}</span></div>
  ${items.length?`<details class="optional"><summary>Выполнено ${count} из ${items.length}</summary>${body}</details>`:''}
  ${l?`<p>${logName(l.exercise)}<br>Усилие ${l.effort}/10 · боль ${l.pain}/10${l.reviewed?' · повторный допуск':''}</p>`:''}
  ${offset>=0&&offset<70?button('jumpDate','Открыть день',date,'link'):''}</div>`
 }).join('');
 return '<article class="card"><h2>История тренировок</h2>'+(rows||'<p>Пока нет отметок</p>')+jump('workout','К расписанию')+'</article>'
}
function diary(){
 const avg=data.diary.length?Object.fromEntries(['k','p','f','c'].map(k=>[k,mean(data.diary,k)])):null;
 return `${heading('Динамика и самочувствие','Дневник')}
 ${stopped()?note('Оценка боли '+stopped().pain+'/10. Прекратите тренировку и обратитесь к врачу. После консультации обновите анкету и отметьте полученный допуск.','warn')+button('review','После консультации'):''}
 ${progressPanel()}${history()}
 <article class="card"><h2>Вес, кг</h2>${data.mass.slice().sort(newer).map(l=>`<div class="logline"><span>${nice(l.date,true)}</span><b>${num(l.kg)} кг</b>${button('delMass','Убрать',l.date,'link')}</div>`).join('')}
 ${toolButton('mass','scale','Записать вес')}${trend()}</article>
 <article class="card"><h2 class="hasIcon">${icon('meal')} Питание</h2>${avg?`<p>Среднее за ${data.diary.length} дн.</p>${macros(avg)}${plan.targets?'<p>Без тренировки '+num(plan.targets.k)+' ккал и '+num(plan.targets.p)+' г белка. Сравните с привычными порциями.</p>':''}`:''}
 ${toolButton('intake','plus','Добавить день')}${data.diary.slice().sort(newer).map(f=>`<div class="logline"><b>${nice(f.date,true)}</b>${button('intake','Изменить',f.date,'link')+button('delIntake','Убрать',f.date,'link')}</div>${esc(f.desc)}${macros(f)}`).join('')}</article>`
}
const dateField=v=>input('date','Дата записи','date',v,'required max="'+today()+'"');
function intake(date){
 const v=data.diary.find(x=>x.date===date)||{};
 modal('Обычный день',`<form id="intake">${dateField(v.date||today())+input('desc','Что я ел(а)','text',v.desc||'','')}<div class="fields">${[['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г'],['k','Калории, ккал']].map(([k,t])=>input(k,t,'number',v[k]??'','min="0" max="'+(k==='k'?20000:1000)+'" step="0.1" inputmode="decimal" '+(k==='k'?'':'required'))).join('')}</div><p>Если не знаете калорийность, оставьте поле пустым. Рассчитаем по 4, 9 и 4 ккал на грамм. Запись за эту дату заменит предыдущую.</p>${submit('Сохранить день')}</form>`)
}
const storagePanel=()=>`<article class="card"><h2>${esc(label())}</h2><div class="tileTools">
 ${toolButton('people','users','Профили')+toolButton('export','download','Копия профиля')+toolButton('import','upload','Из копии')+toolButton('erase','trash','Удалить профиль','','danger')+(people.length>1?toolButton('eraseAll','trash','Удалить все профили','','danger'):'')}</div>
 <small>Данные в браузере. Копии без пароля.</small>${simpleInfo('Конфиденциальность','<p>'+policy+' Копии содержат сведения о здоровье.</p>','lock')}</article>`;
let choosing=false;
function manualForm(){
 modal('Своё упражнение',`<form id="newExercise">
 <p>Профиль «${esc(label())}»</p>
 <label class="field">Название<input name="title" maxlength="80" required placeholder="Как называется упражнение"></label>
 ${select('g','Основная группа мышц',G,'')+select('place','Что потребуется',equip,p.equipment)+select('unit','Как считать',exerciseTypes,'reps')}
 <label class="field">Как выполнять<textarea name="hint" rows="3" maxlength="400" required placeholder="Что делать и за чем следить"></textarea></label>
 <details class="loadTags"><summary>Какая будет нагрузка?</summary><p>Отметьте всё, что подходит. Если не уверены, уточните у тренера.</p>${Object.entries(tagNames).map(([k,t])=>`<label class="tick"><input name="tags" type="checkbox" value="${k}">${t}</label>`).join('')}</details>
 <label class="tick"><input type="checkbox" required>Я проверил(а) технику и отметил(а) все виды нагрузки</label>
 <div id="formWarning" role="alert"></div><div class="pickerFooter">${button(choosing?'chooseMore':'catalog','Назад')+submit('Сохранить')}</div></form>`)
}
function library(add){
 choosing=!!add;
 if(plan.stop.length||stopped())return modal('План тренера',safety());
 const w=add?session():null;
 if(add&&(w.stopped||w.rest||w.mode==='move'))return;
 const limits=api.restrictions(p);
 const skip=data.logs.filter(l=>l.pain).map(l=>l.exercise);
 const mine=data.custom.filter(x=>!x.hidden).map(manual);
 const group={...G};if(!add)group.cardio='Кардио';
 const all=[...mine,...db.exercises].filter(x=>add?!manualRule(x,w):x.custom||!api.reason(p,x,limits,skip));
 const desc=add?dayNames[day]+', '+nice(w.date)+'. В запасе '+(p.duration-w.time)+' мин.':'Здесь можно создать своё упражнение и найти доступные варианты.';
 modal(add?'Добавить в тренировку':'Доступные движения',`<p>${desc}</p>
 ${button('makeExercise','+ Создать своё упражнение')}
 ${add&&w.restricted?note('С учётом ограничений в тренировку можно добавить только движения из нашей базы. Своё упражнение хранится отдельно.'):''}
 <div class="pickTop"><input id="exerciseFilter" aria-label="Поиск упражнения" type="search" placeholder="Например, тяга или спина"><select id="groupFilter" aria-label="Группа мышц">${optionsHTML({all:'Все мышцы',mine:'Мои упражнения',...group},'all')}</select><small id="foundCount"></small></div>
 <div class="libList">${all.map(x=>`<button type="button" class="libItem" data-act="tuneAdd" data-value="${x.id}" data-groups="${x.groups.join(' ')}">
 ${data.pictures&&photos[x.pictures?.[0]]?'<img loading="lazy" src="'+photos[x.pictures[0]]+'" alt="">':icon('workout')}
 <span><b>${x.name}</b><small>${x.custom?'Моё · ':''}${x.groups.map(k=>G[k]||'Кардио').join(', ')}</small></span>${icon('arrow')}</button>`).join('')}</div>`);
 filterLibrary()
}
function filterLibrary(){
 const search=$('#exerciseFilter');if(!search)return;
 const q=fold(search.value),group=$('#groupFilter').value;let n=0;
 for(const b of dialog.querySelectorAll('.libItem')){
  b.hidden=!fold(b.textContent).includes(q)||(group==='mine'?!b.dataset.value.startsWith('mine'):group!=='all'&&!b.dataset.groups.split(' ').includes(group));
  if(!b.hidden)n++
 }
 $('#foundCount').textContent=n?'Найдено упражнений — '+n:'Нет совпадений. Проверьте запрос и фильтры.'
}
function tune(id,fromNew=false){
 const x=itemById(id);if(!x)return;
 const w=session();
 const why=manualRule(x,w),hold=x.tags.includes('static')||x.id==='anti',each=x.tags.includes('each');
 const visited=!!hasLog(day);
 const has=!!data.added[w.code]?.some(a=>a.id===id);
 const can=choosing&&!why&&!visited&&!has;
 const cap=w.sore||week===5?1:w.restricted||p.level==='new'||p.active==='no'?2:4;
 const amount=hold?(w.restricted?20:60):(w.restricted?12:20);
 const warning=why|| (visited?'Занятие уже отмечено в дневнике.':'');
 modal(x.name,`${fromNew?note('Сохранено в разделе «Мои упражнения».'):''}
 ${data.pictures&&!x.custom?exercisePicture(x):''}<p>${x.tech}</p><small>${x.groups.map(k=>G[k]||'Кардио').join(', ')} · ${equip[x.equipment]}</small>
 ${can?`<form id="addExercise"><input type="hidden" name="exercise" value="${id}">
 <h3>${dayNames[day]}, ${nice(w.date)}</h3><div class="fields">
 ${input('sets','Подходы','number',1,'required min="1" max="'+cap+'" inputmode="numeric"')+input('amount',(hold?'Секунды':x.id==='breath'?'Дыхательные циклы':'Повторения')+(each?' на сторону':''),'number',hold?10:x.id==='breath'?5:8,'required min="1" max="'+amount+'" inputmode="numeric"')}</div>
 ${select('rest','Отдых между подходами',w.restricted?{90:'90 секунд',120:'2 минуты',150:'2,5 минуты',180:'3 минуты'}:{60:'1 минута',90:'90 секунд',120:'2 минуты',150:'2,5 минуты',180:'3 минуты'},90)}
 <small>Усилие до ${w.effort}/10. После добавления проверьте длительность занятия. Рабочий вес можно указать по кнопке «Изменить».</small>
 <div id="formWarning" role="alert"></div><div class="pickerFooter">${button('chooseMore','Назад')+submit('Добавить')}</div></form>`:
 ((choosing||x.custom)&&warning?note(warning,'warn'):'')+(!choosing?'<p>Чтобы добавить упражнение, откройте «Занятия», выберите день и нажмите «Добавить упражнение».</p>':'')+button(choosing?'chooseMore':'catalog','Вернуться к списку')}
 ${x.custom&&!can?button('removeMine','Удалить своё упражнение',x.id,'danger'):''}`)
}
function extraSubmit(form){
 const fd=new FormData(form),value=k=>String(fd.get(k)||'').trim();
 const warn=t=>{el('#formWarning',note(esc(t),'warn'));$('#formWarning').scrollIntoView({block:'center'})};
 if(!p||plan.stop.length||stopped())return;
 if(form.id==='newExercise'){
  const title=value('title'),hint=value('hint');
  if(!title||!hint)return warn('Укажите название и опишите технику.');
  if(data.custom.some(x=>!x.hidden&&fold(x.title)===fold(title))||db.exercises.some(x=>fold(x.name)===fold(title)))return warn('Такое название уже есть. Выберите его в списке или уточните вариант.');
  const id='mine'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const x={id,title,hint,g:value('g'),unit:value('unit'),place:value('place'),tags:fd.getAll('tags')};
  if(!extraValid({...data,custom:[...data.custom,x]}))return warn('Проверьте поля упражнения.');
  data.custom.push(x);save();return tune(id,true)
 }
 const w=session(),id=value('exercise'),a={id,amount:+value('amount'),sets:+value('sets'),rest:+value('rest')};
 if(hasLog(day)||w.stopped||w.rest)return warn('Выберите другой тренировочный день.');
 const entries=[...(data.added[w.code]||[]),a];
 if(entries.length>6)return warn('На этот день уже добавлено шесть упражнений. Уберите одно из них.');
 if(!extraValid({...data,added:{...data.added,[w.code]:entries}}))return warn('Проверьте количество подходов и повторений.');
 const why=addRow(w,a);if(why)return warn(why);
 if(data.adjust[w.code])delete data.adjust[w.code].items[id];data.added[w.code]=entries;save();dialog.close();render(false);
 const node=$('#extra-'+id);if(node){node.open=true;node.scrollIntoView({block:'center'})}
}

function profile(){
 return `${heading('Личные настройки','Профиль')}
 <article class="card"><h2>${goal[p.goal]}</h2><p>${p.age} лет · ${num(p.height)} см · ${num(p.weight)} кг${p.target?' → '+num(p.target)+' кг':''}</p>
 <p>${p.job?esc(p.job)+' · ':''}Сон ${p.sleep} – ${p.wake}<br>${esc(p.usual)}</p><p>${equip[p.equipment]} · до ${p.duration} мин<br>${api.scheduledDays(p).map(i=>days[i]).join(', ')} · с ${nice(p.start,true)}</p><p>${diet[p.diet]} · ${p.from} – ${p.to}</p>${toolButton('edit','edit','Изменить анкету','','primary')}
 <small>При смене даты план сдвинется. Дневник сохранится.</small></article>
 <article class="card"><h2>Инструменты</h2><div class="tileTools">
 ${toolButton('catalog','workout','Упражнения')+toolButton('newOwn','plus','Своё упражнение')+toolButton('pictures','pic',data.pictures?'Скрыть фото':'Показать фото')+toolButton('source','fresh','Продукты')+toolButton('about','info','Методика')+toolButton('install','phone','Установка')}</div></article>${storagePanel()}`
}
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()});
function modal(title,html){
 dialog.innerHTML=`<div class="line"><h2>${title}</h2><button class="close" type="button" aria-label="Закрыть" data-act="close">${icon('close')}</button></div>${html}`;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
function render(up=true){
 searchMeals=[];portionSlot=0;
 if(!temporary)$('#toast').textContent='';
 const blocked=plan?.stop.length;
 el('#who',damaged||draft?'':p?button('people','<span class="avatar">'+esc(label().slice(0,1).toUpperCase())+'</span><span class="personname">'+esc(label())+'</span><small class="srTxt">Сменить</small>'+icon('swap'),'','selector'):'');
 nav.hidden=!!draft||!p||!!damaged;
 nav.innerHTML=nav.hidden?'':Object.entries({home:'Главная',workout:'Занятия',food:'Питание',diary:'Дневник',profile:'Профиль'}).map(([k,t])=>button('tab',icon(k)+t,k,tab===k?'active':'')).join('');
 main.innerHTML=(temporary?note('Хранилище недоступно. Записи могут исчезнуть. Сделайте копию перед выходом.','warn'):'')+(damaged?note('Не удалось прочитать сохранённую анкету. Сначала сохраните исходный файл или очистите записи.','warn')+button('raw','Скачать исходный файл')+button('import','Загрузить копию')+button('erase','Очистить','','danger'):draft?questionnaire():!p?welcome():blocked?limited():({home,workout:work,food,diary,profile})[tab]());
 if(draft&&step===1)updateConditions();
 if(up){window.scrollTo(0,0);main.focus({preventScroll:true})}
}
let ready=false,artOffline=false;
const offlineLabel=()=>{$('#offline').textContent=globalThis.BUNDLED?'О приложении':'Установка';$('#network').textContent=ready?(artOffline?'✓ Офлайн готов':'✓ План офлайн'):globalThis.BUNDLED?'Локально':''};
function archive(raw){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=url;a.download='Мой план '+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
document.addEventListener('invalid',e=>{
 const field=e.target;
 if(field.closest('#survey')){
  const detail=field.closest('details');if(detail)detail.open=true;
  message('Проверьте выделенное поле анкеты.');
  field.scrollIntoView({block:'center'})
 }
},true);
document.addEventListener('change',e=>{
 if(e.target.id==='foodGroup')renderFoods($('#pantryQuery').value);
 if(e.target.name==='loadGraph'){trackExercise=e.target.selectedOptions[0].textContent;el('#chartBody',graphContent());$('[name=loadGraph]').focus({preventScroll:true});return}
 if(e.target.id==='groupFilter')return filterLibrary();
 if(e.target.name==='goal'&&draft){draft.goal=e.target.value;draft.percent=({gain:7,keep:0,loss:15})[draft.goal];if($('#percent'))el('#percent',percentSelect())}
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
 if(plan?.stop?.length&&!draft&&['catalog','chooseMore','makeExercise','addFromBook','cardioChoice','log','swap','swapTo','zoom','tuneAdd','adjust'].includes(act))return;
 switch(act){
 case 'install':return modal('Установка и версия',`<small>Мой план · Версия 1.5.0</small><p>«План офлайн» означает, что можно открыть план и без интернета. Когда сохранятся картинки, появится «Офлайн готов».</p>${button('close','Вернуться в приложение')}${globalThis.BUNDLED?note('Это копия для просмотра. Для установки откройте HTTPS-ссылку на приложение.'):note(ready?(artOffline?'Приложение и картинки сохранены для работы без сети.':'План доступен без интернета. Чтобы сохранить картинки, оставьте страницу открытой с включённым интернетом. Если картинки не появились, обновите страницу.'):'Откройте страницу по HTTPS при включённом интернете и дождитесь отметки «Офлайн готов».')}<h3>iPhone</h3><p>Откройте сайт в Safari. Нажмите «Поделиться», затем «На экран Домой». Если есть пункт «Открывать как веб-приложение», включите его. Нажмите «Добавить».</p><h3>Android</h3><p>В Chrome откройте меню ⋮, выберите «Добавить на главный экран» и «Установить». Запустите с иконки при включённом интернете, затем попробуйте без сети.</p><p>В разных браузерах профили хранятся отдельно. Для переноса выберите «Копия профиля», затем «Из копии» на другом устройстве.</p>`);
 case 'about':return modal('Как работает план',`<p>Приложение для взрослых. Анкета использует общие принципы предварительной оценки ACSM и PAR-Q+. Это не официальный опросник и не медицинский допуск.</p><p>Порядок упражнений зависит от приоритетов. Время и ограничения могут сократить объём. Сначала освойте технику. При изменении самочувствия прекратите занятие и обновите анкету до следующей тренировки.</p><p>ВОЗ рекомендует взрослым ориентироваться на 150–300 минут умеренной активности в неделю и силовую нагрузку минимум дважды. При отсутствии противопоказаний добавляйте привычную ходьбу постепенно. Это ориентир, а не требование выполнить всё сразу.</p><p>Расход и порции приблизительны. В меню не оцениваются все витамины и минералы. Справочник продуктов показывает способ взвешивания. Учитывайте состав на упаковке.</p><p>Иллюстрации показывают общий вид движения. Смотрите на подсказки к своему варианту. Выбирайте вес с тренером.</p><p><a target="_blank" rel="noreferrer" href="https://github.com/MarvinNazari/exercise-images">Изображения упражнений · CC0</a></p><p>Расчёты выполняются на устройстве. Ссылки ниже требуют интернета.</p><p><a target="_blank" rel="noreferrer" href="https://www.who.int/europe/news-room/fact-sheets/item/physical-activity">ВОЗ</a> · <a target="_blank" rel="noreferrer" href="https://acsm.org/wp-content/uploads/2026/03/Resistance-Training-Position-Stand-infographic.pdf">ACSM</a> · <a target="_blank" rel="noreferrer" href="https://pubmed.ncbi.nlm.nih.gov/2305711/">Миффлин и соавторы</a> · <a target="_blank" rel="noreferrer" href="https://fdc.nal.usda.gov/">USDA</a> · <a target="_blank" rel="noreferrer" href="https://github.com/yuhonas/free-exercise-db">Free Exercise DB</a></p>`);
 case 'home':if(draft)return;tab='home';if(p)resetDate();break;
 case 'tab':tab=v;if(v==='food')foodDay=day;if(v==='home')resetDate();break;
 case 'people':return peoplePanel();
 case 'person':return switchTo(n);
 case 'rename':{
  const name=prompt('Как подписать этот профиль?',label());if(!cleanName(name))return;
  entry().name=unique(name,active);save();dialog.close();render();return
 }
 case 'newPerson':dialog.close();adding=true;nickname='';draft=blank();step=0;break;
 case 'edit':adding=false;nickname=entry()?.name||'';draft=p?JSON.parse(JSON.stringify(p)):blank();step=0;draft.healthChecked=draft.confirm=false;break;
 case 'cancel':draft=null;adding=false;break;
 case 'prev':collect();step--;break;
 case 'picker':return openPicker(v,a.querySelector('b').textContent);
 case 'toggleItem':if(pickState.keys.has(v))pickState.keys.delete(v);else pickState.keys.add(v);markPicked();return;
 case 'clearPicker':pickState.keys.clear();markPicked();return;
 case 'applyPicker':{
  const k=pickState.k,previous=draft[k].join(),keys=[...pickState.keys];
  draft[k]=keys;dialog.close();$('#picked-'+k).textContent=pickNames(k,keys);
  if(previous!==keys.join()&&step===1){
   if(k==='ops'||k==='diseases'){
    for(const id of ['cleared','exam','controlled']){
     const f=$('#survey').elements[id];
     if(id==='cleared'||k==='diseases'){f.value='no';draft[id]=false}
    }
   }
   updateConditions()
  }return
 }
 case 'healthEdit':adding=false;nickname=label();draft=JSON.parse(JSON.stringify(p));step=1;draft.healthChecked=draft.confirm=false;render();
  {const field=$('#survey').elements.cleared;if(!field.closest('label').hidden){field.scrollIntoView({block:'center'});field.focus({preventScroll:true})}}return;

 case 'priority':return prioritize(v.slice(0,-1),Number(v.slice(-1)));
 case 'close':return dialog.close();
 case 'mark':return markTrack(v,a);
 case 'progress':graph='weeks';tab='diary';return render();
 case 'graph':graph=v;$('#progress').outerHTML=progressPanel();return;
 case 'graphCycle':block=n;el('#chartBody',graphContent());return;
 case 'jumpWeek':week=n;day=foodDay=days.findIndex((_,d)=>hasPlan(block,week,d));tab='workout';return render();
 case 'jumpDate':{
  const i=api.dayDiff(v,p.start);if(i<0||i>=70)return;
  block=1+Math.floor(i/35);week=1+Math.floor(i%35/7);day=foodDay=i%7;tab='workout';return render()
 }
 case 'openMoves':return openMoves(v);
 case 'day':day=foodDay=n;return render(false);
 case 'week':week=n;return render(false);
 case 'block':block=n;return render(false);
 case 'next':for(let i=0;i<7;i++){day++;if(day===7){day=0;week++;if(week>5){week=1;block=block===1?2:1}}if(training(day))break}foodDay=day;break;
 case 'courseDose':{
  const f=$('#editMovement'),dose=courseDose(itemById(v),session());
  if(!dose||!f||f.dataset.id!==v)return;
  for(const [key,val] of Object.entries({sets:3,amount:dose.amount,rest:60,warmReps:dose.warm,kg:''}))if(f.elements[key])f.elements[key].value=val;
  f.elements.sets.focus();return
 }
 case 'editMove':return editMovement('strength',v);
 case 'editCardio':return editMovement('cardio','');
 case 'coachLibrary':return coachLibrary();
 case 'coachPick':return editMovement('coach','new',v);
 case 'coachEdit':return editMovement('coach',v);
 case 'showOrder':e.preventDefault();return $('#movementOrder').scrollIntoView({block:'end'});
 case 'shift':return moveRow(n);
 case 'removeMove':return moveRow(0);
 case 'resetWorkout':return resetWorkout();
 case 'swap':{
  const r=session().rows[n];if(!r)return;
  return modal('Замена для группы «'+G[r.g]+'»',r.alternatives.map(x=>`<article class="card"><h3>${x.name}</h3><p>${x.tech}</p>${button('swapTo','Выбрать',r.key+'~'+x.id)}</article>`).join(''))
 }
 case 'swapTo':{const [k,id]=v.split('~');if(hasLog(day))return;const w=session(),pos=w.rows.findIndex(r=>r.key===k);if(pos<0||!w.rows[pos].alternatives.some(x=>x.id===id))return;const a=data.adjust[w.code];if(a){delete a.items[id];a.order=w.rows.map((r,i)=>i===pos?id:r.exercise.id)}data.picks[k]=id;dialog.close();save();render(false);return message('Упражнение заменено. Проверьте подходы и время занятия.')}
 case 'log':return logDialog();
 case 'review':if(!confirm('Врач повторно разрешил заниматься, а все ограничения обновлены в анкете? При текущей боли не продолжайте.'))return;
  data.logs.filter(l=>l.pain>=4).forEach(l=>l.reviewed=true);save();break;
 case 'foodday':day=foodDay=n;return render(false);
 case 'choice':data.choice[foodDay]=n;save();return render(false);
 case 'dish':{const d=document.getElementById(v);d.open=true;d.scrollIntoView({block:'start'});return}
 case 'shop':return shopping();
 case 'source':return showPantry();
 case 'pickFood':return showPantry(n);
 case 'jumpRecipes':return $('#foodHits h3')?.scrollIntoView({block:'center'});
 case 'allHits':return showPantry(0,$('#foodSearch').value);
 case 'newFood':return newProduct(($('#pantryQuery')||$('#foodSearch'))?.value||'');
 case 'weigh':return weigh(v);
 case 'editFood':return weigh(data.plates[wday(foodDay)][n].id,n);
 case 'dropFood':data.plates[wday(foodDay)].splice(n,1);return finishPlate('Порция убрана');
 case 'soloFood':{const date=wday(foodDay);if(data.solo[date])delete data.solo[date];else data.solo[date]=true;save();return render(false)}
 case 'saveMeals':return mealsToLog();
 case 'viewRecipe':{
  const [d,i,id]=v.split('-');const q=plateDay(+d,+i);
  const r=q.base.find(item=>item.id===id);if(!r)return;
  modal(dayNames[d]+' · Рацион '+(+i?'Б':'А'),recipe(r).replace('<details ','<details open '));return
 }
 case 'catalog':return library(false);
 case 'chooseMore':return library(true);
 case 'makeExercise':return manualForm();
 case 'newOwn':choosing=false;return manualForm();
 case 'tuneAdd':return tune(v);
 case 'dropExtra':{
  const w=session();if(hasLog(day)||!w.code)return;
  data.added[w.code]=(data.added[w.code]||[]).filter(a=>a.id!==v);
  save();return render(false)
 }
 case 'removeMine':{
  const x=data.custom.find(x=>x.id===v);
  if(!x||!confirm('Убрать упражнение из моего списка и будущих тренировок? Записи в дневнике останутся.'))return;
  for(const [code,arr] of Object.entries(data.added)){
   const [b,q,d]=code.split('-').map(Number);
   if(!data.logs.some(l=>l.plan===p.start&&l.block===b&&l.week===q&&l.day===d))data.added[code]=arr.filter(a=>a.id!==v)
  }
  if(data.logs.some(l=>l.exercise===v)||Object.values(data.added).some(arr=>arr.some(a=>a.id===v)))x.hidden=true;
  else data.custom=data.custom.filter(a=>a.id!==v);
  save();render(false);return library(false)
 }
 case 'pickCardio':{
  const w=session();if(!w.cardio||hasLog(day))return;
  return modal('Заменить кардио',w.cardioPool.filter(x=>x.id!==w.cardio.id).map(x=>button('cardioChoice',x.name,x.id,'pickrow')).join(''))
 }
 case 'cardioChoice':{
  const w=session();if(!w.cardioPool?.some(x=>x.id===v)||hasLog(day))return;
  data.picks[w.code+'-cardio']=v;dialog.close();save();return render(false)
 }
 case 'zoom':{const x=api.byId[v];if(dialog.open){modal(x.name,exercisePicture(x,true)+button('tuneAdd','К упражнению',x.id))}else modal(x.name,exercisePicture(x,true));return}
 case 'pictures':data.pictures=!data.pictures;save();return render(false);
 case 'intake':return intake(v);
 case 'mass':return modal('Записать вес',`<form id="mass">${dateField(today())+input('kg','Масса тела, кг','number','','required step="0.1" min="25" max="320" inputmode="decimal"')}<p>Сравнивайте измерения в одинаковых условиях. За день сохраняется последнее значение.</p>${submit('Сохранить')}</form>`);
 case 'delMass':case 'delIntake':{const k=act==='delMass'?'mass':'diary';if(confirm('Убрать запись от '+nice(v)+'?')){data[k]=data[k].filter(l=>l.date!==v);save();render(false)}return}
 case 'adjust':{
 const candidate=api.build(p,today(),n);
 if(!candidate.menu?.week)return message('Не удалось подобрать два меню с этой поправкой.');
 const delta=candidate.targets.k-api.build(p,today(),0).targets.k;
 if(n&&Math.abs(delta-n)>1)return message('Поправка выходит за границы расчёта. Выберите меньший шаг.');
 data.change=n;plan=candidate;save();render(false);return message('Без тренировки '+plan.targets.k+' ккал. Порции и покупки пересчитаны.')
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
 if(form.id==='weighFood')return previewWeight(form,true);
 if(form.id==='productLabel')return previewLabel(form,true);
 if(form.id==='survey'){
  collect();
  if(step===2&&(!api.dateOK(draft.start)||weekday(draft.start)!==0)){form.elements.start.closest('details').open=true;message('Для начала недели выберите понедельник.');form.elements.start.focus();return}
  if(step<2){step++;render()}else finish();return
 }
 if(form.id==='editMovement')return saveMovement(form);
 if(form.id==='addExercise'||form.id==='newExercise')return extraSubmit(form);
 const fd=new FormData(form),value=k=>Number(fd.get(k)),date=fd.get('date');
 const put=(key,row)=>{data[key]=data[key].filter(l=>l.date!==row.date);data[key].push(row)};
 if(form.id==='log'){
 const w=session();if(w.stopped||w.date>today()||stopped())return;
 const rec=data.tracks[w.date];
 if(!rec||rec.state==='clear')saveTrack([],{},'done');
 else if(rec.state==='missed'&&confirm('Заменить пропуск на выполненное занятие? Оценка сохранится в любом случае.'))saveTrack([],{},'done');
 put('logs',{date:w.date,plan:p.start,block,week,day,exercise:fd.get('exercise'),pain:value('pain'),effort:value('effort')});tab='diary'
 }else if(form.id==='intake'){
 const f={date,desc:fd.get('desc'),p:value('p'),f:value('f'),c:value('c')};
 f.k=value('k')||api.round(4*f.p+9*f.f+4*f.c);put('diary',f)
 }else if(form.id==='mass')put('mass',{date,kg:value('kg')});
 dialog.close();save();render()
});
render();
if(!earlyPictures)imagesReady.then(pics=>{
 photos=pics;
 if(draft||dialog.open||damaged||!Object.keys(pics).length)return;
 if(!p){render(false);return}
 if((tab==='workout'||tab==='home')&&data.pictures&&!plan.stop.length){
  const opened=Array.from(main.querySelectorAll('details'),x=>x.open);
  render(false);
  main.querySelectorAll('details').forEach((x,i)=>x.open=!!opened[i])
 }
});
if(!globalThis.BUNDLED&&'serviceWorker' in navigator){
 try{
  await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
  const registration=await navigator.serviceWorker.ready;
  ready=true;offlineLabel();
  const pictures=await imagesReady;
  if(pictureCopy&&pictures['129end']&&'caches' in globalThis){
   const store='personal-plan-pwa:'+registration.scope+':1.5.0';
   if(await caches.has(store)){
    const c=await caches.open(store),url=new URL('./pictures.json',registration.scope).href;
    if(!await c.match(url))await c.put(url,pictureCopy);
    artOffline=true;offlineLabel()
   }
  }
 }catch{offlineLabel()}finally{pictureCopy=null}
}else offlineLabel();
})();
