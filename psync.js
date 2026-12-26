'use strict';
/* The planner and Google. Loads after plan.js, before the planner's screens. Four jobs:
   1. plan.json beside goals.json in the app folder of the person's own Google Drive. gshare.js does the work, this only joins in (GShare.also). Nothing is written until the planner is set up on one of the devices.
   2. Events from every calendar ticked in Google Calendar -> Plan.cal(), from today 00:00. Kept in localStorage.pcal = {at, c: {calendar id: [events]}}, so an hour without a sign-in doesn't empty the plan. Never synced.
   3. Only when asked (Plan.data.set.out): planned blocks as events in the main calendar, so Apple Calendar can show them. One device does it: the one where it was switched on last. Each event carries who wrote it and since when
      (extendedProperties.private: dash, plan, blk = block id, by = device, ct = ms it was switched on there); a device that meets a newer ct stops by itself. The event id comes from the block id, so the same block can't end up there twice.
      localStorage.pw = {by, ct, mine: 1 while this device does it, sig, at: what was written last}. Events from past days are left alone, except when it is switched off.
   4. A banner when a planned block starts, in the reminder banner of gremind.js. C.set.pr = {on: 1, early: 0 | 1 also 5 minutes before}, localStorage.prs = what was shown.
   Permissions: a phone asks Google for the calendar only once the person wants to see it (C.set.gcr), and every device asks to write only for job 3 (C.set.gpw). Both flags go back when Google says no, because a quiet renewal that asks for something not granted fails, and the goals would stop syncing with it.
   localStorage.pask = the question Google was sent with: {k: 'cal' | 'out', was, gq, took, at}. */
window.PSync=(()=>{
const M=6e4,EVERY=5*M,API='https://www.googleapis.com/calendar/v3/',P=()=>window.Plan&&Plan.data&&Plan.data.set?Plan:null,set=()=>P()?P().data.set:{};
const get=k=>{try{return JSON.parse(localStorage[k])||null}catch{return null}},put=(k,v)=>{try{if(v==null)delete localStorage[k];else localStorage[k]=JSON.stringify(v);return true}catch{return false}};
const live=()=>!!(C.set.gid&&tok&&tok.e>Date.now()),has=s=>!!tok&&(!tok.s||new RegExp('calendar\\.'+s+'(\\s|$)').test(tok.s)),rd=()=>has('readonly'),wr=()=>!!(tok&&tok.s)&&has('events');
const wait=t=>new Promise(r=>setTimeout(r,t)),later=f=>{if(typeof f=='function')try{f()}catch(e){setTimeout(()=>{throw e})}},api={draw:null},draw=()=>{later(api.draw)};

// --- wall clock and real time ---
let wz,wf;const tz=()=>C.set.tz||Intl.DateTimeFormat().resolvedOptions().timeZone;
const wall=ms=>{if(!wf||wz!=tz()){wz=tz();wf=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:wz})}const o={};wf.formatToParts(new Date(ms)).forEach(p=>o[p.type]=p.value);return{day:o.year+'-'+o.month+'-'+o.day,m:+o.hour*60+ +o.minute}};
const utc=(d,m)=>Date.parse(d+'T00:00Z')+m*M,add=(d,n)=>new Date(utc(d,n*1440)).toISOString().slice(0,10),day=()=>P()&&P().day?P().day():Goals.day();
// minutes from a day's midnight -> ms. A time skipped by the clock change counts as an hour later
const ts=(d,m)=>{const z=utc(d,m),off=n=>{const w=wall(n);return utc(w.day,w.m)-Math.floor(n/M)*M};let n=z-off(z);n=z-off(n);const w=wall(n);return utc(w.day,w.m)==z?n:z-off(n-180*M)};
const iso=(d,m)=>new Date(utc(d,m)).toISOString().slice(0,19);

// --- asking Google. Throws net, sign, perm, api or busy; 404, 409 and 410 come back as {s} ---
async function call(method,path,body){const T=tok.t,a=new AbortController(),z=setTimeout(()=>a.abort(),2e4);let r,b;
 try{r=await fetch(API+path,{method,cache:'no-store',signal:a.signal,headers:{Authorization:'Bearer '+T,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});b=await r.text()}catch{throw Error('net')}finally{clearTimeout(z)}
 if(r.ok){if(!b)return{s:r.status,j:{}};try{const j=JSON.parse(b);return{s:j.status=='cancelled'?410:r.status,j}}catch{throw Error('busy')}}
 if([400,404,409,410].includes(r.status))return{s:r.status,j:{}};if(r.status==401){if(tok.t==T){tok.e=0;localStorage.g=JSON.stringify(tok)}throw Error('sign')}
 throw Error(r.status==403?/accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(b)?'api':/insufficient|SCOPE|requiredAccessLevel|forbidden"/i.test(b)?'perm':'busy':'busy')}
const pages=async(path,q)=>{const o=[];let t='';for(let i=0;i<20;i++){const r=await call('GET',path+'?'+new URLSearchParams(t?{...q,pageToken:t}:q));if(r.s>=400)throw Error('gone');o.push(...(r.j.items||[]));t=r.j.nextPageToken;if(!t)break}return o};
const code=e=>/^(net|sign|perm|api|busy|gone)$/.test(e.message)?e.message:(console.warn('plan sync',e),'busy');

// --- 2. calendar in ---
let rb=0,rerr='',rnext=0,rfail=0,given=null,rday='';
const reads=()=>!!(C.set.gid&&P()&&P().cal&&(!solo||C.set.gcr));
// one of Google's events -> what the plan needs, by day. An all-day event is only a note at the top: it takes no time
function shape(e,cal){if(!e.start||e.status=='cancelled'||((e.extendedProperties||{}).private||{}).dash||e.eventType=='workingLocation'||(e.attendees||[]).some(a=>a.self&&a.responseStatus=='declined'))return[];
 const t=e.summary||(e.visibility=='private'||!('summary'in e)&&!e.iCalUID?'Busy':'(no title)'),base={t,cal},o=[];
 if(e.start.date){const n=Math.max(1,Math.min(60,Math.round((Date.parse((e.end||{}).date||e.start.date)-Date.parse(e.start.date))/864e5)||1));for(let i=0;i<n;i++)o.push({id:e.id+(i?'~'+i:''),...base,day:add(e.start.date,i),a:0,b:1440,all:1,busy:0});return o}
 const A=Date.parse(e.start.dateTime);if(!(A>0))return[];const B=Math.max(A,Date.parse((e.end||{}).dateTime)||A+30*M),w=wall(A),z=wall(B),busy=e.transparency=='transparent'||B==A?0:1;
 let b=z.m+Math.round((Date.parse(z.day)-Date.parse(w.day))/864e5)*1440;if(b<=w.m)b=w.m+Math.max(5,Math.round((B-A)/M)); // the hour that happens twice, or no length at all
 // past noon of the next day: one piece a day
 if(b<=2160)return[{id:e.id,...base,day:w.day,a:w.m,b,all:0,busy}];
 for(let i=0,a=w.m;b>0&&i<60;i++,a=0,b-=1440)o.push({id:e.id+(i?'~'+i:''),...base,day:add(w.day,i),a,b:Math.min(1440,b),all:0,busy});return o}
// from the copy kept here to the plan: the same event in two calendars counts once
function give(){const c=get('pcal'),seen=new Map(),t=day();if(!P()||!P().cal)return;
 if(c&&reads())Object.keys(c.c||{}).forEach(k=>c.c[k].forEach(e=>{if(add(e.day,1)<t)return;const i=[e.day,e.a,e.b,e.all,e.t].join('|'),x=seen.get(i);if(!x)seen.set(i,e);else if(e.busy&&!x.busy)seen.set(i,e)}));
 const l=[...seen.values()].sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:a.a-b.a||(a.id<b.id?-1:1)),j=JSON.stringify(l);if(j!==given&&(given!=null||l.length)){given=j;P().cal(l)}}
async function read(now){if(rb||!reads()||document.hidden||!live()||!rd()||!now&&(!set().on||Date.now()<rnext&&rday==day()))return;
 rb=1;const was=rerr,t=day();let e='';try{const old=(get('pcal')||{}).c||{},q={singleEvents:'true',orderBy:'startTime',maxResults:'250',maxAttendees:'1',timeMin:new Date(ts(t,0)).toISOString(),timeMax:new Date(ts(add(t,Math.max(14,+set().days||0)),0)).toISOString()};
  let L=[];try{L=await pages('users/me/calendarList',{maxResults:'250'})}catch(x){if(!/perm|gone/.test(x.message))throw x}
  const main=L.find(c=>c.primary)||{id:'primary',primary:true},got={};
  await Promise.all([main,...L.filter(c=>c.selected&&!c.primary&&!c.deleted)].map(async c=>{try{got[c.id]=(await pages('calendars/'+encodeURIComponent(c.id)+'/events',q)).flatMap(e=>shape(e,c.primary?'Google Calendar':c.summaryOverride||c.summary||'Calendar'))}
   catch(x){if(c.primary||/^(sign|api)$/.test(x.message))throw x;if(old[c.id]&&x.message!='gone')got[c.id]=old[c.id]}})); // one calendar that fails keeps what it had, so its time doesn't look free
  put('pcal',{at:Date.now(),c:got});rday=t;rfail=0;rnext=Date.now()+EVERY;give()}catch(x){e=code(x);rfail++;rnext=Date.now()+Math.min(6*EVERY,M/2*Math.pow(2,rfail-1));rday=t}
 rb=0;rerr=e;if(e!=was||!e)draw()}

// --- 3. blocks out ---
let ob=0,oerr='',onext=0,ofail=0,joining=0,lastOut=null,ot=0;
const pw=()=>get('pw')||{},mine=()=>!!pw().mine,note=o=>put('pw',{...pw(),...o});
const claim=()=>{const p=pw();note({by:p.by||Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>(x%32).toString(32)).join(''),ct:Date.now(),mine:1,sig:'',at:0});onext=0};
// letters Google allows in an id: a to v and digits
const eid=(b,k)=>'dashp'+[...String(b)].map(c=>(c.charCodeAt(0)&1023).toString(32).padStart(2,'0')).join('')+(k?'v'+k:'');
function wanted(){const t=day(),end=add(t,+set().days||14),D=P().data,T=new Map(D.tasks.map(x=>[x.id,x])),o=new Map();
 D.blks.forEach(b=>{const x=T.get(b.tid);if(!x||b.x||b.st=='skip'||b.day<t||b.day>end||!(b.b>b.a))return;o.set(b.id,{summary:x.t,a:ts(b.day,b.a),b:ts(b.day,b.b),start:{dateTime:iso(b.day,b.a),timeZone:tz()},end:{dateTime:iso(b.day,b.b),timeZone:tz()}})});return o}
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)+s.length};
const E='calendars/primary/events',ours=q=>pages(E,{privateExtendedProperty:'plan=1',maxResults:'250',fields:'nextPageToken,items(id,status,summary,start,end,extendedProperties/private)',...q}).then(l=>l.filter(e=>e.status!='cancelled'&&((e.extendedProperties||{}).private||{}).plan=='1'&&/^dashp/.test(e.id)));
const prv=e=>e.extendedProperties.private,kill=async id=>{const r=await call('DELETE',E+'/'+id);if(r.s==400)throw Error('busy');await wait(150)};
async function write(now){const p=P();if(ob||!p||!p.data.blks||!mine()||!live()||!wr()||!now&&Date.now()<onext)return;const on=set().out==1;if(on&&!set().on)return;
 const w=on?wanted():new Map(),sig=on?hash(JSON.stringify([...w])):'',me=pw();if(on&&me.sig==sig&&Date.now()-me.at<216e5)return;
 ob=1;draw();let e='';const still=()=>{if((set().out==1)!=on||!mine())throw Error('stop')};
 try{const l=await ours(on?{timeMin:new Date(ts(day(),0)).toISOString()}:{});
  if(on&&l.some(x=>prv(x).by!=me.by&&+prv(x).ct>me.ct)){note({mine:0,sig:''});throw Error('stop')} // switched on somewhere else since then
  const by=new Map();for(const x of l){const k=prv(x).blk;if(!w.has(k)||by.has(k)){still();await kill(x.id)}else by.set(k,x)}
  for(const[k,x]of w){still();const h=by.get(k),body=id=>({id,status:'confirmed',summary:x.summary,description:'Planned with Dash. Change it there.',start:x.start,end:x.end,transparency:'transparent',reminders:{useDefault:false,overrides:[]},extendedProperties:{private:{dash:'1',plan:'1',blk:k,by:me.by,ct:String(me.ct)}}});
   if(h&&prv(h).by==me.by&&+prv(h).ct==me.ct&&h.summary==x.summary&&Date.parse(h.start.dateTime)==x.a&&Date.parse(h.end.dateTime)==x.b)continue;
   let s=404;if(h)s=(await call('PUT',E+'/'+h.id,body(h.id))).s;
   // Google keeps the id of a deleted event. Putting it again may bring it back; if not, the next id is used
   for(let i=0;s>=400&&s!=400&&i<20;i++){const id=eid(k,i);s=(await call('POST',E,body(id))).s;if(s==409)s=(await call('PUT',E+'/'+id,body(id))).s}
   if(s>=400&&s!=400)throw Error('busy');await wait(150)}
  if(on)note({sig,at:Date.now()});else{put('pw',null);C.set.gpw=0;save()}}
 catch(x){if(x.message!='stop')e=code(x)}
 ob=0;oerr=e;if(e){ofail++;onext=Date.now()+Math.min(30*M,M*Math.pow(2,ofail-1))}else{ofail=0;onext=Date.now()+15e3}draw()}
const soon=()=>{clearTimeout(ot);ot=setTimeout(()=>write(),6e3)};
// who switched it on? Only a change made here counts, not one that came from the other device
function watch(){const o=set().out==1?1:0;if(lastOut==null){lastOut=o;return}if(o==lastOut)return;lastOut=o;if(joining)return draw();if(o)claim();draw()}

// --- permissions ---
let no='';
function ask(k,took){if(navigator.onLine===false||!C.set.gid)return;const f=k=='cal'?'gcr':'gpw';if(!put('pask',{k,was:C.set[f]?1:0,gq:localStorage.gq?1:0,took:took?1:0,at:Date.now()}))return;C.set[f]=1;save();go()}
function go(){try{sessionStorage.gxr=JSON.stringify(solo?{v:'plan'}:{i:idx()})}catch{}signIn()}
// back from Google, or never went
{const q=get('pask');put('pask',null);if(q){const yes=live()&&(q.k=='cal'?rd():wr())&&Date.now()-q.at<9e5,f=q.k=='cal'?'gcr':'gpw';
 if(!yes){C.set[f]=q.was;save();if(Date.now()-q.at<9e5)no=q.k;if(!q.gq&&localStorage.gq)delete localStorage.gq; // the no was to this question, not to the renewal
  if(q.k=='out'&&!q.was){note({mine:0});if(!q.took&&P()&&set().out)P().setup({out:0})}}}}
// a permission that was taken back must not stop the renewal
const check=()=>{if(!live()||!tok.s||get('pask'))return;let c=0;if(C.set.gcr&&!rd())c=C.set.gcr=0,c=1;if(C.set.gpw&&!wr()){C.set.gpw=0;c=1}if(c){save();give();draw()}};check();

// --- 4. banner ---
const pr=()=>({on:1,early:0,...C.set.pr});let blast=0,up={};
const at=m=>GRemind.at([Math.floor(m/60)%24,m%60].map(x=>String(x).padStart(2,'0')).join(':'));
function bell(){if(document.hidden||!P()||!P().items||!window.GRemind||!GRemind.say)return;const d=day(),n=P().now(),r=pr(),now=Date.now(),watched=now-blast<9e4?(now-blast)/M:0,S=get('prs')||{},keep={};blast=now;if(!r.on||!set().on){Object.keys(up).forEach(k=>GRemind.say(k,null));up={};return}
 let hit=0;[[d,0],[add(d,-1),1440]].forEach(([y,o])=>P().items(y).forEach(x=>{if(x.k!='task'||x.day!=y||x.st||x.run||x.b-o<=n)return;const a=x.a-o,k='p:'+x.id,key=x.id+'@'+y+'@'+x.a,early=a>n;
  if(early&&!(r.early&&a-n<=5)||n-a>=10)return;const q=key+(early?'e':'');
  if(!S[q]){if(!early&&n-a>Math.max(2,watched+1))return;S[q]=now;hit=1}else if(S[q]<0)return;keep[k]=1;
  const off=()=>{const s=get('prs')||{};s[q]=-now;put('prs',s);delete up[k];GRemind.say(k,null)};up[k]=1;
  GRemind.say(k,{when:early?'In '+(a-n)+' min':'Now, until '+at(x.b),t:x.t,sub:early?at(x.a)+' to '+at(x.b):x.of>1?'Block '+x.n+' of '+x.of:'',acts:[early||!P().blk||!P().blk.start?null:['Start',()=>{off();P().blk.start(x.id)}],['Open',()=>{off();show()}],['Dismiss',off]].filter(Boolean)})}));
 Object.keys(up).forEach(k=>{if(!keep[k]){GRemind.say(k,null);delete up[k]}});if(hit){Object.keys(S).forEach(k=>{if(now-Math.abs(S[k])>1728e5)delete S[k]});put('prs',S)}}
function show(){if(solo&&window.GPage)GPage.home('plan');else{const i=C.pages.findIndex(p=>p.some(t=>t.t=='plan'));if($('#zoom').hidden&&i>=0)$('#pages').scrollTo({left:i*$('#pages').clientWidth});else zoomTo('plan')}if(window.PPage&&PPage.show)PPage.show(day())}

// --- what it says: {txt, act: {label, fn} or null} ---
const ago=n=>{const m=Math.floor((Date.now()-n)/M);return m<2?'just now':m<60?m+' minutes ago':m<720?'at '+tm(new Date(n)):'on '+new Date(n).toLocaleDateString('en-US',{month:'short',day:'numeric'})};
const A=(label,fn)=>({label,fn}),X=(txt,act)=>({txt,act:act||null}),CON='https://console.cloud.google.com/apis/library/calendar-json.googleapis.com';
function state(){const g=window.GShare&&GShare.info?GShare.info():{s:'off'},s=g.s,o=g.also||{},page=()=>GPage.home('today'),c=get('pcal'),off=navigator.onLine===false;
 if(P()&&P().full)return X("There is no room left on this device, so new changes won't last. Delete old tasks you don't need.");
 if(!C.set.gid)return solo?X('Saved on this phone only. Connect to your iPad to see the same plan on both.',A('Connect',page)):X('Saved on this device only. Set up Google to use your plan on your phone too.',A('Set it up',page));
 if(off)return X(s=='off'?'You are offline. Your plan is saved here.':"Saved here. Syncs when you're online.");
 if(s=='perm')return X("Google didn't give permission to sync. Tap Allow, and tick the Drive box if you see one.",A('Allow in Google',()=>GShare.act('sign','plan')));
 if(s=='api')return X("Google Drive isn't turned on for your sign-in yet, so your plan stays on this device.",A('Show me how',page));
 if(s=='sign')return X('Saved here. Sign in to Google to keep syncing.',A('Sign in',()=>GShare.act('sign','plan')));
 if(s=='wait')return g.going?X('Connecting to Google'):X('Saved here. Syncs again once this screen has been left alone for a few minutes.',A('Sync now',()=>GShare.act('sign','plan')));
 const e=o.err||g.err;if(s!='off'&&e)return e=='old'?X('Your other device has a newer version of the app. Open this one again to catch up.',A('Open again',()=>location.reload())):e=='room'?X('Your Google storage is full, so changes stay on this device for now. Make some room there first.',A('Try again',()=>GShare.act('try'))):X(e=='net'?"Saved here. Google can't be reached right now.":'Saved here. Google is busy. Trying again soon.',A('Try again',()=>GShare.act('try')));
 if(no=='cal'||reads()&&live()&&(!rd()||rerr=='perm'))return X("Google didn't give permission to read your calendar. Tap Allow, and tick the calendar box if you see one.",A('Allow in Google',()=>{no='';solo?ask('cal'):go()}));
 if(no=='out'||set().out&&mine()&&live()&&(!wr()||oerr=='perm'))return X(no=='out'||oerr=='perm'?"Google didn't give permission to add your plan to your calendar. Tap Allow, and tick the calendar box if you see one.":'Google needs your OK before planned blocks can go into your calendar.',A('Allow in Google',()=>{no='';out(1)}));
 if(reads()&&!live()&&(set().on||c))return X(c&&c.at?'Your Google Calendar is from '+ago(c.at).replace(/^at /,'')+'. Sign in to update it.':'Sign in to Google to see your calendar in the plan.',A('Sign in',go));
 if(rerr=='api'||oerr=='api')return X("Google Calendar isn't turned on for your sign-in yet. Open the page, tap Enable, wait a minute, then come back.",A('Open the page',()=>window.open(CON+'?project='+(/^\d+/.exec(C.set.gid)||[''])[0],'_blank','noopener')));
 if(reads()&&/busy|net/.test(rerr)&&rfail>2)return X("Couldn't get your Google Calendar"+(c&&c.at?'. Showing what it had '+ago(c.at):'')+'.',A('Try again',()=>read(1)));
 if(/busy|net/.test(oerr)&&ofail>2)return X("Couldn't add your plan to Google Calendar. Trying again soon.",A('Try now',()=>write(1)));
 const extra=set().out?ob?' Updating Google Calendar.':mine()?' Planned blocks are in Google Calendar.':' Your other device adds planned blocks to Google Calendar.':'',cal=solo&&!C.set.gcr&&P()&&P().cal?A('Show my Google Calendar',()=>ask('cal')):null;
 if(s=='off')return X('Saved on this device only.'+extra,A(solo?'Connect Google':'Use it on my phone',()=>solo?GShare.act('go','plan'):page()));
 return X((!g.at?'Getting your plan.':o.dirty?'Sending your change.':'In sync, '+ago(g.at)+'.')+extra,cal)}

// --- switches ---
const calendar=on=>{if(on==null)return reads();no='';if(on){if(!solo||C.set.gcr)return read(1);if(live()&&tok.s&&rd()){C.set.gcr=1;save();draw();return read(1)}return ask('cal')}if(solo){C.set.gcr=0;save();put('pcal',null);give();draw()}};
function out(on){if(on==null)return{on:!!set().out,here:mine()};if(!P())return;no='';const had=set().out==1,took=had&&!mine();if(!on){if(had)P().setup({out:0});return soon()}
 if(!had)P().setup({out:1});if(had||!mine())claim();watch();if(live()&&wr()){C.set.gpw=1;save();write(1)}else ask('out',took)}
const remind=o=>{if(o){C.set.pr={...pr(),...o};save();bell()}return pr()};

// --- joining in ---
if(P()){lastOut=set().out==1?1:0;
 // a setup that came along in the address (app.js)
 const n=get('plin');if(n){put('plin',null);if(!set().on&&P().import)try{P().import(n);if(n.slim&&P().replan)P().replan('restore')}catch(e){console.warn(e)}lastOut=set().out==1?1:0}
 give();if(P().on)P().on(()=>{watch();if(mine())soon();if(set().on&&!rday)setTimeout(read)});
 if(P().sync&&window.GShare&&GShare.also)GShare.also({n:'plan.json',id:'pid',d:'pd',sync:()=>P().sync,on:f=>P().on(f),empty:()=>!set().on,draw,in:d=>{joining=1;try{P().sync.in(d);watch()}finally{joining=0}}})}
const tick10=()=>{try{bell()}catch(e){console.warn(e)}},wake=()=>{if(document.hidden)return;rnext=Math.min(rnext,((get('pcal')||{}).at||0)+M);read();write();tick10();draw()};
setInterval(tick10,1e4);setInterval(()=>{check();read();write()},2e4);setTimeout(()=>{read();write();tick10()},400);
document.addEventListener('visibilitychange',wake);addEventListener('online',()=>{rnext=onext=0;wake()});addEventListener('offline',draw);addEventListener('pageshow',e=>{if(e.persisted){rb=ob=0;wake()}});
return Object.assign(api,{state,calendar,out,remind,refresh:()=>read(1),show,ts,wall})})();
