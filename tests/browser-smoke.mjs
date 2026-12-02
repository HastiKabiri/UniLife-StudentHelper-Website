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
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=path==='/'?'/unilife.html':path;
  if(!Object.hasOwn(formats,extname(file)) || !/^\/(?:Codes\/)?[\w.-]+$/.test(file)) {res.writeHead(404);res.end();return;}
  try {
    const body=await readFile(new URL('../dist'+file,import.meta.url));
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
    const {resolve,reject}=pending.get(data.id);
    pending.delete(data.id);
    if(data.error) reject(new Error(data.error.message));
    else resolve(data.result);
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++counter;
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({id,method,params}));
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
  await navigate('exams','Exam planner');
  await click('main [data-action=plan]');
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('dialog [name=plan]').value"),/Confidence intervals/);
  await click('dialog button.primary');
  assert.match(await evaluate("document.querySelector('main').innerText"),/Confidence intervals/);
  await navigate('grades','Grade tracker');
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
  await click('#menu');
  assert.equal(await evaluate("document.querySelector('#menu').getAttribute('aria-expanded')"),'true');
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
  const eligibility=await send('Page.getInstallabilityErrors');
  assert.deepEqual(eligibility.installabilityErrors,[]);
  console.log('Chrome reported no app installability errors. Standalone installation UI was not exercised.');
  await send('Network.enable');
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send('Page.reload');
  await retry(async()=>assert.match(await evaluate("document.querySelector('.calendar')?.innerText ?? ''"),/Algorithms lecture/));
  assert.deepEqual(errors,[]);
  console.log('Browser smoke passed: immediate entry, isolated demo/reset, dashboard controls, keyboard shortcuts, RTL, JSON export and import, academic CRUD creation, note safety and persistence, recurrence, habits, timer refresh, XP, theme persistence, budget, notifications, mobile navigation and offline reload.');
} finally {
  clearTimeout(deadline);
  socket?.close();
  chrome.kill();
  server.close();
}
