// Every 2 minutes: reads the same usage numbers Claude's own settings page shows, with your normal Chrome login, and keeps a history here in Chrome.
// Twice a day it also counts your chats by date. Sent to ntfy "<topic>-usage": percentages, reset times and counts. Never chat names, text or your login.
// If Claude wants a person (login or bot check), it stops and the popup asks you to open Claude.
const SPACE=5*6e4,REPOST=30*6e4,CHATS=12*36e5,get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
// runs either here or inside an open claude.ai tab, so it must not use anything outside itself
async function read(chats){const j=async p=>{const r=await fetch('https://claude.ai/api/organizations'+p,{credentials:'include',headers:{Accept:'application/json'}});if(!r.ok)return{status:r.status};try{return{data:await r.json()}}catch{return{status:'page'}}};
 const o=await j('');if(!o.data)return{status:o.status};
 for(const x of o.data){const u=await j('/'+encodeURIComponent(x.uuid)+'/usage');if(u.data&&(u.data.five_hour||u.data.seven_day)){
  let c=null;if(chats)try{c=[];for(let n=0;n<60;n++){const q=await j('/'+encodeURIComponent(x.uuid)+'/chat_conversations'+(n?'?limit=100&offset='+c.length:'')),a=Array.isArray(q.data)?q.data:q.data&&q.data.data;if(!Array.isArray(a)){if(!n)c=null;break}c.push(...a.map(y=>y.created_at).filter(Boolean));if(Array.isArray(q.data)||!q.data.has_more||!a.length)break}}catch{c=null}
  return{h5:u.data.five_hour,week:u.data.seven_day,chats:c}}}
 return{status:'none'}}
const when=iso=>{if(!iso)return null;const d=new Date(iso),m=Math.round((d-Date.now())/6e4);return m<=0?'now':m<1440?`in ${Math.floor(m/60)} hr ${m%60} min`:d.toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'})};
const conv=x=>x&&x.utilization!=null?{left:Math.round(100-x.utilization),reset:when(x.resets_at)}:null;
const fail=async m=>{await set({err:m,tried:Date.now()});chrome.action.setBadgeBackgroundColor({color:'#c0392b'});chrome.action.setBadgeText({text:'!'})};
// --- history ---
const p2=n=>String(n).padStart(2,'0'),dk=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),plus=(k,n)=>{const d=new Date(k+'T12:00');d.setDate(d.getDate()+n);return dk(d)};
// H: {since, last: weekly % used, days: {date: % of a weekly limit used that day}, hrs: {hour: [5-hour % left, week % left]}}
function record(H,h5,wk,now=Date.now()){const k=dk(new Date(now)),hr=Math.floor(now/36e5);H=H||{since:k,last:null,days:{},hrs:{}};
 if(wk!=null){let up=H.last==null?0:wk-H.last;if(up<-3)up=wk;H.days[k]=Math.round(((H.days[k]||0)+Math.max(0,up))*10)/10;H.last=wk} // a big drop means the week started over
 H.hrs[hr]=[h5==null?null:Math.round(100-h5),wk==null?null:Math.round(100-wk)];for(const x in H.hrs)if(x<hr-170)delete H.hrs[x];return H}
// chat start times -> counts only
function count(ts,now=Date.now()){const ds=ts.map(t=>new Date(t)).filter(d=>+d).sort((a,b)=>a-b);if(!ds.length)return null;const n={},h=Array(24).fill(0),td=dk(new Date(now)),y=td.slice(0,4);ds.forEach(d=>{const k=dk(d);n[k]=(n[k]||0)+1;h[d.getHours()]++});
 const ks=Object.keys(n).sort(),first=ks[0],m=[];let i=+first.slice(0,4)*12+ +first.slice(5,7)-1;const e=+y*12+ +td.slice(5,7)-1;for(;i<=e;i++)m.push(ks.filter(k=>k.startsWith(Math.floor(i/12)+'-'+p2(i%12+1))).reduce((s,k)=>s+n[k],0));
 let best=0,run=0,prev='';ks.forEach(k=>{run=prev&&plus(prev,1)==k?run+1:1;prev=k;best=Math.max(best,run)});const cur=prev==td||plus(prev,1)==td?run:0,top=a=>a.reduce((b,k)=>!b||n[k]>=n[b]?k:b,'');
 const by=top(ks.filter(k=>k.startsWith(y))),ba=top(ks);return{at:td,first,n:ds.length,days:n,m,by:by?[by,n[by]]:null,ba:[ba,n[ba]],s:[cur,best],h:h.indexOf(Math.max(...h))}}
// what the dashboard gets, small enough for one ntfy message (4 KB)
function pack(H,c,now=Date.now()){const td=dk(new Date(now)),hr=Math.floor(now/36e5),t0=hr-167,p5=[],pw=[],u=[],um={};for(let i=t0;i<=hr;i++){const x=H.hrs[i]||[];p5.push(x[0]==null?'':x[0]);pw.push(x[1]==null?'':x[1])}
 for(let i=29;i>=0;i--){const k=plus(td,-i);u.push(k<H.since?'':H.days[k]||0)}for(const k in H.days){const m=k.slice(0,7);um[m]=Math.round(((um[m]||0)+H.days[k])*10)/10}
 let C;if(c){const d=[];for(let i=29;i>=0;i--)d.push(c.days[plus(td,-i)]||0);C={first:c.first,n:c.n,m:c.m.join(),d:d.join(),by:c.by,ba:c.ba,s:c.s,h:c.h}}
 return{day:td,since:H.since,t0,p5:p5.join(),pw:pw.join(),u:u.join(),um,c:C}}
let job;const check=force=>job=job||run(force).catch(e=>fail(e instanceof TypeError?'No internet connection, or the site did not answer. Trying again soon.':e.message)).finally(()=>job=0);
async function run(force){const s=await get(['topic','sent','sentAt','H','chats','chatsAt']),want=Date.now()-(s.chatsAt||0)>=CHATS;if(!s.topic)return;await set({tried:Date.now()});
 let r=await read(want);
 if(r.status)for(const t of await chrome.tabs.query({url:'https://claude.ai/*'})){ // ask from a Claude tab you already have open
  const[a]=await chrome.scripting.executeScript({target:{tabId:t.id},func:read,args:[want]}).catch(()=>[]);if(a&&a.result&&!a.result.status){r=a.result;break}}
 if(r.status)return fail(r.status=='none'?'Claude did not return any usage numbers for this account.':'Claude wants to see you first. Click Open Claude, log in or finish its check, then click Check now.');
 const h5=conv(r.h5),week=conv(r.week),key=JSON.stringify([h5&&h5.left,week&&week.left]);
 const used=x=>x&&x.utilization!=null?+x.utilization:null,H=record(s.H,used(r.h5),used(r.week)),c=r.chats?count(r.chats):s.chats||null;await set({H});if(want)await set({chatsAt:r.chats?Date.now():Date.now()-CHATS+36e5,...(c?{chats:c}:{})});
 const since=Date.now()-(s.sentAt||0);if(force||(key!=s.sent&&since>=SPACE)||since>=REPOST){
  let body={t:Date.now(),sites:{claude:{h5,week}},h:pack(H,c)};if(JSON.stringify(body).length>3900)delete body.h;
  const p=await fetch('https://ntfy.sh/'+encodeURIComponent(s.topic+'-usage'),{method:'POST',body:JSON.stringify(body)});
  if(!p.ok)return fail(p.status==429?'ntfy says too many messages today. It will work again later.':'ntfy refused the message ('+p.status+'). Send Claude a screenshot of this.');
  await set({sent:key,sentAt:Date.now()})}
 await set({err:'',okAt:Date.now(),h5,week});chrome.action.setBadgeText({text:''})}
const tick=()=>get('topic').then(s=>s.topic&&check(false));
// alarms can be lost when Chrome updates, so make sure it exists each time this wakes
chrome.alarms.get('tick').then(a=>a&&a.periodInMinutes==2||chrome.alarms.create('tick',{periodInMinutes:2}));
chrome.alarms.onAlarm.addListener(tick);chrome.runtime.onStartup.addListener(tick);
chrome.runtime.onInstalled.addListener(()=>{chrome.alarms.create('tick',{periodInMinutes:2});tick()});
chrome.runtime.onMessage.addListener((m,_,done)=>{if(m=='check'){check(true).then(()=>done(1));return true}});
