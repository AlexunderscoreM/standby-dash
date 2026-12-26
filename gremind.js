'use strict';
/* Goal reminders. Loads after goals.js and before gpage.js. Two layers:
   1. While the dashboard is open, a banner (#gro) over any page at the reminder's time. Missed ones wait on the goals page until the day ends.
   2. "Add to calendar" links, because a web app can't alert while it is closed. The calendar copy is separate from then on.
   The reminders live in the goals (rem, see goals.js). Here only localStorage.gr = {sn:{id:{d: its day, t: its time, at: ms it comes back}}, sh:{id:{d: its day, t: its time, u: ms the banner goes away by itself}}}.
   A reminder dismissed, ticked or changed on another device goes quiet here once that arrives; putting one off is for this device only.
   Sound: C.set.gr = {snd: 1}. Times are wall-clock times in the dashboard's time zone, so clock changes need no special care: a skipped time counts as reached. */
window.GRemind=(()=>{
const M=6e4,LATER=30*M,STAY=10*M,KEEP=60*M,DN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const now=()=>Goals.clock?Goals.clock():Date.now(),two=x=>String(x).padStart(2,'0'),mins=t=>+t.slice(0,2)*60+ +t.slice(3);
let wz,wfm;const wf=()=>wfm&&wz===C.set.tz?wfm:(wz=C.set.tz,wfm=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:C.set.tz}));
const wall=(n=now())=>({d:Goals.day(n),m:wf().format(new Date(n))}),at=t=>tm(new Date(2020,0,1,+t.slice(0,2),+t.slice(3)));
const snd=()=>({snd:1,...C.set.gr}).snd,ed=()=>document.body.classList.contains('edit');
const read=()=>{let s;try{s=JSON.parse(localStorage.gr)}catch{}s=s||{};return{sn:s.sn||{},sh:s.sh||{}}};
const write=f=>{const s=read(),y=Goals.add(wall().d,-1);f(s);[s.sn,s.sh].forEach(o=>Object.keys(o).forEach(k=>{if(!o[k]||!(o[k].d>=y))delete o[k]}));try{localStorage.gr=JSON.stringify(s)}catch{}};

// what this device noted for a reminder. It no longer counts once the time was changed, or a put-off one was dismissed, on another device
const note=(o,r,b)=>{const x=o[r.id];return x&&(!x.t||x.t==r.time)&&!(b&&r.last>=x.d)?x:null};

// --- what is due: every open reminder as {g, r, day it belongs to, at: when a put-off one came back} ---
function open(n=now()){const w=wall(n),S=read(),o=[];Goals.all.forEach(g=>{if(g.st!='active')return;const kept=d=>!!(g.hab&&g.hab.log[d]),born=wall(g.made);
 g.rem.forEach(r=>{if(!r.on)return;const s=note(S.sn,r,1),h=note(S.sh,r);
  if(s&&n<s.at)return;if(s&&!kept(s.d)&&(s.d==w.d||n<s.at+KEEP))return o.push({g,r,day:s.d,at:s.at}); // put off past midnight: still counts for an hour
  if(r.days.includes(Goals.wd(w.d))&&g.start<=w.d&&r.last<w.d&&!kept(w.d)&&!(born.d==w.d&&born.m>=r.time)&&(r.time<=w.m||h&&h.d==w.d))o.push({g,r,day:w.d})})});return o}
const group=a=>{const o=[];a.sort((x,y)=>x.r.time<y.r.time?-1:1).forEach(x=>{const e=o.find(e=>e.g==x.g);if(e){e.all.push(x);e.r=x.r;e.day=x.day}else o.push({...x,all:[x]})});return o}; // one line per goal
const due=()=>group(open()),pop=()=>{const S=read(),n=now();return group(open(n).filter(x=>{const h=note(S.sh,x.r);return h&&h.d==x.day&&h.u>n}))};
// the next one to come: {id, goal, t title, day, time, label}
function next(){const n=now(),w=wall(n),S=read(),o=[];Goals.all.forEach(g=>{if(g.st=='active')g.rem.forEach(r=>{if(!r.on)return;const s=note(S.sn,r,1);if(s&&s.at>n&&!(g.hab&&g.hab.log[s.d])){const p=wall(s.at);o.push({g,r,day:p.d,time:p.m})}
  for(let i=0,d=w.d>g.start?w.d:g.start;i<8;i++,d=Goals.add(d,1))if(r.days.includes(Goals.wd(d))&&(d>w.d||r.time>w.m&&r.last<d)&&!(g.hab&&g.hab.log[d])){o.push({g,r,day:d,time:r.time});break}})});
 const x=o.sort((a,b)=>a.day+a.time<b.day+b.time?-1:1)[0];if(!x)return null;const k=Goals.gap(w.d,x.day);
 return{id:x.r.id,goal:x.g,t:x.g.t,day:x.day,time:x.time,label:(k<1?'Today':k<2?'Tomorrow':k<7?DN[Goals.wd(x.day)]:day_(x.day))+' at '+at(x.time)}}
const day_=d=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});

// --- the clock: one look every 10 seconds, and at once on waking up ---
let last=0,lw=null,sig='',box=document.createElement('div');box.id='gro';box.className='gr';box.dataset.gr='pop';box.hidden=true;box.setAttribute('role','status');document.body.append(box);
function tick(){if(document.hidden)return;const n=now(),w=wall(n),S=read(),on=last&&n>=last&&n-last<90e3,nw=[];
 // only show what came due while this was open (or in the last 2 minutes); anything older waits quietly on the goals page
 open(n).forEach(x=>{const h=note(S.sh,x.r);if(h&&h.d==x.day)return;if(x.at?n-x.at<=2*M||on&&last<x.at:mins(w.m)-mins(x.r.time)<=2||on&&(lw.d<w.d||lw.m<x.r.time))nw.push(x)});
 last=n;lw=w;if(nw.length){write(s=>nw.forEach(x=>s.sh[x.r.id]={d:x.day,t:x.r.time,u:n+STAY}));chime()}
 bar();const s=JSON.stringify(due().map(x=>[x.g.id,x.r.id]));if(s!=sig){sig=s;draw()}}
const bar=()=>{const p=pop(),h=(p.length?list(p):'')+[...notes].map(note_).join('');if(box._h!==h){box._h=h;box.innerHTML=h;box.hidden=!h;box.classList.toggle('many',p.length+notes.size>1)}};
// something else to show in the same banner (psync.js): say(id, {when, t, sub, acts: [[label, fn]]}), say(id, null) takes it away
const notes=new Map(),say=(id,o)=>{if(o)notes.set(id,o);else if(!notes.delete(id))return;bar()};
const note_=([id,o])=>`<div class=grl><div class=gri><div><small>${esc(o.when)}</small><b>${esc(o.t)}</b><p>${esc(o.sub||'')}</p></div></div></div><div class=grb>${o.acts.map((a,i)=>B('note',esc(a[0]),i?'':'go',`data-n="${esc(id)}" data-i=${i}`)).join('')}</div>`;
// gpage.js redraws itself when a goal changes; this is for everything only known here
const draw=()=>{bar();if(window.GPage&&GPage.draw)GPage.draw()};

// --- the banner, and the same list for the top of the goals page ---
const B=(a,l,c='',x='')=>`<button data-ga=${a} class="${c}" ${x}>${l}</button>`;
const sub=g=>{const s=Goals.nextStep(g),h=Goals.habit(g);return s?'Next: '+s.t:h?h.streak>1?h.streak+' days in a row so far':'Not done yet today':g.plan};
const list=a=>`<div class=grl>${a.map(x=>`<div class=gri><div><small>${x.at?'Again, from ':''}${at(x.r.time)}</small><b>${esc(x.g.t)}</b><p>${esc(sub(x.g))}</p></div>${a.length>1?B('done',x.g.hab?'Done':'Open','go',`data-g="${esc(x.g.id)}" aria-label="${x.g.hab?'Done':'Open'}: ${esc(x.g.t)}"`):''}</div>`).join('')}</div><div class=grb>${a.length>1?'':B('done',a[0].g.hab?'Done':'Open goal','go',`data-g="${esc(a[0].g.id)}"`)}${B('later',a.length>1?'All in 30 min':'In 30 min')}${B('skip',a.length>1?'Dismiss all':'Dismiss')}</div>`;
const banner=()=>{const a=due();return a.length?`<div class="fc gr grq" data-gr=due>${list(a)}</div>`:''};
const settle=a=>a.forEach(e=>e.all.forEach(x=>{write(s=>{delete s.sn[x.r.id];delete s.sh[x.r.id]});if(!(x.r.last>=x.day))Goals.dismiss(x.g.id,x.r.id,x.day)}));

// --- reminders on a goal's page ---
let gone=null,help='',draft={},dt=0;
function ui(g){const r=g.rem,h=`<h4>Reminders</h4>`+r.map(r=>{const f=first(g,r),t=at(r.time);return`<div class="grr${r.on?'':' off'}" data-r="${esc(r.id)}"><div class=grt><input type=time value="${draft[r.id]||r.time}" aria-label="Reminder time">${B('on',r.on?'On':'Off',r.on?'gon':'','aria-pressed='+r.on+` aria-label="Reminder at ${t}"`)}${B('del','Delete','',`aria-label="Delete the ${t} reminder"`)}</div>`
  +`<div class=grd>${DN.map((d,i)=>B('day',d[0],r.days.includes(i)?'gon':'',`data-d=${i} aria-label=${d} aria-pressed=${r.days.includes(i)}`)).join('')}</div>`
  +(!r.on?'':f?`<div class=grc>${C.set.gid&&window.GSync?GSync.ui(g,r):`<a class=gra target=_blank rel="noopener noreferrer" href="${esc(google(g,r))}">Add to Google Calendar</a>`}${B('ics','Add to Apple Calendar')}</div><p class="gro_ hint">Repeats ${often(r)} at ${at(r.time)}${g.due?' until '+day_(g.due):''}</p>`:'<p>No days left before the due date, so there is nothing to add to a calendar.</p>')
  +(help==r.id?`<div class=grh><p>${ios?'Safari opens. Tap Add to Apple Calendar there, then Add to Calendar.':'Open the downloaded file to add it.'} It repeats ${often(r)}. If it didn't work:</p>${every(r)?B('real','Use a ready-made daily event'):''}${B('copy','Copy a link to open in Safari')}${B('share','Share the file')}${goo()}</div>`:'')+'</div>'}).join('')
  +(gone&&gone.g==g.id?`<div class=gru><span>Deleted the ${at(gone.r.time)} reminder</span>${B('undo','Undo')}</div>`:'')
  +`<div class=grf>${B('add',r.length?'Add another':'Add a reminder',r.length?'':'go')}${r.length?`<label class=ck><input type=checkbox data-gs ${snd()?'checked':''}> Chime</label>`:''}</div>`
  +(r.length?`<p>${solo?'This app':'The dashboard'} can only remind you while it is open. A calendar alerts you any time.<span class=hint> ${C.set.gid&&window.GSync?'Changes here also update Google Calendar, but not Apple Calendar.':"In Google, set the notification to 0 minutes before you save. Changes here don't change your calendar."}</span></p>`:'');return`<div class="fc gr grui" data-gr=ui data-g="${esc(g.id)}">${h}</div>`}

// --- calendar copies ---
const flat=s=>s.replace(/-|:/g,''),RD=['SU','MO','TU','WE','TH','FR','SA'];
// the first day it applies: today only when the time is still ahead. null when the due date comes first
function first(g,r){const w=wall();for(let i=0,d=w.d>g.start?w.d:g.start;i<8;i++,d=Goals.add(d,1))if(r.days.includes(Goals.wd(d))&&(d>w.d||r.time>w.m))return g.due&&d>g.due?null:d;return null}
const span=(g,r)=>{const d=first(g,r),e=mins(r.time)+15;return[flat(d+'T'+r.time)+'00',flat((e>1439?Goals.add(d,1):d)+'T'+two(Math.floor(e/60)%24)+':'+two(e%60))+'00']};
const rule=(r,until)=>'RRULE:'+(r.days.length==7?'FREQ=DAILY':'FREQ=WEEKLY;BYDAY='+r.days.map(d=>RD[d]).join())+(until?';UNTIL='+until:'');
// a wall-clock time in the dashboard's zone as UTC, 20260131T045959Z
const utc=(d,t)=>{const z=Date.parse(d+'T'+t+'Z'),off=n=>{const w=wall(n);return Date.parse(w.d+'T'+w.m+':00Z')-Math.floor(n/M)*M};let n=z-off(z);n=z-off(n);return flat(new Date(n).toISOString().slice(0,19))+'Z'};
const about=g=>{const s=g.hab?'':(Goals.nextStep(g)||{}).t;return[s&&'Next: '+s,g.plan].filter(Boolean).join('\n')};
const google=(g,r)=>'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:g.t,dates:span(g,r).join('/'),ctz:C.set.tz||Intl.DateTimeFormat().resolvedOptions().timeZone,recur:rule(r,g.due&&utc(g.due,'23:59:59')),details:about(g),crm:'AVAILABLE'});
// the same as an event for Google's API, alerting at the exact time. sig changes when Google's copy is out of date. null when no day is left
const event=(g,r)=>{const a=first(g,r);if(!a)return null;const z=C.set.tz||Intl.DateTimeFormat().resolvedOptions().timeZone,iso=s=>s.replace(/(....)(..)(..)T(..)(..)(..)/,'$1-$2-$3T$4:$5:$6'),[s,e]=span(g,r),recur=rule(r,g.due&&utc(g.due,'23:59:59'));
 return{sig:JSON.stringify([g.t,g.plan,r.time,recur,z,g.start]),body:{summary:g.t,description:g.plan,start:{dateTime:iso(s),timeZone:z},end:{dateTime:iso(e),timeZone:z},recurrence:[recur],transparency:'transparent',reminders:{useDefault:false,overrides:[{method:'popup',minutes:0}]},extendedProperties:{private:{dash:'1'}}}}};
const ie=s=>String(s).replace(/\r\n?/g,'\n').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,' ').replace(/[\\;,]/g,'\\$&').replace(/\n/g,'\\n');
// lines of at most 75 bytes, never cutting a character in half
const fold=l=>{let o='',k=0;for(const c of l){const p=c.codePointAt(0),b=p<128?1:p<2048?2:p<65536?3:4;if(k+b>75){o+='\r\n ';k=1}o+=c;k+=b}return o};
// times have no zone on purpose (RFC 5545 "floating"): 9 PM on the phone's own clock, through every clock change
const ics=(g,r)=>{const[a,b]=span(g,r);return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Standby Dash//Goals//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT','UID:'+ie(g.id+'-'+r.id).replace(/[^\w-]/g,'')+'@standby-dash','DTSTAMP:'+flat(new Date(now()).toISOString().slice(0,19))+'Z','DTSTART:'+a,'DTEND:'+b,rule(r,g.due&&flat(g.due)+'T235959'),'SUMMARY:'+ie(g.t),about(g)&&'DESCRIPTION:'+ie(about(g)),'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S','DESCRIPTION:'+ie(g.t),'END:VALARM','END:VEVENT','END:VCALENDAR'].filter(Boolean).map(fold).join('\r\n')+'\r\n'};
/* iPhone and iPad offer "Add to Calendar" only when Safari itself opens a text/calendar address. Not through a download, a data: address or the share sheet, and not dependably inside a Home Screen app.
   So Safari goes straight to the file, and the Home Screen app first opens this page in Safari with the event after the # (which never leaves the device). */
const ios=/iP(ad|hone|od)/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
const link=(g,r)=>location.origin+location.pathname+'#ics='+encodeURIComponent(JSON.stringify({id:g.id,t:g.t,plan:about(g),start:g.start,due:g.due,r:{id:r.id,time:r.time,days:r.days}}));
const file=(g,r)=>new File([ics(g,r)],'reminder.ics',{type:'text/calendar'});
function save_(g,r){const u=URL.createObjectURL(new Blob([ics(g,r)],{type:'text/calendar;charset=utf-8'}));if(ios)location.href=u;else{const a=document.createElement('a');a.href=u;a.download='reminder.ics';document.body.append(a);a.click();a.remove()}setTimeout(()=>URL.revokeObjectURL(u),6e4)}
// a real file on this site (cal/, one for each quarter hour, every day). Any iPhone or iPad that can add events can open it, but it can only be called "Goals"
const real=r=>{const q=Math.floor(mins(r.time)/15)*15;return location.origin+location.pathname.replace(/[^/]*$/,'')+'cal/'+two(Math.floor(q/60))+two(q%60)+'.ics'},every=r=>r.days.length==7;
const often=r=>r.days.length==7?'every day':r.days.length==5&&!r.days.includes(0)&&!r.days.includes(6)?'every weekday':'every '+r.days.map(d=>DN[d].slice(0,3)).join(', ');
const goo=()=>C.set.gid&&window.GSync?'<p>Or tap <b>Add to Google Calendar</b> above. It shows up in Apple Calendar too, repeats included, once your Google account is on this device: Settings, Apps, Calendar, Calendar Accounts, Add Account, Google, with Calendars on. On older versions: Settings, Calendar, Accounts.</p>':'';
const canShare=f=>{try{return!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[f]}))}catch{return false}};
function copy(t,b){const ok=()=>b.textContent='Copied. Paste it in Safari',old=()=>{const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.top=0;document.body.append(a);a.focus();a.setSelectionRange(0,t.length);const k=document.execCommand('copy');a.remove();k?ok():prompt('Copy this and open it in Safari',t)};navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t).then(ok,old):old()}
// opened in Safari from the Home Screen app: one big button
let from=null;try{const m=/^#ics=(.+)/.exec(location.hash);if(m){const o=JSON.parse(decodeURIComponent(m[1])),r=o.r||{},s=x=>String(x||'').slice(0,500);if(/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)&&Goals.isDay(o.start||''))from={g:{id:s(o.id),t:s(o.t)||'Goal',plan:s(o.plan),start:o.start,due:Goals.isDay(o.due||'')?o.due:'',hab:null,subs:[]},r:{id:s(r.id),time:r.time,days:[0,1,2,3,4,5,6].filter(d=>!Array.isArray(r.days)||r.days.includes(d))}};if(from&&!from.r.days.length)from=null}}catch{}
if(from){const e=document.createElement('div'),{g,r}=from,f=first(g,r);e.id='grs';e.className='gr';e.dataset.gr='saf';e.innerHTML=`<small>${r.days.length==7?'Every day':r.days.map(d=>DN[d].slice(0,3)).join(', ')} at ${at(r.time)}</small><b>${esc(g.t)}</b>`+(f?`<p>Tap the button, then Add to Calendar. It is one event that repeats ${often(r)}, and it alerts you even when everything is closed.</p>`:'<p>There are no days left before the due date.</p>')+`<div class=grb>${f?B('here','Add to Apple Calendar','go'):''}${B('close','Close')}</div>`;document.body.append(e)}

// --- sound: two soft notes. iOS wants one tap first, after that it may play by itself ---
let ac;function unlock(){if(!snd()||!Goals.all.some(g=>g.st=='active'&&g.rem.some(r=>r.on)))return;try{if(!ac||ac.state=='closed')ac=new(window.AudioContext||window.webkitAudioContext)();else if(ac._ok&&ac.state=='suspended')return;ac._ok=1;ac.resume().then(()=>{clearTimeout(ac._t);ac._t=setTimeout(()=>ac.suspend().catch(()=>{}),3e3)},()=>{})}catch{}}
function chime(){if(!snd()||!ac)return;ac.resume().then(()=>{[659,880].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+.05+i*.45;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.06);g.gain.exponentialRampToValueAtTime(.001,t+1.6);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+1.7)});clearTimeout(ac._t);ac._t=setTimeout(()=>ac.suspend().catch(()=>{}),3e3)},()=>{})}
addEventListener('click',unlock,true);

// --- taps and changes ---
const put=(g,f)=>{const a=JSON.parse(JSON.stringify(g.rem));f(a);Goals.set(g.id,{rem:a})};
// a new or changed time that has already gone by starts tomorrow
const arm=r=>{const w=wall();write(s=>{delete s.sn[r.id];delete s.sh[r.id]});r.last=r.time<=w.m?w.d:''};
function commit(){clearTimeout(dt);const d=draft;draft={};Goals.all.forEach(g=>{if(g.rem.some(r=>d[r.id]&&d[r.id]!=r.time))put(g,a=>a.forEach(r=>{if(d[r.id]&&d[r.id]!=r.time){r.time=d[r.id];arm(r)}}))})}
const DO={
 note(b){const o=notes.get(b.dataset.n);if(o)o.acts[b.dataset.i][1]()},
 done(b,a){const x=a.find(x=>x.g.id==b.dataset.g);if(!x)return;if(x.g.hab)Goals.keep(x.g.id,x.day,true);settle([x]);if(!x.g.hab)show_(x.g.id)},
 later(b,a){const t=now()+LATER;write(s=>a.forEach(e=>e.all.forEach(x=>{s.sn[x.r.id]={d:x.day,t:x.r.time,at:t};delete s.sh[x.r.id]})))},
 skip(b,a){settle(a)},
 add(b,a,g){const r={time:'09:00',days:g.hab?g.hab.days:[0,1,2,3,4,5,6],on:true};arm(r);put(g,a=>a.push(r))},
 del(b,a,g,r){gone={g:g.id,r,i:g.rem.indexOf(r)};setTimeout(k=>{if(gone==k){gone=null;draw()}},1e4,gone);put(g,a=>a.splice(gone.i,1))},
 undo(b,a,g){const k=gone;gone=null;if(k)put(g,a=>a.splice(k.i,0,k.r))},
 on(b,a,g,r){put(g,a=>a.forEach(x=>{if(x.id==r.id){x.on=!x.on;if(x.on)arm(x)}}))},
 day(b,a,g,r){const d=+b.dataset.d,v=r.days.includes(d)?r.days.filter(x=>x!=d):[...r.days,d];if(!v.length)return;put(g,a=>a.forEach(x=>{if(x.id==r.id){x.days=v;if(d==Goals.wd(wall().d)&&v.includes(d))arm(x)}}))},
 real(b,a,g,r){location.href=(ios&&navigator.standalone?'x-safari-':'')+real(r||from.r)},
 ics(b,a,g,r){help=r.id;if(ios&&navigator.standalone){location.href='x-safari-'+link(g,r)}else save_(g,r)},
 share(b,a,g,r){const f=file(g,r);if(canShare(f))navigator.share({files:[f]}).catch(()=>{});else save_(g,r)},
 copy(b,a,g,r){copy(link(g,r),b);return 1},
 gadd(b,a,g,r){GSync.add(g,r)},grem(b,a,g,r){GSync.remove(g,r)},gok(b,a,g){GSync.allow(g.id)},
 // the ways differ by iOS version, so a second one shows up once the first has been tried
 here(b){save_(from.g,from.r);const c=b.closest('#grs');if(!c.querySelector('[data-g=other]'))setTimeout(()=>c.querySelector('.grb').insertAdjacentHTML('afterend',`<p>Nothing happened?</p><div class=grb>${B('other','Try another way')}${every(from.r)?B('real','Use a ready-made daily event'):''}</div>${every(from.r)?`<p>The ready-made one is called Goals and repeats every day at ${at(real(from.r).slice(-8,-6)+':'+real(from.r).slice(-6,-4))}. You can rename it before you tap Add.</p>`:''}`),1500)},
 other(){location.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(ics(from.g,from.r))},close(b){history.replaceState(null,'',location.href.split('#')[0]);b.closest('#grs').remove()}};
function show_(id){if(window.GPage&&GPage.open)GPage.open(id);else zoomTo('goals')}
document.addEventListener('click',e=>{const w=e.target.closest&&e.target.closest('[data-gr]');if(!w||ed()&&w.dataset.gr!='pop')return;e.stopPropagation();const b=e.target.closest('[data-ga]');if(!b)return;b.blur(); // gpage.js leaves this part alone while something in it has the focus
 const k=w.dataset.gr,x=b.closest('[data-r]');if(k=='ui')commit();const g=k=='ui'?Goals.get(w.dataset.g):null,r=g&&x&&g.rem.find(r=>r.id==x.dataset.r);if(k=='ui'&&(!g||x&&!r))return draw();
 if(!DO[b.dataset.ga](b,k=='pop'?pop():k=='due'?due():[],g,r))draw()},true);
const inp=e=>{const t=e.target;if(!t.closest||!t.closest('[data-gr]'))return;e.stopPropagation();
 if(t.type=='time'){const id=t.closest('[data-r]').dataset.r;if(t.value)draft[id]=t.value.slice(0,5);clearTimeout(dt);dt=setTimeout(()=>t.isConnected?t.blur():commit(),5e3)} // the iOS time wheel reports every turn, so wait until it is closed
 else if('gs'in t.dataset&&e.type=='change'){C.set.gr={...C.set.gr,snd:t.checked?1:0};save();if(t.checked){unlock();chime()}t.blur();draw()}};
['input','change'].forEach(k=>document.addEventListener(k,inp,true));
document.addEventListener('focusout',e=>{if(e.target.type=='time'&&e.target.closest('[data-gr]'))setTimeout(()=>{const t=e.target,x=t.closest('[data-r]'),g=x&&Goals.get(t.closest('[data-gr]').dataset.g),r=g&&g.rem.find(r=>r.id==x.dataset.r);commit();if(!t.value&&r)t.value=r.time;draw()})},true);
document.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.type=='time'&&e.target.closest('[data-gr]'))e.target.blur()},true);
Goals.on(bar);addEventListener('storage',e=>{if(e.key=='gr')draw()});
addEventListener('pagehide',commit);document.addEventListener('visibilitychange',()=>{document.hidden?commit():tick()});addEventListener('pageshow',tick);
setInterval(tick,1e4);setTimeout(tick);
return{ui,banner,next,due,ics,google,event,tick,at,say}})();
