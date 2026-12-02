export const storageKey = 'unilife_workspace_v2';
export const collections = ['years', 'semesters', 'modules', 'tasks', 'events', 'grades', 'exams', 'notes', 'sessions', 'habits', 'transactions', 'budgets', 'goals', 'feedback'];
export const defaultScale = '80=4\n75=3.67\n70=3.33\n65=3\n60=2.67\n55=2.33\n50=2\n0=0';
export const done = task => ['Submitted', 'Completed'].includes(task.status);
export const id = () => crypto.randomUUID();

export function dateKey(value = new Date(), timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {year:'numeric', month:'2-digit', day:'2-digit', timeZone}).formatToParts(value);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
}

export function addDays(key, days) {
  const date = new Date(key + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function newWorkspace() {
  return {
    version: 2,
    profile: {name:'', university:'', theme:'matcha', language:'en', font:'100', currency:'MYR', scale:defaultScale, retakes:'All attempts', gamification:true},
    dismissed: [], read: [], timer:null,
    ...Object.fromEntries(collections.map(key => [key, []]))
  };
}

export function loadWorkspace(storage) {
  const raw = storage.getItem(storageKey);
  if (raw !== null) {
    const saved = JSON.parse(raw);
    if (saved?.version !== 2 || !collections.every(key => Array.isArray(saved[key]))) throw new Error('Workspace format is invalid.');
    return saved;
  }
  const state = newWorkspace();
  const records = key => {
    const value = storage.getItem('unilife_' + key);
    if (value === null) return [];
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) throw new Error('Legacy records are invalid.');
    return parsed;
  };
  state.tasks = records('tasks').map(task => ({...task, id:String(task.id), due:task.date, status:task.completed ? 'Completed' : 'Not Started'}));
  state.notes = records('notes').map(note => ({...note, id:String(note.id)}));
  state.habits = records('habits').map(habit => ({...habit, id:String(habit.id), dates:[], target:1}));
  const old = JSON.parse(storage.getItem('unilife_profile') ?? '{}') ?? {};
  Object.assign(state.profile, {theme:old.theme === 'cozy-dark' ? 'lavender' : old.theme ? 'apple' : 'matcha', font:({small:'90', large:'112'})[old.fontSize] ?? '100', volume:old.volume ?? 75});
  storage.setItem(storageKey, JSON.stringify(state));
  return state;
}

export function parseScale(text) {
  const rows = text.trim().split(/\r?\n/).map(line => {
    const match = /^\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)(?:\s*=\s*([A-Z][A-Z0-9+-]*))?\s*$/.exec(line);
    if (!match) throw new Error('Enter one percentage=points pair per line.');
    return [Number(match[1]),Number(match[2]),...(match[3]?[match[3]]:[])];
  }).sort((a,b) => b[0] - a[0]);
  if (!rows.every(row=>row.slice(0,2).every(Number.isFinite)) || rows[0][0] > 100 || rows.at(-1)[0] !== 0 || new Set(rows.map(row => row[0])).size !== rows.length) {
    throw new Error('Use distinct thresholds between 0 and 100, including 0.');
  }
  const letters=rows.map(row=>row[2]).filter(Boolean);
  if(new Set(letters).size!==letters.length) throw new Error('Use unique letter grades.');
  return rows;
}

export function numericGrade(grade,scale) {
  if(grade.letter) return scale.find(row=>row[2]===grade.letter)?.[0];
  if(grade.score===''||grade.score==null) return undefined;
  return Number(grade.score);
}

export function aggregateGrades(grades,scale) {
  const groups=new Map();
  const result=[];
  for(const grade of grades) {
    const score=numericGrade(grade,scale);
    if(grade.mode==='Pass/fail'||grade.mode==='Excluded'||!Number.isFinite(score)||score<0||score>100) continue;
    if(!grade.module||!(Number(grade.weight)>0)) {
      result.push({...grade,score});continue;
    }
    const key=JSON.stringify([grade.module,grade.retake||'']);
    const group=groups.get(key)||{...grade,id:'weighted-'+key,score:0,weight:0};
    const weight=Number(grade.weight);
    group.score+=score*weight;
    group.weight+=weight;
    if((grade.date||'')>(group.date||'')) group.date=grade.date;
    groups.set(key,group);
  }
  return result.concat([...groups.values()].map(grade=>({...grade,score:grade.score/grade.weight,weighted:true})));
}

export function gpa(grades, scale, policy = 'All attempts') {
  const eligible=aggregateGrades(grades,scale).filter(grade=>Number.isFinite(Number(grade.credits))&&Number(grade.credits)>0);
  const selected = new Map();
  for (const grade of eligible) {
    const key = policy === 'All attempts' ? grade.id : (grade.weighted ? grade.module : grade.retake || grade.module || grade.id);
    const previous = selected.get(key);
    if (!previous || (policy === 'Best attempt' ? Number(grade.score) > Number(previous.score) : (grade.date ?? '') >= (previous.date ?? ''))) selected.set(key, grade);
  }
  const total = [...selected.values()].reduce((sum, grade) => {
    const credits = Number(grade.credits);
    return {credits:sum.credits + credits, points:sum.points + credits * scale.find(([threshold]) => Number(grade.score) >= threshold)[1]};
  }, {credits:0, points:0});
  return {...total, value:total.credits ? total.points / total.credits : null};
}

export function occurrences(event, start, end) {
  if (!event.date || event.date > end) return [];
  const step = ({Daily:1, Weekly:7, Fortnightly:14})[event.repeat];
  if (!step) return event.date >= start ? [{...event, occurrence:event.date}] : [];
  const distance = Math.round((Date.parse(start) - Date.parse(event.date)) / 86400000);
  let current = addDays(event.date, Math.max(0, Math.ceil(distance / step)) * step);
  const result = [];
  const excluded=new Set((event.exclusions||'').split('\n'));
  while (current <= end && (!event.until || current <= event.until)) {
    if(!excluded.has(current)) result.push({...event, occurrence:current});
    current = addDays(current, step);
  }
  return result;
}

export function elapsed(timer, now = Date.now()) {
  const total = timer.elapsed + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt));
  return timer.mode === 'Stopwatch' ? total : Math.min(total, timer.duration);
}

export function budgetTotals(transactions, month) {
  let income = 0;
  let expenses = 0;
  for (const item of transactionsForMonth(transactions,month)) {
    const cents = Math.round(Number(item.amount) * 100);
    if (item.kind === 'Income') income += cents;
    else expenses += cents;
  }
  return {income:income / 100, expenses:expenses / 100, balance:(income - expenses) / 100};
}

export function revisionPlan(exam, from, minutesPerDay, tasks = []) {
  const topics = exam.topics?.split('\n').map(topic => topic.trim()).filter(Boolean) ?? [];
  const plan = [];
  for (let day = from; day < exam.date && plan.length < 30 && topics.length; day = addDays(day, 1)) {
    const competing = tasks.filter(task => task.due === day && !done(task)).length;
    const minutes = Math.max(0, minutesPerDay - competing * 15);
    if (minutes) {
      const reviewed = Math.min(topics.length,Math.max(0,Math.floor(Number(exam.revised)||0)));
      const remaining = [...topics.slice(reviewed),...topics.slice(0,reviewed)];
      const intensive = exam.difficulty === 'High' || (exam.confidence && Number(exam.confidence) < 40);
      const index = Math.floor(plan.length / (intensive ? 2 : 1)) % remaining.length;
      plan.push({day,topic:remaining[index],minutes});
    }
  }
  return plan;
}



export const demoKey = 'unilife_demo_v2';
export const dashboardWidgets = ['schedule','tasks','overdue','deadlines','exams','notes'];

export function demoWorkspace(day = dateKey()) {
  const data = newWorkspace();
  const relative = days => addDays(day,days);
  const record = (id,title,fields={}) => ({id:'demo-'+id,title,...fields});
  data.profile = {...data.profile,name:'Mira',university:'Cedar Bay University',focusTarget:'90'};
  data.years = [record('year','Current academic year',{start:relative(-115),end:relative(220)})];
  data.semesters = [record('term','Semester 1',{year:'demo-year',start:relative(-53),end:relative(51)})];
  data.modules = [
    record('algorithms','Data Structures',{semester:'demo-term',code:'CS202',credits:'4',lecturer:'Dr. Lena Rivers',color:'#3d745c'}),
    record('design','Interaction Design',{semester:'demo-term',code:'UX210',credits:'3',lecturer:'Prof. Noah Vale',color:'#805b98'}),
    record('stats','Applied Statistics',{semester:'demo-term',code:'ST204',credits:'3',lecturer:'Dr. Anika Reed',color:'#987447'})
  ];
  data.tasks = [
    record('lab','Graph traversal lab',{module:'demo-algorithms',start:relative(-2),due:day,priority:'4',status:'In Progress',reminder:'2',subtasks:'[x] Sketch traversal order\n[ ] Test disconnected graphs\n[ ] Submit source and reflection'}),
    record('critique','Prototype critique',{module:'demo-design',due:relative(3),priority:'3',status:'Not Started',reminder:'4'}),
    record('worksheet','Sampling worksheet',{module:'demo-stats',due:relative(-1),priority:'3',status:'Not Started'}),
    record('trees','Binary trees practice',{module:'demo-algorithms',due:relative(-4),status:'Completed',completedOn:relative(-5),firstCompletion:relative(-5)})
  ];
  data.notes = [
    record('bfs','Graph traversal patterns',{module:'demo-algorithms',folder:'Week 8',date:relative(-1),favorite:true,body:'# Breadth-first search\n\nUse a queue to visit nodes layer by layer.\n\n- [ ] Compare BFS and DFS\n- [x] Trace a graph by hand'}),
    record('interview','Usability interview notes',{module:'demo-design',folder:'Research',date:relative(-3),body:'# Interview prompts\n\n1. Ask how participants find a deadline.\n2. Observe how they recover from an error.'})
  ];
  data.events = [
    record('class','Data Structures lecture',{module:'demo-algorithms',date:day,time:'09:00',endTime:'10:30',type:'Lecture',repeat:'Weekly',until:relative(42)}),
    record('studio','Design studio',{module:'demo-design',date:relative(2),time:'14:00',endTime:'16:00',type:'Laboratory',repeat:'Weekly'})
  ];
  data.exams = [record('midterm','Statistics midterm',{module:'demo-stats',date:relative(9),location:'Cedar Hall 204',weight:'30',confidence:'55',difficulty:'Moderate',topics:'Sampling methods\nConfidence intervals\nHypothesis testing',revised:'1'})];
  data.habits = [
    record('recall','Active recall',{category:'Study',frequency:'Daily',dates:[day,relative(-1),relative(-2),relative(-4)]}),
    record('review','Review lecture notes',{category:'Study',frequency:'Weekly',target:'4',dates:[relative(-1),relative(-3)]})
  ];
  data.sessions = [25,40,50,30,15,45,25].map((minutes,index)=>({id:'demo-session-'+index,date:relative(-index),module:data.modules[index%3].id,goal:'Review class material',mode:'Pomodoro',milliseconds:minutes*60000}));
  data.grades = data.modules.map((module,index)=>record('grade-'+index,module.title,{module:module.id,score:['86','78','74'][index],credits:module.credits,date:relative(-5),mode:'Graded'}));
  data.transactions = [
    record('allowance','Monthly allowance',{date:day,amount:'900',kind:'Income'}),
    record('groceries','Groceries and meal prep',{date:day,amount:'74.80',kind:'Expense',category:'Groceries'}),
    record('train','Campus rail pass',{date:day,amount:'50',kind:'Expense',category:'Transportation'})
  ];
  data.budgets = [record('budget','Monthly spending',{month:day.slice(0,7),amount:'650'})];
  data.goals = [record('goal','Conference travel',{amount:'400',saved:'120'})];
  return data;
}

export function readBackup(raw, workspace) {
  const value = JSON.parse(raw);
  const assert = (condition,message='Invalid UniLife backup.') => { if (!condition) throw new Error(message); };
  const object = value => value && typeof value==='object' && !Array.isArray(value);
  const validDate = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
  const scalar = value => value===null || ['string','number','boolean'].includes(typeof value);
  const shape = (value,arrays=[]) => object(value) && Object.entries(value).every(([key,item])=>
    !['__proto__','constructor','prototype'].includes(key) &&
    (scalar(item) || (arrays.includes(key) && Array.isArray(item) && item.every(scalar))));
  assert(object(value)&&value.version===2&&shape(value.profile,['widgetOrder','hiddenWidgets']));
  if (value.workspace!==undefined) {
    assert(['personal','fictional-demo'].includes(value.workspace));
    assert(!workspace||value.workspace===workspace,'Open the matching personal or fictional demo workspace before restoring this backup.');
  }
  const profile = {...newWorkspace().profile,...value.profile};
  assert(typeof profile.scale==='string');
  parseScale(profile.scale);
  assert(['apple','midnight','matcha','sakura','cyber','lavender'].includes(profile.theme));
  assert(['90','100','112'].includes(String(profile.font)) && typeof profile.currency==='string' && /^[A-Z]{3}$/.test(profile.currency));
  assert(!profile.accent || (typeof profile.accent==='string' && /^#[0-9a-f]{6}$/i.test(profile.accent)));
  if(profile.timezone) new Intl.DateTimeFormat('en',{timeZone:profile.timezone});
  for(const key of ['widgetOrder','hiddenWidgets']) assert(profile[key]===undefined || (Array.isArray(profile[key]) && profile[key].every(name=>dashboardWidgets.includes(name))));
  const backup = {...newWorkspace(),profile};
  for(const kind of collections) {
    const records = value[kind];
    assert(Array.isArray(records));
    const identifiers = new Set();
    for(const item of records) {
      assert(shape(item,['dates','tracking']) && typeof item.id==='string' && /^[\w-]{1,150}$/.test(item.id) && !identifiers.has(item.id));
      identifiers.add(item.id);
      assert(kind==='sessions' || typeof item.title==='string');
      for(const key of ['date','start','end','due','until','completedOn','firstCompletion','repeatUntil']) assert(!item[key] || validDate(item[key]));
      for(const key of ['time','endTime']) assert(!item[key] || (typeof item[key]==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item[key])));
      if(kind==='events') assert(!item.exclusions || (typeof item.exclusions==='string'&&item.exclusions.split('\n').every(validDate)));
      if(kind==='tasks') assert(!item.subtasks || typeof item.subtasks==='string');
      if(kind==='notes') assert(typeof item.body==='string');
      if(kind==='exams') assert(!item.topics || typeof item.topics==='string');
      if(kind==='habits') assert(Array.isArray(item.dates)&&item.dates.every(validDate)&&(!item.tracking||Array.isArray(item.tracking)));
      if(kind==='sessions') assert(validDate(item.date)&&Number.isFinite(item.milliseconds)&&item.milliseconds>=0);
      if(kind==='transactions') assert(validDate(item.date)&&['Income','Expense'].includes(item.kind)&&Number.isFinite(Number(item.amount))&&Number(item.amount)>=0);
    }
    backup[kind]=records;
  }
  for(const key of ['read','dismissed']) {
    assert(Array.isArray(value[key])&&value[key].every(item=>typeof item==='string'));
    backup[key]=value[key];
  }
  if(value.timer!==null) {
    const timer=value.timer;
    assert(shape(timer) && typeof timer.id==='string' && ['Pomodoro','Countdown','Stopwatch'].includes(timer.mode) &&
      Number.isFinite(timer.elapsed)&&timer.elapsed>=0&&Number.isFinite(timer.duration)&&timer.duration>=0&&
      (timer.startedAt===null||Number.isFinite(timer.startedAt)));
    backup.timer={...timer,elapsed:elapsed(timer),startedAt:null};
  }
  return backup;
}

export function habitStreak(dates, day) {
  const recorded = new Set(dates);
  let cursor = recorded.has(day) ? day : addDays(day,-1);
  let count = 0;
  while (recorded.has(cursor)) {
    count++;
    cursor=addDays(cursor,-1);
  }
  return count;
}

export function validDate(value) {
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
}

export function readICS(source) {
  const text=source.replace(/^\uFEFF/,'').replace(/\r?\n[ \t]/g,'');
  if (!/^BEGIN:VCALENDAR/m.test(text) || !/^END:VCALENDAR/m.test(text)) throw new Error('Invalid calendar file.');
  const unescape=value=>value.replace(/\\([nN,;\\])/g,(_,token)=>/[nN]/.test(token)?'\n':token);
  const dateValue=value=>{
    const match=/^(\d{4})(\d\d)(\d\d)(?:T([01]\d|2[0-3])([0-5]\d)[0-5]\d)?$/.exec(value||'');
    if (!match || !validDate(match.slice(1,4).join('-'))) throw new Error('Calendar files must use valid dates and local times.');
    return {date:match.slice(1,4).join('-'),time:match[4]?match[4]+':'+match[5]:''};
  };
  const results=[];
  for (const block of text.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)\r?\nEND:VEVENT/g)) {
    const values=new Map();
    for(const line of block[1].split(/\r?\n/)) {
      const position=line.indexOf(':');
      if(position<0) continue;
      const [key,...params]=line.slice(0,position).split(';');
      if (!['DTSTART','DTEND','RRULE','EXDATE','RECURRENCE-ID','RDATE','SUMMARY','DESCRIPTION','UID'].includes(key)) continue;
      if(params.some(param=>/^TZID=/i.test(param)) || ['RDATE','RECURRENCE-ID'].includes(key)) throw new Error('This calendar uses unsupported timezones or recurrence rules.');
      const value=line.slice(position+1);
      values.set(key,key==='EXDATE'&&values.has(key)?values.get(key)+','+value:value);
    }
    const start=dateValue(values.get('DTSTART'));
    const end=values.has('DTEND')?dateValue(values.get('DTEND')):null;
    if(end && (start.time ? end.date!==start.date||end.time<=start.time : Boolean(end.time)||end.date!==addDays(start.date,1))) throw new Error('Multi-day or invalid calendar events are unsupported.');
    const rule=Object.fromEntries((values.get('RRULE')||'').split(';').filter(Boolean).map(part=>part.split('=')));
    const interval=rule.INTERVAL||'1';
    const repeat=({'DAILY:1':'Daily','WEEKLY:1':'Weekly','WEEKLY:2':'Fortnightly'})[rule.FREQ+':'+interval];
    if(values.has('RRULE') && (!repeat || Object.keys(rule).some(key=>!['FREQ','INTERVAL','UNTIL','COUNT'].includes(key)))) throw new Error('This calendar uses unsupported timezones or recurrence rules.');
    let until=rule.UNTIL?dateValue(rule.UNTIL).date:'';
    if(rule.COUNT) {
      const count=Number(rule.COUNT);
      if(until||!Number.isInteger(count)||count<1||count>10000) throw new Error('This calendar uses unsupported timezones or recurrence rules.');
      until=addDays(start.date,(count-1)*({Daily:1,Weekly:7,Fortnightly:14})[repeat]);
    }
    const exclusions=(values.get('EXDATE')||'').split(',').filter(Boolean).map(value=>dateValue(value).date).join('\n');
    const title=unescape(values.get('SUMMARY')||'').trim();
    if(!title || (until && until<start.date)) throw new Error('Invalid calendar file.');
    results.push({...start,title,endTime:end?.time||'',repeat:repeat||'',until,exclusions,type:'Personal',desc:unescape(values.get('DESCRIPTION')||''),sourceUid:values.get('UID')||''});
  }
  if(!results.length) throw new Error('No calendar events to import.');
  return results;
}

export function transactionsForMonth(items, month) {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const first=month+'-01';
  const date=new Date(first+'T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+1,0);
  const last=date.getUTCDate();
  return items.flatMap(item=>{
    const sourceMonth=item.date.slice(0,7);
    if(sourceMonth===month) return [item];
    if(item.repeat!=='Monthly' || sourceMonth>month || (item.repeatUntil&&item.repeatUntil.slice(0,7)<month)) return [];
    const day=String(Math.min(last,Number(item.date.slice(8,10)))).padStart(2,'0');
    const occurrence=month+'-'+day;
    return item.repeatUntil&&occurrence>item.repeatUntil?[]:[{...item,date:occurrence,originalDate:item.date}];
  });
}

export function readBudgetCSV(text,currency) {
  const rows=[];
  let row=[], value='', quoted=false;
  for(let index=0;index<text.length;index++) {
    const char=text[index];
    if(char==='"' && quoted && text[index+1]==='"') {value+='"';index++;}
    else if(char==='"') quoted=!quoted;
    else if(!quoted&&(char===','||char==='\r'||char==='\n')) {
      row.push(value);value='';
      if(char!==',') {if(row.some(Boolean)) rows.push(row);row=[];if(char==='\r'&&text[index+1]==='\n') index++;}
    } else value+=char;
  }
  if(quoted) throw new Error('Invalid transaction CSV.');
  if(value||row.length) rows.push([...row,value]);
  const header=rows.shift()?.map(item=>item.replace(/^\uFEFF/,'').trim().toLowerCase()).join(',');
  if(header!=='description,date,type,category,amount,currency'||!rows.length) throw new Error('Use the UniLife transaction CSV format.');
  return rows.map(fields=>{
    const [title,date,kind,category,amount,code]=fields.map(item=>item.trim());
    if(fields.length!==6||!title||!validDate(date)||!['Income','Expense'].includes(kind)||!/^\d+(\.\d{1,2})?$/.test(amount)||!Number.isSafeInteger(Math.round(Number(amount)*100))||code!==currency) throw new Error('Invalid transaction CSV or currency mismatch.');
    return {title,date,kind,category,amount};
  });
}
