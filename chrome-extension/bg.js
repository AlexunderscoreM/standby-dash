// Listens for the dashboard's refresh button (ntfy topic "<topic>-run") and answers right away. Every 10 minutes: checks anyway.
// Reads the same usage numbers Claude's own settings page shows, with your normal Chrome login. Only percentages and reset times
// are sent, to ntfy "<topic>-usage". If Claude wants a person (login or bot check), it stops and the popup asks you to open Claude.
const EVERY=10*6e4,REPOST=30*6e4,get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
// runs either here or inside an open claude.ai tab, so it must not use anything outside itself
async function read(){const j=async p=>{const r=await fetch('https://claude.ai/api/organizations'+p,{credentials:'include',headers:{Accept:'application/json'}});if(!r.ok)return{status:r.status};try{return{data:await r.json()}}catch{return{status:'page'}}};
 const o=await j('');if(!o.data)return{status:o.status};
 for(const x of o.data){const u=await j('/'+encodeURIComponent(x.uuid)+'/usage');if(u.data&&(u.data.five_hour||u.data.seven_day))return{h5:u.data.five_hour,week:u.data.seven_day}}
 return{status:'none'}}
const when=iso=>{if(!iso)return null;const d=new Date(iso),m=Math.round((d-Date.now())/6e4);return m<=0?'now':m<1440?`in ${Math.floor(m/60)} hr ${m%60} min`:d.toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'})};
const conv=x=>x&&x.utilization!=null?{left:Math.round(100-x.utilization),reset:when(x.resets_at)}:null;
const fail=async m=>{await set({err:m,tried:Date.now()});chrome.action.setBadgeBackgroundColor({color:'#c0392b'});chrome.action.setBadgeText({text:'!'})};
let job;const check=force=>job=job||run(force).catch(e=>fail(e instanceof TypeError?'No internet connection, or the site did not answer. Trying again soon.':e.message)).finally(()=>job=0);
async function run(force){const s=await get(['topic','sent','sentAt']);if(!s.topic)return;await set({tried:Date.now()});
 let r=await read();
 if(r.status)for(const t of await chrome.tabs.query({url:'https://claude.ai/*'})){ // ask from a Claude tab you already have open
  const[a]=await chrome.scripting.executeScript({target:{tabId:t.id},func:read}).catch(()=>[]);if(a&&a.result&&!a.result.status){r=a.result;break}}
 if(r.status)return fail(r.status=='none'?'Claude did not return any usage numbers for this account.':'Claude wants to see you first. Click Open Claude, log in or finish its check, then click Check now.');
 const h5=conv(r.h5),week=conv(r.week),key=JSON.stringify([h5&&h5.left,week&&week.left]);
 if(force||key!=s.sent||Date.now()-(s.sentAt||0)>=REPOST){
  const p=await fetch('https://ntfy.sh/'+encodeURIComponent(s.topic+'-usage'),{method:'POST',body:JSON.stringify({t:Date.now(),sites:{claude:{h5,week}}})});
  if(!p.ok)return fail(p.status==429?'ntfy says too many messages today. It will work again later.':'ntfy did not accept the message ('+p.status+').');
  await set({sent:key,sentAt:Date.now()})}
 await set({err:'',okAt:Date.now(),h5,week});chrome.action.setBadgeText({text:''})}
// live connection to the refresh button. Sending something every 20 seconds keeps Chrome from putting this to sleep; the timer reconnects
let ws;function listen(topic){if(ws&&ws.topic==topic&&ws.readyState<2)return;if(ws)ws.close();const w=ws=new WebSocket('wss://ntfy.sh/'+encodeURIComponent(topic+'-run')+'/ws');w.topic=topic;
 const ka=setInterval(()=>w.readyState==1&&w.send('k'),2e4);w.onclose=()=>clearInterval(ka);
 w.onmessage=async e=>{const d=JSON.parse(e.data);if(d.event!='message')return;await set({since:d.time});check(true)}}
get('topic').then(s=>s.topic&&listen(s.topic));
async function tick(){const s=await get(['topic','tried','since']);if(!s.topic)return;listen(s.topic);const n=Math.floor(Date.now()/1e3);let ask=false;
 try{const t=await(await fetch('https://ntfy.sh/'+encodeURIComponent(s.topic+'-run')+'/json?poll=1&since='+(s.since||n-60),{cache:'no-store'})).text();
  const ev=t.split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message'&&e.time>(s.since||0));ask=ev.length>0;await set({since:ask?Math.max(...ev.map(e=>e.time)):s.since||n-60})}catch{}
 if(ask||Date.now()-(s.tried||0)>=EVERY-5e3)await check(ask)}
// alarms can be lost when Chrome updates, so make sure it exists each time this wakes
chrome.alarms.get('tick').then(a=>a||chrome.alarms.create('tick',{periodInMinutes:1}));
chrome.alarms.onAlarm.addListener(tick);chrome.runtime.onStartup.addListener(tick);
chrome.runtime.onInstalled.addListener(()=>chrome.alarms.create('tick',{periodInMinutes:1}));
chrome.runtime.onMessage.addListener((m,_,done)=>{if(m=='check'){get('topic').then(s=>s.topic&&listen(s.topic));check(true).then(()=>done(1));return true}});
