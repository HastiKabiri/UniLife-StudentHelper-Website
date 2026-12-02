import test from 'node:test';
import assert from 'node:assert/strict';
import {loadWorkspace,storageKey,parseScale,gpa,occurrences,dateKey,elapsed,budgetTotals,revisionPlan} from '../Codes/model.js';

test('guest startup contains no sample records and migration preserves legacy content once',()=>{
  const keys = new Map();
  const storage = {getItem:key=>keys.get(key)??null,setItem:(key,value)=>keys.set(key,value)};
  assert.deepEqual(loadWorkspace(storage).tasks,[]);
  keys.delete(storageKey);
  keys.set('unilife_tasks',JSON.stringify([{id:11,title:'Lab',date:'2026-12-04',completed:true}]));
  keys.set('unilife_notes',JSON.stringify([{id:12,title:'Class',body:'<img>',date:'2026-12-01'}]));
  keys.set('unilife_habits',JSON.stringify([{id:13,title:'Study',tracking:[1,3]}]));
  const migrated=loadWorkspace(storage);
  assert.equal(migrated.tasks[0].status,'Completed');
  assert.equal(migrated.tasks[0].due,'2026-12-04');
  assert.equal(migrated.notes[0].body,'<img>');
  assert.deepEqual(migrated.habits[0].tracking,[1,3]);
  assert.deepEqual(migrated.habits[0].dates,[]);
  assert.deepEqual(loadWorkspace(storage),migrated);
  assert.ok(keys.has('unilife_notes'));
});
test('corrupt storage is never overwritten by migration',()=>{
  const storage={getItem:key=>key===storageKey ? '{broken' : null,setItem:()=>assert.fail('overwrote data')};
  assert.throws(()=>loadWorkspace(storage),SyntaxError);
});
test('weighted GPA includes zero grades and skips pass/fail, excluded and empty records',()=>{
  const scale=parseScale('0=0\n85=5\n60=3');
  const grades=[{id:'a',score:85,credits:3},{id:'b',score:0,credits:1},{id:'c',score:90,credits:2,mode:'Pass/fail'},{id:'d',score:100,credits:4,mode:'Excluded'},{id:'e',score:'',credits:3}];
  assert.deepEqual(gpa(grades,scale),{credits:4,points:15,value:3.75});
  assert.equal(gpa([],scale).value,null);
  for(const invalid of ['80=4','1000=4\n0=0','0=0\n0=1','0=-3','invalid']) assert.throws(()=>parseScale(invalid));
});
test('retake policies retain the best or most recent attempt',()=>{
  const scale=parseScale('80=4\n60=2\n0=0');
  const attempts=[{id:'1',module:'a',score:83,credits:3,date:'2025-01-01'},{id:'2',module:'a',score:65,credits:3,date:'2026-01-01'}];
  assert.equal(gpa(attempts,scale).value,3);
  assert.equal(gpa(attempts,scale,'Best attempt').value,4);
  assert.equal(gpa(attempts,scale,'Latest attempt').value,2);
});
test('recurrence finds only aligned dates in range and respects repeat end',()=>{
  const event={date:'2025-12-30',repeat:'Weekly',until:'2026-01-14'};
  assert.deepEqual(occurrences(event,'2026-01-01','2026-02-01').map(item=>item.occurrence),['2026-01-06','2026-01-13']);
  assert.deepEqual(occurrences(event,'2026-01-14','2026-01-17'),[]);
});
test('local dates handle timezone boundaries',()=>{
  const now=new Date('2026-12-01T18:00:00Z');
  assert.equal(dateKey(now,'Asia/Kuala_Lumpur'),'2026-12-02');
  assert.equal(dateKey(now,'UTC'),'2026-12-01');
});
test('timer derives elapsed time after reload, respects pause and caps countdown',()=>{
  const timer={mode:'Countdown',elapsed:2000,startedAt:10000,duration:20000};
  assert.equal(elapsed(timer,15000),7000);
  assert.equal(elapsed({...timer,startedAt:null},50000),2000);
  assert.equal(elapsed(timer,50000),20000);
  assert.equal(elapsed({...timer,mode:'Stopwatch'},50000),42000);
});
test('budget math tracks month and integer cents',()=>{
  assert.deepEqual(budgetTotals([{date:'2026-12-01',kind:'Income',amount:'0.30'},{date:'2026-12-08',kind:'Expense',amount:'0.10'},{date:'2026-11-30',kind:'Expense',amount:'1'}],'2026-12'),{income:0.3,expenses:0.1,balance:0.2});
});
test('revision plan avoids dates with no time and ends before examination',()=>{
  const exam={date:'2026-12-06',topics:'Graphs\nTrees'};
  const tasks=[{due:'2026-12-04',status:'Not Started'}];
  assert.deepEqual(revisionPlan(exam,'2026-12-04',15,tasks),[{day:'2026-12-05',topic:'Graphs',minutes:15}]);
});

test('health API is GET-only and returns no personal fields',async()=>{
  const {default:handle}=await import('../api/get-data.js');
  const send=method=>{
    const result={headers:{}};
    const response={
      setHeader:(key,value)=>result.headers[key]=value,
      status:code=>{result.code=code;return response;},
      json:body=>{result.body=body;return result;}
    };
    return handle({method},response);
  };
  assert.deepEqual(send('GET'),{headers:{'Cache-Control':'no-store'},code:200,body:{status:'ok',version:'2.0'}});
  assert.equal(send('POST').code,405);
  assert.equal(send('POST').headers.Allow,'GET');
});

test('fictional demo provides linked records without adding records to a personal workspace',async()=>{
  const {demoWorkspace,newWorkspace}=await import('../Codes/model.js');
  const demo=demoWorkspace('2026-12-02');
  const own=newWorkspace();
  assert.equal(demo.tasks[0].due,'2026-12-02');
  assert.ok(demo.modules.some(item=>item.id===demo.tasks[0].module));
  assert.ok(demo.semesters.some(item=>item.id===demo.modules[0].semester));
  for (const key of ['semesters','modules','assignments','notes','exams','habits','sessions']) {
    const collection=key==='assignments'?'tasks':key;
    assert.ok(demo[collection].length>0);
    assert.deepEqual(own[collection],[]);
  }
});
test('JSON backup round-trips demo records and rejects incompatible or malformed input',async()=>{
  const {demoWorkspace,readBackup}=await import('../Codes/model.js');
  const demo=demoWorkspace('2026-12-02');
  const snapshot={...demo,workspace:'fictional-demo'};
  assert.deepEqual(readBackup(JSON.stringify(snapshot),'fictional-demo'),demo);
  assert.throws(()=>readBackup(JSON.stringify(snapshot),'personal'),/matching/);
  assert.throws(()=>readBackup(JSON.stringify({...demo,notes:[...demo.notes,demo.notes[0]]})));
  assert.throws(()=>readBackup(JSON.stringify({...demo,transactions:[{id:'invalid',title:'Invalid',date:'2026-02-30',kind:'Income',amount:'10'}]})));
  assert.throws(()=>readBackup(JSON.stringify({...demo,profile:{...demo.profile,widgetOrder:['unrecognized']}})));
});
test('daily habit streak tolerates duplicate dates and today not yet checked in',async()=>{
  const {habitStreak}=await import('../Codes/model.js');
  assert.equal(habitStreak(['2026-12-01','2026-11-30','2026-11-30'],'2026-12-02'),2);
  assert.equal(habitStreak(['2026-11-30'],'2026-12-02'),0);
});

test('GPA rejects non-finite scales, non-finite credits and null scores',()=>{
  assert.throws(()=>parseScale('80='+'9'.repeat(400)+'\n0=0'));
  const scale=parseScale('80=4\n0=0');
  const rows=[{id:'a',score:null,credits:2},{id:'b',score:90,credits:Infinity},{id:'c',score:85,credits:3}];
  assert.deepEqual(gpa(rows,scale),{value:4,credits:3,points:12});
});

test('PWA publishes correctly sized PNG icons and uses standalone display',async()=>{
  const {readFile}=await import('node:fs/promises');
  const manifest=JSON.parse(await readFile(new URL('../manifest.webmanifest',import.meta.url),'utf8'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.start_url,'/');
  assert.deepEqual(manifest.icons.map(icon=>icon.sizes),['192x192','512x512']);
  for (const icon of manifest.icons) {
    const png=await readFile(new URL('..'+icon.src,import.meta.url));
    assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
  }
});

test('ICS imports simple recurrence and excludes skipped dates',async()=>{
  const {readICS}=await import('../Codes/model.js');
  const source='BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20261201T090000\r\nDTEND:20261201T100000\r\nSUMMARY:Algorithms\\, lecture\r\nRRULE:FREQ=WEEKLY;COUNT=3\r\nEXDATE;VALUE=DATE:20261208\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const [event]=readICS(source);
  assert.equal(event.title,'Algorithms, lecture');
  assert.equal(event.until,'2026-12-15');
  assert.deepEqual(occurrences(event,'2026-12-01','2026-12-31').map(item=>item.occurrence),['2026-12-01','2026-12-15']);
  assert.throws(()=>readICS(source.replace('DTSTART:','DTSTART;TZID=UTC:')),/unsupported/);
});
test('monthly expenses clamp shorter months and honor the recurrence end month',async()=>{
  const {transactionsForMonth}=await import('../Codes/model.js');
  const charge={date:'2026-01-31',kind:'Expense',amount:'12.50',repeat:'Monthly',repeatUntil:'2026-03-31'};
  assert.equal(transactionsForMonth([charge],'2026-02')[0].date,'2026-02-28');
  assert.equal(budgetTotals([charge],'2026-02').expenses,12.5);
  assert.equal(transactionsForMonth([charge],'2026-03').length,1);
  assert.equal(transactionsForMonth([{...charge,repeatUntil:'2026-03-01'}],'2026-03').length,0);
  assert.equal(transactionsForMonth([charge],'2026-04').length,0);
});
test('transaction CSV supports quoted descriptions and rejects a currency mismatch',async()=>{
  const {readBudgetCSV}=await import('../Codes/model.js');
  const rows='Description,Date,Type,Category,Amount,Currency\r\n"Books, ""used""",2026-12-01,Expense,University materials,12.50,MYR\r\n';
  assert.deepEqual(readBudgetCSV(rows,'MYR'),[{title:'Books, "used"',date:'2026-12-01',kind:'Expense',category:'University materials',amount:'12.50'}]);
  assert.throws(()=>readBudgetCSV(rows,'EUR'),/currency mismatch/);
});
test('letter grades and weighted assessments count the module credits once per attempt',()=>{
  const scale=parseScale('80=4=A\n60=3=B\n0=0=F');
  const grades=[{id:'1',module:'m',credits:3,weight:40,letter:'B'},{id:'2',module:'m',credits:3,weight:60,score:94}];
  assert.deepEqual(gpa(grades,scale),{value:4,points:12,credits:3});
  assert.equal(gpa([{id:'1',letter:'A',credits:3}],scale).value,4);
  assert.throws(()=>parseScale('80=4=A\n0=0=A'),/unique/);
});

test('Persian catalog covers static application messages, controls, and field labels',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {persian}=await import('../Codes/locale.js');
  const pattern=/(?:\b(?:heading|panel|empty|action|create|showDialog|t|Error|flash)\('([^'\n]+)'|\b(?:field|required)\('[^']+','([^'\n]+)')/g;
  const missing=new Set();
  for(const name of ['script.js','model.js']) {
    const source=await readFile(new URL('../Codes/'+name,import.meta.url),'utf8');
    for(const match of source.matchAll(pattern)) {
      const key=match[1]||match[2];
      if(/[A-Za-z]/.test(key)&&!Object.hasOwn(persian,key)) missing.add(key);
    }
  }
  assert.deepEqual([...missing],[]);
});
