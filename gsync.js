'use strict';
/* Goal reminders in the person's own Google Calendar, so their phone alerts them with everything closed. Loads after gremind.js.
   Only for reminders they tap "Add to Google Calendar" on. That choice is the reminder's `cal` (a base event id, '' = no), which syncs, so every device works on the same event.
   The event follows the reminder: changed, removed when it is turned off, deleted or its goal is finished or paused.
   localStorage.gcal is only what this device did: {reminder id: {id: base, k, made: 1 once Google may have it, sig: what Google has, gone: ms the reminder was first missing, rm: 1 removed here}}.
   No entry means this device never put it there, so it won't take it away either.
   Event id = base, then base+1, base+2: Google keeps the id of a deleted event. PUT may bring that event back; if it doesn't, the next id is used.
   A device where nobody used this (C.set.gcw unset) only shows and changes the choice. The device with permission does the work. */
window.GSync=(()=>{
const URL_='https://www.googleapis.com/calendar/v3/calendars/primary/events',WAIT=15e3; // WAIT: time to undo a delete first
const load=()=>{try{return JSON.parse(localStorage.gcal)||{}}catch{return{}}},edit=f=>{const m=load();f(m);try{localStorage.gcal=JSON.stringify(m);return true}catch{return false}};
const scope=()=>!!tok&&/calendar\.events(\s|$)/.test(tok.s||''),live=()=>!!(C.set.gid&&tok&&tok.e>Date.now()),can=()=>!!C.set.gcw&&live()&&scope();
const fresh=()=>'dash'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>(x%32).toString(32)).join('');
const find=id=>{for(const g of Goals.all){const r=g.rem.find(r=>r.id==id);if(r)return{g,r}}return null};
const setCal=(id,cal)=>{const x=find(id);if(x)Goals.set(x.g.id,{rem:x.g.rem.map(r=>r.id==id?{...r,cal}:r)})};
let busy=0,err='',next=0,t=0,no=''; // no: the reminder Google just refused permission for
// what still has to happen for one reminder: put, del, drop (forget it), wait, or nothing
function todo(id,m){const x=find(id),made=m&&m.made;if(!x)return!made?'drop':!m.gone||Date.now()-m.gone<WAIT?'wait':'del';if(m&&m.id!=x.r.cal)return made?'del':'drop';if(!x.r.cal)return'';if(x.g.st!='active'||!x.r.on)return made?'del':'';
 const e=GRemind.event(x.g,x.r);return e&&(!made||m.sig!=e.sig)?'put':''}
// answers {s: status, j: what came back}. An event that is still deleted after a PUT counts as 410
async function call(method,path,body){const r=await fetch(URL_+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+tok.t,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});
 if(r.ok){const j=method=='DELETE'?{}:await r.json().catch(()=>({}));return{s:j.status=='cancelled'?410:r.status,j}}
 if([404,409,410].includes(r.status)||r.status==400&&method=='PUT')return{s:r.status};
 if(r.status==401){tok.e=0;localStorage.g=JSON.stringify(tok);throw Error('sign')}
 if(r.status==403&&/insufficient|accessNotConfigured|SERVICE_DISABLED|forbiddenForNonOrganizer/i.test(await r.text().catch(()=>'')))throw Error('perm');throw Error('net')}
const ev=(b,k)=>b+(k||''),erase=(b,k)=>call('DELETE','/'+ev(b,k));
// the numbers of this reminder's events that are in the calendar now, whichever device made them
const there=async b=>{const o=await call('GET','?'+new URLSearchParams({privateExtendedProperty:'rem='+b,maxResults:'250'}));if(o.s>=400)throw Error('net');return(o.j.items||[]).filter(e=>e.status!='cancelled'&&e.id.startsWith(b)&&/^\d*$/.test(e.id.slice(b.length))).map(e=>+e.id.slice(b.length)).sort((x,y)=>x-y)};
async function put(id){const{g,r}=find(id),e=GRemind.event(g,r),b=r.cal,m=load()[id]||{},note=o=>{if(!edit(a=>a[id]={...a[id],id:b,...o}))throw Error('net')};let k=m.k||0,s=404;
 const body=()=>({...e.body,id:ev(b,k),status:'confirmed',extendedProperties:{private:{dash:'1',rem:b}}}),up=async()=>s=(await call('PUT','/'+ev(b,k),body())).s;
 note({k,made:1,rm:0}); // noted first: if the answer gets lost, the event can still be found and removed
 if(m.made&&m.sig)await up();
 if(s>=400){const l=await there(b);if(l.length){k=l[0];if(await up()==400)throw Error('net');for(const x of l.slice(1))await erase(b,x)}}
 for(let i=0;s>=400;i++,k++){if(i>60)throw Error('net');s=(await call('POST','',body())).s;if(s==409)await up();else if(s>=400)throw Error('net');if(s<400)break}
 note({k,sig:e.sig})}
async function del(id,m){const l=await there(m.id);for(const k of new Set([m.k||0,...l]))await erase(m.id,k);
 edit(a=>{const x=find(id);if(x&&x.r.cal==m.id)a[id]={id:m.id,k:m.k||0,made:0};else delete a[id]})}
async function sync(now){if(busy||!now&&Date.now()<next)return;moveOver();if(!C.set.gcw)return;const m=load(),ids=[...new Set([...Object.keys(m),...Goals.all.flatMap(g=>g.rem.filter(r=>r.cal).map(r=>r.id))])];
 const jobs=[];ids.forEach(id=>{const x=find(id),r=m[id];if(r&&!r.id)return;if(!x&&r&&r.made&&!r.gone)edit(a=>a[id].gone=Date.now());else if(x&&r&&r.gone)edit(a=>delete a[id].gone);const k=todo(id,r);if(k=='drop')edit(a=>delete a[id]);else if(k&&k!='wait')jobs.push(id)});
 if(!jobs.length||!can())return;busy=1;const was=err;let e='';draw();
 try{for(const id of jobs){const x=load()[id],k=todo(id,x);if(k=='put')await put(id);else if(k=='del')await del(id,x)}}catch(x){e=/^(sign|perm)$/.test(x.message)?x.message:'net'}
 busy=0;err=e;next=e?Date.now()+6e4:0;if(e!=was||!e)evc=0;draw();if(!e)kick()}
const kick=()=>{clearTimeout(t);t=setTimeout(sync,1200)},draw=()=>{if(window.GPage&&GPage.draw)GPage.draw()};
// entries from before the choice was part of the reminder: {on, ev: event id, made, sig, gone}
function moveOver(){const m=load();Object.keys(m).forEach(id=>{const o=m[id];if(!o||o.id)return;const x=find(id),b=o.ev||(o.on&&scope()?fresh():'');if(!b)return edit(a=>delete a[id]);
 if(x&&o.on&&!x.r.cal){setCal(id,b);if(find(id).r.cal!=b)return} // an old goals.js: leave everything as it is
 edit(a=>a[id]={id:b,k:0,made:o.made?1:0,sig:o.sig,...(o.gone?{gone:o.gone}:{}),...(o.on?{}:{rm:1})})})}
const B=(a,l,c='')=>`<button data-ga=${a} class="${c}">${l}</button>`;
function ui(g,r){const m=load()[r.id],ok=can(),yes=t=>`<p role=status class=gson>${t}</p>${B('grem','Remove from Google')}`,ask=B('gok',err=='perm'||!scope()?'Allow in Google':'Sign in to Google','go');
 if(!r.cal){if(no==r.id)return`<p role=status>Google didn't give permission. Tap Allow, then tick the calendar box if you see one.</p>${B('gadd','Allow in Google','go')}${B('grem','Never mind')}`;
  if(m&&m.made&&m.rm)return`<p role=status>${ok?'Removing it from Google Calendar':'It leaves Google Calendar once you sign in.'}</p>${ok?'':ask}`;return B('gadd','Add to Google Calendar')}
 if(g.st!='active')return yes('Added once this goal is active');
 // without an entry here another device added it, and takes care of it
 if(!C.set.gcw||!m&&!ok||!todo(r.id,m))return yes('In your Google Calendar');const had=!m||m.made&&m.sig;
 if(err=='perm')return`<p role=status>Google didn't give permission. Tap Allow, then tick the calendar box if you see one.</p>${ask}${B('grem',had?'Remove from Google':'Never mind')}`;
 if(!ok)return`<p role=status>${had?'Your change reaches Google Calendar once you sign in.':'Google needs your OK to add this.'}</p>${ask}${B('grem',had?'Remove from Google':'Never mind')}`;
 return`<p role=status>${err=='net'?"Couldn't reach Google. Trying again in a minute.":had?'Updating Google Calendar':'Adding to Google Calendar'}</p>${B('grem',had?'Remove from Google':'Never mind')}`}
// asks Google. localStorage.gask remembers what for: {g: goal, r: reminder to add, was: gcw before, at}
function allow(g,r=''){try{localStorage.gask=JSON.stringify({g,r,was:C.set.gcw?1:0,at:Date.now()})}catch{}C.set.gcw=1;save();signIn()}
// the choice is only made once this device may write, so no other device shows something that isn't there
const add=(g,r)=>{err=no='';if(live()&&scope()){if(!C.set.gcw){C.set.gcw=1;save()}const m=load()[r.id],b=r.cal||m&&m.made&&m.id||fresh();edit(a=>{const x=a[r.id];if(x&&x.id==b)delete x.rm;else if(!x)a[r.id]={id:b,k:0,made:0}});setCal(r.id,b);sync(1)}else allow(g.id,r.id)};
const remove=(g,r)=>{err=no='';if(!r.cal)return;edit(a=>{const x=a[r.id];if(x)x.rm=1});setCal(r.id,'');sync(1)};
Goals.on(kick);addEventListener('online',()=>sync(1));document.addEventListener('visibilitychange',()=>{if(!document.hidden)kick()});setInterval(sync,2e4);
// back from Google: show the goal again and carry on
setTimeout(()=>{let q;try{q=JSON.parse(localStorage.gask)}catch{}delete localStorage.gask;if(q&&!(Date.now()-q.at<9e5))q=null;moveOver();
 // refused, or never answered: don't keep asking for it with every sign-in
 const yes=live()&&scope(),x=q&&q.r&&find(q.r);if(C.set.gcw&&(q?!q.was&&!yes:tok&&!scope()&&!Object.keys(load()).length)){C.set.gcw=0;save()}
 if(x&&!x.r.cal){if(yes)add(x.g,x.r);else no=q.r}else if(q&&live()&&!yes)err='perm';
 if(q&&Goals.get(q.g)){if(window.GPage)GPage.open(q.g);setTimeout(()=>{const e=[...document.querySelectorAll('[data-gr=ui]')].pop();if(e)e.scrollIntoView()},500)}sync(1)},300);
return{ui,add,remove,allow,sync}})();
