import {persian} from './locale.js';
import {storageKey, newWorkspace, loadWorkspace, id, dateKey, addDays, done, parseScale, gpa, occurrences, elapsed, budgetTotals, revisionPlan, demoKey, demoWorkspace, readBackup, dashboardWidgets, habitStreak, readICS, readBudgetCSV, transactionsForMonth, validDate, numericGrade, aggregateGrades} from './model.js';

const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
const status = document.querySelector('#status');
const statuses = ['Not Started','In Progress','Under Review','Submitted','Completed'];
const themes = {apple:'Apple Light',midnight:'Midnight',matcha:'Matcha',sakura:'Sakura',cyber:'Cyber',lavender:'Lavender'};
const nav = [
  ['Overview',['home','Home','M3 10l9-7 9 7v10H3z'],['calendar','Calendar','M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4']],
  ['Academic',['academic','Academic Workspace','M2 8l10-5 10 5-10 5z M6 10v7l6 4 6-4v-7'],['assignments','Assignments','M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5'],['grades','Grade Tracker','M4 20h16 M7 16v-5 M12 16V4 M17 16V8'],['exams','Exam Planner','M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3'],['notes','Notes','M4 3h16v14l-4 4H4z M8 8h8 M8 12h8']],
  ['Productivity',['focus','Focus Room','M12 5a8 8 0 1 0 0 16 8 8 0 1 0 0-16 M12 8v5l3 2 M9 2h6'],['habits','Habit Tracker','M4 4h16v16H4z M7 12l3 3 7-7'],['analytics','Analytics','M4 4v16h16 M7 15l4-5 4 2 5-6']],
  ['Lifestyle',['budget','Student Budget','M3 6h18v13H3z M3 10h18 M16 15h2'],['achievements','Achievements','M7 3h10v7a5 5 0 0 1-10 0z M7 5H3v2a4 4 0 0 0 4 4 M17 5h4v2a4 4 0 0 1-4 4 M12 15v5 M8 21h8']],
  ['Personal',['planner','Study planner','M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z'],['profile','Profile','M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M4 21a8 8 0 0 1 16 0'],['settings','Settings','M4 6h16 M4 12h16 M4 18h16 M8 4v4 M15 10v4 M10 16v4'],['help','Help and Feedback','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M9 9a3 3 0 1 1 3 3v2 M12 17h.01']]
];
const routes = Object.fromEntries(nav.flatMap(([, ...items]) => items.map(([key, title]) => [key,title])));
let state;
let activeKey = storageKey;
let persistedSnapshot;
let storageFailure = '';
try {
  state = loadWorkspace(localStorage);
  if (sessionStorage.getItem('unilife_showcase')==='demo') {
    const raw = localStorage.getItem(demoKey);
    if (raw !== null) { state = JSON.parse(raw); activeKey = demoKey; }
  }
  persistedSnapshot = localStorage.getItem(activeKey);
}
catch (error) { state = newWorkspace(); storageFailure = localeError(error); }
let route = 'home';
let selectedModule = '';
let moduleView = 'Gallery';
let habitDays=30;
let ambientAudio=null;
let taskQuery = '';
let taskView = 'List';
let taskFilter = '';
let taskPriority='';
let taskModule='';
let taskSort = 'Due date';
let calendarView = 'Week';
let calendarDate = today();
let calendarCategory = '';
let budgetMonth = today().slice(0,7);
let reportDays = 7;
let statusTimeout;

const t = value => state.profile.language==='fa' && Object.hasOwn(persian,value) ? persian[value] : value;
const uiLocale = () => state.profile.language==='fa'?'fa-IR':'en';
function localeError(error) {
  if(error?.name==='QuotaExceededError') return 'Local storage is full. Export a backup and free some space.';
  if(error?.name==='SecurityError') return 'Browser settings prevented access to local storage.';
  if(error instanceof SyntaxError) return 'Invalid JSON file.';
  return error?.message||'Something went wrong. Try again.';
}
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const svg = path => '<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
const action = (label, command, value = '', extra = '', translate = true) => '<button type="button" data-action="' + command + '" data-value="' + esc(value) + '" ' + extra + '>' + esc(translate?t(label):label) + '</button>';
const create = (label, kind, parent = '') => '<button type="button" class="primary" data-create="' + kind + '" data-parent="' + esc(parent) + '">' + esc(t(label)) + '</button>';
const empty = message => '<p class="empty">' + esc(t(message)) + '</p>';
const panel = (title, body, control = '', translate = true) => '<section class="panel"><div class="panel-header"><h2>' + esc(translate?t(title):title) + '</h2>' + control + '</div>' + body + '</section>';
const heading = (title, subtitle, controls = '', translateTitle = true, translateSubtitle = true) => '<div class="heading"><div><h1>' + esc(translateTitle?t(title):title) + '</h1><p class="muted">' + esc(translateSubtitle?t(subtitle):subtitle) + '</p></div><div class="actions">' + controls + '</div></div>';
const row = (title, details, controls = '') => '<div class="row"><div><strong>' + esc(title) + '</strong>' + (details ? '<small>' + esc(details) + '</small>' : '') + '</div><div class="actions">' + controls + '</div></div>';
const list = (records, renderRow, message) => records.length ? records.map(renderRow).join('') : empty(message);
const metrics = entries => '<div class="metrics">' + entries.map(([label,value]) => '<div class="metric"><strong>' + esc(value) + '</strong><span>' + esc(t(label)) + '</span></div>').join('') + '</div>';
const find = (kind, key) => state[kind].find(item => item.id === key);
const moduleName = key => find('modules',key)?.title ?? '';
const sorted = (values, key) => [...values].sort((a,b) => (a[key] || '9999').localeCompare(b[key] || '9999'));
const cleanURL = value => { try { const url = new URL(value); return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : ''; } catch { return ''; } };
const number = value => Number(value) || 0;
const minutes = sessions => Math.round(sessions.reduce((sum,item) => sum + item.milliseconds,0) / 60000);
const shortDate = key => key ? new Intl.DateTimeFormat(state.profile.language==='fa'?'fa-IR':'en',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(key + 'T12:00:00Z')) : '';
function today() { return dateKey(new Date(), state?.profile.timezone || undefined); }
function flash(message) {
  if (dialog.open) {
    let notice = dialog.querySelector('[data-dialog-status]');
    if (!notice) { notice = document.createElement('p'); notice.dataset.dialogStatus = ''; notice.setAttribute('role','status'); notice.className = 'danger'; dialog.prepend(notice); }
    notice.textContent = t(message);
    return;
  }
  status.textContent = t(message);
  clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => { status.textContent = ''; }, 5500);
}
function commit(change, repaint = true) {
  if (storageFailure) { flash('Local storage is unavailable. Export the original browser data before recovery.'); return false; }
  try {
    if (localStorage.getItem(activeKey) !== persistedSnapshot) throw new Error('Workspace changed in another tab. Reload this page before editing.');
    const draft = structuredClone(state);
    change(draft);
    const snapshot = JSON.stringify(draft);
    localStorage.setItem(activeKey, snapshot);
    persistedSnapshot = snapshot;
    state = draft;
  } catch (error) { flash(t('Save failed.')+' '+t(localeError(error))); return false; }
  if (repaint) {
    const active=document.activeElement;
    const actionName=active.dataset?.action;
    const actionValue=active.dataset?.value;
    render();
    if(actionName&&!active.isConnected) {
      [...main.querySelectorAll('[data-action]')].find(button=>button.dataset.action===actionName&&button.dataset.value===actionValue)?.focus();
    }
  }
  return true;
}

const field = (key,label,type='text',options=[]) => ({key,label,type,options});
const required = (...args) => ({...field(...args),required:true});
const moduleField = () => field('module','Module','select',state.modules.map(item => [item.id,item.title]));
const desc = () => field('desc','Description','textarea');
const title = (label='Title') => required('title',label);
const schema = {
  years:['Academic year', () => [title('Name'),field('start','Starts','date'),field('end','Ends','date'),field('excluded','Exclude from CGPA','checkbox'),field('archived','Archived','checkbox')]],
  semesters:['Semester', () => [title('Name'),required('year','Academic year','select',state.years.map(item=>[item.id,item.title])),field('start','Starts','date'),field('end','Ends','date'),field('excluded','Exclude from CGPA','checkbox'),field('archived','Archived','checkbox')]],
  modules:['Module', () => [title('Module name'),required('semester','Semester','select',state.semesters.map(item=>[item.id,item.title])),field('code','Module code'),field('credits','Credit hours','number'),field('lecturer','Lecturer'),field('contact','Lecturer contact'),field('color','Module color','color'),field('cover','Cover image URL','url'),field('resource','Resource URL','url'),desc(),field('archived','Archived','checkbox')]],
  tasks:['Assignment or task', () => [title(),moduleField(),desc(),field('type','Assessment type'),field('start','Start date','date'),field('due','Due date','date'),field('priority','Priority','select',['1','2','3','4','5']),required('status','Status','select',statuses),field('group','Group assignment','checkbox'),field('weight','Assessment weight (%)','percent'),field('estimate','Estimated minutes','number'),field('actual','Actual minutes','number'),field('link','Attachment URL','url'),field('subtasks','Subtasks (one per line)','textarea'),field('tags','Tags'),field('reminder','Remind before due date (days)','number'),field('repeat','Repeat on completion','select',['Daily','Weekly','Fortnightly'])]],
  events:['Calendar event', () => [title(),moduleField(),required('date','Date','date'),field('time','Start time','time'),field('endTime','End time','time'),required('type','Category','select',['Lecture','Tutorial','Laboratory','Personal','Study session','Habit reminder','University event']),field('repeat','Repeat','select',['Daily','Weekly','Fortnightly']),field('until','Repeat until','date'),desc()]],
  grades:['Grade', () => [title('Assessment or module'),moduleField(),field('score','Percentage','percent'),field('letter','Letter grade','select',parseScale(state.profile.scale).map(row=>row[2]).filter(Boolean)),field('weight','Assessment weight (%)','percent'),required('credits','Credit hours','number'),field('date','Result date','date'),field('retake','Attempt identifier'),field('mode','Grading mode','select',['Graded','Pass/fail','Excluded'])]],
  exams:['Exam', () => [title(),moduleField(),required('date','Exam date','date'),field('location','Location'),field('weight','Assessment weight (%)','percent'),field('confidence','Confidence (%)','percent'),field('difficulty','Difficulty','select',['Low','Moderate','High']),field('topics','Revision topics (one per line)','textarea'),field('revised','Topics revised','number'),field('practice','Practice results','textarea'),field('plan','Revision plan','textarea')]],
  notes:['Note', () => [title(),moduleField(),field('folder','Folder'),field('tags','Tags'),field('favorite','Favorite','checkbox'),required('body','Note (Markdown source)','textarea')]],
  habits:['Habit', () => [title(),field('category','Category'),field('frequency','Frequency','select',['Daily','Weekly','Custom']),field('target','Days per week (weekly or custom)','number'),desc(),field('paused','Paused','checkbox'),field('archived','Archived','checkbox')]],
  transactions:['Transaction', () => [title('Description'),required('kind','Type','select',['Expense','Income']),required('date','Date','date'),required('amount','Amount','money'),field('category','Category','select',['Tuition','Rent','Groceries','Transportation','Subscriptions','Eating out','University materials','Entertainment','Other']),field('repeat','Repeat','select',['Monthly']),field('repeatUntil','Repeat until','date')]],
  budgets:['Monthly budget', () => [title('Budget name'),required('month','Month','month'),required('amount','Spending limit','money')]],
  goals:['Savings goal', () => [title(),required('amount','Target amount','money'),field('saved','Amount saved','money')]],
  feedback:['Feedback draft', () => [title('Subject'),required('desc','Feedback','textarea')]]
};

function controls(fields, values) {
  return fields.map(({key,label,type,options,required}) => {
    const value = values[key] ?? '';
    const attrs = ' name="' + key + '"' + (required ? ' required' : '');
    const inputType = ['money','percent'].includes(type) ? 'number' : type;
    if (type === 'checkbox') return '<label><input type="checkbox"' + attrs + (value ? ' checked' : '') + '>' + esc(t(label)) + '</label>';
    let control;
    if (type === 'textarea') control = '<textarea' + attrs + ' maxlength="60000">' + esc(value) + '</textarea>';
    else if (type === 'select') control = '<select' + attrs + '><option value="">' + t('Select…') + '</option>' + options.map(item => {
      const [choice,text] = Array.isArray(item) ? item : [item,item];
      return '<option value="' + esc(choice) + '"' + (String(value) === choice ? ' selected' : '') + '>' + esc(Array.isArray(item)&&['module','year','semester','task'].includes(key)?text:t(text)) + '</option>';
    }).join('') + '</select>';
    else control = '<input type="' + inputType + '"' + attrs + ' value="' + esc(value) + '"' + (inputType === 'number' ? ' min="0" step="' + (type === 'number' ? '1' : '.01') + '"' : ' maxlength="300"') + (type === 'percent' ? ' max="100"' : '') + '>';
    return '<label class="' + (type === 'textarea' ? 'wide' : '') + '">' + esc(t(label)) + control + '</label>';
  }).join('');
}
let dialogOpener=null;
let interactionButton=null;
function showDialog(label, content, translate = true) {
  if(!dialog.open) dialogOpener=interactionButton&&!dialog.contains(interactionButton)?interactionButton:document.activeElement;
  dialog.innerHTML = '<div class="panel-header"><h2 id="dialog-title">' + esc(translate?t(label):label) + '</h2>' + action('Close','close') + '</div>' + content;
  if (!dialog.open) dialog.showModal();
  (dialog.querySelector('form input:not([type=checkbox]), form textarea, form select')||dialog.querySelector('button'))?.focus();
}
function editButtons(kind,item) {
  return action('Edit','edit',kind + ':' + item.id,'aria-label="'+esc(t('Edit')+' · '+item.title)+'"');
}
function edit(kind, key, parent) {
  const [label,getFields] = schema[kind];
  const item = key ? find(kind,key) : null;
  const date = today();
  let values = item ?? {date:kind==='transactions'?budgetMonth===date.slice(0,7)?date:budgetMonth+'-01':kind==='events'&&route==='calendar'?calendarDate:date,month:kind==='budgets'?budgetMonth:date.slice(0,7),status:'Not Started',priority:'3',type:kind==='events'?'Lecture':'',kind:'Expense', ...(kind === 'semesters' ? {year:parent} : kind === 'modules' ? {semester:parent} : {module:parent})};
  if(kind==='notes') {
    try {
      const draft=JSON.parse(localStorage.getItem(noteDraftKey(key))||'null');
      if(draft?.base===(item?.body||'')) Object.assign(values={...values},draft.fields);
    } catch { /* The saved note remains available. */ }
  }
  showDialog(state.profile.language==='fa' ? t(item?'Edit':'New')+' '+t(label) : (item ? 'Edit ' : 'New ') + label.toLowerCase(),
    '<form class="form-grid" data-form="record" data-kind="' + kind + '" data-id="' + esc(key) + '">' + controls(getFields(),values) + (kind==='notes'?noteEditor(values.body||''):'') +
    '<div class="wide actions"><button class="primary">'+t('Save')+'</button>' + (item ? action('Delete','delete',kind + ':' + key) : '') + '</div></form>');
}
function updateTask(draft, task, values) {
  const wasDone = done(task);
  Object.assign(task,values);
  if (wasDone || !done(task)) return;
  task.completedOn = today();
  if (!task.firstCompletion) task.firstCompletion = task.completedOn;
  const step = ({Daily:1,Weekly:7,Fortnightly:14})[task.repeat];
  if (step && task.due && !task.nextOccurrence) {
    const next = id();
    task.nextOccurrence = next;
    draft.tasks.push({...task,id:next, status:'Not Started',due:addDays(task.due,step),start:task.start ? addDays(task.start,step) : '',completedOn:'',firstCompletion:'',nextOccurrence:'',actual:'',subtasks:task.subtasks?.replace(/^\s*\[[xX]\]/gm,'[ ]')});
  }
}
const taskStatus = task => !done(task) && task.due && task.due < today() ? 'Overdue' : task.status;
const taskRow = task => row(task.title,[moduleName(task.module),shortDate(task.due),t(taskStatus(task)),subtaskSummary(task)].filter(Boolean).join(' · '),
  (done(task) ? action('Reopen','toggle-task',task.id) : action('Complete','toggle-task',task.id)) + (subtasks(task).length?action('Subtasks','subtasks',task.id):'') + editButtons('tasks',task));

function subtasks(task) {
  return (task.subtasks||'').split('\n').map(line=>line.trim()).filter(Boolean).map(line=>({
    label:line.replace(/^\[[ xX]\]\s*/,''),checked:/^\[[xX]\]/.test(line)
  }));
}
function subtaskSummary(task) {
  const items=subtasks(task);
  return items.length?items.filter(item=>item.checked).length+' / '+items.length+' '+t('Subtasks'):'';
}
function showSubtasks(key) {
  const task=find('tasks',key);
  if (!task) return;
  const checks=subtasks(task).map(({label,checked},index)=>'<label class="row"><input name="item'+index+'" type="checkbox"'+(checked?' checked':'')+'> '+esc(label)+'</label>').join('');
  showDialog('Checked subtasks','<p>'+esc(task.title)+'</p><form data-form="subtasks" data-id="'+esc(key)+'">'+checks+'<button class="primary">'+t('Save')+'</button></form>');
}
function schedule(from,to) {
  const items = state.events.flatMap(event=>occurrences(event,from,to).map(item=>({...item,kind:'events'})));
  for(const exam of state.exams) {
    for(const line of (exam.plan||'').split('\n')) {
      const match=/^(\d{4}-\d{2}-\d{2}) · (.+) · \d+ [^ ]+$/.exec(line);
      if(match && validDate(match[1]) && match[1]>=from && match[1]<=to) items.push({
        id:exam.id,title:match[2],module:exam.module,occurrence:match[1],type:'Study session',kind:'exams',derived:true
      });
    }
  }
  for (const [kind,key,type] of [['tasks','due','Assignment'],['exams','date','Exam']]) {
    items.push(...state[kind].filter(item=>item[key] && item[key]>=from && item[key]<=to && (kind!=='tasks' || !done(item))).map(item=>({...item,occurrence:item[key],kind,type})));
  }
  return items.sort((a,b)=>(a.occurrence+(a.time??'')).localeCompare(b.occurrence+(b.time??'')));
}
function scheduleRow(item) {
  return row(item.title,[shortDate(item.occurrence),item.time,t(item.type),moduleName(item.module)].filter(Boolean).join(' · '), eventControl(item));
}
function eventControl(item, title='Edit', compact=false) {
  const extra=compact&&!item.repeat&&!item.derived?'draggable="true"':'';
  if(item.kind==='events'&&item.repeat) return action(title,'occurrence',item.id+':'+item.occurrence,'',!compact);
  return action(title,'edit',item.kind+':'+item.id,extra,!compact);
}
function editOccurrence(value) {
  const [key,date]=value.split(':');
  const event=find('events',key);
  if(!event||!occurrences(event,date,date).length) return;
  showDialog('Recurring event','<p>'+esc(event.title+' · '+shortDate(date))+'</p><div class="actions">'+
    action('Edit entire series','edit','events:'+key)+action('Skip this occurrence','skip-occurrence',value)+'</div>'+
    '<form class="form-grid" data-form="occurrence" data-id="'+esc(key)+'" data-date="'+esc(date)+'">'+
    controls([required('date','Move this occurrence to','date'),field('time','Start time','time'),field('endTime','End time','time')],{date,time:event.time,endTime:event.endTime})+
    '<div class="wide actions"><button class="primary">'+t('Move occurrence')+'</button></div></form>');
}
function excludeOccurrence(event,date) {
  event.exclusions=[...new Set([...(event.exclusions||'').split('\n').filter(Boolean),date])].sort().join('\n');
}
function overview() {
  const now = today();
  const hour = Number(new Intl.DateTimeFormat('en',{hour:'numeric',hourCycle:'h23',timeZone:state.profile.timezone || undefined}).format(new Date()));
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const activeTasks = state.tasks.filter(task=>!done(task));
  const deadline = sorted(activeTasks.filter(task=>task.due),'due');
  const active = state.habits.filter(habit=>!habit.archived&&!habit.paused);
  const week = state.sessions.filter(session=>session.date>=addDays(now,-6));
  const widgets = {
    schedule:()=>panel('Today’s schedule',list(schedule(now,now),scheduleRow,'Nothing is scheduled today.'),'<a href="#calendar">'+t('Calendar')+'</a>'),
    tasks:()=>panel('Today’s tasks',list(activeTasks.filter(task=>task.due===now || task.start===now),taskRow,'No tasks are due or starting today.')),
    overdue:()=>panel('Overdue assignments',list(deadline.filter(task=>task.due<now).slice(0,5),taskRow,'You have no overdue assignments.')),
    deadlines:()=>panel('Upcoming deadlines',list(deadline.filter(task=>task.due>now).slice(0,5),taskRow,'No upcoming deadlines.'),'<a href="#assignments">'+t('Assignments')+'</a>'),
    exams:()=>panel('Upcoming exams',list(sorted(state.exams.filter(item=>item.date>=now),'date').slice(0,4),item=>row(item.title,shortDate(item.date),editButtons('exams',item)),'No upcoming exams.')),
    notes:()=>panel('Quick notes',list(state.notes.slice(-3).reverse(),item=>row(item.title,item.folder,action('Open','read-note',item.id)),'Your most recent notes will appear here.'))
  };
  return '<section class="hero"><h1>' + t(greeting) + (state.profile.name ? ', ' + esc(state.profile.name) : '') + '.</h1><p>'+t('Your University Life, Organized.')+'</p><time datetime="' + now + '">' + new Intl.DateTimeFormat(state.profile.language==='fa'?'fa-IR':'en',{dateStyle:'full',timeZone:'UTC'}).format(new Date(now + 'T12:00:00Z')) + '</time><div class="actions">' + create('Add assignment','tasks') + create('Quick note','notes') + action('Customize dashboard','dashboard') + '</div></section>' +
    metrics([['Focus today',minutes(week.filter(session=>session.date===now))+' '+t('min')],['Focus this week',minutes(week)+' '+t('min')],['Habits today',active.filter(habit=>habit.dates.includes(now)).length+' / '+active.length],['Overdue',deadline.filter(task=>task.due<now).length]]) +
    '<div class="dashboard-grid">' + widgetOrder().filter(key=>!state.profile.hiddenWidgets?.includes(key)).map(key=>widgets[key]()).join('') + '</div>';
}

function academic() {
  const module = find('modules',selectedModule);
  if (module) {
    const events = state.events.filter(item=>item.module===module.id);
    const tasks = state.tasks.filter(item=>item.module===module.id);
    const notes = state.notes.filter(item=>item.module===module.id);
    const exams = state.exams.filter(item=>item.module===module.id);
    const resource = cleanURL(module.resource);
    return heading(module.title,[module.code,module.credits ? module.credits+' '+t('credits'):'',module.lecturer,module.contact].filter(Boolean).join(' · '),action('All modules','module')+editButtons('modules',module),false,false) +
      metrics([['Assignments done',tasks.filter(done).length+' / '+tasks.length],['Study time',minutes(state.sessions.filter(item=>item.module===module.id))+' '+t('min')]]) +
      (module.desc ? '<p class="body-copy">'+esc(module.desc)+'</p>':'') +
      '<div class="columns">' +
      panel('Assignments',list(tasks,taskRow,'No assignments for this module.'),create('Add','tasks',module.id)) +
      panel('Weekly notes',list(notes,item=>row(item.title,item.date,action('Open','read-note',item.id)),'No notes for this module.'),create('Add','notes',module.id)) +
      panel('Class schedule',list(events,item=>row(item.title,[item.date,item.time,t(item.repeat)].filter(Boolean).join(' · '),editButtons('events',item)),'No classes recorded.'),create('Add','events',module.id)) +
      panel('Resources',resource ? '<a href="'+esc(resource)+'" rel="noreferrer">'+t('Open module resource')+'</a>' : empty('Add a resource URL by editing this module.')) +
      panel('Exams',list(exams,item=>row(item.title,shortDate(item.date),editButtons('exams',item)),'No exams recorded.'),create('Add','exams',module.id)) +
      panel('Grades',list(state.grades.filter(item=>item.module===module.id),item=>row(item.title,item.letter||item.score+'%',editButtons('grades',item)),'No grades recorded.'),create('Add','grades',module.id)) + '</div>';
  }
  return heading('Academic workspace',state.profile.university || 'Organize your university years, semesters and modules.',create('New academic year','years') + (state.years.length?create('New semester','semesters'):'')+(state.semesters.length?create('New module','modules'):''),true,!state.profile.university) +
    '<div class="toolbar actions">'+selectControl('module-view','Module view',['Gallery','List','Table'],moduleView)+'</div>'+
    '<div class="stack">' + list(state.years,year=>panel(year.title+(year.archived?' · '+t('Archived'):''),list(state.semesters.filter(item=>item.year===year.id),semester=>{
      const total = semester.start && semester.end ? Date.parse(semester.end)-Date.parse(semester.start) : 0;
      const progress = total>0 ? Math.min(100,Math.max(0,Math.round((Date.parse(today())-Date.parse(semester.start))/total*100))) : null;
      return '<section><h3>'+esc(semester.title)+(semester.archived?' · '+t('Archived'):'')+'</h3><p class="muted">'+esc([shortDate(semester.start),shortDate(semester.end),progress===null?'':progress+'% '+t('elapsed')].filter(Boolean).join(' · '))+'</p><div class="actions">'+editButtons('semesters',semester)+create('Add module','modules',semester.id)+'</div>'+
        moduleCollection(state.modules.filter(item=>item.semester===semester.id))+'</section>';
    },'No semesters in this academic year.'),editButtons('years',year)+create('Add semester','semesters',year.id),false), 'Create an academic year to start organizing your modules.')+'</div>';
}
function moduleCollection(items) {
  if(!items.length) return empty('No modules in this semester.');
  const details=item=>[item.code,item.lecturer,item.archived?t('Archived'):''].filter(Boolean).join(' · ');
  const buttons=item=>action('Open','module',item.id)+editButtons('modules',item);
  if(moduleView==='List') return items.map(item=>row(item.title,details(item),buttons(item))).join('');
  if(moduleView==='Table') return '<div class="table-wrap"><table><thead><tr>'+['Module','Module code','Lecturer','Credit hours','Actions'].map(label=>'<th scope="col">'+t(label)+'</th>').join('')+'</tr></thead><tbody>'+
    items.map(item=>'<tr><th scope="row">'+esc(item.title)+'</th><td>'+esc(item.code)+'</td><td>'+esc(item.lecturer)+'</td><td>'+esc(item.credits)+'</td><td>'+buttons(item)+'</td></tr>').join('')+'</tbody></table></div>';
  return '<div class="module-gallery">'+items.map(item=>{
    const cover=cleanURL(item.cover);
    const color=/^#[0-9a-f]{6}$/i.test(item.color||'')?item.color:'var(--accent)';
    return '<article class="module-card"><div class="module-cover" style="--module-color:'+color+'">'+
      (cover?.startsWith('https:')?'<img alt="" loading="lazy" referrerpolicy="no-referrer" src="'+esc(cover)+'">':'')+'</div>'+
      '<div class="module-card-content"><h4>'+esc(item.title)+'</h4><p class="muted">'+esc(details(item))+'</p><div class="actions">'+buttons(item)+'</div></div></article>';
  }).join('')+'</div>';
}
function assignments() {
  return heading('Assignments','Track deadlines, priorities and progress.',create('New task','tasks')+action('Bulk actions','task-bulk')) +
    '<div class="toolbar actions"><input id="task-query" type="search" aria-label="'+t('Search assignments')+'" placeholder="'+t('Search assignments')+'" value="'+esc(taskQuery)+'">'+
    selectControl('task-view','Assignment view',['List','Board','Calendar','Table'],taskView)+selectControl('task-filter','Filter by status',['',...statuses,'Overdue'],taskFilter)+selectControl('task-sort','Sort assignments',['Due date','Priority','Title'],taskSort)+
    selectControl('task-priority','Filter by priority',['','1','2','3','4','5'],taskPriority,'All priorities')+
    '<select id="task-module" aria-label="'+t('Filter by module')+'"><option value="">'+t('All modules')+'</option>'+
    state.modules.map(item=>'<option value="'+esc(item.id)+'"'+(item.id===taskModule?' selected':'')+'>'+esc(item.title)+'</option>').join('')+'</select>'+'</div><div id="task-results">'+taskResults()+'</div>';
}
function selectControl(key,label,options,value,allLabel=key==='calendar-category'?'All categories':'All statuses') {
  return '<select id="'+key+'" aria-label="'+esc(t(label))+'">'+options.map(item=>'<option'+(item===value?' selected':'')+' value="'+esc(item)+'">'+esc(t(item||allLabel))+'</option>').join('')+'</select>';
}
function filteredTasks() {
  return state.tasks.filter(item=>(!taskFilter || taskStatus(item)===taskFilter) && (!taskPriority||String(item.priority)===taskPriority) && (!taskModule||item.module===taskModule) && [item.title,item.desc,item.tags,moduleName(item.module)].join(' ').toLowerCase().includes(taskQuery.toLowerCase()));
}
function taskResults() {
  const result=filteredTasks();
  const tasks = taskSort==='Priority' ? result.sort((a,b)=>number(b.priority)-number(a.priority)) : sorted(result,taskSort==='Title'?'title':'due');
  if (taskView==='Board') return '<div class="columns">'+[...statuses,'Overdue'].map(key=>panel(key,list(tasks.filter(item=>taskStatus(item)===key),taskRow,'No assignments.'))).join('')+'</div>';
  if (taskView==='Calendar') return '<div class="stack">'+[...new Set(tasks.map(item=>item.due||''))].map(date=>panel(shortDate(date)||'No due date',tasks.filter(item=>(item.due||'')===date).map(taskRow).join(''))).join('')+(tasks.length?'':empty('No matching assignments.'))+'</div>';
  if (taskView==='Table') return tasks.length ? '<div class="table-wrap"><table><thead><tr><th>'+t('Title')+'</th><th>'+t('Due')+'</th><th>'+t('Priority')+'</th><th>'+t('Status')+'</th><th>'+t('Actions')+'</th></tr></thead><tbody>'+tasks.map(item=>'<tr><th scope="row">'+esc(item.title)+'</th><td>'+esc(item.due)+'</td><td>'+esc(item.priority)+'</td><td>'+esc(t(taskStatus(item)))+'</td><td>'+editButtons('tasks',item)+'</td></tr>').join('')+'</tbody></table></div>' : empty('No matching assignments.');
  return panel('Task registry',list(tasks,taskRow,'No matching assignments.'));
}

function calendar() {
  const start = calendarView==='Month' ? calendarDate.slice(0,7)+'-01' : calendarDate;
  const nextMonth = start.slice(0,7)==='9999-12' ? '9999-12-31' : new Date(Date.UTC(Number(start.slice(0,4)),Number(start.slice(5,7)),1)).toISOString().slice(0,10);
  const end = calendarView==='Month' ? addDays(nextMonth,-1) : addDays(start,({Day:0,Week:6,Agenda:29,'Semester timeline':119})[calendarView]);
  const events = schedule(start,end).filter(event=>!calendarCategory || event.type===calendarCategory);
  const days = [];
  for (let day=start;day<=end && days.length<120;day=addDays(day,1)) days.push(day);
  const contents = ['Month','Week'].includes(calendarView) ?
    '<div class="calendar '+(calendarView==='Week'?'week-calendar':'month-calendar')+'">'+(calendarView==='Month'?'<div class="day" aria-hidden="true"></div>'.repeat((new Date(start+'T12:00:00Z').getUTCDay()+6)%7):'')+
    days.map(day=>'<div class="day '+(day===today()?'today':'')+'" data-day="'+day+'"><time datetime="'+day+'">'+esc(shortDate(day))+'</time>'+
      events.filter(event=>event.occurrence===day).map(event=>eventControl(event,event.title,true)).join('')+'</div>').join('')+'</div>' :
    panel('Schedule',list(events,scheduleRow,'No events in this period.'));
  return heading('Calendar','Classes, assignments, exams and the rest of your week.',create('New event','events')+action('Export ICS','ics')+action('Import ICS','calendar-import')) +
    '<div class="toolbar actions calendar-toolbar"><div class="calendar-range">'+action('Previous','calendar-step','-1')+'<input id="calendar-date" type="date" aria-label="'+t('Calendar start')+'" value="'+esc(calendarDate)+'">'+action('Next','calendar-step','1')+'</div>'+action('Today','calendar-today')+
    selectControl('calendar-view','Calendar view',['Day','Week','Month','Agenda','Semester timeline'],calendarView)+selectControl('calendar-category','Calendar category',['','Lecture','Tutorial','Laboratory','Personal','Study session','Habit reminder','University event','Assignment','Exam'],calendarCategory)+'</div>'+contents;
}
function grades() {
  const scale = parseScale(state.profile.scale);
  const included = state.grades.filter(item=>{
    const semester = find('semesters',find('modules',item.module)?.semester);
    return !semester?.excluded && !find('years',semester?.year)?.excluded;
  });
  const result = gpa(included,scale,state.profile.retakes);
  const buckets=new Map();
  for(const grade of aggregateGrades(included,scale)) {
    const [threshold,points,letter]=scale.find(([threshold])=>grade.score>=threshold);
    const label=letter||threshold+'% · '+points;
    buckets.set(label,(buckets.get(label)||0)+1);
  }
  const display = result => result.value===null ? '—' : result.value.toFixed(2);
  return heading('Grade tracker','Calculate GPA using your grading scale and retake policy.',create('Add grade','grades'))+
    metrics([['Cumulative GPA',display(result)],['Credits included',result.credits],['Scale maximum',Math.max(...scale.map(([,points])=>points))]])+
    '<div class="board"><div class="stack">'+panel('Grade records','<p class="muted">'+t('Weighted assessments are combined by module and attempt. Partial weights show a provisional grade.')+'</p>'+list(state.grades,item=>row(item.title,[moduleName(item.module),item.letter||item.score+'%',item.credits+' '+t('credits'),t(item.mode)].filter(Boolean).join(' · '),editButtons('grades',item)),'No grades recorded.'))+
    panel('Semester GPA',list(state.semesters,item=>row(item.title,display(gpa(state.grades.filter(grade=>find('modules',grade.module)?.semester===item.id),scale,state.profile.retakes))),'Create a semester to group grades.'))+panel('Grade distribution',bars([...buckets],Math.max(1,...buckets.values()),value=>String(value),'No grades recorded.'))+'</div>'+
    panel('Target CGPA','<form class="form-grid" data-form="target">'+controls([required('target','Target GPA','money'),required('credits','Future credits','number')],{})+'<button class="primary">'+t('Calculate')+'</button><output class="wide" id="target-output"></output></form>','<a href="#settings">'+t('Grading settings')+'</a>')+'</div>';
}
function exams() {
  return heading('Exam planner','Plan revision around your exam dates and assignment deadlines.',create('New exam','exams'))+
    '<div class="stack">'+list(sorted(state.exams,'date'),item=>{
      const days = Math.round((Date.parse(item.date)-Date.parse(today()))/86400000);
      const count = item.topics?.split('\n').filter(topic=>topic.trim()).length || 0;
      return panel(item.title,'<p>'+esc([item.date,item.location,moduleName(item.module),days<0?t('Past exam'):days+' '+t('days remaining')].filter(Boolean).join(' · '))+'</p>'+
        (count?'<label>'+t('Revision progress')+' '+Math.min(count,number(item.revised))+' / '+count+'<progress value="'+Math.min(count,number(item.revised))+'" max="'+count+'"></progress></label>':'')+
        (item.plan?'<p class="body-copy">'+esc(item.plan)+'</p>':'')+'<div class="actions">'+action('Draft revision plan','plan',item.id)+'</div>',editButtons('exams',item),false);
    },'Add an exam to start planning revision.')+'</div>';
}
function notes() {
  return heading('Notes','Capture lectures, organize your material and export your writing.',create('New note','notes'))+
    '<div class="toolbar"><input id="note-query" type="search" placeholder="'+t('Search notes')+'" aria-label="'+t('Search notes')+'"></div>'+
    '<div id="note-results">'+noteResults('')+'</div>';
}
function noteResults(query) {
  const matching = state.notes.filter(item=>[item.title,item.body,item.folder,item.tags,moduleName(item.module)].join(' ').toLowerCase().includes(query.toLowerCase()));
  return panel('Archive vault',list(matching.sort((a,b)=>Number(Boolean(b.favorite))-Number(Boolean(a.favorite))),item=>row(item.title,[item.folder,moduleName(item.module),item.favorite?'Favorite':'',item.date].filter(Boolean).join(' · '),action('Open','read-note',item.id)+editButtons('notes',item)),'No matching notes.'));
}
function focus() {
  const timer = state.timer;
  return heading('Focus room','Make time for one task.',action('Fullscreen','fullscreen')+action(ambientAudio?'Stop ambient sound':'Play ambient sound','ambient'))+
    (state.profile.focusTarget>0 ? panel('Daily focus goal','<p>'+minutes(state.sessions.filter(item=>item.date===today()))+' / '+Number(state.profile.focusTarget)+' '+t('min')+'</p><progress aria-label="'+t('Daily focus goal')+'" value="'+Math.min(Number(state.profile.focusTarget),minutes(state.sessions.filter(item=>item.date===today())))+'" max="'+Number(state.profile.focusTarget)+'"></progress>') : '')+
    '<div class="board"><div class="stack">'+panel('Study timer',timer ?
      '<p>'+esc([t(timer.phase==='break'?'Break':timer.mode),moduleName(timer.module),timer.goal].filter(Boolean).join(' · '))+'</p><div class="timer" id="timer-face"></div>'+
      '<div class="actions">'+action(timer.startedAt===null?'Resume':'Pause','toggle-timer')+action(timer.phase==='break'?'End break':'Save session','finish-timer')+action('Discard','discard-timer')+'</div>' :
      '<form class="form-grid" data-form="timer">'+controls([required('mode','Mode','select',['Pomodoro','Countdown','Stopwatch']),required('minutes','Duration (minutes)','number'),field('breakMinutes','Break minutes (Pomodoro)','number'),moduleField(),field('task','Assignment','select',state.tasks.filter(item=>!done(item)).map(item=>[item.id,item.title])),field('goal','Session goal')],{mode:'Pomodoro',minutes:25,breakMinutes:5})+'<div class="wide actions"><button class="primary">'+t('Start')+'</button>'+[5,10,15,20].map(n=>action(n+' '+t('min'),'preset',n)).join('')+'</div></form>')+'</div>'+
    panel('Focus history',list(state.sessions.slice().reverse(),item=>row(item.goal||t(item.mode),[item.date,moduleName(item.module),minutes([item])+' '+t('min')].filter(Boolean).join(' · ')),'No focus sessions saved.'))+'</div>';
}
function habits() {
  const now = today();
  const days = Array.from({length:habitDays},(_,index)=>addDays(now,1-habitDays+index));
  const monthStart=now.slice(0,7)+'-01';
  return heading('Habit tracker','Log habits against actual dates and review recent consistency.',create('New habit','habits'))+
    '<div class="toolbar actions">'+selectControl('habit-days','Habit history length',['14','30','90'],String(habitDays))+' '+t('days')+'</div><div class="stack">'+list(state.habits,item=>panel(item.title,
      '<p class="muted">'+esc([item.category,t(item.frequency),item.paused?t('Paused'):'',item.archived?t('Archived'):'',item.desc].filter(Boolean).join(' · '))+'</p>'+
      '<div class="habit-days">'+days.map(day=>action(shortDate(day),'habit-day',item.id+':'+day,'aria-pressed="'+item.dates.includes(day)+'" aria-label="'+esc(item.title+' · '+shortDate(day))+'"'+(item.paused||item.archived?' disabled':''))).join('')+'</div>'+
      '<p class="muted">'+item.dates.filter(day=>day>=addDays(now,-6)&&day<=now).length+' / '+(item.frequency==='Daily'?7:number(item.target)||1)+' '+t('days logged in the last week')+'</p>'+
      '<p class="muted">'+new Set(item.dates.filter(day=>day>=monthStart&&day<=now)).size+' '+t('check-ins this month')+'</p>'+
      (item.frequency==='Daily'?'<p class="muted">'+habitStreak(item.dates,now)+' '+t('day streak')+'</p>':'')+
      (item.tracking?.length?'<details><summary>'+t('Legacy day-only entries')+'</summary><p>'+esc(item.tracking.join(', '))+'</p></details>':''),editButtons('habits',item),false), 'Add a habit to start tracking it.')+'</div>';
}
function analyticsData() {
  const start = addDays(today(),1-reportDays);
  const within = key => key && key>=start && key<=today();
  const focusSessions = state.sessions.filter(item=>within(item.date));
  const completed = state.tasks.filter(item=>done(item)&&within(item.completedOn));
  const due = state.tasks.filter(item=>within(item.due));
  const onTime = completed.filter(item=>item.due&&item.completedOn<=item.due);
  const logs = state.habits.reduce((sum,item)=>sum+item.dates.filter(within).length,0);
  return {focusSessions,metrics:[['Focus time (minutes)',minutes(focusSessions)],['Focus sessions',focusSessions.length],['Assignments completed',completed.length],['Due assignments completed',due.filter(done).length+' / '+due.length],['On-time completions',onTime.length+' / '+completed.filter(item=>item.due).length],['Habit check-ins',logs]]};
}
function bars(entries, max, format, fallback) {
  return list(entries,([label,value])=>'<div class="chart-row"><div><span>'+esc(label)+'</span><strong>'+esc(format(value))+'</strong></div><progress aria-label="'+esc(label)+'" value="'+value+'" max="'+Math.max(1,max)+'"></progress></div>',fallback);
}
function analytics() {
  const data=analyticsData();
  const daily=[...new Set(data.focusSessions.map(item=>item.date))].sort().map(day=>[shortDate(day),minutes(data.focusSessions.filter(item=>item.date===day))]);
  const modules=[...new Set(data.focusSessions.map(item=>item.module))].map(key=>[moduleName(key)||t('Unassigned'),minutes(data.focusSessions.filter(item=>item.module===key))]);
  const scale=parseScale(state.profile.scale);
  const semesters=state.semesters.map(semester=>[semester.title,gpa(state.grades.filter(item=>find('modules',item.module)?.semester===semester.id),scale,state.profile.retakes).value]).filter(([,value])=>value!==null);
  const exams=state.exams.filter(item=>item.topics?.trim()).map(item=>[item.title,Math.min(100,Math.round(100*number(item.revised)/item.topics.split('\n').filter(topic=>topic.trim()).length))]);
  const max=entries=>Math.max(1,...entries.map(([,value])=>value));
  const formatMinutes=value=>value+' '+t('min');
  return heading('Analytics','Review recorded study activity over the selected period.',action('Export CSV','report')+action('Print','print'))+
    '<div class="toolbar actions">'+selectControl('report-days','Report period',['7','30'],String(reportDays))+' '+t('days')+'</div>'+metrics(data.metrics)+
    '<div class="dashboard-grid">'+panel('Study time by module',bars(modules,max(modules),formatMinutes,'Save a focus session to see time by module.'))+
    panel('Daily focus',bars(daily,max(daily),formatMinutes,'No focus recorded in this period.'))+
    panel('Academic progress',bars(semesters,Math.max(...scale.map(([,points])=>points)),value=>value.toFixed(2),'No semesters with recorded grades.'))+
    panel('Exam preparation',bars(exams,100,value=>value+'%','No exams with revision topics.'))+'</div>';
}
function budget() {
  const money = value => new Intl.NumberFormat(uiLocale(),{style:'currency',currency:state.profile.currency}).format(value);
  const totals = budgetTotals(state.transactions,budgetMonth);
  const transactions = sorted(transactionsForMonth(state.transactions,budgetMonth),'date').reverse();
  const limit = state.budgets.filter(item=>item.month===budgetMonth).reduce((sum,item)=>sum+number(item.amount),0);
  const categories = [...new Set(transactions.filter(item=>item.kind==='Expense').map(item=>item.category||'Other'))];
  return heading('Student budget','Keep track of what comes in, what goes out and what you’re saving.',create('Add transaction','transactions')+action('Export CSV','budget-export')+action('Import CSV','budget-import'))+
    '<div class="toolbar actions"><label>'+t('Month')+'<input id="budget-month" type="month" value="'+esc(budgetMonth)+'"></label></div>'+
    metrics([['Income',money(totals.income)],['Expenses',money(totals.expenses)],['Balance',money(totals.balance)],['Budget remaining',limit?money(limit-totals.expenses):'—']])+
    '<div class="board"><div class="stack">'+panel('Transactions',list(transactions,item=>row(item.title,[item.date,t(item.category),t(item.kind),money(item.amount)].filter(Boolean).join(' · '),editButtons('transactions',item)),'No transactions this month.'))+
    panel('Expense distribution',list(categories,category=>row(t(category),money(transactions.filter(item=>item.kind==='Expense'&&(item.category||'Other')===category).reduce((sum,item)=>sum+number(item.amount),0))),'No expenses recorded.'))+'</div><div class="stack">'+
    panel('Monthly budgets',list(state.budgets.filter(item=>item.month===budgetMonth),item=>row(item.title,money(item.amount),editButtons('budgets',item)),'No budget set for this month.'),create('Add','budgets'))+
    panel('Savings goals',list(state.goals,item=>row(item.title,money(number(item.saved))+' / '+money(item.amount),editButtons('goals',item)),'No savings goals yet.'),create('Add','goals'))+'</div></div>';
}
function achievements() {
  if (!state.profile.gamification) return heading('Achievements','Gamification is disabled. You can enable it from Settings.');
  const types=[['Focus sessions',15,state.sessions.map(item=>({date:item.date,label:item.goal||moduleName(item.module)||t(item.mode)}))],
    ['Assignments completed',20,state.tasks.filter(item=>item.firstCompletion).map(item=>({date:item.firstCompletion,label:item.title}))],
    ['Habit check-ins',5,state.habits.flatMap(item=>[...new Set(item.dates)].map(date=>({date,label:item.title})))]];
  const xp=types.reduce((sum,[,points,items])=>sum+points*items.length,0);
  const history=types.flatMap(([type,points,items])=>items.map(item=>({...item,type,points}))).sort((a,b)=>b.date.localeCompare(a.date));
  const badges=[['First focus session',types[0][2].length,1],['Five assignments finished',types[1][2].length,5],['Ten habit check-ins',types[2][2].length,10],['Earn 100 XP',xp,100]];
  return heading('Achievements','Progress comes from your saved study activity.')+
    metrics([['Experience',xp+' XP'],['Level',1+Math.floor(xp/100)],['Next level',100-xp%100+' '+t('XP to go')]])+
    '<div class="board">'+panel('Milestones',badges.map(([label,value,target])=>row(t(label),value>=target?t('Unlocked'):Math.min(value,target)+' / '+target)).join(''))+
    panel('Reward history',list(history,item=>row(item.label,[shortDate(item.date),t(item.type),'+'+item.points+' XP'].join(' · ')),'No rewards earned yet.'))+'</div>';

}
function planner() {
  return heading('Study planner','Prioritize upcoming work and draft a revision schedule using deadlines and available study time.')+
    panel('Upcoming priorities',list(sorted(state.tasks.filter(item=>item.due&&!done(item)),'due').slice(0,8),taskRow,'Add deadlines to see priorities.'))+
    '<p><a href="#exams">'+t('Create a rule-based exam revision plan')+'</a></p>';
}
const prefFields = [
  field('language','Language','select',[['en','English'],['fa','فارسی']]),field('theme','Theme','select',Object.entries(themes)),field('font','Font size','select',[['90','Small'],['100','Standard'],['112','Large']]),field('accent','Custom accent (hex color)'),field('reduce','Reduce motion','checkbox'),field('timezone','Timezone (IANA name, or blank for device)'),field('currency','Currency (ISO code)'),field('sounds','Play timer sound','checkbox'),field('volume','Sound volume (0–100)','percent'),field('focusTarget','Daily focus goal (minutes)','number'),field('quietStart','Quiet hours start','time'),field('quietEnd','Quiet hours end','time'),field('gamification','Enable gamification','checkbox'),required('scale','Grading thresholds (percentage=points or percentage=points=letter)','textarea'),field('retakes','Retake policy','select',['All attempts','Best attempt','Latest attempt'])
];
const profileFields = [field('name','Preferred name'),field('university','University')];
function settings() {
  return heading('Settings','Personalize your local workspace.',action('Export workspace JSON','export')+action('Import workspace JSON','import'))+
    panel('Workspace preferences','<form class="form-grid" data-form="settings">'+controls(prefFields,state.profile)+'<div class="wide actions"><button class="primary">'+t('Save preferences')+'</button></div></form>')+
    '<p class="muted">'+t('Records stay in this browser on this device. Export a backup before clearing browser data or switching devices.')+'</p>';
}
function profile() {
  return heading('Profile','Your student details are stored in this browser.')+
    panel('Student details','<form class="form-grid" data-form="profile">'+controls(profileFields,state.profile)+'<div class="wide actions"><button class="primary">'+t('Save profile')+'</button></div></form>');
}
function help() {
  return heading('Help and feedback','Find your way around UniLife and keep local feedback drafts.',create('New feedback draft','feedback'))+
    '<div class="board">'+panel('Using UniLife','<details><summary>'+t('Where are my records stored?')+'</summary><p>'+t('In your browser on this origin. Export a copy from Settings before clearing browser data.')+'</p></details><details><summary>'+t('How do reminders work?')+'</summary><p>'+t('Open Reminders while using the app to see upcoming items. UniLife does not send background push notifications.')+'</p></details><details><summary>'+t('Keyboard shortcuts')+'</summary><p>'+t('Use Ctrl or Command + K for search, Ctrl or Command + Shift + U for a new task, and Escape to close dialogs.')+'</p></details>')+
    panel('Feedback drafts',list(state.feedback,item=>row(item.title,item.desc,editButtons('feedback',item)),'Feedback saved here stays on this device.'))+'</div>';
}
const pages = {home:overview,calendar,academic,assignments,grades,exams,notes,focus,habits,analytics,budget,achievements,planner,profile,settings,help};
function applyCustomAccent() {
  const root=document.documentElement;
  for(const token of ['--accent','--custom-fill','--on']) root.style.removeProperty(token);
  const color=state.profile.accent;
  if(!/^#[0-9a-f]{6}$/i.test(color||'')) return;
  const level=value=>{
    const hex=value.trim().slice(1);
    const parts=(hex.length===3?[...hex].map(digit=>digit+digit):hex.match(/../g)).map(digit=>parseInt(digit,16)/255);
    return parts.reduce((sum,channel,index)=>sum+(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4)*[.2126,.7152,.0722][index],0);
  };
  const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const value=level(color);
  const css=getComputedStyle(root);
  if(['--bg','--panel','--rail'].every(token=>contrast(value,level(css.getPropertyValue(token)))>=4.5)) root.style.setProperty('--accent',color);
  root.style.setProperty('--custom-fill',color);
  root.style.setProperty('--on',contrast(value,0)>=4.5?'#000':'#fff');
}
function render() {
  document.documentElement.lang = state.profile.language==='fa'?'fa':'en';
  document.title='UniLife — '+t('Your University Life, Organized.');
  document.querySelector('#sidebar').setAttribute('aria-label',t('Workspace navigation'));
  document.documentElement.dir = document.documentElement.lang==='fa'?'rtl':'ltr';
  for (const [selector,label] of [['#menu','Menu'],['.top-actions [data-action=search]','Search'],['.top-actions [data-action=notifications]','Reminders'],['.top-actions [data-create=tasks]','New task'],['.skip','Skip to workspace']]) {
    document.querySelector(selector).textContent=t(label);
  }
  const shortcut = document.createElement('kbd');
  shortcut.textContent = 'Ctrl K';
  const searchButton=document.querySelector('.top-actions [data-action=search]');
  searchButton.setAttribute('aria-label',t('Search'));
  searchButton.setAttribute('aria-keyshortcuts','Control+K Meta+K');
  searchButton.append(shortcut);
  document.documentElement.dataset.theme = state.profile.theme;
  document.documentElement.dataset.motion = state.profile.reduce?'reduce':'auto';
  document.documentElement.style.fontSize = state.profile.font+'%';
  applyCustomAccent();

  document.querySelector('#breadcrumb').textContent = t(routes[route]);
  document.querySelector('#navigation').innerHTML = nav.map(([label,...items])=>'<p class="nav-label">'+esc(t(label))+'</p>'+items.map(([key,title,path])=>'<a href="#'+key+'"'+(key===route?' aria-current="page"':'')+'>'+svg(path)+esc(t(title))+'</a>').join('')).join('');
  main.innerHTML = workspaceBanner() + (storageFailure?panel('Local data unavailable',empty(storageFailure)+'<p>'+t('Your existing browser records have been left intact. Changes are disabled.')+'</p>'):'')+pages[route]();
  refreshTimer();
}
function refreshTimer() {
  const face = document.querySelector('#timer-face');
  if (!face || !state.timer) return;
  const timer = state.timer;
  const current = elapsed(timer);
  const seconds = timer.mode==='Stopwatch'?Math.floor(current/1000):Math.ceil((timer.duration-current)/1000);
  face.textContent = [Math.floor(seconds/60),seconds%60].map(value=>String(value).padStart(2,'0')).join(':');
}
function stopTimer(automatic=false) {
  if (!state.timer) return;
  const timer = state.timer;
  const duration = elapsed(timer);
  if (!commit(draft=>{
    if (timer.phase!=='break' && duration>=1000 && !draft.sessions.some(item=>item.id===timer.id)) draft.sessions.push({id:timer.id,date:today(),module:timer.module,task:timer.task,goal:timer.goal,mode:timer.mode,milliseconds:duration});
    const breakDuration=Number(timer.breakMinutes)*60000;
    const breakStart=timer.startedAt===null?Date.now():timer.startedAt+Math.max(0,timer.duration-timer.elapsed);
    draft.timer=automatic&&timer.mode==='Pomodoro'&&timer.phase!=='break'&&breakDuration>0&&Date.now()<breakStart+breakDuration?
      {...timer,id:id(),phase:'break',elapsed:0,duration:breakDuration,startedAt:breakStart,goal:''}:null;
  })) return;
  flash(timer.phase==='break'?'Break complete.':state.timer?.phase==='break'?'Focus session saved. Break started.':duration>=1000?'Focus session saved.':'Timer cleared.');
}
function notificationItems() {
  const now = today();
  const recent = schedule(now,addDays(now,7)).filter(item=>item.kind!=='tasks' || item.occurrence<=addDays(now,number(item.reminder)));
  const habits=state.habits.filter(item=>!item.paused&&!item.archived&&item.frequency==='Daily'&&!item.dates.includes(now))
    .map(item=>({...item,kind:'habits',type:'Habit check-in due',occurrence:now}));
  const month=now.slice(0,7);
  const cap=state.budgets.filter(item=>item.month===month).reduce((sum,item)=>sum+number(item.amount),0);
  const warnings=cap>0&&budgetTotals(state.transactions,month).expenses>cap ?
    [{id:'month-'+month,title:t('Monthly budgets'),kind:'budgets',type:'Budget exceeded',occurrence:now}] : [];
  const overdue = state.tasks.filter(item=>taskStatus(item)==='Overdue').map(item=>({...item,kind:'tasks',type:'Overdue assignment',occurrence:item.due}));
  return [...overdue,...recent,...habits,...warnings].map(item=>({...item,key:item.kind+':'+item.id+':'+item.occurrence})).filter(item=>!state.dismissed.includes(item.key));
}
function notifications() {
  showDialog('Reminders',list(notificationItems(),item=>row(item.title,[t(item.type),shortDate(item.occurrence),t(state.read.includes(item.key)?'Read':'Unread')].join(' · '),action('Mark read','read-notification',item.key)+action('Dismiss','dismiss-notification',item.key)),'You have no active reminders.'));
}
function searchResults(query) {
  if (!query.trim()) return empty('Search your assignments, notes, modules, exams, events, habits, grades and transactions.');
  return list(['tasks','notes','modules','exams','events','habits','grades','transactions'].flatMap(kind=>state[kind].map(item=>({...item,kind}))).filter(item=>[item.title,item.body,item.desc,item.code].join(' ').toLowerCase().includes(query.toLowerCase())).slice(0,30),
    item=>row(item.title,t(schema[item.kind][0]),item.kind==='notes'?action('Open','read-note',item.id):editButtons(item.kind,item)),'No matching records.');
}
function startSearch() {
  showDialog('Search UniLife','<label>'+t('Search')+'<input id="global-query" type="search" autocomplete="off"></label><div id="global-results">'+searchResults('')+'</div>');
  document.querySelector('#global-query').focus();
}
function download(filename,content,type) {
  const url = URL.createObjectURL(new Blob([content],{type}));
  const link = document.createElement('a');
  link.href=url; link.download=filename; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csv(filename,rows) {
  const cell = value => {
    const text = String(value??'');
    return '"'+(/^[\s]*[=+\-@\t\r]/.test(text)?"'":"")+text.replaceAll('"','""')+'"';
  };
  download(filename,rows.map(items=>items.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function exportICS() {
  const safe = value=>String(value??'').replaceAll('\\','\\\\').replaceAll('\r','').replaceAll('\n','\\n').replaceAll(';','\\;').replaceAll(',','\\,');
  const stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const items = [...state.events,...state.exams,...state.tasks.filter(item=>item.due).map(item=>({...item,date:item.due}))];
  const lines = items.filter(item=>item.date).flatMap(item=>{
    const date = item.date.replaceAll('-','');
    const time = item.time?.replace(':','');
    const repeat = ({Daily:'DAILY',Weekly:'WEEKLY',Fortnightly:'WEEKLY;INTERVAL=2'})[item.repeat];
    return ['BEGIN:VEVENT','UID:'+safe(item.id)+'@unilife.local','DTSTAMP:'+stamp,time?'DTSTART:'+date+'T'+time+'00':'DTSTART;VALUE=DATE:'+date,
      'SUMMARY:'+safe(item.title),...(item.desc?['DESCRIPTION:'+safe(item.desc)]:[]),...(item.exclusions?[(time?'EXDATE:':'EXDATE;VALUE=DATE:')+item.exclusions.split('\n').map(date=>date.replaceAll('-','')+(time?'T'+time+'00':'')).join(',')]:[]),...(item.endTime&&time?['DTEND:'+date+'T'+item.endTime.replace(':','')+'00']:[]),
      ...(repeat&&state.events.some(event=>event.id===item.id)?['RRULE:FREQ='+repeat+(item.until?';UNTIL='+item.until.replaceAll('-','')+(time?'T235959':''):'')]:[]),'END:VEVENT'];
  });
  download('unilife.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hastixie Studio//UniLife//EN',...lines,'END:VCALENDAR',''].join('\r\n'),'text/calendar;charset=utf-8');
}

function deleteRecord(kind,key) {
  const dependencies = {years:['semesters','year'],semesters:['modules','semester'],modules:null};
  const dependency = dependencies[kind];
  if (dependency && state[dependency[0]].some(item=>item[dependency[1]]===key)) {
    flash('Move or delete its child records first, or archive this record.'); return;
  }
  if (!confirm(t('Delete this record from the local workspace?'))) return;
  if (commit(draft=>{
    draft[kind]=draft[kind].filter(item=>item.id!==key);
    if (kind==='modules') {
      for (const collection of ['tasks','notes','events','grades','exams','sessions']) {
        for (const item of draft[collection]) if (item.module===key) item.module='';
      }
      if (draft.timer?.module===key) draft.timer.module='';
    }
    if (kind==='tasks') {
      for (const session of draft.sessions) if (session.task===key) session.task='';
      if (draft.timer?.task===key) draft.timer.task='';
    }
  })) dialog.close();
}
function isQuietTime() {
  const {quietStart,quietEnd,timezone} = state.profile;
  if (!quietStart || !quietEnd || quietStart===quietEnd) return false;
  const time = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:timezone||undefined}).format(new Date());
  return quietStart<quietEnd ? time>=quietStart && time<quietEnd : time>=quietStart || time<quietEnd;
}
function playChime() {
  if (isQuietTime() || !state.profile.sounds || !number(state.profile.volume) || !window.AudioContext) return;
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.setValueAtTime(number(state.profile.volume)/500,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001,audio.currentTime+0.4);
    oscillator.frequency.value=620;
    oscillator.connect(gain).connect(audio.destination);
    oscillator.onended=()=>audio.close();
    oscillator.start();
    oscillator.stop(audio.currentTime+0.4);
  } catch { /* The timer remains usable without audio. */ }
}
function safeFilename(name, extension) {
  return (name.replace(/[^\p{L}\p{N}_.-]+/gu,'-').slice(0,100)||'note')+extension;
}
function noteDraftKey(key) {return activeKey+':note-draft:'+(key||'new');}
function noteEditor(body) {
  const tools=[['Heading','# '],['Bold','**'],['Checklist','- [ ] '],['Code block','code'],['Table','table'],['Equation','math']];
  return '<div class="wide"><div class="actions" role="group" aria-label="'+t('Markdown formatting')+'">'+
    tools.map(([label,value])=>action(label,'note-format',value)).join('')+'</div>'+
    '<details open><summary>'+t('Live preview')+'</summary><div class="note-preview" id="live-note-preview">'+notePreview(body)+'</div></details></div>';
}
function formatNote(value) {
  const body=dialog.querySelector('textarea[name=body]');
  if(!body) return;
  const selected=body.value.slice(body.selectionStart,body.selectionEnd);
  const snippets={code:'\n`'+'``\n'+selected+'\n`'+'``\n',table:'\n| '+t('Title')+' | '+t('Description')+' |\n| --- | --- |\n| '+selected+' | |\n',math:'$'+(selected||'x^2')+'$','**':'**'+selected+'**'};
  body.setRangeText(snippets[value]??value+selected,body.selectionStart,body.selectionEnd,'end');
  body.focus();
  body.dispatchEvent(new Event('input',{bubbles:true}));
}
function notePreview(source) {
  const inline = value => value.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\$[^$\n]+\$)/g).map(piece=>{
    if (/^`[^`]+`$/.test(piece)) return '<code>'+esc(piece.slice(1,-1))+'</code>';
    if (/^\*\*[^*]+\*\*$/.test(piece)) return '<strong>'+esc(piece.slice(2,-2))+'</strong>';
    if(/^\$[^$]+\$$/.test(piece)) {
      const expression=piece.slice(1,-1);
      const fraction=/^([^/]+)\/([^/]+)$/.exec(expression);
      const power=/^(.+?)([\^_])(.+)$/.exec(expression);
      const token=value=>'<mi>'+esc(value)+'</mi>';
      const rendered=fraction?'<mfrac>'+token(fraction[1])+token(fraction[2])+'</mfrac>':
        power?(power[2]==='^'?'<msup>':'<msub>')+token(power[1])+token(power[3])+(power[2]==='^'?'</msup>':'</msub>'):token(expression);
      return '<math aria-label="'+esc(expression)+'">'+rendered+'</math>';
    }
    const link=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(piece);
    const url=link && cleanURL(link[2]);
    return url ? '<a href="'+esc(url)+'" rel="noreferrer">'+esc(link[1])+'</a>' : esc(piece);
  }).join('');
  const blocks=[];
  let code=null;
  let items=[];
  let ordered=false;
  function flushList() {
    if(!items.length) return;
    const tag=ordered?'ol':'ul';
    blocks.push('<'+tag+'>'+items.join('')+'</'+tag+'>');
    items=[];
  }
  const lines=source.split(/\r?\n/);
  const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim());
  for(let index=0;index<lines.length;index++) {
    const line=lines[index];
    if(!code&&line.includes('|')&&/^\s*\|?[ :\-]+(?:\|[ :\-]+)+\|?\s*$/.test(lines[index+1]||'')) {
      flushList();
      const headers=cells(line);
      const rows=[];
      index+=2;
      while(index<lines.length&&lines[index].includes('|')) {
        const values=cells(lines[index++]);
        rows.push('<tr>'+headers.map((_,column)=>'<td>'+inline(values[column]||'')+'</td>').join('')+'</tr>');
      }
      index--;
      blocks.push('<div class="table-wrap"><table><thead><tr>'+headers.map(header=>'<th scope="col">'+inline(header)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>');
      continue;
    }
    if(/^\s*```/.test(line)) {
      flushList();
      if(code) {blocks.push('<pre><code>'+esc(code.join('\n'))+'</code></pre>');code=null;}
      else code=[];
    } else if(code) code.push(line);
    else {
      const list=/^\s*(?:([-*])|(\d+)\.)\s+(.*)$/.exec(line);
      if(list) {
        const nextOrdered=Boolean(list[2]);
        if(nextOrdered!==ordered) flushList();
        ordered=nextOrdered;
        const checkbox=/^\[([ xX])\]\s+(.*)$/.exec(list[3]);
        items.push(checkbox?'<li><input type="checkbox" disabled aria-label="'+t('Checklist item')+'"'+(checkbox[1].toLowerCase()==='x'?' checked':'')+'> '+inline(checkbox[2])+'</li>':'<li>'+inline(list[3])+'</li>');
        continue;
      }
      flushList();
      const heading=/^(#{1,4})\s+(.*)$/.exec(line);
      if(heading) {
        const level=heading[1].length+2;
        blocks.push('<h'+level+'>'+inline(heading[2])+'</h'+level+'>');
      } else if(line.trim()) blocks.push('<p>'+inline(line)+'</p>');
    }
  }
  flushList();
  if(code) blocks.push('<pre><code>'+esc(code.join('\n'))+'</code></pre>');
  return blocks.join('');
}
function noteDialog(key) {
  const note = find('notes',key);
  if (!note) return;
  const words = note.body.trim().split(/\s+/).filter(Boolean).length;
  showDialog(note.title,'<p class="muted">'+words+' '+t('words')+'</p><div class="note-preview">'+notePreview(note.body)+'</div><div class="actions">'+editButtons('notes',note)+action('Export Markdown','note-export',key)+action('Print note','print')+'</div>',false);
}
const actions = {
  close:()=>dialog.close(), search:startSearch, notifications, edit:value=>edit(...value.split(':')), delete:value=>deleteRecord(...value.split(':')),
  subtasks:showSubtasks,
  'note-format':formatNote,
  ambient:toggleAmbient,
  'task-bulk':()=>{
    const tasks=filteredTasks();
    const items=tasks.map(item=>'<label class="row"><input type="checkbox" name="task:'+esc(item.id)+'"> '+esc(item.title)+'</label>').join('');
    showDialog('Bulk actions',tasks.length?'<form data-form="bulk-tasks">'+items+
      controls([required('operation','Action','select',[...statuses,'Delete selected'])],{})+'<button class="primary">'+t('Apply')+'</button></form>':empty('No matching assignments.'));
  },
  occurrence:editOccurrence,
  'skip-occurrence':value=>{
    if(!confirm(t('Skip this occurrence?'))) return;
    const [key,date]=value.split(':');
    if(commit(draft=>excludeOccurrence(draft.events.find(item=>item.id===key),date))) dialog.close();
  },
  'calendar-import':()=>fileImportDialog('events'),
  'budget-import':()=>fileImportDialog('transactions'),
  module:value=>{selectedModule=value;location.hash='academic';render();},
  'toggle-task':value=>commit(draft=>{
    const task=draft.tasks.find(item=>item.id===value);
    updateTask(draft,task,{status:done(task)?'Not Started':'Completed'});
  }),
  'habit-day':value=>commit(draft=>{
    const [key,day]=value.split(':');
    const item=draft.habits.find(habit=>habit.id===key);
    item.dates=item.dates.includes(day)?item.dates.filter(date=>date!==day):[...item.dates,day];
  }),
  'calendar-today':()=>{calendarDate=today();render();},
  'calendar-step':value=>{
    const delta = Number(value);
    if (calendarView==='Month') calendarDate=new Date(Date.UTC(Number(calendarDate.slice(0,4)),Number(calendarDate.slice(5,7))-1+delta,1)).toISOString().slice(0,10);
    else calendarDate=addDays(calendarDate,delta*({Day:1,Week:7,Agenda:30,'Semester timeline':120})[calendarView]);
    render();
  },
  'toggle-timer':()=>commit(draft=>{
    if (draft.timer.startedAt===null) draft.timer.startedAt=Date.now();
    else {draft.timer.elapsed=elapsed(draft.timer);draft.timer.startedAt=null;}
  }),
  'finish-timer':()=>stopTimer(),
  'discard-timer':()=>{if(confirm(t('Discard this timer without saving a session?'))) commit(draft=>draft.timer=null);},
  preset:value=>{document.querySelector('[data-form=timer]').elements.minutes.value=value;},
  fullscreen:()=>{const promise=document.fullscreenElement?document.exitFullscreen():main.requestFullscreen?.(); if (promise) promise.catch(()=>flash('Fullscreen is unavailable.')); else flash('Fullscreen is unavailable.');},
  'read-note':noteDialog,
  'note-export':key=>{const note=find('notes',key);if(note) download(safeFilename(note.title,'.md'),note.body,'text/markdown;charset=utf-8');},
  print:()=>window.print(), ics:exportICS,
  report:()=>csv('unilife-study-report.csv',[['Metric','Value'],...analyticsData().metrics]),
  'budget-export':()=>csv('unilife-transactions.csv',[['Description','Date','Type','Category','Amount','Currency'],...transactionsForMonth(state.transactions,budgetMonth).map(item=>[item.title,item.date,item.kind,item.category,item.amount,state.profile.currency])]),
  export:()=>download('unilife-workspace.json',JSON.stringify({...state,workspace:activeKey===demoKey?'fictional-demo':'personal',timer:state.timer?{...state.timer,elapsed:elapsed(state.timer),startedAt:null}:null},null,2),'application/json'),
  plan:value=>showDialog('Draft a revision plan','<form class="form-grid" data-form="plan" data-id="'+esc(value)+'">'+controls([required('minutes','Minutes available per day','number')],{minutes:45})+'<div class="wide actions"><button class="primary">'+t('Draft schedule')+'</button></div></form>'),
  'dismiss-notification':value=>{if(commit(draft=>draft.dismissed.push(value),false)) notifications();},
  'read-notification':value=>{if(commit(draft=>{if(!draft.read.includes(value)) draft.read.push(value);},false)) notifications();},
  'open-demo':()=>switchWorkspace(demoKey),
  'open-personal':()=>switchWorkspace(storageKey),
  'reset-demo':()=>resetDemo(),
  'dashboard':()=>dashboardDialog(),
  'widget-move':value=>moveWidget(value),
  import:()=>showDialog('Import a workspace backup','<p>'+t('This replaces records in the current workspace only. Export that workspace first to retain a backup.')+'</p><form class="form-grid" data-form="backup"><label class="wide">'+t('UniLife JSON backup')+'<input name="backup" type="file" accept=".json,application/json" required></label><button class="primary">'+t('Review import')+'</button></form>')
};

dialog.addEventListener('close',()=>{
  if(dialog.open) return;
  if(dialogOpener?.isConnected) dialogOpener.focus();
  else if(!dialog.contains(document.activeElement)) main.focus();
  dialogOpener=null;
});
document.addEventListener('invalid',event=>{
  if(!event.target.form?.dataset.form) return;
  event.preventDefault();
  const invalid=event.target.form.querySelector(':invalid');
  if(invalid!==event.target) return;
  invalid.focus();
  flash(invalid.validity.valueMissing?'Complete all required fields.':invalid.type==='number'?'Enter a valid number in the allowed range.':'Enter a valid value in the highlighted field.');
},true);
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  interactionButton=button;
  try {
    if(button.dataset.create) edit(button.dataset.create,'',button.dataset.parent||'');
    if(button.dataset.action) actions[button.dataset.action]?.(button.dataset.value);
  } finally {interactionButton=null;}
  if(button.id==='menu') {
    const mobile=matchMedia('(max-width: 850px)').matches;
    const open=mobile?document.body.classList.toggle('mobile-open'):!document.body.classList.toggle('rail-hidden');
    button.setAttribute('aria-expanded',String(open));
  }
});
document.addEventListener('input',event=>{
  const {id,value}=event.target;
  const noteForm=event.target.closest('form[data-kind=notes]');
  if(noteForm) {
    const key=noteForm.dataset.id;
    const fields=Object.fromEntries(new FormData(noteForm));
    fields.favorite=Boolean(fields.favorite);
    try {localStorage.setItem(noteDraftKey(key),JSON.stringify({base:find('notes',key)?.body||'',fields}));}
    catch {flash('Note draft could not be saved.');}
    const preview=dialog.querySelector('#live-note-preview');
    if(preview) preview.innerHTML=notePreview(fields.body||'');
  }
  if(id==='global-query') document.querySelector('#global-results').innerHTML=searchResults(value);
  if(id==='note-query') document.querySelector('#note-results').innerHTML=noteResults(value);
  if(id==='task-query') {taskQuery=value;document.querySelector('#task-results').innerHTML=taskResults();}
});
document.addEventListener('change',event=>{
  const {id,value}=event.target;
  switch(id) {
    case 'module-view':moduleView=value;break;
    case 'habit-days':habitDays=Number(value);break;
    case 'task-view':taskView=value;break;
    case 'task-priority':taskPriority=value;break;
    case 'task-module':taskModule=value;break;
    case 'task-filter':taskFilter=value;break;
    case 'task-sort':taskSort=value;break;
    case 'calendar-date':if(value) calendarDate=value;break;
    case 'calendar-category':calendarCategory=value;break;
    case 'calendar-view':calendarView=value;break;
    case 'budget-month':if(value) budgetMonth=value;break;
    case 'report-days':reportDays=Number(value);break;
    default:return;
  }
  render();
  document.getElementById(id)?.focus();
});
document.addEventListener('dragstart',event=>{
  const trigger=event.target.closest('[draggable=true]');
  if(trigger) event.dataTransfer.setData('text/plain',trigger.dataset.value);
});
document.addEventListener('dragover',event=>{
  if(event.target.closest('[data-day]')) event.preventDefault();
});
document.addEventListener('drop',event=>{
  const target=event.target.closest('[data-day]');
  if(!target) return;
  event.preventDefault();
  const [kind,key]=event.dataTransfer.getData('text/plain').split(':');
  if(!['events','tasks','exams'].includes(kind) || !find(kind,key) || find(kind,key).repeat) return;
  const item=find(kind,key);
  if(kind==='tasks' && item.start && target.dataset.day<item.start) {flash('The due date must follow the start date.');return;}
  commit(draft=>draft[kind].find(item=>item.id===key)[kind==='tasks'?'due':'date']=target.dataset.day);
});
function setPreferences(values) {
  parseScale(values.scale);
  if (values.timezone) {try {new Intl.DateTimeFormat('en',{timeZone:values.timezone});} catch {throw new Error('Enter a valid timezone name.');}}
  values.currency=(values.currency||'MYR').toUpperCase();
  if (!/^[A-Z]{3}$/.test(values.currency)) throw new Error('Enter a three-letter currency code.');
  if (values.accent && !/^#[0-9a-f]{6}$/i.test(values.accent)) throw new Error('Enter a color in #RRGGBB format.');
  if(!values.accent) delete values.accent;
  return commit(draft=>{delete draft.profile.accent;Object.assign(draft.profile,values);});
}
function saveRecord(form,values) {
  const {kind,id:key}=form.dataset;
  for (const {key,type,required} of schema[kind][1]()) {
    if(type==='date' && values[key] && !validDate(values[key])) throw new Error('Enter a valid date.');
    if(type==='checkbox') values[key]=Boolean(values[key]);
    if(required && !String(values[key]??'').trim()) throw new Error('Complete all required fields.');
    if(key==='cover' && values[key] && !cleanURL(values[key]).startsWith('https:')) throw new Error('Enter an HTTPS URL for the cover image.');
    if(type==='url' && values[key] && !cleanURL(values[key])) throw new Error('Enter an HTTP or HTTPS URL.');
  }
  if (values.start && (values.end||values.due) && values.start>(values.end||values.due)) throw new Error('End or due date must follow the start date.');
  if(values.repeatUntil && values.repeatUntil<values.date) throw new Error('Repeat end must follow the event date.');
  if (values.until && values.date && values.until<values.date) throw new Error('Repeat end must follow the event date.');
  if (values.endTime && (!values.time || values.endTime<=values.time)) throw new Error('End time must follow the start time on the same day.');
  if (kind==='habits' && Number(values.target)>7) throw new Error('Choose a target of at most seven days per week.');
  if(kind==='grades') {
    if(values.letter && values.score!=='') throw new Error('Enter a percentage or a letter grade.');
    if(!['Pass/fail','Excluded'].includes(values.mode)&&!Number.isFinite(numericGrade(values,parseScale(state.profile.scale)))) throw new Error('Enter a percentage or a letter grade.');
    if(Number(values.credits)<=0) throw new Error('Credits must be greater than zero.');
    if(Number(values.weight)>0&&!values.module) throw new Error('Select a module for a weighted assessment.');
    if(Number(values.weight)>0&&values.module) {
      const related=state.grades.filter(item=>item.id!==key&&item.module===values.module&&(item.retake||'')===(values.retake||'')&&Number(item.weight)>0);
      if(related.reduce((sum,item)=>sum+Number(item.weight),Number(values.weight))>100.00001) throw new Error('Assessment weights for this attempt exceed 100%.');
      if(related.some(item=>Number(item.credits)!==Number(values.credits))) throw new Error('Use the same credit hours for all assessments in this attempt.');
    }
  }
  if(kind==='notes') values.date=today();
  if(kind==='events' && values.time) {
    const conflicting=state.events.some(event=>event.id!==key && event.time && occurrences(event,values.date,values.date).length && values.time<(event.endTime||event.time+'~') && event.time<(values.endTime||values.time+'~'));
    if(conflicting && !confirm(t('This time overlaps another event. Save anyway?'))) return;
  }
  if (commit(draft=>{
    let item = draft[kind].find(item=>item.id===key);
    if (!item) {
      item={id:id(),...(kind==='habits'?{dates:[]}:{}),...(kind==='tasks'?{status:'Not Started'}:{})};
      draft[kind].push(item);
    }
    if (kind==='tasks') updateTask(draft,item,values);
    else Object.assign(item,values);
  })) {
    if(kind==='notes') {try {localStorage.removeItem(noteDraftKey(key));} catch { /* The committed note remains authoritative. */ }}
    dialog.close();flash('Saved locally.');
  }
}
document.addEventListener('submit',event=>{
  const form=event.target;
  const kind=form.dataset.form;
  if(!kind) return;
  event.preventDefault();
  if(kind==='file-import') {void importRecords(form.dataset.kind,form.elements.file.files[0]);return;}
  if(kind==='backup') { void importBackup(form.elements.backup.files[0]); return; }
  const values=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,key==='body' ? value : value.trim()]));
  try {
    if(kind==='bulk-tasks') {
      const keys=new Set(Object.keys(values).filter(key=>key.startsWith('task:')).map(key=>key.slice(5)));
      if(!keys.size) throw new Error('Select at least one assignment.');
      if(values.operation==='Delete selected'&&!confirm(t('Delete the selected assignments?'))) return;
      if(commit(draft=>{
        if(values.operation!=='Delete selected') {
          for(const task of draft.tasks.filter(item=>keys.has(item.id))) updateTask(draft,task,{status:values.operation});
          return;
        }
        draft.tasks=draft.tasks.filter(item=>!keys.has(item.id));
        for(const session of draft.sessions) if(keys.has(session.task)) session.task='';
        if(draft.timer&&keys.has(draft.timer.task)) draft.timer.task='';
      })) {dialog.close();flash('Saved locally.');}
    }
    if(kind==='occurrence') {
      const event=find('events',form.dataset.id);
      const original=form.dataset.date;
      if(!event||!occurrences(event,original,original).length) throw new Error('This occurrence is unavailable.');
      if(!validDate(values.date)||(values.endTime&&(!values.time||values.endTime<=values.time))) throw new Error('End time must follow the start time on the same day.');
      if(commit(draft=>{
        const series=draft.events.find(item=>item.id===event.id);
        excludeOccurrence(series,original);
        draft.events.push({...series,...values,id:id(),repeat:'',until:'',exclusions:'',sourceUid:''});
      })) {dialog.close();flash('Saved locally.');}
    }
    if (kind==='subtasks') {
      const task=find('tasks',form.dataset.id);
      if (task && commit(draft=>{
        const current=draft.tasks.find(item=>item.id===task.id);
        current.subtasks=subtasks(current).map(({label},index)=>(values['item'+index]?'[x] ':'[ ] ')+label).join('\n');
      })) {dialog.close();flash('Saved locally.');}
    }
    if (kind==='dashboard') {
      if (commit(draft=>draft.profile.hiddenWidgets=dashboardWidgets.filter(key=>!values[key]))) dialog.close();
    }
    if (kind==='record') saveRecord(form,values);
    if (kind==='profile' && commit(draft=>Object.assign(draft.profile,values))) flash('Profile saved.');
    if (kind==='settings') {
      for (const item of prefFields.filter(item=>item.type==='checkbox')) values[item.key]=Boolean(values[item.key]);
      if(setPreferences(values)) flash('Preferences saved.');
    }
    if (kind==='timer') {
      if (values.mode!=='Stopwatch' && !(Number(values.minutes)>0 && Number(values.minutes)<=1440)) throw new Error('Enter a duration from 1 to 1440 minutes.');
      if(Number(values.breakMinutes)>120) throw new Error('Break duration must be 120 minutes or less.');
      commit(draft=>draft.timer={...values,id:id(),startedAt:Date.now(),duration:Number(values.minutes)*60000,elapsed:0});
    }
    if (kind==='plan') {
      const exam=find('exams',form.dataset.id);
      if (!exam || Number(values.minutes)<1 || Number(values.minutes)>1440) throw new Error('Enter available daily minutes between 1 and 1440.');
      const plan=revisionPlan(exam,today(),Number(values.minutes),state.tasks);
      if (!plan.length) throw new Error('Add revision topics and a future exam date, or increase available time.');
      edit('exams',exam.id);
      dialog.querySelector('[name=plan]').value=plan.map(item=>item.day+' · '+item.topic+' · '+item.minutes+' '+t('min')).join('\n');
      dialog.querySelector('[name=plan]').focus();
    }
    if (kind==='target') {
      const credits=Number(values.credits);
      if (!credits) throw new Error('Enter at least one future credit.');
      const scale=parseScale(state.profile.scale);
      const result=gpa(state.grades.filter(item=>{
        const semester=find('semesters',find('modules',item.module)?.semester);
        return !semester?.excluded&&!find('years',semester?.year)?.excluded;
      }),scale,state.profile.retakes);
      const needed=(Number(values.target)*(credits+result.credits)-result.points)/credits;
      document.querySelector('#target-output').textContent=t('Estimated required future GPA')+': '+Math.max(0,needed).toFixed(2)+(needed>Math.max(...scale.map(row=>row[1]))?' '+t('(above scale maximum)'):'');
    }
  } catch(error) {flash(localeError(error));}
});
document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!dialog.open&&document.body.classList.contains('mobile-open')) {
    document.body.classList.remove('mobile-open');
    const menu=document.querySelector('#menu');
    menu.setAttribute('aria-expanded','false');
    menu.focus();
    return;
  }
  if(!(event.ctrlKey||event.metaKey) || event.altKey) return;
  if(event.key.toLowerCase()==='k') {event.preventDefault();if(!dialog.open) startSearch();}
  if(event.shiftKey&&event.key.toLowerCase()==='u') {event.preventDefault();if(!dialog.open) edit('tasks','');}
});
function navigate() {
  const target=location.hash.slice(1);
  if(target==='workspace') {main.focus();return;}
  route=target==='assistant'?'planner':Object.hasOwn(pages,target)?target:'home';
  if(route!=='focus'&&ambientAudio) stopAmbient();
  document.body.classList.remove('mobile-open');
  document.querySelector('#menu').setAttribute('aria-expanded',String(!matchMedia('(max-width: 850px)').matches&&!document.body.classList.contains('rail-hidden')));
  render();
}
window.addEventListener('hashchange',()=>{navigate();main.focus();});
window.addEventListener('storage',event=>{if(event.key===activeKey||event.key===null) flash('Workspace updated in another tab. Reload before editing.');});
setInterval(()=>{
  if(state.timer && state.timer.mode!=='Stopwatch' && elapsed(state.timer)>=state.timer.duration) {
    if(localStorage.getItem(activeKey)===persistedSnapshot) {playChime();stopTimer(true);}
  }
  refreshTimer();
},400);
if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('/sw.js').catch(()=>flash('Offline installation is unavailable.'));







function workspaceBanner() {
  if (activeKey===demoKey) return '<section class="workspace-banner"><div><strong>'+t('Fictional demo workspace')+'</strong><p>'+t('Sample records and edits are separate from your own workspace.')+'</p></div><div class="actions">'+action('My workspace','open-personal')+action('Reset demo data','reset-demo')+'</div></section>';
  if (route!=='home') return '';
  return '<section class="workspace-banner"><div><strong>'+t('Your local workspace')+'</strong><p>'+t('Use your own workspace or explore a fictional student’s semester.')+'</p></div>'+action('Explore demo','open-demo')+'</section>';
}

function switchWorkspace(key) {
  if (storageFailure || key===activeKey) return;
  try {
    let snapshot=localStorage.getItem(key);
    if (key===demoKey && snapshot===null) {
      const demo=demoWorkspace(today());
      demo.profile.language=state.profile.language||'en';
      snapshot=JSON.stringify(demo);
      localStorage.setItem(key,snapshot);
    }
    const next=JSON.parse(snapshot);
    if (!next || next.version!==2) throw new Error('Workspace format is invalid.');
    sessionStorage.setItem('unilife_showcase',key===demoKey?'demo':'personal');
    if(ambientAudio) stopAmbient();
    activeKey=key;
    taskModule='';
    state=next;
    persistedSnapshot=snapshot;
    selectedModule='';
    calendarDate=today();
    budgetMonth=today().slice(0,7);
    navigate();
  } catch(error) { flash(localeError(error)); }
}

function resetDemo() {
  if (activeKey!==demoKey || !confirm(t('Replace this demo’s edits with fresh fictional sample data?'))) return;
  const demo=demoWorkspace(today());
  demo.profile.language=state.profile.language||'en';
  if (commit(draft=>Object.assign(draft,demo))) {
    try {
      const keys=Array.from({length:localStorage.length},(_,index)=>localStorage.key(index));
      for(const key of keys) if(key?.startsWith(demoKey+':note-draft:')) localStorage.removeItem(key);
    } catch {flash('Demo note drafts could not be cleared.');}
    selectedModule='';
    render();
    flash(t('Demo data reset.'));
  }
}

async function importBackup(file) {
  const key=activeKey;
  const snapshot=persistedSnapshot;
  try {
    if (!file || file.size>5*1024*1024) throw new Error('Choose a UniLife JSON file under 5 MB.');
    const replaced=readBackup(await file.text(),key===demoKey?'fictional-demo':'personal');
    if (activeKey!==key || persistedSnapshot!==snapshot) throw new Error('The workspace changed during import. Try again.');
    if (!confirm(t(key===demoKey?'Replace the demo workspace with this backup?':'Replace your personal workspace with this backup?'))) return;
    if (commit(draft=>{
      for (const key of Object.keys(draft)) delete draft[key];
      Object.assign(draft,replaced);
    },false)) {
      dialog.close();
      selectedModule='';
      calendarDate=today();
      budgetMonth=today().slice(0,7);
      render();
      flash('Workspace imported.');
    }
  } catch(error) { flash(localeError(error)); }
}

const widgetLabels={schedule:'Today’s schedule',tasks:'Today’s tasks',overdue:'Overdue assignments',deadlines:'Upcoming deadlines',exams:'Upcoming exams',notes:'Quick notes'};
function widgetOrder() {
  return [...new Set([...(state.profile.widgetOrder||[]),...dashboardWidgets])];
}
function dashboardDialog() {
  const order=widgetOrder();
  const rows=order.map((key,index)=>'<div class="row"><label><input type="checkbox" name="'+key+'"'+(state.profile.hiddenWidgets?.includes(key)?'':' checked')+'>'+t(widgetLabels[key])+'</label><div class="actions">'+
    action('Move up','widget-move',key+':-1',index===0?'disabled':'')+
    action('Move down','widget-move',key+':1',index===order.length-1?'disabled':'')+'</div></div>').join('');
  showDialog('Customize dashboard','<form data-form="dashboard">'+rows+'<button class="primary">'+t('Save')+'</button></form>');
}
function moveWidget(value) {
  const [key,offset]=value.split(':');
  const order=widgetOrder();
  const index=order.indexOf(key);
  const next=index+Number(offset);
  if (index<0||next<0||next>=order.length) return;
  [order[index],order[next]]=[order[next],order[index]];
  const hidden=dashboardWidgets.filter(key=>!dialog.querySelector('[name='+key+']').checked);
  if (commit(draft=>{draft.profile.widgetOrder=order;draft.profile.hiddenWidgets=hidden;})) {
    dashboardDialog();
    dialog.querySelector('[data-value="'+value+'"]:not(:disabled)')?.focus();
  }
}
navigate();

function fileImportDialog(kind) {
  const calendar=kind==='events';
  showDialog(calendar?'Import ICS':'Import CSV','<p>'+t(calendar?'Supported calendar files use all-day or floating local times and simple recurrence.':'Use the CSV columns and currency from a UniLife export.')+'</p>'+
    '<form data-form="file-import" data-kind="'+kind+'"><label>'+t('Choose file')+'<input name="file" type="file" accept="'+(calendar?'.ics':'.csv')+'" required></label><button class="primary">'+t('Review import')+'</button></form>');
}

async function importRecords(kind,file) {
  const key=activeKey;
  const snapshot=persistedSnapshot;
  try {
    if(!file||file.size>2*1024*1024) throw new Error('Choose an import file under 2 MB.');
    const text=await file.text();
    if(key!==activeKey||snapshot!==persistedSnapshot||!dialog.open) return;
    const records=kind==='events'?readICS(text):readBudgetCSV(text,state.profile.currency);
    const seen=new Set();
    const identity=item=>JSON.stringify(kind==='events'?[item.title,item.date,item.time||'',item.endTime||'',item.repeat||'']:[item.title,item.date,item.kind,item.category||'',Number(item.amount)]);
    for(const item of state[kind]) seen.add(identity(item));
    const imported=records.filter(item=>{
      const identifier=identity(item);
      if(seen.has(identifier)) return false;
      seen.add(identifier);
      return true;
    });
    if(!imported.length) throw new Error('All records are already in this workspace.');
    if(!confirm(t('Import these records into the current workspace?')+' ('+imported.length+')')) return;
    if(commit(draft=>draft[kind].push(...imported.map(item=>({...item,id:id()}))))) {dialog.close();flash('Import complete.');}
  } catch(error) {flash(localeError(error));}
}

function stopAmbient() {
  const audio=ambientAudio;
  ambientAudio=null;
  void audio?.close().catch(()=>{});
}
function toggleAmbient() {
  if(ambientAudio) {stopAmbient();render();return;}
  if(!window.AudioContext) {flash('Ambient sound is unavailable.');return;}
  const audio=new AudioContext();
  const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
  const data=buffer.getChannelData(0);
  let last=0;
  for(let index=0;index<data.length;index++) {
    last=(last+Math.random()*.04-.02)/1.02;
    data[index]=last*3;
  }
  const source=audio.createBufferSource();
  const gain=audio.createGain();
  source.buffer=buffer;
  source.loop=true;
  gain.gain.value=.10;
  source.connect(gain).connect(audio.destination);
  source.start();
  ambientAudio=audio;
  void audio.resume().catch(()=>{stopAmbient();flash('Ambient sound is unavailable.');});
  render();
}
