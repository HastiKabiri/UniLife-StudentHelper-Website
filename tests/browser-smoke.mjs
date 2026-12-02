import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,mkdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {createServer} from 'node:http';

const deadline=setTimeout(()=>{console.error('Browser smoke timed out');process.exit(1);},90000);
const chromePath=process.env.UNILIFE_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'unilife-browser-'));
const formats={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
const responseHeaders=Object.fromEntries(config.headers[0].headers.map(({key,value})=>[key,value]));
let release=1;
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=path==='/'?'/unilife.html':path;
  if(!Object.hasOwn(formats,extname(file)) || !/^\/(?:Codes\/)?[\w.-]+$/.test(file)) {res.writeHead(404);res.end();return;}
  try {
    let body=await readFile(new URL('../dist'+file,import.meta.url));
    if(release===2&&file==='/sw.js') body=Buffer.from(body.toString().replace(/unilife-shell-([a-f0-9]{16})/,'unilife-shell-$1-test-release'));
    if(release===2&&file==='/unilife.html') body=Buffer.from(body.toString().replace('</head>','<meta name="unilife-test-release-2" content="true"></head>'));
    res.writeHead(200,{...responseHeaders,'Content-Type':formats[extname(file)]});
    res.end(body);
  } catch {res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const chrome=spawn(chromePath,['--headless=new','--no-first-run','--disable-gpu','--in-process-gpu','--disable-software-rasterizer','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let socket;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function retry(fn) {
  let last;
  for(let i=0;i<45;i++) {
    try {return await fn();} catch(error) {last=error;await pause(150);}
  }
  throw last;
}
try {
  const page=await retry(async()=>{
    const port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0].trim();
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1000)})).json();
    const target=tabs.find(item=>item.type==='page');
    assert.ok(target);
    return target;
  });
  console.log('Chrome debugging endpoint is reachable.');
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{
    socket.addEventListener('open',resolve,{once:true});
    socket.addEventListener('error',reject,{once:true});
  });
  console.log('Chrome debugger connected.');
  let counter=0;
  const pending=new Map();
  const errors=[];
  socket.addEventListener('message',event=>{
    const data=JSON.parse(event.data);
    if(data.method==='Runtime.exceptionThrown') errors.push(data.params.exceptionDetails);
    if(!pending.has(data.id)) return;
    const {resolve,reject,timer}=pending.get(data.id);
    clearTimeout(timer);
    pending.delete(data.id);
    if(data.error) reject(new Error(data.error.message));
    else resolve(data.result);
  });
  const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
    const id=++counter;
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error(method+' timed out'));},8000);
    timer.unref();
    pending.set(id,{resolve,reject,timer});
    socket.send(JSON.stringify({id,method,params,sessionId}));
  });
  const evaluate=async expression=>{
    const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  console.log('Browser protocol ready.');
  await retry(async()=>assert.ok((await fetch(origin+'/unilife.html',{signal:AbortSignal.timeout(1000)})).ok));
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:origin+'/'});
  await retry(async()=>assert.equal(await evaluate("Boolean(document.querySelector('h1'))"),true));
  assert.equal(await evaluate("document.querySelector('dialog')?.open"),false);
  assert.match(await evaluate("document.querySelector('h1').textContent"),/^Good /);
  await mkdir('docs/screenshots',{recursive:true});
  const capture=async name=>{
    const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile('docs/screenshots/'+name+'.png',Buffer.from(image.data,'base64'));
  };
  await capture('desktop-home');
  const click=selector=>evaluate('document.querySelector('+JSON.stringify(selector)+').click()');
  const set=(selector,value)=>evaluate('document.querySelector('+JSON.stringify(selector)+').value='+JSON.stringify(value));
  async function navigate(route, title) {
    await evaluate('location.hash='+JSON.stringify(route));
    await retry(async()=>assert.equal(await evaluate("document.querySelector('h1')?.textContent"),title));
  }
  async function create(kind,values) {
    await click('[data-create='+kind+']');
    for(const [key,value] of Object.entries(values)) await set('dialog [name='+key+']',value);
    await evaluate("for (const select of document.querySelectorAll('dialog select[required]')) if (!select.value && select.options.length > 1) select.selectedIndex = 1");
    await click('dialog button.primary');
    assert.equal(await evaluate("document.querySelector('dialog').open"),false);
  }
  const change=async(selector,value)=>{
    await set(selector,value);
    await evaluate('document.querySelector('+JSON.stringify(selector)+').dispatchEvent(new Event("change",{bubbles:true}))');
  };
  const fillFile=async(name,text)=>{
    await evaluate(`(() => {
      const files=new DataTransfer();
      files.items.add(new File([${JSON.stringify(text)}],${JSON.stringify(name)}));
      document.querySelector('dialog input[type=file]').files=files.files;
      window.confirm=()=>true;
    })()`);
    await click('dialog button.primary');
    await retry(async()=>assert.equal(await evaluate("document.querySelector('dialog').open"),false));
  };
  const personalBefore=await evaluate('localStorage.unilife_workspace_v2');
  await click('[data-action=open-demo]');
  assert.match(await evaluate("document.querySelector('main').textContent"),/Fictional demo workspace/);
  assert.match(await evaluate("document.querySelector('main').textContent"),/Graph traversal lab/);
  await capture('desktop-demo');
  await click('main [data-action=subtasks]');
  await click('dialog [name=item1]');
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('main').innerText"),/2 \/ 3 Subtasks/);
  for (const [route,title] of [['calendar','Calendar'],['assignments','Assignments'],['notes','Notes'],['analytics','Analytics']]) {
    await navigate(route,title);
    if(route==='notes') await click('main [data-action=read-note]');
    await evaluate("document.querySelector('#status').textContent=''");
    await capture('desktop-'+route);
    if(route==='notes') await click('dialog [data-action=close]');
  }
  assert.equal(await evaluate("document.querySelectorAll('.chart-row progress').length>=8"),true);
  await navigate('academic','Academic workspace');
  assert.equal(await evaluate("document.querySelectorAll('.module-card').length"),3);
  await change('#module-view','Table');
  assert.equal(await evaluate("document.querySelectorAll('table tbody tr').length"),3);
  await change('#module-view','List');
  assert.equal(await evaluate("document.querySelectorAll('main [data-action=module]').length"),3);
  await change('#module-view','Gallery');
  await capture('desktop-academic');
  await navigate('assignments','Assignments');
  await click('[data-action=task-bulk]');
  await click('dialog [name="task:demo-lab"]');
  await click('dialog [name="task:demo-critique"]');
  await set('dialog [name=operation]','Under Review');
  await click('dialog button.primary');
  assert.equal(await evaluate("JSON.parse(localStorage.unilife_demo_v2).tasks.filter(item=>item.status==='Under Review').length"),2);
  await change('#task-module','demo-design');
  await change('#task-priority','3');
  assert.match(await evaluate("document.querySelector('#task-results').innerText"),/Prototype critique/);
  assert.doesNotMatch(await evaluate("document.querySelector('#task-results').innerText"),/Graph traversal/);
  await change('#task-module','');
  await change('#task-priority','');
  await change('#task-sort','Priority');
  await click('[data-action=task-bulk]');
  await click('dialog [name="task:demo-worksheet"]');
  await set('dialog [name=operation]','Delete selected');
  await evaluate('window.confirm=()=>false');
  await click('dialog button.primary');
  assert.equal(await evaluate("document.querySelector('dialog').open"),true);
  await evaluate('window.confirm=()=>true');
  await click('dialog button.primary');
  assert.equal(await evaluate("JSON.parse(localStorage.unilife_demo_v2).tasks.some(item=>item.id==='demo-worksheet')"),false);

  await navigate('calendar','Calendar');
  await click('main [data-action=occurrence]');
  const original=await evaluate("document.querySelector('dialog [name=date]').value");
  const moved=new Date(Date.parse(original)+86400000).toISOString().slice(0,10);
  await set('dialog [name=date]',moved);
  await click('dialog button.primary');
  assert.ok(await evaluate("JSON.parse(localStorage.unilife_demo_v2).events.some(item=>item.exclusions)"));
  assert.ok(await evaluate("JSON.parse(localStorage.unilife_demo_v2).events.some(item=>!item.repeat&&item.title==='Data Structures lecture')"));
  await click('[data-action=calendar-import]');
  await fillFile('calendar.ics','BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:'+moved.replaceAll('-','')+'\r\nSUMMARY:Imported event\r\nEND:VEVENT\r\nEND:VCALENDAR');
  assert.match(await evaluate("document.querySelector('.calendar').innerText"),/Imported event/);
  await navigate('notes','Notes');
  const noteSource='| One | Two |\n| --- | --- |\n| Alpha | $x^2$ |';
  await click('main [data-create=notes]');
  await set('dialog [name=title]','Recovered draft');
  await set('dialog [name=body]',noteSource);
  await evaluate("document.querySelector('dialog [name=body]').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await evaluate("Boolean(document.querySelector('#live-note-preview table math msup'))"),true);
  await capture('desktop-note-editor');
  await click('dialog [data-action=close]');
  await click('main [data-create=notes]');
  assert.equal(await evaluate("document.querySelector('dialog [name=title]').value"),'Recovered draft');
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('main').innerText"),/Recovered draft/);
  await navigate('budget','Student budget');
  await click('[data-action=budget-import]');
  await fillFile('budget.csv','Description,Date,Type,Category,Amount,Currency\r\nImported groceries,'+original+',Expense,Groceries,9.50,MYR');
  assert.ok(await evaluate("JSON.parse(localStorage.unilife_demo_v2).transactions.some(item=>item.title==='Imported groceries')"));
  await create('transactions',{title:'Recurring bus pass',date:'2024-01-31',amount:'20',repeat:'Monthly'});
  await change('#budget-month','2024-02');
  assert.match(await evaluate("document.querySelector('main').innerText"),/2024-02-29/);
  await change('#budget-month',original.slice(0,7));
  await navigate('habits','Habit tracker');
  await change('#habit-days','90');
  assert.ok(await evaluate("Array.from(document.querySelectorAll('.habit-days')).every(item=>item.children.length===90)"));
  await navigate('achievements','Achievements');
  assert.match(await evaluate("document.querySelector('main').innerText"),/Unlocked/);
  assert.match(await evaluate("document.querySelector('main').innerText"),/Reward history/);
  await navigate('focus','Focus room');
  await click('[data-action=ambient]');
  assert.equal(await evaluate("document.querySelector('[data-action=ambient]').textContent"),'Stop ambient sound');
  await click('[data-action=ambient]');
  await click('[data-form=timer] button.primary');
  const demoSnapshot=await evaluate('localStorage.unilife_demo_v2');
  await evaluate("(() => {const state=JSON.parse(localStorage.unilife_demo_v2);state.timer.startedAt=Date.now()-state.timer.duration;localStorage.unilife_demo_v2=JSON.stringify(state);})()");
  await send('Page.reload');
  await retry(async()=>assert.equal(await evaluate("JSON.parse(localStorage.unilife_demo_v2).timer?.phase"),'break'));
  assert.match(await evaluate("document.querySelector('main').innerText"),/End break/);
  const sessionCount=await evaluate("JSON.parse(localStorage.unilife_demo_v2).sessions.length");
  assert.equal(sessionCount,JSON.parse(demoSnapshot).sessions.length+1);
  await click('[data-action=finish-timer]');
  assert.equal(await evaluate("JSON.parse(localStorage.unilife_demo_v2).sessions.length"),sessionCount);

  await navigate('exams','Exam planner');
  await click('main [data-action=plan]');
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('dialog [name=plan]').value"),/Confidence intervals/);
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('main').innerText"),/Confidence intervals/);
  await navigate('calendar','Calendar');
  assert.match(await evaluate("document.querySelector('.calendar').innerText"),/Confidence intervals/);
  await navigate('settings','Settings');
  await set('[name=scale]','80=4=A\n60=3=B\n0=0=F');
  await click('[data-form=settings] button.primary');
  await navigate('grades','Grade tracker');
  await create('grades',{title:'Weighted assessment 1',module:'demo-algorithms',letter:'A',credits:'4',weight:'30',retake:'Second attempt'});
  await create('grades',{title:'Weighted assessment 2',module:'demo-algorithms',score:'65',credits:'4',weight:'70',retake:'Second attempt'});
  assert.match(await evaluate("document.querySelector('main').innerText"),/Grade distribution/);
  await set('[name=target]','3.5');
  await set('[name=credits]','10');
  await click('[data-form=target] button');
  assert.match(await evaluate("document.querySelector('#target-output').textContent"),/Estimated required future GPA/);
  await navigate('budget','Student budget');
  await create('transactions',{title:'Large one-time purchase',amount:'1000'});
  await click('[data-action=notifications]');
  assert.match(await evaluate("document.querySelector('dialog').innerText"),/Budget exceeded/);
  await click('dialog [data-action=close]');
  await navigate('habits','Habit tracker');
  await create('habits',{title:'Sample daily habit',frequency:'Daily'});
  await click('[data-action=notifications]');
  assert.match(await evaluate("document.querySelector('dialog').innerText"),/Habit check-in due/);
  await click('dialog [data-action=close]');

  await evaluate("location.hash='home'");
  await retry(async()=>assert.match(await evaluate("document.querySelector('h1').textContent"),/^Good /));
  await create('tasks',{title:'Edited only in demo'});
  const editedDemo=await evaluate('localStorage.unilife_demo_v2');
  await evaluate('window.confirm=()=>false');
  await click('[data-action=reset-demo]');
  assert.equal(await evaluate('localStorage.unilife_demo_v2'),editedDemo);
  await evaluate('window.confirm=()=>true');
  await click('[data-action=reset-demo]');
  assert.doesNotMatch(await evaluate('localStorage.unilife_demo_v2'),/Edited only in demo/);
  await click('[data-action=open-personal]');
  assert.equal(await evaluate('localStorage.unilife_workspace_v2'),personalBefore);
  await click('[data-action=dashboard]');
  await evaluate("document.querySelector('dialog [name=schedule]').checked=false");
  await click('dialog [data-value="notes:-1"]');
  assert.equal(await evaluate("document.querySelector('dialog [name=schedule]').checked"),false);
  await click('dialog button.primary');
  assert.doesNotMatch(await evaluate("document.querySelector('.dashboard-grid').textContent"),/Today’s schedule/);
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}))");
  assert.equal(await evaluate("document.querySelector('#dialog-title').textContent"),'Search UniLife');
  await click('dialog [data-action=close]');
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'U',ctrlKey:true,shiftKey:true,bubbles:true}))");
  assert.equal(await evaluate("document.querySelector('#dialog-title').textContent"),'New assignment or task');
  await click('dialog [data-action=close]');
  await navigate('settings','Settings');
  await set('[name=language]','fa');
  await click('[data-form=settings] button.primary');
  assert.equal(await evaluate('document.documentElement.dir'),'rtl');
  assert.equal(await evaluate("document.querySelector('h1').textContent"),'تنظیمات');
  await evaluate("document.querySelector('.top-actions [data-create=tasks]').focus()");
  await click('.top-actions [data-create=tasks]');
  await retry(async()=>assert.equal(await evaluate("document.querySelector('dialog').open"),true));
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('dialog [role=status]').textContent"),/ضروری/);
  assert.equal(await evaluate("document.activeElement.name"),'title');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await retry(async()=>assert.equal(await evaluate("document.querySelector('dialog').open"),false));
  await retry(async()=>assert.equal(await evaluate("document.activeElement.dataset.create"),'tasks'));
  await send('Page.reload');
  await retry(async()=>assert.equal(await evaluate('document.documentElement.lang'),'fa'));
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
  await capture('mobile-persian');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await set('[name=language]','en');
  await click('[data-form=settings] button.primary');
  const downloadPath=join(profile,'downloads');
  await mkdir(downloadPath,{recursive:true});
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath});
  await click('[data-action=export]');
  const backup=await retry(async()=>JSON.parse(await readFile(join(downloadPath,'unilife-workspace.json'),'utf8')));
  assert.equal(backup.workspace,'personal');
  assert.deepEqual(backup.profile.hiddenWidgets,['schedule']);
  await click('[data-action=import]');
  await evaluate("(() => { const payload=JSON.parse(localStorage.unilife_workspace_v2); payload.profile.name='Imported'; const files=new DataTransfer(); files.items.add(new File([JSON.stringify(payload)],'backup.json',{type:'application/json'})); document.querySelector('[name=backup]').files=files.files; window.confirm=()=>true; })()");
  await click('dialog button.primary');
  await retry(async()=>assert.equal(await evaluate('JSON.parse(localStorage.unilife_workspace_v2).profile.name'),'Imported'));
  await navigate('academic','Academic workspace');
  await create('years',{title:'Synthetic academic year'});
  await create('semesters',{title:'Term 1'});
  await create('modules',{title:'Algorithms',code:'CS201'});
  await create('modules',{title:'Temporary module',code:'TEMP'});
  const temporary=await evaluate("JSON.parse(localStorage.unilife_workspace_v2).modules.find(item=>item.code==='TEMP').id");
  await click('[data-value="modules:'+temporary+'"]');
  await set('dialog [name=title]','Edited module');
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('main').innerText"),/Edited module/);
  await click('[data-value="modules:'+temporary+'"]');
  await evaluate('window.confirm=()=>true');
  await click('dialog [data-action=delete]');
  assert.doesNotMatch(await evaluate("document.querySelector('main').innerText"),/Edited module/);

  await click('[data-action=module]');
  assert.equal(await evaluate("document.querySelector('h1').textContent"),'Algorithms');
  await create('notes',{title:'Lecture notes',body:'<img src=x onerror=alert(1)> Graphs and trees'});
  await click('[data-action=read-note]');
  assert.equal(await evaluate("document.querySelector('dialog .note-preview p').textContent"),'<img src=x onerror=alert(1)> Graphs and trees');
  assert.equal(await evaluate("document.querySelector('dialog img')===null"),true);
  await click('[data-action=close]');
  await create('tasks',{title:'Graph assignment',due:'2099-03-01',repeat:'Weekly'});
  await navigate('assignments','Assignments');
  await click('main [data-action=toggle-task]');
  assert.equal(await evaluate("JSON.parse(localStorage.unilife_workspace_v2).tasks.length"),2);
  await navigate('habits','Habit tracker');
  await create('habits',{title:'Read'});
  await click('[data-action=habit-day]');
  assert.equal(await evaluate("document.querySelector('[data-action=habit-day]').getAttribute('aria-pressed')"),'true');
  await navigate('focus','Focus room');
  await set('[name=mode]','Stopwatch');
  await click('[data-form=timer] button.primary');
  await pause(1250);
  await send('Page.reload');
  await retry(async()=>assert.match(await evaluate("document.querySelector('#timer-face')?.textContent"),/^00:0[1-9]$/));
  await click('[data-action=finish-timer]');
  assert.equal(await evaluate("JSON.parse(localStorage.unilife_workspace_v2).sessions.length"),1);
  await navigate('achievements','Achievements');
  assert.match(await evaluate("document.querySelector('main').innerText"),/40 XP/);
  await navigate('settings','Settings');
  for (const theme of ['apple','midnight','matcha','sakura','cyber','lavender']) {
    await set('[name=theme]',theme);
    await click('[data-form=settings] button.primary');
    assert.equal(await evaluate('document.documentElement.dataset.theme'),theme);
    assert.equal(await evaluate(`(() => {
      const css=getComputedStyle(document.documentElement);
      const luminance=color=>{
        const hex=color.trim().slice(1);
        const components=(hex.length===3?[...hex].map(key=>key+key):hex.match(/../g)).map(hex=>parseInt(hex,16)/255);
        return components.map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
      };
      return [['--ink','--panel'],['--muted','--panel'],['--on','--accent'],['--hero-ink','--hero']].every(([a,b])=>{
        const values=[a,b].map(key=>luminance(css.getPropertyValue(key))).sort((a,b)=>a-b);
        return (values[1]+.05)/(values[0]+.05)>=4.5;
      });
    })()`),true,'color contrast for '+theme);
  }
  await set('[name=theme]','midnight');
  await click('[data-form=settings] button.primary');
  await send('Page.reload');
  await retry(async()=>assert.equal(await evaluate('document.documentElement.dataset.theme'),'midnight'));
  await set('[name=theme]','matcha');
  await click('[data-form=settings] button.primary');
  await navigate('budget','Student budget');
  await create('transactions',{title:'Lunch',amount:'12.50'});
  assert.match(await evaluate("document.querySelector('main').innerText"),/12\.50/);
  await navigate('notes','Notes');
  assert.match(await evaluate("document.querySelector('main').innerText"),/Lecture notes/);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate("location.hash='home'");
  await retry(async()=>assert.match(await evaluate("document.querySelector('h1').textContent"),/^Good /));
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const menuPoint=await evaluate("(() => {const bounds=document.querySelector('#menu').getBoundingClientRect();return {x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2};})()");
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[menuPoint]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await retry(async()=>assert.equal(await evaluate("document.querySelector('#menu').getAttribute('aria-expanded')"),'true'));
  await click('#navigation a[href="#calendar"]');
  await retry(async()=>assert.equal(await evaluate("document.querySelector('h1').textContent"),'Calendar'));
  assert.equal(await evaluate("document.querySelector('#menu').getAttribute('aria-expanded')"),'false');
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
  await create('events',{title:'Disposable event',time:'07:00'});
  await click('.calendar [data-action=edit]');
  await set('dialog [name=title]','Renamed event');
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('.calendar').innerText"),/Renamed event/);
  await click('.calendar [data-action=edit]');
  await evaluate('window.confirm=()=>false');
  await click('dialog [data-action=delete]');
  assert.equal(await evaluate("document.querySelector('dialog').open"),true);
  await evaluate('window.confirm=()=>true');
  await click('dialog [data-action=delete]');
  assert.doesNotMatch(await evaluate("document.querySelector('.calendar').innerText"),/Renamed event/);
  await create('events',{title:'Algorithms lecture',time:'09:00',endTime:'10:00',repeat:'Weekly'});
  assert.match(await evaluate("document.querySelector('.calendar').innerText"),/Algorithms lecture/);
  await click('[data-action=notifications]');
  await click('[data-action=read-notification]');
  assert.match(await evaluate("document.querySelector('dialog').innerText"),/· Read/);
  await click('[data-action=dismiss-notification]');
  assert.equal(await evaluate("JSON.parse(localStorage.unilife_workspace_v2).dismissed.length"),1);
  while (await evaluate("Boolean(document.querySelector('[data-action=dismiss-notification]'))")) await click('[data-action=dismiss-notification]');
  assert.match(await evaluate("document.querySelector('dialog').innerText"),/no active reminders/);
  await click('[data-action=close]');
  await evaluate("document.querySelector('#status').textContent=''");
  await capture('mobile-calendar');
  await retry(async()=>assert.equal(await evaluate("Boolean(navigator.serviceWorker.controller)"),true));
  await evaluate("location.hash='home'");
  await retry(async()=>assert.match(await evaluate("document.querySelector('h1').textContent"),/^Good /));
  await click('[data-action=open-demo]');
  const routes=['home','calendar','academic','assignments','grades','exams','notes','focus','habits','analytics','budget','achievements','planner','profile','settings','help'];
  for (const language of ['en','fa']) {
    await navigate('settings','Settings');
    await set('[name=language]',language);
    await click('[data-form=settings] button.primary');
    for (const route of routes) {
      await evaluate('location.hash='+JSON.stringify(route));
      await retry(async()=>assert.equal(await evaluate("document.querySelector('#navigation [aria-current=page]').hash"),'#'+route));
      const unnamed=await evaluate(`[...document.querySelectorAll('main button, main a, main input, main select, main textarea')]
        .filter(element=>element.getClientRects().length&&!element.getAttribute('aria-label')&&!element.getAttribute('aria-labelledby')&&
          !element.labels?.length&&!element.textContent.trim())
        .map(element=>element.tagName+':'+(element.id||element.name||element.dataset.action||''))`);
      assert.deepEqual(unnamed,[],language+' '+route+' has unnamed visible controls');
      for (const width of [320,375,390,768,1024,1440,1920]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<521});
        const result=await evaluate(`(async()=>{
          await new Promise(resolve=>requestAnimationFrame(resolve));
          const heading=document.querySelector('h1');
          return {width:innerWidth,scroll:document.documentElement.scrollWidth,dir:document.documentElement.dir,heading:heading?.textContent};
        })()`);
        assert.equal(result.width,width);
        assert.ok(result.scroll<=result.width,language+' '+width+' '+route+' overflow '+result.scroll);
        assert.equal(result.dir,language==='fa'?'rtl':'ltr');
        assert.ok(result.heading,language+' '+width+' '+route+' missing heading');
      }
    }
  }
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate("location.hash='home'");
  await retry(async()=>assert.equal(await evaluate("document.querySelector('#navigation [aria-current=page]').hash"),'#home'));
  await capture('mobile-persian');
  await click('[data-action=open-personal]');
  await send('Page.navigate',{url:origin+'/?check=offline#calendar'});
  await retry(async()=>assert.equal(await evaluate("document.querySelector('h1')?.textContent"),'Calendar'));
  const manifest=await send('Page.getAppManifest');
  assert.equal(JSON.parse(manifest.data).display,'standalone');
  await send('Accessibility.enable');
  const accessible=await send('Accessibility.getFullAXTree');
  for(const name of ['Menu','Search','Reminders','New task']) {
    assert.ok(accessible.nodes.some(node=>node.role?.value==='button'&&node.name?.value===name),'missing accessible button '+name);
  }
  const eligibility=await send('Page.getInstallabilityErrors');
  assert.deepEqual(eligibility.installabilityErrors,[]);
  console.log('Chrome reported no app installability errors.');
  const protocol=await (await fetch(new URL('/json/protocol',page.webSocketDebuggerUrl.replace(/^ws:/,'http:')))).json();
  const pwa=protocol.domains.find(item=>item.domain==='PWA');
  console.log('Chrome PWA automation commands: '+(pwa?.commands.map(command=>command.name).join(', ')||'unavailable'));
  if(pwa?.commands.some(command=>command.name==='install')) {
    const version=await (await fetch(new URL('/json/version',page.webSocketDebuggerUrl.replace(/^ws:/,'http:')))).json();
    const browserSocket=new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{browserSocket.addEventListener('open',resolve,{once:true});browserSocket.addEventListener('error',reject,{once:true});});
    let browserRequest=0;
    function browserSend(method,params) {
      return new Promise((resolve,reject)=>{
        const id=++browserRequest;
        const timer=setTimeout(()=>{browserSocket.removeEventListener('message',receive);reject(new Error(method+' timed out'));},5000);
        function receive(message) {
          const result=JSON.parse(message.data);
          if(result.id!==id) return;
          clearTimeout(timer);
          browserSocket.removeEventListener('message',receive);
          if(result.error) reject(new Error(result.error.message));
          else resolve(result.result);
        }
        browserSocket.addEventListener('message',receive);
        browserSocket.send(JSON.stringify({id,method,params}));
      });
    }
    const manifestId=origin+'/';
    let installed=false;
    try {
      await browserSend('PWA.install',{manifestId,installUrlOrBundleUrl:origin+'/'});
      installed=true;
      const launch=await browserSend('PWA.launch',{manifestId});
      assert.ok(launch.targetId);
      const {sessionId}=await send('Target.attachToTarget',{targetId:launch.targetId,flatten:true});
      await retry(async()=>{
        const response=await send('Runtime.evaluate',{expression:"matchMedia('(display-mode: standalone)').matches",returnByValue:true},sessionId);
        assert.equal(response.result.value,true);
      });
      console.log('Chrome installed the PWA and verified its launched target in standalone display mode.');
    } catch(error) {
      console.log('Chrome standalone automation unavailable: '+error.message);
    } finally {
      if(installed) await browserSend('PWA.uninstall',{manifestId});
      browserSocket.close();
    }
  }
  await send('Network.enable');
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send('Page.reload');
  await retry(async()=>assert.match(await evaluate("document.querySelector('.calendar')?.innerText ?? ''"),/Algorithms lecture/));
  assert.deepEqual(errors,[]);
  await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  release=2;
  await evaluate('(async()=>{await (await navigator.serviceWorker.ready).update();return true})()');
  await retry(async()=>assert.equal(await evaluate('(async()=>Boolean((await navigator.serviceWorker.ready).waiting))()'),true));
  await send('Page.navigate',{url:'about:blank'});
  await pause(750);
  await send('Page.navigate',{url:origin+'/?check=release#notes'});
  await retry(async()=>assert.equal(await evaluate("Boolean(document.querySelector('meta[name=unilife-test-release-2]'))"),true));
  const closed=new Promise(resolve=>chrome.once('exit',resolve));
  void send('Browser.close').catch(()=>{});
  await closed;
  const restarted=spawn(chromePath,['--headless=new','--disable-gpu','--in-process-gpu','--disable-software-rasterizer','--user-data-dir='+profile,'--dump-dom','--virtual-time-budget=1800',origin+'/?restart=1#notes'],{stdio:['ignore','pipe','ignore']});
  let html='';
  restarted.stdout.setEncoding('utf8').on('data',chunk=>html+=chunk);
  await new Promise((resolve,reject)=>{restarted.once('error',reject);restarted.once('exit',code=>code===0?resolve():reject(new Error('Restarted Chrome exit '+code)));});
  assert.match(html,/Lecture notes/);
  assert.ok(html.includes('unilife-test-release-2'),'restarted profile served release 2');
  console.log('Actual Chrome process restart preserved records and activated the updated app shell.');
  console.log('Browser smoke passed: immediate entry, isolated demo/reset, dashboard controls, keyboard shortcuts, RTL, JSON export and import, academic CRUD creation, note safety and persistence, recurrence, habits, timer refresh, XP, theme persistence, budget, notifications, mobile navigation and offline reload.');
} finally {
  clearTimeout(deadline);
  socket?.close();
  chrome.kill();
  server.close();
}
