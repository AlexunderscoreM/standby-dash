'use strict';
/* Goal reminders in the person's own Google Calendar, so their phone alerts them with everything closed. Loads after gremind.js.
   Only for reminders they tap "Add to Google Calendar" on. From then on the event follows the reminder: changed, removed when it is turned off, deleted or its goal is finished or paused.
   It only ever touches events it made itself: localStorage.gcal = {reminder id: {on, ev: event id, made: 1 once Google has it, sig: what Google has, gone: ms the reminder was first missing}}.
   Permission "calendar.events" is asked for only once somebody uses this (C.set.gcw). Without a valid sign-in changes wait. */
window.GSync=(()=>{
const URL_='https://www.googleapis.com/calendar/v3/calendars/primary/events',WAIT=15e3; // WAIT: time to undo a delete first
const load=()=>{try{return JSON.parse(localStorage.gcal)||{}}catch{return{}}},edit=f=>{const m=load();f(m);try{localStorage.gcal=JSON.stringify(m);return true}catch{return false}};
const can=()=>!!(C.set.gid&&tok&&tok.e>Date.now()&&/calendar\.events(\s|$)/.test(tok.s||'')),fresh=()=>'dash'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>(x%32).toString(32)).join('');
const find=id=>{for(const g of Goals.all){const r=g.rem.find(r=>r.id==id);if(r)return{g,r}}return null};
let busy=0,err='',next=0,t=0;
// what still has to happen for one reminder: put, del, drop (forget it), wait, or nothing
function todo(id,m){const x=find(id);if(!x)return!m.made?'drop':!m.gone||Date.now()-m.gone<WAIT?'wait':'del';if(!m.on)return m.made?'del':'drop';if(x.g.st!='active'||!x.r.on)return m.made?'del':'';
 const e=GRemind.event(x.g,x.r);return e&&(!m.made||m.sig!=e.sig)?'put':''}
async function call(method,path,body){const r=await fetch(URL_+path,{method,headers:{Authorization:'Bearer '+tok.t,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});if(r.ok||[404,409,410].includes(r.status))return r.status;
 if(r.status==401){tok.e=0;localStorage.g=JSON.stringify(tok);throw Error('sign')}
 if(r.status==403&&/insufficient|accessNotConfigured|SERVICE_DISABLED|forbiddenForNonOrganizer/i.test(await r.text().catch(()=>'')))throw Error('perm');throw Error('net')}
async function put(id,m){const x=find(id),e=GRemind.event(x.g,x.r);let s;const body=ev=>({...e.body,id:ev});
 if(!m.ev){m.ev=fresh();if(!edit(a=>a[id]={...a[id],ev:m.ev}))throw Error('net')} // saved first, so trying again can't make a second one
 if(m.made)s=await call('PUT','/'+m.ev,body(m.ev));else if((s=await call('POST','',body(m.ev)))==409)s=await call('PUT','/'+m.ev,body(m.ev));
 if(s==404||s==410){m.ev=fresh();edit(a=>a[id]={...a[id],ev:m.ev,made:0});s=await call('POST','',body(m.ev))} // removed in Google meanwhile
 if(s>=400)throw Error('net');edit(a=>{if(a[id])a[id]={...a[id],made:1,sig:e.sig}})}
async function del(id,m){await call('DELETE','/'+m.ev);edit(a=>{if(!a[id])return;if(find(id)&&a[id].on)a[id]={on:1};else delete a[id]})}
async function sync(now){if(busy||!now&&Date.now()<next)return;const m=load(),ids=Object.keys(m);if(!ids.length)return;
 const jobs=[];ids.forEach(id=>{const x=find(id);if(!x&&m[id].made&&!m[id].gone)edit(a=>a[id].gone=Date.now());else if(x&&m[id].gone)edit(a=>delete a[id].gone);const k=todo(id,m[id]);if(k=='drop')edit(a=>delete a[id]);else if(k&&k!='wait')jobs.push([k,id])});
 if(!jobs.length||!can())return;busy=1;const was=err;let e='';draw();
 try{for(const[,id]of jobs){const x=load()[id],k=x&&todo(id,x);if(k=='put')await put(id,x);else if(k=='del')await del(id,x)}}catch(x){e=/^(sign|perm)$/.test(x.message)?x.message:'net'}
 busy=0;err=e;next=e?Date.now()+6e4:0;if(e!=was||!e)evc=0;draw();if(!e)kick()}
const kick=()=>{clearTimeout(t);t=setTimeout(sync,1200)},draw=()=>{if(window.GPage&&GPage.draw)GPage.draw()};
const B=(a,l,c='')=>`<button data-ga=${a} class="${c}">${l}</button>`;
function ui(g,r){const m=load()[r.id];if(!m||!m.on&&!m.made)return B('gadd','Add to Google Calendar');const k=todo(r.id,m),ok=can(),ask=B('gok',err=='perm'||!tok||!/calendar\.events/.test(tok.s||'')?'Allow in Google':'Sign in to Google','go');
 if(!m.on)return`<p role=status>${ok?'Removing it from Google Calendar':'It leaves Google Calendar once you sign in.'}</p>${ok?'':ask}`;
 if(!k)return`<p role=status class=gson>${m.made?'In your Google Calendar':'Added once this goal is active'}</p>${B('grem','Remove from Google')}`;
 if(err=='perm')return`<p role=status>Google didn't give permission. Tap Allow, then tick the calendar box if you see one.</p>${ask}${B('grem','Never mind')}`;
 if(!ok)return`<p role=status>${m.made?'Your change reaches Google Calendar once you sign in.':'Google needs your OK to add this.'}</p>${ask}${B('grem',m.made?'Remove from Google':'Never mind')}`;
 return`<p role=status>${err=='net'?"Couldn't reach Google. Trying again in a minute.":m.made?'Updating Google Calendar':'Adding to Google Calendar'}</p>${B('grem',m.made?'Remove from Google':'Never mind')}`}
function allow(id){C.set.gcw=1;save();try{sessionStorage.gcal=id}catch{}signIn()}
const add=(g,r)=>{edit(a=>a[r.id]={...a[r.id],on:1});err='';if(can())sync(1);else allow(g.id)};
const remove=(g,r)=>{edit(a=>{const x=a[r.id];if(!x)return;if(x.ev)a[r.id]={...x,on:0,made:1};else delete a[r.id]});err='';sync(1)};
Goals.on(kick);addEventListener('online',()=>sync(1));document.addEventListener('visibilitychange',()=>{if(!document.hidden)kick()});setInterval(sync,2e4);
// back from Google: show the goal again and carry on
setTimeout(()=>{let id;try{id=sessionStorage.gcal;delete sessionStorage.gcal}catch{}if(id&&Goals.get(id)){if(tok&&tok.e>Date.now()&&!can())err='perm';if(window.GPage)GPage.open(id);setTimeout(()=>{const e=[...document.querySelectorAll('[data-gr=ui]')].pop();if(e)e.scrollIntoView()},500)}sync(1)},300);
return{ui,add,remove,allow,sync}})();
