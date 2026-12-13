'use strict';
globalThis.createPlanner = function createPlanner({conditions:C, exercises:X, foods:F, meals:M}) {
  const groups = Object.keys(C.groups);
  const byId = Object.fromEntries(X.map(x=>[x.id,x]));
  const fields = ['k','p','f','c'];
  const round = x=>Math.round(x*10)/10;
  const sum = (arr,key)=>arr.reduce((s,x)=>s+x[key],0);
  const macros = arr=>Object.fromEntries(fields.map(k=>[k,round(sum(arr,k))]));
  const kg = (p)=>p.weight/(p.height/100)**2;
  const schedules = {1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,3,4],6:[0,1,2,3,4,5]};
  const formats = {1:['all'],2:['all','all'],3:['all','all','all'],4:['top','low','top','low'],5:['top','low','move','top','low'],6:['top','low','move','top','low','move']};
  const addDays=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
  const dayDiff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
  const dateOK=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && addDays(s,0)===s;
  const operations=p=>[...new Set([p.op,...(p.ops||[])].filter(k=>k&&k!=='none'))];
  const hipCase=p=>p.diseases.includes('hipjoint')||p.pain.includes('hip')||operations(p).includes('hip');
  const scheduledDays=p=>hipCase(p)&&p.sessions>3?(p.sessions===4?[0,3]:[0,2,4]):schedules[p.sessions];
  const needsTerms=p=>operations(p).length>0||p.diseases.some(k=>['bp','diast','heart','rhythm','metabolic'].includes(k));
  function screen(p,today) {
    const stop=[],diet=[];
    if(!p)return {stop:['Заполните анкету.'],diet};
    const has=(k)=>p.diseases.includes(k),ops=operations(p);
    const clinical=p.diseases.filter(k=>C.diseases[k].stop).map(k=>C.diseases[k].name);
    const pain=p.pain.filter(k=>C.pain[k].stop).map(k=>C.pain[k].name);
    if(p.age<18)stop.push('До 18 лет используйте индивидуальную программу для подростков.');
    if(clinical.length)stop.push(clinical.join(', ')+'. Используйте индивидуальный план специалиста.');
    if(pain.length)stop.push(pain.join(', ')+'. Сначала нужно выяснить причину боли.');
    if(p.symptoms?.length&&!p.historyResolved){
      stop.push('Предыдущая анкета содержит важные отметки о самочувствии. При сохраняющихся симптомах отложите нагрузку.');
    }
    if(ops.some(k=>C.surgery[k].stop))stop.push('После операции на сердце или крупных сосудах используйте программу реабилитации.');
    if(ops.length&&(!p.cleared||p.opDate&&(!dateOK(p.opDate)||p.opDate>today)))stop.push('После операции нужен согласованный порядок возвращения к нагрузкам.');
    if(has('diast')&&!p.exam)stop.push('При диастазе нагрузку на живот подбирают после очной оценки.');
    if(has('bp')&&!p.controlled)stop.push('При гипертонии важно знать, что давление под контролем.');
    if(['heart','rhythm','metabolic'].some(has)&&!p.cleared)stop.push('В анкете пока не указано, какую нагрузку разрешил врач. Автоподбор упражнений на паузе.');
    if(p.maxPulse&&p.maxPulse<=60)stop.push('Проверьте указанный предел пульса.');
    if(p.maxWeight&&p.maxWeight<1)stop.push('Проверьте указанный предел отягощения.');
    if(kg(p)<18.5 || (p.goal==='loss'&&p.target>0&&p.target/(p.height/100)**2<18.5))
      diet.push('Текущая или желаемая масса ниже обычного диапазона для взрослых. Обсудите питание и цель с врачом.');
    if(p.allergies.includes('other'))diet.push('В списке нет продукта, на который у вас аллергия. Пока меню составить нельзя. Проверьте состав с профильным специалистом.');
    if(has('metabolic')||has('heart')||has('rhythm'))diet.push('При указанном диагнозе согласуйте рацион со специалистом. Автоподбор обычного меню приостановлен.');
    if(p.target&&(p.goal==='loss' && p.target>=p.weight || p.goal==='gain' && p.target<=p.weight))diet.push('Желаемая масса не соответствует выбранной цели. Измените цель или вес в анкете.');
    return {stop,diet,manual:stop.length>0};
  }
  // Net activity above rest. Timing is estimated, not measured by a tracker.
  function expenditure(p,w,coach=[],record){
    const parts=[];
    let incomplete=false;
    const skip=record?.state==='missed';
    const add=(key,name,min,met)=>{
      if(skip||record?.items?.[key]?.state==='missed')return;
      if(!(min>0)){incomplete=true;return}
      parts.push({key,name,min,met,k:(met-1)*p.weight*min/60})
    };
    if(!w.rest&&!w.stopped){
      for(const row of w.rows){
        const x=row.exercise,each=x.tags.includes('each')?2:1;
        const seconds=x.tags.includes('static')||x.id==='anti'?1:x.id==='breath'?6:4;
        const min=each*(parseInt(row.reps)*row.sets+(row.warmReps||0))*seconds/60;
        const met=x.tags.includes('control')||x.id==='breath'?2:x.tags.includes('external')?3.5:3;
        add('s_'+x.id,x.plain||x.name,min,met);
      }
      if(w.minutes&&w.cardio){
        const met=({walk:3,bike:4,tread:3.5,elliptic:5,jog:6,sidecardio:3,jumper:6,ex293:5,ex353:6,ex2:4})[w.cardio.id]||3;
        add('c_'+w.cardio.id,w.cardio.name,w.minutes,met)
      }
      if(parts.length)add('warm','Разминка и заминка',w.warm+w.cool,2);
    }
    for(const row of coach){
      const secs=row.unit==='minutes'?60:row.unit==='seconds'?1:4;
      const sets=row.sets??1;
      const move=byId[row.moveId];
      const sides=row.unit==='reps'&&move?.tags.includes('each')?2:1;
      add('m_'+row.uid,row.title,sets*row.amount*secs*sides/60,3);
    }
    const k=Math.round(sum(parts,'k')),minutes=round(sum(parts,'min'));
    return {k,minutes,parts,incomplete,skip,limit:minutes>180||k>1200}
  }
  function targets(p,change=0,extra=0) {
    const base=10*p.weight+6.25*p.height-5*p.age+(p.sex==='m'?5:-161);
    const total=base*p.activity+extra;
    const low=p.goal==='loss'?0.8:p.goal==='gain'?1.05:0.9;
    const high=p.goal==='loss'?0.9:p.goal==='gain'?1.1:1.10;
    const factor=p.goal==='loss'?1-p.percent/100:p.goal==='gain'?1+p.percent/100:1;
    const target=Math.max(Math.ceil(base),Math.round(Math.max(total*low,Math.min(total*high,total*factor+change))));
    const mass=kg(p)>=30&&p.goal!=='keep'&&p.target?p.target:p.weight;
    const pf=p.diet==='fast'?1.4:p.goal==='gain'?1.8:1.6;
    const protein=round(mass*pf), minFat=round(p.weight*0.8);
    const fat=round(Math.max(minFat,target*0.29/9));
    const carbs=round((target-protein*4-fat*9)/4);
    return {base:round(base),total:round(total),k:target,p:protein,f:fat,c:carbs,minFat,pf,mass,bmi:round(kg(p)),factor,change};
  }
  const clock=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
  const timeStr=v=>[Math.floor(v/60)%24,v%60].map(n=>String(n).padStart(2,'0')).join(':');
  function portions(grams) {
    const items=Object.entries(grams).filter(([,g])=>g>0).map(([id,g])=>{
      const values=Object.fromEntries(fields.map(k=>[k,F[id][k]*g/100]));
      return {id,g,...values};
    });
    return {items,...macros(items)};
  }
  function likes(p,m) {
    if(m.minutes>p.cooking||m.budget>p.budget)return false;
    return m.keys.every(id=>!p.dislike.includes(id) && !(p.allergies.includes('seeds')&&id==='sun') && !F[id].tags.some(t=>p.allergies.includes(t) ||
      (p.diet!=='all' && ['meat','fish'].includes(t)) || (p.diet==='fast'&&['milk','egg'].includes(t))));
  }
  function portion(m,k,protein,fat) {
    const a=F[m.protein], b=F[m.base], c=F[m.fat];
    const extras=Object.fromEntries(Object.entries(m.extra).map(([id,g])=>[id,id==='egg'?50:Math.round(g*Math.min(1.7,k/450))]));
    const other=portions(extras);
    const den=a.p*b.k-b.p*a.k;
    if(Math.abs(den)<0.001)return;
    const cap=['sun','oil'].includes(m.fat)?Math.min(32,k*.46/9):Math.min(48,k*.55/c.k*100);
    let best;
    for(let d=1;d<=cap;d++){
      const remainingK=(k-other.k)*100-d*c.k;
      const remainingP=(protein-other.p)*100-d*c.p;
      const ga=Math.round((remainingP*b.k-remainingK*b.p)/den);
      const gb=Math.round((remainingK*a.p-remainingP*a.k)/den);
      if(ga<18||ga>(['yog','cottage'].includes(m.protein)?400:310)||gb<13||gb>(m.base==='potato'||['lentil','beans','whitebean','chickpea'].includes(m.base)?390:155))continue;
      if(m.protein==='gluten' && ga>70)continue;
      const fats=(ga*a.f+gb*b.f+d*c.f)/100+other.f;
      const rank=Math.abs(fats-fat)+Math.max(0,fat-fats)*0.45;
      if(!best||rank<best.rank)best={rank,ga,gb,d};
    }
    if(!best)return;
    const res=portions({[m.protein]:best.ga,[m.base]:best.gb,...extras,[m.fat]:best.d});
    if(Math.abs(res.k-k)>k*.045||Math.abs(res.p-protein)>protein*.08||res.f<fat*.52||res.f>fat*1.65)return;
    return {id:m.id,...res,ingredients:m.keys};
  }
  // Resize the same recipes before considering a different menu.
  function resizeDay(p,t,day,original){
    if(!original||t.k/p.meals>1100||t.c<75)return menu(p,t,day);
    const pair=[];
    for(const plan of original){
      const meals=[];
      for(const src of plan.meals){
        const recipe=M.find(m=>m.id===src.id);
        const options=[1,0.98,1.02,0.96,1.04,0.92,1.08].map(mul=>
          portion(recipe,t.k/p.meals,t.p*mul/p.meals,(t.f+1.5)/p.meals)).filter(Boolean);
        const score=o=>Math.abs(o.p-t.p/p.meals)+Math.abs(o.f-(t.f+1.5)/p.meals)+Math.abs(o.k-t.k/p.meals)*0.1;
        if(!options.length)return menu(p,t,day);
        const pick=options.sort((a,b)=>score(a)-score(b))[0];
        meals.push({...src,...pick});
      }
      const totals=macros(meals.flatMap(x=>x.items));
      if(Math.abs(totals.k-t.k)>t.k*.05||Math.abs(totals.p-t.p)>t.p*.1||totals.f<t.minFat||totals.k<Math.ceil(t.base))return menu(p,t,day);
      pair.push({meals,...totals})
    }
    const week=[];week[day]=pair;return {week}
  }
  function menu(p,t,onlyDay=null) {
    const n=p.meals, start=clock(p.from), span=(clock(p.to)-start+1440)%1440;
    if(span<(n-1)*60 || span>1200)return {error:'Проверьте время первого и последнего приёма. Между приёмами нужен хотя бы час, окно до 20 часов.'};
    const pool=M.filter(m=>likes(p,m));
    const per=t.k/n,pt=t.p/n;
    if(t.c<75||per<180||per>1100)return {error:'Получаются слишком большие или слишком маленькие порции. Проверьте параметры, цель и число приёмов вместе со специалистом.'};
    const options=[];
    for(const m of pool) {
      let pick;
      for(const mul of [1,0.96,1.04,0.92,1.08]){
        const v=portion(m,per,pt*mul,(t.f+1.5)/n);
        if(v&&(!pick||Math.abs(v.f-(t.f+1.5)/n)<Math.abs(pick.f-(t.f+1.5)/n)-1))pick=v;
      }
      if(pick) options.push({...pick,kind:m.kind,anchor:m.protein});
    }
    if(options.length<n+1)return {error:'Для двух разных меню не хватает блюд с такими фильтрами. Попробуйте увеличить время готовки или бюджет. Аллергены останутся исключены.'};
    function planDay(day,alt,avoid){
      let best;
      for(let attempt=0;attempt<42;attempt++){
        const picks=[], seen=new Set();
        for(let i=0;i<n;i++){
          const slot=i===0||n>3&&i===2?'b':'m';
          const candidates=options.filter(o=>!seen.has(o.id));
          const score=o=>{
            const rotate=(Number(o.id.slice(1))*31+day*29+alt*53+i*17+attempt*7)%101;
            const deficit=(t.f+1.5)*(i+1)/n-sum(picks,'f');
            return (o.kind===slot?0:45)+(avoid?.meals[i]?.id===o.id?500:0)+(o.anchor==='gluten'?16:0)+
              (picks.some(x=>x.anchor===o.anchor)?22:0)+rotate*.58+Math.abs(o.f-deficit)*2.1;
          };
          const choice=candidates.reduce((a,b)=>score(a)<=score(b)?a:b);
          seen.add(choice.id);
          picks.push({...choice,time:timeStr(start+Math.round(i*span/(n-1)))});
        }
        const totals=macros(picks.flatMap(x=>x.items));
        if(Math.abs(totals.k-t.k)>t.k*.05||Math.abs(totals.p-t.p)>t.p*.1||totals.f<t.minFat||totals.k<Math.ceil(t.base))continue;
        if(avoid&&picks.every((v,i)=>avoid.meals[i].id===v.id))continue;
        const quality=Math.abs(totals.p-t.p)*.45+Math.abs(totals.f-t.f)+picks.filter((v,i)=>avoid?.meals[i].id===v.id).length*40;
        if(!best||quality<best.quality)best={quality,meals:picks,...totals};
        if(quality<2.8)break;
      }
      return best;
    }
    const week=[];
    for(let i=0;i<7;i++){
      if(onlyDay!==null&&i!==onlyDay)continue;
      const a=planDay(i,0),b=a&&planDay(i,1,a);
      if(!a||!b)return {error:'С текущим выбором продуктов не удалось собрать два варианта меню с нужным количеством калорий, белков и жиров. Проверьте число приёмов, время и бюджет. Запреты сохранены.'};
      week[i]=[a,b];
    }
    return {week};
  }
  const shopping=(week,chosen)=>week.reduce((bag,day,i)=>{
    for(const meal of day[chosen[i]||0].meals)for(const it of meal.items)bag[it.id]=(bag[it.id]||0)+it.g;
    return bag;
  },{});
  function restrictions(p){
    const map=new Map();
    const add=(arr,why)=>arr.forEach(tag=>map.set(tag,why));
    for(const k of p.diseases)add(C.diseases[k].avoid||[],C.diseases[k].name);
    for(const k of p.pain)add(C.pain[k].avoid||[],'Беспокоит область «'+C.pain[k].name+'»');
    for(const k of operations(p))add(C.surgery[k].avoid||[],C.surgery[k].name);
    if(p.unmapped||p.healthNote||p.diseases.includes('other'))add(['advanced','jump','impact','strain','run','axial'],'Указаны дополнительные ограничения');
    if(operations(p).includes('knee')||p.pain.includes('knee')||p.diseases.includes('knee'))add(['lower','pedal','legload','floor','knee','deep','kneel'],'Берегём колено после болезни, боли или операции');
    if(p.bans.includes('legload'))add(['lower','pedal','hip','knee','floor'],'Ограничение нагрузки на ноги');
    if(p.bans.includes('strain'))add(['pressure','static','lever'],'Избегать натуживания');
    if(p.bans.includes('shoulder'))add(['reach','armsupport','overhead','grip','floor'],'Ограничение нагрузки на плечо');
    if(p.bans.includes('pressure'))add(['strain','twist','lever','arch','curl','static'],'Ограничение нагрузки на брюшную стенку');
    if(operations(p).includes('shoulder')||p.diseases.includes('shoulder')||p.pain.includes('shoulder'))add(['grip','floor'],'Ограничение нагрузки на плечо');
    if(p.bans.includes('axial'))add(['jump','impact','run','legload'],'Ограничение осевой нагрузки');
    if(p.bans.includes('lower'))add(['knee','legload','single','pedal','hip','jump','run'],'Ограничение нагрузки на ноги');
    if(p.bans.includes('impact'))add(['jump','run'],'Нельзя выполнять ударные движения');
    if(p.bans.includes('external'))add(['external'],'Нельзя использовать отягощения');
    if(p.bans.includes('armsupport'))add(['armsupport','floor'],'Исключена опора на руки');
    if(p.bans.includes('floor'))add(['floor','kneel'],'Движения на полу исключены');
    if(p.bans.includes('neck'))add(['axial','overhead','curl'],'Ограничение нагрузки на шею');
    if(p.bans.includes('deep'))add(['kneel','pedal','deep'],'Ограничено глубокое сгибание колена');
    if(p.diseases.length||p.pain.length||operations(p).length||p.unmapped||!!p.healthNote||p.bans.length||p.maxWeight||p.maxPulse)add(['advanced'],'Сложный вариант исключён при ограничениях');
    for(const k of p.bans)add([k],'Запрет врача «'+C.bans[k]+'»');
    return map;
  }
  const allowedEquipment=(p,x)=>x.equipment==='home'||x.equipment===p.equipment||p.equipment==='gym'&&x.equipment==='db';
  function reason(p,x,r,skip=[]){
    if(skip.includes(x.id))return 'Отмечен дискомфорт после упражнения';
    if(!allowedEquipment(p,x))return 'Другое оборудование';
    if(x.tags.includes('advanced') && (p.level!=='advanced'||p.active==='no'))return 'Требуется опыт';
    const blocked=x.tags.find(tag=>r.has(tag));
    if(blocked)return r.get(blocked);
    if(hipCase(p)&&!x.tags.includes('seated'))return 'При отмеченной боли или заболевании бедра подбираем варианты сидя без усилия ногами';
    if(hipCase(p)&&x.tags.includes('strain'))return 'Для этого плана исключаем сильное напряжение';
    if(x.tags.includes('control')&&!hipCase(p))return 'Специальный вариант при ограничении нагрузки на ноги';
    if(p.maxWeight&&x.equipment==='gym'&&x.groups[0]!=='cardio')return 'Минимальное сопротивление тренажёра неизвестно';
    if(p.maxWeight&&x.equipment==='home'&&x.tags.includes('external'))return 'Неизвестен вес отягощения';
    if(p.maxWeight&&x.equipment==='db'&&x.tags.includes('axial'))return 'Ограничение веса отягощения';
    return '';
  }
  const themes = {
    all:[['bench','hyper','lat','press','fly','calf','ropes','biceps','reverse'],
         ['deadbug','low','chest','out','extension','dcurl','ropes','seated','calf'],
         ['raise','row','press','curl','chest','out','calf','biceps','ropes']],
    top:[['lat','chest','low','ropes','dcurl','reverse','bench'],['row','fly','seated','biceps','ropes','chest','deadbug']],
    low:[['press','curl','calf','out','bench','extension'],['extension','out','prone','calf','press','raise']]
  };
  const major=['abs','back','legs','hips','chest','delts','bi','tri','calf'];
  function workout(p,week,day,logs=[],picks={},block=1,asOf){
    const now=new Date();
    const gate=screen(p,asOf||new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10));
    if(gate.stop.length)return {stopped:true,rows:[],stop:gate.stop};
    const indexes=scheduledDays(p),index=indexes.indexOf(day);
    if(index<0)return {rest:true,day,week};
    const hips=hipCase(p);
    const types=formats[indexes.length],mode=types[index],nth=types.slice(0,index).filter(x=>x===mode).length;
    const templates=[
      ['chest','seatedcore','ex228','biceps','tricepsmach','reverse'],
      ['fly','seatedcore','w','tricepsmach','ex126','ex229'],
      ['chest','seatedcore','ex228','reverse','supcurl','tricepsmach']
    ];
    const sample=hips?templates[(index+week-1)%3]:themes[mode]?.[nth%themes[mode].length]||[];
    const r=restrictions(p), restricted=p.diseases.length>0||p.pain.length>0||operations(p).length>0||!!p.unmapped||!!p.healthNote||p.bans.length>0||!!p.maxWeight||!!p.maxPulse;
    const date=addDays(p.start,(block-1)*35+(week-1)*7+day);
    const prior=logs.filter(l=>l.date<date).sort((a,b)=>b.date.localeCompare(a.date));
    const last=prior[0], sore=last&&(last.pain>0||last.effort>=8);
    const skip=Array.from(new Set(prior.filter(l=>l.pain&&l.exercise).map(l=>l.exercise)));
    const previous=logs.filter(l=>l.plan===p.start&&l.block===block-1&&indexes.includes(l.day));
    const clearedBlock=block===1||new Set(previous.map(l=>l.date)).size===p.sessions*5&&previous.every(l=>!l.incomplete&&!l.pain&&l.effort<=7);
    const bonus=block>1&&clearedBlock&&!restricted&&!sore?1:0;
    const beginners=p.level==='new'||p.active==='no'||restricted;
    const baseEffort=p.intensity==='easy'?4:p.intensity==='hard'&&!beginners?7:6;
    const effort=Math.max(2,Math.min(restricted?4:beginners?6:8,baseEffort+(week===1?-1:week===5?-2:week===4?1:0)-(sore?2:0)));
    const rows=[],used=new Set();
    const focus=g=>Number(p.priorities[g]||0);
    const allowed=X.filter(x=>!reason(p,x,r,skip));
    const cardioPool=allowed.filter(x=>x.groups[0]==='cardio'&&!x.tags.includes('impact'));
    const cardio=cardioPool.find(x=>x.id===picks[block+'-'+week+'-'+day+'-cardio'])||cardioPool.find(x=>x.equipment===p.equipment)||cardioPool[0];
    const warm=15,cool=5,limit=p.duration-warm-cool;
    const wanted=major.filter(g=>mode==='all'||mode==='top'&&['back','chest','delts','bi','tri','abs'].includes(g)||mode==='low'&&['legs','hips','calf'].includes(g));
    const code=block+'-'+week+'-'+day;
    let usedSeconds=0;
    const getCandidates=(g,exclude)=>allowed.filter(e=>e.groups[0]===g&&!exclude.has(e.id)&&(!hips||e.id!=='breath'))
      .sort((a,b)=>rank(a)-rank(b));
    function rank(x){
      let cost=x.equipment===p.equipment?0:x.equipment==='db'?3:7;
      if(sample.includes(x.id))cost-=16-sample.indexOf(x.id);
      if(p.equipment==='gym'&&x.equipment==='home'&&x.id!=='deadbug')cost+=14;
      if(p.diseases.includes('diast')&&['heel','breath','row'].includes(x.id))cost-=25;
      if(beginners&&x.tags.includes('strain'))cost+=12;
      if(p.duration<=45)cost-=12*(x.groups.length-1);
      if(x.id==='seatedreach')cost+=60;
      if(hips&&sample.includes(x.id))cost-=30;
      if(x.id==='breath'&&!restricted)cost+=18;
      if((operations(p).includes('knee')||p.bans.includes('legload'))&&x.id==='breath')cost-=25;
      if(p.equipment!=='gym')cost+=((X.indexOf(x)*17+day*5)%9);
      return cost-x.groups.length;
    }
    const focusOrder=[...wanted].sort((a,b)=>focus(b)-focus(a)||major.indexOf(a)-major.indexOf(b));
    const covered=new Set();
    const basic=sample.map(k=>byId[k]).filter(Boolean);
    const large=['back','chest','legs','hips','abs'];
    const order=Array.from(new Set([...focusOrder.filter(g=>focus(g)===2),...large.filter(g=>wanted.includes(g)),...focusOrder]));
    for(const g of order){
      if(covered.has(g)&&focus(g)<2&&(!hips||!['bi','tri'].includes(g)))continue;
      if(hips&&rows.length>=6)continue;
      let original=basic.find(x=>x.groups[0]===g&&allowedEquipment(p,x))||X.find(x=>x.groups[0]===g&&x.equipment===p.equipment)||X.find(x=>x.groups[0]===g);
      if(p.diseases.includes('diast')&&g==='back'&&day===0&&p.equipment==='gym')original=byId.hyper;
      const key=code+'-'+g;
      const candidates=getCandidates(g,used);
      let exercise=candidates.find(v=>v.id===picks[key])||candidates[0];
      if(!exercise)continue;
      const why=reason(p,original,r,skip);
      if(!hips&&!why&&!used.has(original.id)&&!picks[key]&&rank(original)<=rank(exercise)+4)exercise=original;
      let sets=(beginners?[1,2,2,2,1]:[2,2,3,3,1])[week-1];
      if(focus(g)===2&&week!==5)sets++;
      if(focus(g)===1&&week===4&&!restricted)sets++;
      if(restricted)sets=Math.min(sets,2);
      if(hips&&(focus(g)!==2||exercise.id==='seatedreach'))sets=1;
      if(exercise.id==='breath')sets=1;
      if(sore)sets=Math.max(1,sets-1);
      const rest=restricted?90:exercise.tags.includes('strain')||exercise.groups.length>=3?90:60;
      const duration=exercise.tags.includes('static')||exercise.id==='anti';
      const range=duration?([10,12,15,20,10][week-1]+bonus*2)+' с':
        exercise.id==='breath'?'5 дыханий':exercise.tags.includes('control')?'5':String([8,9,10,12,8][week-1]+bonus+(g==='calf'?3:0));
      const time=exercise.tags.includes('each')?75:45;
      const cost=s=>time*s+(s-1)*rest+40;
      const missing=new Set([...covered,...exercise.groups]);
      let reserve=0;
      for(const j of order.slice(order.indexOf(g)+1)){
        if(missing.has(j)&&focus(j)<2)continue;
        const next=getCandidates(j,used)[0];
        if(!next)continue;
        next.groups.forEach(k=>missing.add(k));
        reserve+=next.tags.includes('each')?115:85;
      }
      while(sets>1 && usedSeconds+cost(sets)+reserve>limit*60)sets--;
      if(usedSeconds+cost(sets)>limit*60)continue;
      usedSeconds+=cost(sets);
      used.add(exercise.id);exercise.groups.forEach(k=>covered.add(k));
      rows.push({key,g,exercise,sets,reps:range+(exercise.tags.includes('each')?' на сторону':''),rest,effort,
        original,reason:exercise.id===original.id?'':why|| (picks[key]?'Замена по вашему выбору':'Подходящая вариация под оборудование и опыт')});
    }
    for(const row of rows)row.alternatives=getCandidates(row.g,used).filter(x=>!x.tags.includes('advanced')||p.level==='advanced');
    if(restricted||skip.length||Object.keys(picks).length){
      const plain={...p,op:'none',ops:[],unmapped:false,healthNote:'',diseases:[],bans:[],pain:[],maxPulse:0,maxWeight:0,sessions:indexes.length};
      const base=workout(plain,week,day,[],{},block,asOf);
      for(const row of rows){
        const prev=base.rows.find(a=>a.g===row.g);
        row.original=prev?.exercise||null;
        row.reason=!prev?'Добавлено для группы «'+C.groups[row.g]+'»':prev.exercise.id===row.exercise.id?'':reason(p,prev.exercise,r,skip)||
          (picks[row.key]?'Замена по вашему выбору':p.diseases.includes('diast')&&row.g==='back'?'Выбрана опора грудью для контроля положения корпуса':'Вариант под ограничения и доступное время');
      }
      for(const prev of base.rows){
        if(rows.some(row=>row.g===prev.g))continue;
        rows.omitted=rows.omitted||[];
        rows.omitted.push({x:prev.exercise,g:prev.g,why:reason(p,prev.exercise,r,skip)||(covered.has(prev.g)?'Группа работает в другом движении':'Ограничение времени')});
      }
    }else{
      for(const row of rows){row.original=row.exercise;row.reason=''}
    }
    const absent=wanted.filter(g=>!covered.has(g)).map(g=>{
      const x=basic.find(v=>v.groups[0]===g)||byId[{legs:'press',hips:'out',calf:'calf',chest:'chest',bi:'biceps',tri:'ropes',delts:'seated',back:'row',abs:'bench'}[g]];
      return {g,x,why:reason(p,x,r,skip)||'Время занятия или ограничения'};
    });
    for(const a of rows.omitted||[]){const i=absent.findIndex(k=>k.g===a.g);if(i<0)absent.push(a);else absent[i]=a}
    delete rows.omitted;
    let minutes=cardio?Math.max(0,limit-Math.ceil(usedSeconds/60)):0;
    if(mode==='move'||rows.length===0)minutes=Math.min(minutes,beginners?20:35);
    else minutes=Math.min(minutes,week===5?8:15);
    if(sore)minutes=Math.min(minutes,5);
    const tooFew=restricted&&mode!=='move'&&(rows.filter(row=>row.exercise.id!=='breath').length<2||rows.every(row=>row.exercise.tags.includes('control')||row.exercise.id==='breath'))&&!cardio;
    return {week,day,date,mode,effort,rows,absent,minutes,cardio,cardioPool,warm,cool,sore,restricted,bonus,hips,tooFew,
      time:warm+cool+minutes+Math.ceil(usedSeconds/60),code,rest:false,
      stopped:tooFew||(!rows.length&&!cardio)||logs.some(l=>l.pain>=4&&!l.reviewed)};
  }
  function build(p,today,change=0) {
    const check=screen(p,today);
    if(check.manual)return check;
    const t=check.diet.length?null:targets(p,change);
    return {...check,targets:t,menu:t?menu(p,t):null};
  }
  return {groups,byId,screen,operations,needsTerms,scheduledDays,hipCase,build,targets,menu,resizeDay,expenditure,round,macros,portions,likes,workout,restrictions,reason,shopping,schedules,clock,addDays,dayDiff,dateOK};
};
