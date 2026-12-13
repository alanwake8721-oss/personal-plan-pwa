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
 const load=x=>base(x)&&n(x.sets,1,15)&&n(x.rest,0,900)&&n(x.amount,1,600)&&(x.kg===null||Number.isFinite(x.kg)&&x.kg>=0&&x.kg<=1000);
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
  Object.assign(r,{reps:r.reps.replace(/^\d+/,String(v.amount)),sets:v.sets,kg:v.kg,rest:v.rest,effort:v.effort,note:v.note,edited:true});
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
 return `<article class="card"><h2>План тренера</h2><p>Здесь можно записать согласованные упражнения. Это черновик без автоматического подбора нагрузки.</p>
 ${rows.map((r,i)=>`<div class="coachline"><h3>${i+1}. ${esc(r.title)}</h3><p>${[r.sets&&setCount(r.sets),r.amount&&coachUnits[r.unit]+' — '+r.amount,r.kg!=null&&r.kg.toLocaleString('ru-RU')+' кг',r.rest!=null&&'отдых '+r.rest+' с',r.effort&&'усилие '+r.effort+'/10'].filter(Boolean).join(' · ')}</p>${r.note?note(esc(r.note)):''}${locked?'':button('coachEdit','Изменить',i)}</div>`).join('')}
 ${locked?'<p>Занятие уже есть в дневнике.</p>':primary('coachEdit','+ Добавить упражнение','new')}</article>`
}
const editNumber=(key,title,val,min,max,optional=false)=>input(key,title,'number',val??'',`min="${min}" max="${max}" step="1" inputmode="numeric" ${optional?'':'required'}`);
const weightInput=kg=>input('kg','Общий вес, кг','text',kg==null?'':String(kg).replace('.',','),'inputmode="decimal" placeholder="Без веса"');
function editMovement(kind,id){
 if(hasLog(day))return message('Это занятие уже в дневнике.');
 const manual=kind==='coach',cardio=kind==='cardio',w=manual?null:session();
 if(!manual&&(w.stopped||w.rest))return;
 const rows=manual?coachRows():w.rows;
 const index=manual?(id==='new'?-1:Number(id)):rows.findIndex(r=>r.exercise.id===id);
 const r=rows[index]||{},x=cardio?w.cardio:r.exercise;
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
  '<small>В цикле меняется то же упражнение в тот же день недели. Пропуски и записи в дневнике сохранятся. Перед пятой, лёгкой неделей проверьте объём.</small>':'';
 modal(title,`<form id="editMovement" data-kind="${kind}" data-id="${esc(id)}">
 <small>${dayNames[day]}, ${nice(wday())} · Цикл ${block}, неделя ${week}</small>${index>=0&&!cardio?'<a class="toolsJump" href="#movementOrder" data-act="showOrder">Порядок и удаление ↓</a>':''}
 ${manual?input('title','Название упражнения','text',r.title||'','required placeholder="Введите название"')+select('unit','Как считать?',coachUnits,r.unit||'reps'):''}
 <div class="fields editfields">${fields+editNumber('effort','Усилие из 10',cardio?w.cardioEffort||cap:r.effort,1,cap,manual)}</div>
 ${showKg?'<small>Укажите общий вес обеих гантелей или вес на тренажёре. Можно оставить пустым.'+(p.maxWeight?' Предел из анкеты — '+num(p.maxWeight)+' кг.':'')+'</small>':''}
 ${restricted&&!cardio?'<small>С учётом ограничений до 3 подходов, отдых от 90 с, усилие до '+cap+' из 10.</small>':''}
 ${input('note','Заметка','text',cardio?w.cardioNote||'':r.note||'','placeholder="Например, сиденье на отметке 4"')}
 ${scope}<div id="editError" role="alert"></div>
 <div class="pickerFooter">${button('close','Отмена')+submit('Сохранить')}</div></form>
 ${index>=0&&!cardio?`<div id="movementOrder" class="editTools"><b>Только в этом занятии</b><div class="actions">${(index?button('shift','↑ Выше',-1):'')+(index<rows.length-1?button('shift','↓ Ниже',1):'')+button('removeMove','Убрать',id,'danger')}</div>
 <small>При перемещении и удалении правки полей не сохраняются.</small></div>`:''}`)
}
function finishEdit(id,txt){
 dialog.close();const ok=save();render(false);
 const node=id&&$('#extra-'+id);
 if(node){node.open=true;node.scrollIntoView({block:'center'})}
 if(ok)message(txt)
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
  if(read('kg')&&(!/^\d{1,4}([.,]\d{1,3})?$/.test(read('kg'))||a.kg>1000))return warn('Укажите вес в кг, например 7,5.');
  if(p.maxWeight&&a.kg>p.maxWeight)return warn('В анкете указан предел '+num(p.maxWeight)+' кг. Уменьшите вес.');
 }
 if(manual){
  a.title=read('title');a.unit=read('unit');
  if(!a.title||a.title.length>100)return warn('Введите название до 100 знаков.');
  const rows=coachRows().slice();
  if(id==='new'&&rows.length>=50)return warn('В этом занятии уже 50 упражнений.');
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
function session(d=day,wk=week){
 const w=api.workout(p,wk,d,data.logs,data.picks,block);
 if(w.rest||w.stopped||!w.code)return w;
 w.omitted=[];
 for(const a of data.added[w.code]||[]){
  const why=addRow(w,a);
  if(why)w.omitted.push({id:a.id,why})
 }
 applyEdits(w);return w
}

const empty=()=>({version:1,profile:null,custom:[],added:{},adjust:{},coach:{},choice:{},picks:{},logs:[],diary:[],mass:[],change:0,pictures:true});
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
 check(editsValid(s));
 check(extraValid(s)&&s.version===1&&valid(s.profile)&&typeof s.pictures==='boolean'&&[-200,-100,0,100,200].includes(s.change));
 const real=d=>api.dateOK(d)&&d<=today();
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
 if(e.target.id==='finditem'){
  const q=fold(e.target.value);let count=0;
  for(const a of dialog.querySelectorAll('.pickrow')){
   a.hidden=!fold(a.textContent).includes(q);if(!a.hidden)count++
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
 return `<article class="welcome editorial"><div><div class="kicker light">Тренировки и питание</div><h1>Ваш план на&nbsp;пять недель</h1><p>Выберите мышцы, которые хотите укрепить. Получите расписание занятий и два варианта меню на каждый день.</p>
 ${button('edit','Заполнить анкету '+icon('arrow'),'','peach')}</div>
 ${heroArt()}</article>
 <div class="features">${[['lock','Ваши настройки','Меняйте подходы, вес и отдых в каждом упражнении.'],['workout','Зал или дом','Подберём упражнения и замены под ваш инвентарь.'],['food','Меню и покупки','Рассчитаем порции с учётом времени и бюджета.']].map(([i,t,s])=>`<article>${icon(i)}<div><h3>${t}</h3><span>${s}</span></div></article>`).join('')}</div>
 <p class="muted">${policy}</p><div class="actions">${button('people','Я тренер')+button('import','Загрузить копию')+button('about','Как всё устроено')}</div>`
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
 ${select('active','Последние 3 месяца занимались хотя бы 3 раза в неделю по 30 минут?')}
 <div class="fields">${select('level','Опыт')+select('activity','Движение за день')}</div>
 <small>Для анкеты клиента нужно его согласие.</small></article>
 <details class="card optional"><summary>Режим дня и привычки</summary>
 ${input('job','Работа и график','text',draft.job,'placeholder="Например, за компьютером"')}
 <div class="fields">${input('sleep','Засыпаю','time')+input('wake','Просыпаюсь','time')}</div>
 ${input('usual','Привычное питание','text',draft.usual,'placeholder="Например, обедаю на работе"')}</details>`,
 ()=>`<article class="card quick"><small>Можно сразу нажать «Дальше». Выберите только то, что нужно учесть в плане.</small>
 ${checks('diseases','Диагнозы и состояния')+checks('pain','Где болит?')+checks('bans','Какие движения исключить?')+checks('ops','Операции')}
 ${input('opDate','Последняя операция · дата по желанию','date',draft.opDate,'max="'+today()+'"')}
 ${careField('cleared','Возвращение к нагрузкам','Врач разрешил занятия с ограничениями из анкеты')+careField('exam','Нагрузка при диастазе','Подобрана со специалистом')+careField('controlled','Давление','Под контролем врача')}
 ${draft.symptoms.length?careField('historyResolved','Прежние отметки о самочувствии','Вопрос решён со специалистом'):''}
 <details class="optional" ${draft.maxWeight||draft.maxPulse||draft.healthNote||draft.unmapped?'open':''}><summary>Вес, пульс и другие ограничения</summary>
 <div class="fields">${numeric('maxWeight','Вес до, кг',true)+numeric('maxPulse','Пульс до, уд/мин',true)}</div>
 ${input('healthNote','Заметка для тренера','text',draft.healthNote,'placeholder="Например, тяжело долго стоять"')}
 <small>Заметка видна тренеру. Чтобы убрать конкретное движение из плана, выберите его в списке выше.</small>
 ${draft.unmapped?select('unmapped','Другие ограничения из прежней анкеты',{yes:'Учитывать при подборе',no:'Больше не актуальны'},'yes'):''}</details></article>`,
 ()=>`<article class="card quick">${select('equipment','Где занимаетесь?')}
 <div class="fields">${seq('sessions','Раз в неделю')+seq('duration','На занятие',' мин')}</div>
 <details class="optional" ${draft.intensity!=='moderate'||draft.start!==monday()?'open':''}><summary>Нагрузка и дата начала</summary>${select('intensity','Желаемая нагрузка')+input('start','Начало цикла, понедельник','date')}</details>
 </article>
 <article class="card"><h2>Какие мышцы укрепить?</h2><small>Нажмите на нужную область тела или на цвет в строке мышцы.</small>
 <div id="map">${mapHTML()}</div></article>
 <article class="card quick"><h2>Питание</h2>${checks('allergies','Аллергии и исключения')}
 <details class="optional"><summary>Меню, время и бюджет</summary>
 ${checks('dislike','Какие продукты убрать?')+seq('meals','Приёмов пищи в день')}
 <div class="fields">${input('from','Первый приём','time')+input('to','Последний приём','time')}</div>
 ${select('diet','Тип питания')+seq('cooking','Время на блюдо',' мин')+select('budget','Бюджет на продукты')}<div id="percent">${percentSelect()}</div></details>
 <small>При тяжёлой аллергии обсудите рацион с врачом. Проверяйте состав на упаковке.</small></article>
 <small>Ответы хранятся в этом браузере. В профиле можно сохранить копию.</small>`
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
function strip(food=false){
 const active=food?foodDay:day;
 return `<div class="weekstrip">${days.map((v,i)=>`<button data-act="${food?'foodday':'day'}" data-value="${i}" aria-pressed="${active===i}" class="${training(i)&&!food?'dot':''} ${!food&&hasLog(i)?'done':''}">${v}<b>${food?['А','Б'][data.choice[i]||0]:Number(wday(i).slice(8))}</b></button>`).join('')}</div>`
}
const firstLogs=()=>data.logs.filter(l=>l.plan===p.start&&l.block===1&&training(l.day));
const mayProgress=()=>firstLogs().length===api.scheduledDays(p).length*5&&firstLogs().every(l=>l.pain===0&&l.effort<=7);
const exerciseLine=w=>w.rest?'День восстановления':w.stopped?'План тренера':(w.hips?'Верх тела сидя':names[w.mode])+' · '+w.time+' мин';
const list=(arr)=>`<ul>${arr.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`;
function limited(){
 if(tab==='workout'||tab==='home')return `${heading('Цикл '+block+' · Неделя '+week+' из 5','Конструктор занятий')}
 <div class="switch">${[1,2].map(n=>button('block','Цикл '+n,n,block===n?'chosen':'')).join('')}</div>
 <div class="weeks">${phase.map((s,i)=>button('week',String(i+1),i+1,week===i+1?'chosen':'')).join('')}</div>${strip()}
 <div class="line"><h2>${dayNames[day]}, ${nice(wday())}</h2><b>${training(day)?'Занятие':'Отдых'}</b></div>
 ${note(list(plan.stop),'warn')}${coachSheet()}${sectionDetails()}${safety()}`;
 if(tab==='food')return heading('Мои данные','Питание')+note('Обсудите меню со специалистом. '+list(plan.stop),'warn')+primary('healthEdit','Уточнить ограничения');
 if(tab==='diary')return `${heading('Сохранённые записи','Дневник')}<article class="card"><h2>История тренировок</h2>${data.logs.length?data.logs.slice().sort(newer).map(l=>`<p>${nice(l.date,true)} · ${logName(l.exercise)}<br>Усилие ${l.effort}/10 · боль ${l.pain}/10</p>`).join(''):'<p>Записей пока нет.</p>'}
 <p>Сохранённые данные можно скачать в профиле.</p>${jump('home','К конструктору')}</article>`;
 if(tab==='profile')return heading('Мои данные','Профиль')+primary('healthEdit','Уточнить ограничения')+button('edit','Вся анкета')+storagePanel();
 return guard()
}
const safety=()=>note('Остановитесь при боли, головокружении, необычной одышке или слабости. При боли в груди, обмороке или выраженной одышке вызовите экстренную помощь. '+(p.diseases.includes('diast')?'При диастазе прекратите упражнение и при появлении валика по средней линии живота. Обсудите технику со специалистом. ':'')+'Не задерживайте дыхание. Приложение не заменяет врача.','warn');
const jump=(a,t)=>button('tab',t+' '+icon('arrow'),a,'link');
function home(){
 const w=session(),m=plan.menu?.week?.[foodDay][data.choice[foodDay]||0],ended=api.dayDiff(today(),p.start)>=70;
 return `<div class="line"><div>${heading('Цикл '+block+' · Неделя '+week+' из 5',ended?'Циклы завершены':wday()===today()?'Сегодня':dayNames[day])}</div><b>${nice(wday())}</b></div>
 ${ended?note('Чтобы начать новый период, обновите анкету и понедельник старта. История сохранится.') :''}
 ${strip()}
 <div class="duo"><article class="hero"><div class="kicker light">${hasLog(day)?'Занятие отмечено':phase[week-1]}</div>
 <h2>${stopped()?'План тренера':exerciseLine(w)}</h2>
 <p>${stopped()||w.stopped?'Откройте расписание, чтобы записать согласованные упражнения.':w.rest?'Оставьте день свободным от силовых упражнений. Оцените сон и восстановление.':w.rows.length?w.rows.slice(0,3).map(r=>r.exercise.name).join(' · ')+(w.rows.length>3?' и ещё '+(w.rows.length-3):''):w.cardio?.name||''}</p>
 ${button('tab','Расписание '+icon('arrow'),'workout','peach')}</article>
 <article class="card"><div class="line"><h2>Питание</h2>${icon('meal')}</div>${m?macros(m)+'<p>'+dayNames[foodDay]+' · Рацион '+(data.choice[foodDay]?'Б':'А')+' · '+p.meals+(p.meals>=5?' приёмов':' приёма')+'</p>':'<p>'+(plan.diet[0]||plan.menu?.error||'Проверьте анкету')+'</p>'}${jump('food','Меню и покупки')}</article></div>
 <article class="card"><div class="line"><h2>Цель и приоритеты</h2>${jump('profile','Анкета')}</div><div class="compact-map"><div>${bodyMap(p.priorities)}</div><div><h3>${goal[p.goal]}</h3><p>${num(p.weight)}${p.target?' → '+num(p.target):''} кг</p>${[2,1,0].map(n=>`<p><b class="lv${n}">${priority[n]}</b><br>${api.groups.filter(k=>(p.priorities[k]||0)===n).map(k=>G[k]).join(', ')||'—'}</p>`).join('')}</div></div></article>${jump('diary','Открыть дневник')}`
}
const limits=()=>[p.maxWeight?'Общий вес отягощения не более '+num(p.maxWeight)+' кг. Учитывайте обе гантели.':'',p.maxPulse?'Пульс не выше '+p.maxPulse+' уд/мин. Измеряйте его сами. При достижении предела остановитесь.':'',p.bans.length?'Запреты врача — '+p.bans.map(k=>C.bans[k].toLowerCase()).join(', ')+'.':''].filter(Boolean).join(' ');
function volume(){
 const rows=api.scheduledDays(p).map(d=>session(d)).filter(s=>!s.stopped);
 const counts=(r,g)=>r.exercise.groups.includes(g)&&r.exercise.id!=='breath'&&!r.exercise.tags.includes('control');
 const totals=api.groups.map(g=>[g,rows.filter(w=>w.rows.some(r=>counts(r,g))).length,rows.reduce((s,w)=>s+w.rows.filter(r=>counts(r,g)).reduce((a,r)=>a+r.sets,0),0)]);
 return section('Какие мышцы работают за неделю',`<p>Учитываем и помощь в других движениях. Один подход тяги может задействовать несколько мышц. Подход — это несколько повторений подряд. Для самых важных мышц добавляем подход, если позволяют время и здоровье.</p>
 <table><thead><tr><th>Мышцы</th><th>Дней</th><th>Силовых подходов</th></tr></thead><tbody>${totals.map(([g,n,s])=>`<tr><td class="lv${p.priorities[g]||0}">${G[g]}</td><td>${n}</td><td>${s}</td></tr>`).join('')}</tbody></table>
 ${totals.some(([g,n])=>n<2)?note('Меньше двух занятий для некоторых групп. Проверьте длительность и частоту. При медицинских ограничениях оставьте пропуски и обсудите их со специалистом.'):'<p>Все группы задействованы минимум дважды.</p>'}
 ${['seatedcore','seatedreach','breath'].map(id=>{
 const n=rows.flatMap(d=>d.rows).filter(a=>a.exercise.id===id).reduce((sum,a)=>sum+a.sets,0);
 return n?'<p><b>'+({seatedcore:'Контроль корпуса',seatedreach:'Движение жима без веса',breath:'Дыхание'})[id]+'</b> · подходов за неделю — '+n+'. В силовые подходы выше они не входят.</p>':''
 }).join('')}
 <p>Если мышца только помогает в движении, нагрузка на неё меньше. В начале важнее техника и самочувствие.</p>`)
}
function comparison(w){
 return section('Сравнить программу и замены',`<p>Слева вариант без ограничений, справа ваш план. Выполняйте только движения из своего плана.${p.diseases.includes('diast')&&p.equipment==='gym'?' Гиперэкстензию исключили. Для спины выбрана тяга с опорой грудью.':''}</p><table class="compare"><thead><tr><th>Основная программа</th><th>Изменённая</th><th>Что и почему изменилось</th></tr></thead><tbody>${w.rows.map(r=>`<tr class="${r.reason?'changed':''}"><td>${r.original?.name||'—'}</td><td>${r.exercise.name}</td><td>${r.reason||'Без изменений'}</td></tr>`).join('')+w.absent.map(a=>`<tr class="changed"><td>${a.x.name}</td><td>Пропуск</td><td>${a.why}</td></tr>`).join('')}</tbody></table>`,!!w.restricted||w.sore)
}
function rowHTML(r,i){
 const x=r.exercise;
 return `<details class="card exercise" id="extra-${x.id}" ${!i?'open':''}><summary>${data.pictures&&photos[x.pictures?.at(-1)]?'<img class="thumb" src="'+photos[x.pictures.at(-1)]+'" alt="">':''}<span class="index">${i+1}</span><span>${x.name}<small>${setCount(r.sets)} по ${r.reps}${/^\d+$/.test(r.reps)?" раз":""}${weightText(r)} · отдых ${r.rest} с · усилие ${r.effort}/10</small></span></summary>
 ${r.note?note(esc(r.note)):''}${!hasLog(day)?'<div class="actions editBar">'+button('editMove','Изменить',x.id)+(!r.manual&&r.alternatives.length?button('swap',icon('swap')+' Заменить',i):'')+'</div>':''}
 <div class="xbody">${data.pictures?exercisePicture(x):''}<div><b class="lv${p.priorities[r.g]||0}">${x.groups.map(g=>G[g]).join(', ')}</b><p>${x.tech}</p>${r.reason?note(r.reason):''}
 ${!r.manual&&!r.alternatives.length?'<small>Подходящей замены нет. При дискомфорте пропустите упражнение.</small>':''}</div></div></details>`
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
 return `<article class="card focusBox"><h3>${title.length?'Ваши акценты':'Что изменилось'}</h3>
 ${counts}${why?'<p>'+why+' '+freq+'</p>':''}${w.restricted?sectionDetails():''}</article>`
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
 const head=`${heading('План на 5 недель','Тренировки')}<div class="switch">${[1,2].map(n=>button('block','Цикл '+n,n,block===n?'chosen':'')).join('')}</div>
 <div class="line"><b>Неделя ${week} из 5</b><span>Выберите номер недели</span></div><div class="weeks">${phase.map((s,i)=>button('week',String(i+1),i+1,week===i+1?'chosen':'')).join('')}</div>
 <div class="line"><b>${phase[week-1]}</b><span>${nice(wday(0))} – ${nice(wday(6))}</span></div>${strip()}<div class="daykey"><span>Занятие</span><span>Выполнено</span><span>Без точки — отдых</span></div>
 ${section('Как меняется нагрузка',`<ol>${phase.map((s,i)=>`<li>${s}. Примерно ${[8,9,10,12,8][i]} повторений.</li>`).join('')}</ol><p>На пятой неделе уменьшаем объём. Во втором цикле добавляем одно повторение или 2 секунды удержания, если отмечены все занятия первого цикла, усилие не выше 7 и не было боли или ограничений. Вес автоматически не увеличивается.</p><p>Усилие от 1 до 10. На 3–4 легко говорить, 5–6 означает заметную работу с запасом, 7 — тяжело, 10 — предел. Не работайте до предела. Минуты учитывают переходы и отдых. При нехватке времени уберите последнее движение, сохраните заминку.</p>`)}
 ${block===2?note(mayProgress()&&!w.restricted&&!w.rest?'Второй цикл с небольшой прибавкой.':'Следующий цикл. Без подтверждённого восстановления и при ограничениях прибавки нет.') :''}
 <h2>${dayNames[day]}, ${nice(wday())}</h2>`;
 if(stopped())return head+note('В дневнике отмечена боль от 4 из 10. Нагрузку приостановили. Обратитесь к врачу и обновите ограничения.','warn')+jump('diary','Открыть запись')+coachSheet()+safety();
 if(w.rest)return head+'<article class="card"><h2>День восстановления</h2><p>Силовой нагрузки сегодня нет. Отметьте самочувствие перед следующим занятием.</p>'+button('next','Следующая тренировка '+icon('arrow'))+'</article>'+(coachRows().length?coachSheet():section('Записать план тренера на этот день',coachSheet()))+volume()+safety();
 if(w.stopped)return head+missingSession(w)+coachSheet()+safety();
 return head+`<div class="line"><b>${exerciseLine(w)}</b><b>Усилие до ${Math.max(...w.rows.map(r=>r.effort),w.minutes?(w.cardioEffort||Math.min(w.effort,4)):0)||w.effort}/10</b></div>
 ${w.rows.length?'<div class="workTotal">Упражнений в занятии <b>'+w.rows.length+'</b></div>':''}
 ${w.warning?note(w.warning,'warn'):''}${w.time>p.duration?note('С вашими изменениями занятие займёт примерно '+w.time+' мин вместо '+p.duration+'.','warn'):''}
 ${!l&&(data.adjust[w.code]||data.added[w.code]?.length||Object.keys(data.picks).some(k=>k.startsWith(w.code+'-')))?button('resetWorkout','Вернуть исходное занятие'):''}
 ${selectionSummary(w)}
 ${limits()?note(limits(),'warn'):''}${w.sore?note('После последней оценки снизили нагрузку. Упражнения, вызвавшие боль, исключены. Если боль не прошла, отложите занятие и обратитесь к врачу.','warn'):''}
 ${safety()}
 <p class="efforthelp">${w.effort<=4?'Занимайтесь легко. Вы должны говорить полными фразами.':w.effort<=6?'В конце подхода у вас должны оставаться силы ещё на несколько повторений.':'Работайте с запасом. Снизьте вес, если не получается сохранить технику.'} Откройте упражнение и нажмите «Изменить», чтобы настроить подходы, вес и отдых.</p><article class="card"><h3>Разминка · ${w.warm} мин</h3><p>${w.cardio?'Начните спокойно. Первые 5 минут — '+w.cardio.name+'. Ещё 5 минут мягко подвигайте руками и ногами в разрешённых направлениях. Последние 5 минут повторите первые движения без веса.':w.hips?'Устройтесь на сиденье с опорой для спины. Первые 5 минут плавно двигайте руками в удобном диапазоне. Затем 10 минут репетируйте доступные движения без веса, с паузами. Если сидеть неудобно или боль усиливается, остановитесь.':'5 минут мягких движений в доступных суставах, затем 10 минут репетиции разрешённых упражнений без веса.'}</p></article>
 ${coachRows().length?coachSheet():''}${w.rows.map(rowHTML).join('')}${(w.omitted||[]).map(o=>note(logName(o.id)+' · '+esc(o.why),'warn')+(l?'':button('dropExtra','Убрать из занятия',o.id))).join('')}${w.mode!=='move'&&!l?button('chooseMore','+ Добавить упражнение','','soft addMove'):''}
 ${w.cardio&&(w.minutes||!l)?`<article class="card" id="extra-cardio"><h3>Кардио · ${w.minutes} мин</h3>${w.cardioNote?note(esc(w.cardioNote)):''}${!l?button('editCardio','Изменить кардио'):''}<div class="xbody">${data.pictures?exercisePicture(w.cardio):''}<p>${w.minutes?w.cardio.name+'. '+w.cardio.tech+' Темп разговорный, усилие до '+(w.cardioEffort||Math.min(w.effort,4))+'/10.':'Отдельного кардио сегодня нет.'}</p></div>${w.cardioPool.length>1&&!l?button('pickCardio','Заменить кардио'):''}</article>`:!w.cardio?note('Подходящего кардио в базе нет. Обсудите доступный вариант со специалистом.'):'<p>Кардио можно провести отдельно в другой день в комфортном темпе.</p>'}
 <article class="card"><h3>Заминка · ${w.cool} мин</h3><p>Постепенно замедлите движения, снимите сопротивление. Спокойно дышите до восстановления обычного ритма.</p>
 ${!w.rows.length&&!w.minutes?'<p>Добавьте упражнение или верните исходное занятие.</p>':w.date<=today()?primary('log',l?'Изменить оценку':'Оценить занятие '+icon('check')):'<p>Оценить занятие можно с '+nice(w.date)+'.</p>'}</article>
 ${w.mode==='move'?'':comparison(w)}${volume()}`
}
function logDialog(){
 const w=session(),l=hasLog(day);
 if(w.rest||w.stopped||stopped()||w.date>today())return;
 const arr=w.rows.map(r=>r.exercise);if(w.minutes&&w.cardio)arr.push(w.cardio);
 modal('Как прошло занятие?',`<form id="log"><p>${nice(w.date)} · Оцените всё занятие. При боли укажите упражнение, на котором она появилась.</p>
 ${select('exercise','Упражнение или самое трудное движение',Object.fromEntries(arr.map(x=>[x.id,x.plain||x.name])),l?.exercise||'')+select('effort','Усилие от 1 до 10',Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1])),l?.effort??'')+select('pain','Боль от 0 до 10',{0:'0 · Боли нет',...Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1]))},l?.pain??'')}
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
 <article class="card"><h2>Тренировки</h2>${data.logs.length?data.logs.slice().sort(newer).map(l=>`<p><b>${nice(l.date,true)} · ${logName(l.exercise)}</b><br>Усилие ${l.effort}/10 · боль ${l.pain}/10${l.reviewed?' · повторный допуск':''}</p>`).join(''):'<p>После занятия откройте его в расписании и оцените усилие и боль. По ответам изменятся следующие тренировки.</p>'}${jump('workout','К расписанию')}</article>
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
let choosing=false;
function manualForm(){
 modal('Своё упражнение',`<form id="newExercise">
 <p>Сохраним только в профиле «${esc(label())}». Новые упражнения сами в план не попадают.</p>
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
 <p>${p.job?esc(p.job)+' · ':''}Сон ${p.sleep} – ${p.wake}<br>${esc(p.usual)}</p><p>${equip[p.equipment]} · до ${p.duration} мин<br>${api.scheduledDays(p).map(i=>days[i]).join(', ')} · с ${nice(p.start,true)}</p><p>${diet[p.diet]} · ${p.from} – ${p.to}</p>${primary('edit','Изменить анкету')}
 <p>Расписание и меню пересчитаются. Ручные настройки сохранятся для тех же упражнений по неделям цикла. Если измените дату начала, они сдвинутся вместе с планом. Записи в дневнике останутся на прежних датах.</p></article>
 <article class="card"><h2>Упражнения и продукты</h2><p>${db.exercises.length} движений и ${db.meals.length} рецептов в базе. При подборе учитываются ваши ограничения.</p><div class="actions">${button('pictures',data.pictures?'Скрыть картинки':'Показать картинки')+button('catalog','Все доступные упражнения')+button('newOwn','+ Своё упражнение')+button('source','Продукты на 100 г')+button('about','Методика')+button('install','Установка')}</div></article>${storagePanel()}`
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
 if(plan?.stop?.length&&!draft&&['catalog','chooseMore','makeExercise','addFromBook','cardioChoice','log','swap','swapTo','zoom','tuneAdd','adjust','intake','mass','source','shop'].includes(act))return;
 switch(act){
 case 'install':return modal('Установка на телефон',`<small>Мой план · Версия 1.3</small><p>Вы уже в приложении. Закройте это окно, чтобы вернуться. «План офлайн» означает, что можно открыть план и без интернета. Когда сохранятся картинки, появится «Офлайн готов».</p>${button('close','Вернуться в приложение')}${globalThis.BUNDLED?note('Это копия для просмотра. Для установки откройте HTTPS-ссылку на приложение.'):note(ready?(artOffline?'Приложение и картинки сохранены для работы без сети.':'План доступен без интернета. Чтобы сохранить картинки, оставьте страницу открытой с включённым интернетом. Если картинки не появились, обновите страницу.'):'Откройте страницу по HTTPS при включённом интернете и дождитесь отметки «Офлайн готов».')}<h3>iPhone</h3><p>Откройте сайт в Safari. Нажмите «Поделиться», затем «На экран Домой». Если есть пункт «Открывать как веб-приложение», включите его. Нажмите «Добавить».</p><h3>Android</h3><p>В Chrome откройте меню ⋮, выберите «Добавить на главный экран» и «Установить». Запустите с иконки при включённом интернете, затем попробуйте без сети.</p><p>Сначала установите, затем заполните анкету. Браузер и установленная копия могут хранить записи отдельно.</p>`);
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
 case 'healthEdit':adding=false;nickname=label();draft=JSON.parse(JSON.stringify(p));step=1;draft.healthChecked=draft.confirm=false;break;

 case 'priority':return prioritize(v.slice(0,-1),Number(v.slice(-1)));
 case 'close':return dialog.close();
 case 'day':day=foodDay=n;return render(false);
 case 'week':week=n;return render(false);
 case 'block':block=n;return render(false);
 case 'next':for(let i=0;i<7;i++){day++;if(day===7){day=0;week++;if(week>5){week=1;block=block===1?2:1}}if(training(day))break}break;
 case 'editMove':return editMovement('strength',v);
 case 'editCardio':return editMovement('cardio','');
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
 case 'foodday':foodDay=n;return render(false);
 case 'choice':data.choice[foodDay]=n;save();return render(false);
 case 'dish':{const d=document.getElementById(v);d.open=true;d.scrollIntoView({block:'start'});return}
 case 'shop':return shopping();
 case 'source':return modal('Справочник на 100 г',`<p>Б — белки, Ж — жиры, У — углеводы. Ссылки откроют карточку USDA FoodData Central или таблицу для гречки.</p><table class="foodtable"><thead><tr><th>Ингредиент</th>${thead}</tr></thead><tbody>${Object.values(F).sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(f=>`<tr><td><a href="${f.url||'https://fdc.nal.usda.gov/food-details/'+f.fdc+'/nutrients'}" target="_blank" rel="noreferrer">${f.name}</a><small>${f.unit} · ${f.fdc||'Скурихин'}</small></td>${cols(f)}</tr>`).join('')}</tbody></table>`);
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
  if(step===2&&(!api.dateOK(draft.start)||weekday(draft.start)!==0)){form.elements.start.closest('details').open=true;message('Для начала недели выберите понедельник.');form.elements.start.focus();return}
  if(step<2){step++;render()}else finish();return
 }
 if(form.id==='editMovement')return saveMovement(form);
 if(form.id==='addExercise'||form.id==='newExercise')return extraSubmit(form);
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
if(!earlyPictures)imagesReady.then(pics=>{
 photos=pics;
 if(draft||dialog.open||damaged||!Object.keys(pics).length)return;
 if(!p){render(false);return}
 if(tab==='workout'&&data.pictures&&!plan.stop.length){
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
   const store='personal-plan-pwa:'+registration.scope+':1.3.0';
   if(await caches.has(store)){
    const c=await caches.open(store),url=new URL('./pictures.json',registration.scope).href;
    if(!await c.match(url))await c.put(url,pictureCopy);
    artOffline=true;offlineLabel()
   }
  }
 }catch{offlineLabel()}finally{pictureCopy=null}
}else offlineLabel();
})();
