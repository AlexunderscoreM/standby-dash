'use strict';
/* The same goals on two devices, through one hidden file (goals.json) in the app folder of the person's own Google Drive (scope drive.appdata: it can't see any other file).
   The planner joins in with a second file (also(), used by psync.js): one sign-in, one round. Goals come first, and trouble with the other file never holds them up.
   Loads after goals.js, before gpage.js. Goals.sync does the merging, so every round is: read, merge, write only if the file lacks something. A write lost to the other device is put back on the next round.
   localStorage.gdr = {id: the file, at: ms of the last good round, had: 1 once Google allowed it, d: 1 while a change here is not in the file yet, q: {t, n} last quiet sign-in and how many since the last good round, pid, pd: the same as id and d for the plan}. C.set.gds = 1 while syncing is wanted.
   Google sign-ins last an hour. renew() goes to Google and straight back when nobody is using the screen. After Google says no (localStorage.gq) only a tap signs in again. */
window.GShare=(()=>{
const API='https://www.googleapis.com/',F='id,createdTime,md5Checksum',M=6e4,GOALS='goals.json',POLL=25e3,SCOPE=/drive\.appdata(\s|$)/;
let st={};try{st=JSON.parse(localStorage.gdr)||{}}catch{}const keep=()=>{try{localStorage.gdr=JSON.stringify(st);return true}catch{return false}};
const on=()=>C.set.gds==1,live=()=>!!(tok&&tok.e>Date.now()),can=()=>!!(on()&&C.set.gid&&live()&&SCOPE.test(tok.s||''));
if(can()&&!st.had){st.had=1;keep()}
let busy=0,again=0,err='',fails=0,next=0,seq=0,mine=0,t=0,t2=0,seen={},text={},up=null,upn=0; // up: the file being written, upn: how big; seen, text: what each file held when this page last read or wrote it
// the same content always gives the same text, whichever device wrote it
const canon=x=>JSON.stringify(x,(k,v)=>v&&typeof v=='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((o,k)=>{o[k]=v[k];return o},{}):v);

async function call(path,o={}){const T=tok.t,a=new AbortController(),z=setTimeout(()=>a.abort(),2e4);let r,b;
 try{r=await fetch(API+path,{cache:'no-store',...o,signal:a.signal,headers:{Authorization:'Bearer '+T,...o.headers}});b=await r.text()}catch{throw Error('net')}finally{clearTimeout(z)}
 if(r.ok){try{return JSON.parse(b)}catch{throw Error('busy')}}
 if(r.status==401){if(tok.t==T){tok.e=0;localStorage.g=JSON.stringify(tok)}throw Error('sign')}if(r.status==404)throw Error('gone');
 throw Error(r.status==403?/accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(b)?'api':/insufficient|SCOPE/i.test(b)?'perm':/storageQuota/i.test(b)?'room':'busy':'busy')}
// small ones are finished by the browser even when the page closes (limit 64 KB)
const size=b=>new TextEncoder().encode(b).length,small=b=>size(b)<6e4;
const patch=(id,b)=>call('upload/drive/v3/files/'+id+'?uploadType=media&fields='+F,{method:'PATCH',body:b,keepalive:small(b),headers:{'Content-Type':'application/json'}});
const make=(n,b)=>call('upload/drive/v3/files?uploadType=multipart&fields='+F,{method:'POST',keepalive:small(b),headers:{'Content-Type':'multipart/related; boundary=dashgoals'},body:'--dashgoals\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"'+n+'","parents":["appDataFolder"]}\r\n--dashgoals\r\nContent-Type: application/json\r\n\r\n'+b+'\r\n--dashgoals--'});
// what is kept in step: {n: file name, id, d: its keys in st, sync() -> {out, in}, empty(), in: optional own way in, mine, seq: changes made here}. The others also have err, next, fails, echo, n0
const docs=[{n:GOALS,id:'id',d:'d',sync:()=>window.Goals&&Goals.sync,empty:()=>!Goals.all.length&&!Goals.reviews.length,in:d=>{mine=1;try{Goals.sync.in(d)}finally{mine=0}}}];
async function one(o,all){let fs=all.filter(f=>(f.name||GOALS)==o.n);
 // a new file can take a moment to show up in the list
 if(!fs.length&&st[o.id])try{fs=[await call('drive/v3/files/'+st[o.id]+'?fields='+F)]}catch(e){if(e.message!='gone')throw e}
 fs.sort((a,b)=>a.createdTime<b.createdTime?-1:a.createdTime>b.createdTime?1:a.id<b.id?-1:1);
 for(const f of fs)if(!f.md5Checksum||seen[f.id]!=f.md5Checksum){const d=await call('drive/v3/files/'+f.id+'?alt=media');if(!d||typeof d!='object'||Array.isArray(d))throw Error('busy');if(d.v>o.sync().out().v)throw Error('old'); // written by a newer version: leave it alone
  o.in(d);text[f.id]=canon(d);seen[f.id]=f.md5Checksum}
 const b=canon(o.sync().out()),f=fs[0];if(!f&&o.empty())return;
 if(!f||text[f.id]!=b){
  if(o.n!=GOALS){if(o.n0===o.seq){if(++o.echo>6&&Date.now()-o.w<10*M)return}else{o.n0=o.seq;o.echo=0}o.w=Date.now()} // two devices that keep correcting each other with nobody touching them: slow down
  up=o;upn=size(b);let r;try{r=f?await patch(f.id,b):await make(o.n,b)}finally{up=null}seen[r.id]=r.md5Checksum;text[r.id]=b;st[o.id]=r.id;clearTimeout(t2);t2=setTimeout(()=>run(1),5e3)} // look once more soon, in case both wrote at the same moment
 else st[o.id]=f.id}
const list=async()=>{const w=docs.map(o=>"name='"+o.n+"'").join(' or '),l=(await call('drive/v3/files?spaces=appDataFolder&orderBy=createdTime&pageSize=100&fields=files('+F+(docs[1]?',name':'')+')&q='+encodeURIComponent((docs[1]?'('+w+')':w)+' and trashed=false'))).files;if(!Array.isArray(l))throw Error('busy');return l};
async function round(){const l=await list();await one(docs[0],l);return l}
// the other files, after the goals are safe. Each has its own trouble and its own waiting time
async function rest_(l,now){for(const o of docs.slice(1)){if(!o.sync()||now!=2&&Date.now()<o.next)continue;const n=o.seq;let e='';try{await one(o,l)}catch(x){e=/^(net|sign|perm|api|room|old|busy)$/.test(x.message)?x.message:'busy';if(x.message=='gone'){seen={};delete st[o.id]}else if(e=='busy'&&x.message!='busy')console.warn('sync',o.n,x)}
  o.err=e;if(e){o.fails++;o.next=Date.now()+Math.min(10*M,POLL*Math.pow(2,o.fails-1))}else{o.fails=0;o.next=0;if(n==o.seq)delete st[o.d];else soon()}if(e=='sign')return}}
async function run(now){if(!on()||!window.Goals||!Goals.sync)return;if(busy){again=again||now;return}if(!can())return renew();if(document.hidden&&now!=2||now!=1&&now!=2&&Date.now()<next)return;
 busy=1;const n=seq;let e='';let l;try{try{l=await round()}catch(x){if(x.message!='gone')throw x;seen={};text={};delete st.id;l=await round()}}catch(x){e=/^(net|sign|perm|api|room|old|busy)$/.test(x.message)?x.message:'busy';if(e=='busy'&&x.message!='busy')console.warn('goals sync',x)}
 if(l&&docs[1]){if(n==seq)delete st.d;await rest_(l,now)}
 busy=0;err=e;if(e){fails++;next=Date.now()+Math.min(10*M,POLL*Math.pow(2,fails-1))}else{fails=0;next=Date.now()+POLL;st.at=Date.now();if(st.q)st.q.n=0;if(n==seq)delete st.d}
 keep();draw();if(again==2){again=0;return run(2)}if(again||!e&&n!=seq){again=0;soon()}if(e=='sign')renew()}
const soon=()=>{clearTimeout(t);t=setTimeout(()=>run(err&&err!='sign'?0:1),2e3)};
Goals.on(()=>{if(mine||!on())return;seq++;if(!st.d){st.d=1;keep()}soon()});
// another file joins: {n, id, d, sync, empty, in, on: tell me about changes, draw}
function also(o){Object.assign(o,{seq:0,mine:0,err:'',next:0,fails:0,echo:0});const f=o.in;o.in=d=>{o.mine=1;try{f(d)}finally{o.mine=0}};docs.push(o);o.on(()=>{if(o.mine||!on())return;o.seq++;if(!st[o.d]){st[o.d]=1;keep()}soon()});clearTimeout(t);t=setTimeout(()=>run(1))}

// --- staying signed in ---
let touch=Date.now(),shown=solo,going=0,rest=0; // shown: just opened and not touched yet
['pointerdown','touchstart','keydown','wheel','pointermove'].forEach(k=>addEventListener(k,()=>{touch=Date.now();if(k!='pointermove')shown=false},{capture:true,passive:true}));
// 'yes', 'later' (in use right now), or 'no' (only a tap helps)
function may(){const q=st.q||{t:0,n:0};if(!on()||!st.had||!C.set.gid||!tok||localStorage.gq||q.n>2)return'no';if(live()||document.hidden||navigator.onLine===false||Date.now()-q.t<[5,30,120][q.n]*M||Date.now()<rest)return'later';
 const o=s=>!!$(s),a=document.activeElement;if(!shown&&Date.now()-touch<2*M||a&&/INPUT|TEXTAREA|SELECT/.test(a.nodeName)||document.body.classList.contains('edit')||o('dialog[open],.flipped,#gxq,#grs,#card:not([hidden]),#bp:not([hidden]),#gro:not([hidden]),.g-b [data-ga=cancel],#g-w:not([hidden])')||[...document.querySelectorAll('.g-b textarea,.g-b input:not([type=checkbox])')].some(x=>x.value&&x.value!=x.defaultValue)||!solo&&!$('#zoom').hidden||window.Focus&&Focus.on()||document.body.classList.contains('pf-on')||window.PForm&&PForm.busy&&PForm.busy()||typeof Beat!='undefined'&&Beat.Ear&&Beat.Ear.st!='off')return'later';return'yes'}
const reach=(u,o)=>{const a=new AbortController(),z=setTimeout(()=>a.abort(),6e3);return fetch(u,{...o,cache:'no-store',signal:a.signal}).finally(()=>clearTimeout(z))};
async function renew(){if(going||may()!='yes')return;going=1;draw();let ok=false;
 // a failed trip would leave an error page on the wall, so make sure both ends answer first
 try{const[,r]=await Promise.all([reach('https://accounts.google.com/generate_204',{mode:'no-cors'}),reach(location.pathname)]);ok=r.ok}catch{}
 going=0;if(!ok){rest=Date.now()+M;return draw()}if(may()!='yes')return draw();
 const q=st.q||{n:0};st.q={t:Date.now(),n:q.n+1};if(!keep())return;bye();const e=$('.g-b [data-ga=edit][data-id]'),v=$('.g-b [data-ga=v].on');try{sessionStorage.gxr=JSON.stringify(solo?{g:e&&e.dataset.id,v:v&&v.dataset.v}:{i:idx()})}catch{return}going=1;draw();signIn(true)}
// back where we were
try{const r=JSON.parse(sessionStorage.gxr||'null');delete sessionStorage.gxr;if(r&&r.i){const p=$('#pages'),b=p.style.scrollBehavior;p.style.scrollBehavior='auto';p.scrollLeft=r.i*p.clientWidth;setTimeout(()=>{if(idx()!=r.i&&!touched())p.scrollLeft=r.i*p.clientWidth;p.style.scrollBehavior=b},300)}
 else if(r)setTimeout(()=>{if(!window.GPage)return;if(r.a)GPage.home('today');else if(r.g)GPage.open(r.g);else if(r.v&&r.v!='today')GPage.home(r.v);if(r.a&&!solo)setTimeout(()=>{const e=$('#zoom .gx')||$('.gx');if(e)e.scrollIntoView()},400)})}catch{}
function touched(){return !shown&&Date.now()-touch<250}

// --- opening, closing, coming back ---
// last words when the page goes away: only over a file this page has read before, never blind
// the browser finishes at most 64 KB for all of them together
function bye(){if(!can())return;let room=6e4-(up?upn:0);docs.forEach(o=>{const i=st[o.id];if(!st[o.d]||up==o||!i||!seen[i]||!o.sync())return;const b=canon(o.sync().out()),n=size(b);if(n<room&&b!=text[i]){room-=n;patch(i,b).then(()=>{},()=>{})}})}
addEventListener('pagehide',bye);addEventListener('online',()=>{rest=0;calm();run(1)});addEventListener('offline',()=>draw());
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(docs.some(o=>st[o.d]))run(2)}else{shown=solo;calm();run(1);draw()}});addEventListener('pageshow',e=>{if(e.persisted){going=busy=0;shown=solo;run(1)}});
const calm=()=>docs.forEach(o=>o.next=0);setInterval(()=>{if(!document.hidden)run()},5e3);setTimeout(()=>run(1));

// --- what it says ---
const B=(a,l,c='go')=>`<button data-gx=${a} class="${c}">${l}</button>`,P=(s,c='gxe')=>`<p class="${c}" role=status>${s}</p>`,row=(...b)=>`<div class=gxb>${b.join('')}</div>`;
const SHARE='<svg viewBox="0 0 24 24" aria-hidden=true><path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>',safari=navigator.standalone===false,link=()=>location.origin+location.pathname+'?goals&gid='+encodeURIComponent(C.set.gid||'');
const ago=n=>{const m=Math.floor((Date.now()-n)/M);return m<2?'just now':m<60?m+' minutes ago':m<720?'at '+tm(new Date(n)):'on '+new Date(n).toLocaleDateString('en-US',{month:'short',day:'numeric'})};
let bad='',more=0;
function state(){const q=localStorage.gq;if(!C.set.gid)return'gid';if(!on())return'off';if(live()&&!SCOPE.test(tok.s||'')||err=='perm'||q=='access_denied'&&!can())return'perm';if(!st.had)return'off';if(!can())return may()=='no'?'sign':'wait';return err=='api'?'api':'on'}
function ui(){const s=state(),top=solo&&/off|gid/.test(s)||/perm|sign|api/.test(s),dev=solo?'iPad':'phone',all=solo?B('all','Show the whole dashboard','gxq'):'',stop=B('stop','Stop syncing','gxq');document.body.classList.toggle('gxf',top);
 if(s=='gid')return solo?`<h4>Connect to your iPad</h4><p>On the iPad, open Goals and tap Show the code for my phone. Scan that code, or send the link here and paste it.</p><input data-gxi aria-label="Link from the iPad" placeholder="Paste the link" autocomplete=off autocapitalize=off autocorrect=off spellcheck=false>${bad?P(bad):''}${row(B('paste','Connect'),all)}`
  :`<h4>Use your goals on your phone</h4><p>This goes through your own Google Drive, so Google sign-in has to be set up first. Follow the Google steps in the <a href="https://github.com/AlexunderscoreM/standby-dash#google-sign-in-one-time-10-min" target=_blank rel="noopener noreferrer">setup guide</a>, then put your client ID in Config.</p>`;
 if(s=='off'){const stopped=C.set.gds===0;if(!solo)return`<h4>Use your goals on your phone</h4><p>See and change the same goals on both. They are kept in a private part of your own Google Drive.</p>${row(B('go','Set it up'))}`;
  if(safari&&!more&&!stopped)return`<h4>First, put Goals on your Home Screen</h4><ol><li>Tap ${SHARE} Share in Safari. If you don't see it, tap the three dots first.</li><li>Choose Add to Home Screen, then Add.</li><li>Open Goals from your Home Screen and connect Google there.</li></ol><p>Set your goals there too. Goals you make here in Safari don't move over.</p>${row(B('here','Use it in Safari instead','gxq'),all)}`;
  return`<h4>${stopped?'Syncing is off':'Connect to your iPad'}</h4><p>Sign in with the same Google account as on your iPad, and your goals show up here. Anything you change on one changes on the other.</p>${row(B('go','Connect Google'),all)}`}
 if(s=='perm')return`<h4>Google didn't give permission</h4><p>Your goals sync through a private part of your Google Drive. Tap Allow, and tick the Drive box if you see one. It can't see your other files.</p>${row(B('sign','Allow in Google'),stop,all)}`;
 if(s=='api')return`<h4>One switch left in Google</h4><p>Google Drive isn't turned on for your sign-in yet. Open the page below, tap Enable, wait a minute, then come back.</p>${row(`<a href="https://console.cloud.google.com/apis/library/drive.googleapis.com?project=${esc((/^\d+/.exec(C.set.gid)||[''])[0])}" target=_blank rel="noopener noreferrer">Turn on Google Drive API</a>`,B('try','Try again'),stop)}`;
 if(s=='sign')return`<h4>Sign in to keep syncing</h4><p>Google asks for this now and then. Your goals are saved here, and changes sync after you sign in.</p>${row(B('sign','Sign in to Google'),stop,all)}`;
 const off=navigator.onLine===false||err=='net',w=off?"Saved here. Syncs when you're online.":s=='wait'?going?'Connecting to Google':'Saved here. Syncs again once this screen has been left alone for a few minutes.':err=='room'?'Your Google storage is full, so changes stay here for now.':err=='old'?'Your other device has a newer version. Close this and open it again to catch up.':err?'Google is busy. Trying again soon.':!st.at?'Getting your goals':st.d?'Sending your change':'In sync, '+ago(st.at);
 return`<h4>${solo?'Your goals on both devices':'Your goals on your phone'}</h4>${P(w,!off&&s=='on'&&!err?'gxe gxs':'gxe')}${row(solo?'':B('code','Show the code for my phone',''),s=='wait'&&!off&&!going?B('sign','Sync now',''):'',stop,all)}`}
const draw=()=>{if(window.GPage&&GPage.draw)GPage.draw();docs.forEach(o=>o.draw&&o.draw())};

// --- the code for the phone ---
let z0=0;function shut(){clearTimeout(z0);const e=$('#gxq');if(e)e.remove()}
function code(){shut();let d='';QR(link()).forEach((r,y)=>r.forEach((c,x)=>{if(c&&!r[x-1]){let n=1;while(r[x+n])n++;d+=`M${x} ${y}h${n}v1h-${n}z`}}));const n=QR(link()).length,e=document.createElement('div');e.id='gxq';e.dataset.gx='q';e.setAttribute('role','dialog');e.setAttribute('aria-label','Code for your phone');
 e.innerHTML=`<div><div class=gxc><svg viewBox="-4 -4 ${n+8} ${n+8}" shape-rendering=crispEdges role=img aria-label="QR code with the link to your goals"><path fill="#fff" d="M-4-4h${n+8}v${n+8}h-${n+8}z"/><path fill="#000" d="${d}"/></svg></div><div><h2>Goals on your phone</h2><ol><li><b>Point the iPhone camera at the code</b><span>Open the link in Safari.</span></li><li><b>Tap Share, then Add to Home Screen</b></li><li><b>Open Goals from the Home Screen</b><span>Tap Connect Google and use the same account as here.</span></li></ol><div class=gxb>${B('copy','Copy link','')}${B('shut','Close')}</div><p>Can't scan it? Copy the link and send it to your phone.</p></div></div>`;
 document.body.append(e);z0=setTimeout(shut,10*M)} // a white square shouldn't stay on the wall
function copy(b){const s=link(),ok=()=>b.textContent='Copied',old=()=>{const a=document.createElement('textarea');a.value=s;a.style.position='fixed';a.style.top=0;document.body.append(a);a.focus();a.setSelectionRange(0,s.length);const k=document.execCommand('copy');a.remove();k?ok():prompt('Copy this link',s)};navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(s).then(ok,old):old()}

const DO={
 go(b,from){C.set.gds=1;save();if(can()){st.had=1;keep();err='';return run(1)}DO.sign(b,from)},
 sign(b,from){bye();try{sessionStorage.gxr=from!='plan'?'{"a":1}':JSON.stringify(solo?{v:'plan'}:{i:idx()})}catch{}signIn()},
 stop(){C.set.gds=0;save();clearTimeout(t);clearTimeout(t2);st={};seen={};text={};err='';keep()},try(){err='';fails=0;calm();run(1)},here(){more=1},code,copy,shut,
 all(){if(confirm('Show every page of the dashboard on this phone, not just your goals?')){bye();unsolo()}},
 paste(b){const v=b.closest('.gx').querySelector('[data-gxi]').value,m=/[\w-]+\.apps\.googleusercontent\.com/.exec(v);if(!m){bad="That doesn't look like the link from your iPad. Copy it there again.";return}bad='';document.activeElement.blur();C.set.gid=m[0];save();history.replaceState(null,'',location.pathname+'?goals&gid='+encodeURIComponent(m[0]))}};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-gx]');if(!b||document.body.classList.contains('edit'))return;e.stopPropagation();const f=DO[b.dataset.gx];if(!f)return;f(b);if(b.dataset.gx!='copy')draw()},true);
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&$('#gxq')){e.stopPropagation();shut()}else if(e.key=='Enter'&&e.target.closest&&e.target.closest('[data-gxi]')){DO.paste(e.target);draw()}},true);
return{ui,also,sync:now=>run(now?1:0),act:(k,from)=>{DO[k](null,from);draw()},info:()=>{const o=docs[1];return{s:state(),err,going,at:st.at,also:o&&{err:o.err,dirty:!!st[o.d]}}}}})();
