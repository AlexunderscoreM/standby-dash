'use strict';
/* Goals: the stored data and all the maths. No drawing here (gpage.js page, gmap.js mind map, gremind.js reminders). Loads after app.js.
   localStorage.gl = {v:1, g:[goal...], rev:[[day, text]...]}, a copy from an earlier day in localStorage.glb. Config backup carries it as `goals`.
   goal = {id, t title, why, plan ("When..., I will..."), area, start 'YYYY-MM-DD', due 'YYYY-MM-DD' or '', st 'active'|'paused'|'done'|'dropped', made ms, done ms or 0, note (written on finishing),
     subs:[{id, t, done ms or 0, due, subs:[...]}]   any depth
     num: null or {unit, from, to, log:[[day, value]...]}   one value per day, sorted; may go down (from > to)
     hab: null or {days:[0..6] weekdays, Sunday 0, log:{day:1}}
     rem:[{id, time 'HH:MM', days:[0..6], on, last day it was dismissed, cal '' or base event id: keep it in Google Calendar}], log:[[ms, text]...] notes}
   Goals and steps also carry o, a number that sorts them (kept by save, may be a fraction).
   Syncing two devices: Goals.sync, see below. When each thing was last changed is kept in localStorage.gl too, as t, so one write saves both.
   Change things only through the functions here: each one saves and tells the listeners. Days are calendar days in the dashboard's time zone. */
window.Goals=(()=>{
const DAY=864e5,clone=o=>JSON.parse(JSON.stringify(o)),id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const AREAS=['Health','Money','Career','School','Relationships','Personal','Creative','Home'];
const now=()=>api.clock?api.clock():Date.now();
let dz,dfm;const df=()=>dfm&&dz===C.set.tz?dfm:(dz=C.set.tz,dfm=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:C.set.tz})); // making one is slow, so it is kept
const day=(t=now())=>{const p={};df().formatToParts(new Date(t)).forEach(x=>p[x.type]=x.value);return p.year+'-'+p.month+'-'+p.day};
const num=d=>Date.UTC(+d.slice(0,4),d.slice(5,7)-1,+d.slice(8,10))/DAY,add=(d,n)=>new Date((num(d)+n)*DAY).toISOString().slice(0,10),wd=d=>(num(d)+4)%7,gap=(a,b)=>num(b)-num(a); // gap: days from a to b
const isDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(num(d))&&add(d,0)==d;
const days=a=>Array.isArray(a)&&a.length?[...new Set(a.map(Number).filter(x=>x>=0&&x<7&&x%1==0))].sort():[0,1,2,3,4,5,6];
const str=(x,n=300)=>String(x==null?'':x).trim().slice(0,n).trim(),ms=x=>{x=Math.floor(+x);return x>0&&x<2e14?x:0},key=x=>str(x,40).replace(/[^\w.-]/g,'')||id(),byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0,fin=x=>x!==''&&x!=null&&isFinite(x);
// make anything loaded or pasted safe to use
const ord=x=>x!=null&&x!==''&&isFinite(x)?+x:null,uniq=()=>{const h=new Set();return x=>{while(h.has(x.id))x.id=id();h.add(x.id)}};
const fixSub=s=>({id:key(s.id),t:str(s.t)||'Step',done:ms(s.done),due:isDay(s.due||'')?s.due:'',o:ord(s.o),subs:Array.isArray(s.subs)?s.subs.filter(x=>x&&x.t).map(fixSub):[]});
const walk=(a,f,p=null)=>a.forEach(s=>{f(s,p,a);walk(s.subs,f,s)}),sub=(g,i)=>{let r=null;walk(g.subs,(s,p,a)=>{if(s.id==i)r={s,p,a}});return r};
// a step with steps under it is done when all of those are, since the last of them was
const settle=a=>a.forEach(s=>{if(s.subs.length){settle(s.subs);s.done=s.subs.every(x=>x.done)?Math.max(...s.subs.map(x=>x.done)):0}});
function fix(g){const made=ms(g.made)||now(),o={id:key(g.id),t:str(g.t)||'Goal',why:str(g.why,1e3),plan:str(g.plan,500),area:str(g.area,40)||'Personal',start:isDay(g.start||'')?g.start:day(made),due:isDay(g.due||'')?g.due:'',st:/^(active|paused|done|dropped)$/.test(g.st)?g.st:'active',made,done:ms(g.done),note:str(g.note,2e3),o:ord(g.o),subs:Array.isArray(g.subs)?g.subs.filter(x=>x&&x.t).map(fixSub):[],num:null,hab:null,rem:[],log:(Array.isArray(g.log)?g.log.filter(x=>Array.isArray(x)):[]).map(x=>[ms(x[0]),str(x[1],2e3)]).filter(x=>x[1]).sort((a,b)=>a[0]-b[0])};
 walk(o.subs,uniq());settle(o.subs);o.done=o.st=='done'?o.done||now():0;if(o.due&&o.due<o.start)o.start=o.due;
 if(g.num&&fin(g.num.to)&&+g.num.to!=+(g.num.from||0)){const l=new Map();(Array.isArray(g.num.log)?g.num.log:[]).forEach(x=>{if(Array.isArray(x)&&isDay(x[0]||'')&&fin(x[1]))l.set(x[0],+x[1])});o.num={unit:str(g.num.unit,20),from:fin(g.num.from)?+g.num.from:0,to:+g.num.to,log:[...l].sort((a,b)=>a[0]<b[0]?-1:1)}}
 if(g.hab){const l={};Object.keys(g.hab.log||{}).forEach(d=>{if(isDay(d)&&g.hab.log[d])l[d]=1});o.hab={days:days(g.hab.days),log:l}}
 o.rem=(Array.isArray(g.rem)?g.rem:[]).filter(r=>r&&TIME.test(r.time)).map(r=>({id:key(r.id),time:r.time,days:days(r.days),on:r.on===false?false:true,last:isDay(r.last||'')?r.last:'',cal:CAL.test(r.cal||'')?String(r.cal):''}));o.rem.forEach(uniq());o.rem.sort(byId);return o}
const TIME=/^([01]\d|2[0-3]):[0-5]\d$/,CAL=/^[a-v0-9]{5,60}$/;
const load=x=>{const g=(x&&Array.isArray(x.g)?x.g:[]).filter(g=>g&&typeof g=='object').map(fix),r=new Map();g.forEach(uniq());(x&&Array.isArray(x.rev)?x.rev:[]).forEach(a=>{if(Array.isArray(a)&&isDay(a[0]||'')&&str(a[1],4e3))r.set(a[0],str(a[1],4e3))});return{v:1,g,rev:[...r].sort((a,b)=>a[0]<b[0]?-1:1)}};
const from=k=>{try{return JSON.parse(localStorage[k])}catch{return null}};
let D,L=[],full=false;
const tell=()=>L.forEach(f=>{try{f()}catch(e){setTimeout(()=>{throw e})}});

// --- syncing ---
/* Everything is a flat list of small facts, path -> value, and each fact remembers when it was last changed. Putting two lists together keeps the newer of each fact, so any device may merge any list in any order, as often as it likes, and all end up the same.
   Paths inside a goal: t why plan area start due made note o, st ('paused', 'dropped', or ms when done), s/ID (1) with /t /d due /p parent /o /x done, r/ID (1) with /t /d /on /c /l, n (1) with /s settings and /DAY, h (1) with /d and /DAY, l/MS note.
   A missing fact is the default (empty, active, not done). A step that has steps leaves out its own done.
   goal, s/ID, r/ID, n and h own what is under them: facts older than their owner's stamp are gone. So a delete wins over edits, and undo (a new stamp on owner and all under it) wins over the delete.
   S: goal id ('' = the reviews) -> {e stamp of the goal, on false = deleted, s stamps by path (missing = e), x facts that don't show as they are (a parent that is gone, leftovers under something deleted), f facts as shown, j the goal as JSON, hi newest stamp, js saved form} */
let S=new Map();const NOW_OK=176e10; // a clock before late 2025 is not set yet
const own=k=>{if(k[1]!='/')return'';const c=k[0];if(c=='n'||c=='h')return c;if(c=='l')return'';const i=k.indexOf('/',2);return i<0?'':k.slice(0,i)};
function flat(g){const f={},p=(k,v)=>{if(v!==''&&v!=null)f[k]=v};['t','why','plan','area','start','due','made','note','o'].forEach(k=>p(k,g[k]));if(g.st!='active')f.st=g.st=='done'?g.done:g.st;
 const go=(a,up)=>a.forEach(s=>{const k='s/'+s.id;f[k]=1;p(k+'/t',s.t);p(k+'/d',s.due);p(k+'/p',up);p(k+'/o',s.o);if(!s.subs.length&&s.done)f[k+'/x']=s.done;go(s.subs,s.id)});go(g.subs,'');
 g.rem.forEach(r=>{const k='r/'+r.id;f[k]=1;f[k+'/t']=r.time;f[k+'/d']=r.days.join('');if(!r.on)f[k+'/on']=0;p(k+'/c',r.cal);p(k+'/l',r.last)});
 if(g.num){f.n=1;f['n/s']=g.num.from+' '+g.num.to+' '+g.num.unit;g.num.log.forEach(l=>f['n/'+l[0]]=l[1])}
 if(g.hab){f.h=1;f['h/d']=g.hab.days.join('');Object.keys(g.hab.log).forEach(d=>f['h/'+d]=1)}
 g.log.forEach(l=>{let k='l/'+l[0];while(k in f)k+='_';f[k]=l[1]});return f}
const sorted=(a,b)=>a.o-b.o||byId(a,b),week=x=>[...x||''].map(Number);
// facts -> goal. Depends on nothing but the facts, so every device shows the same
function view(id,v){const made=v.made||1,g={id,t:v.t,why:v.why,plan:v.plan,area:v.area,start:v.start||new Date(made).toISOString().slice(0,10),due:v.due,st:v.st>0?'done':v.st,done:v.st>0?v.st:0,made,note:v.note,o:v.o||0,subs:[],num:v.n&&v['n/s']?{log:[]}:null,hab:v.h?{days:week(v['h/d']),log:{}}:null,rem:[],log:[]},s=Object.create(null),r=Object.create(null);
 if(g.num){const a=v['n/s'].split(' ');g.num.from=+a[0];g.num.to=+a[1];g.num.unit=a.slice(2).join(' ')}
 for(const k in v)if(k[1]=='/'&&v[k]!=null){const a=k.split('/'),c=a[0],m=c=='s'?s:c=='r'?r:0;if(m){if(v[c+'/'+a[1]])(m[a[1]]=m[a[1]]||{})[a[2]||'id']=a[2]?v[k]:a[1]}else if(c=='l')g.log.push([k,v[k]]);else if(c=='h'){if(g.hab&&a[1]!='d')g.hab.log[a[1]]=1}else if(g.num&&a[1]!='s')g.num.log.push([a[1],v[k]])}
 g.log=g.log.sort((a,b)=>parseInt(a[0].slice(2))-parseInt(b[0].slice(2))||a[0].length-b[0].length).map(l=>[parseInt(l[0].slice(2)),l[1]]);
 g.rem=Object.keys(r).map(i=>({id:i,time:r[i].t,days:week(r[i].d),on:r[i].on!==0,cal:r[i].c,last:r[i].l}));
 const n=Object.create(null),ids=Object.keys(s);ids.forEach(i=>{const x=s[i];n[i]={id:i,t:x.t||'Step',due:x.d,done:x.x,o:x.o||0,subs:[]}});
 // a parent that is gone, or a loop: up to the top
 ids.forEach(i=>{let q=s[i].p,c=0;while(q&&s[q]&&++c<200)q=s[q].p;(c<200&&n[s[i].p]||g).subs.push(n[i])});
 ids.forEach(i=>n[i].subs.sort(sorted));g.subs.sort(sorted);return fix(g)}
const flatRev=a=>{const f={};a.forEach(r=>f[r[0]]=r[1]);return f},viewRev=v=>Object.keys(v).filter(d=>v[d]!=null).sort().map(d=>[d,v[d]]);
const facts=r=>r.f||(r.f=r.j?r.rev?flatRev(JSON.parse(r.j)):flat(JSON.parse(r.j)):{}),at=(r,k)=>r.s[k]||(k in facts(r)?r.e:0),val=(r,k)=>k in r.x?r.x[k]:k in facts(r)?r.f[k]:null;
// numbers that keep a list in its order. Only what moved gets a new one, so moving one thing is one change
function order(a){const less=(x,y)=>x.o<y.o||x.o==y.o&&x.id<y.id;let ok=true;for(let i=0;i<a.length&&ok;i++)ok=a[i].o!=null&&(!i||less(a[i-1],a[i]));if(ok)return;
 const n=a.map(()=>0),p=[];let end=-1;a.forEach((x,i)=>{if(x.o==null)return;n[i]=1;p[i]=-1;for(let k=0;k<i;k++)if(n[k]>=n[i]&&less(a[k],x)){n[i]=n[k]+1;p[i]=k}if(end<0||n[i]>n[end])end=i}); // longest run already in order
 const keep=new Set();for(;end>=0;end=p[end])keep.add(end);
 for(let i=0;i<a.length;i++){if(keep.has(i))continue;let k=i;while(k<a.length&&!keep.has(k))k++;const lo=i?a[i-1].o:null,hi=k<a.length?a[k].o:null,c=k-i;for(let q=i;q<k;q++){a[q].o=lo==null?hi==null?q+1:hi-(k-q):hi==null?lo+q-i+1:lo+(hi-lo)*(q-i+1)/(c+1)}i=k-1}
 for(let i=1;i<a.length;i++)if(!less(a[i-1],a[i])){a.forEach((x,i)=>x.o=i+1);return}}
const orderAll=a=>{order(a);a.forEach(s=>orderAll(s.subs))};
// stamps from a time when this clock was days ahead: other devices refuse those, so they become now
const heal=(r,n)=>{if(n<NOW_OK||r.hi<=n+DAY)return false;const c=t=>t>n+DAY?n:t;r.hi=r.e=c(r.e);for(const k in r.s){r.s[k]=c(r.s[k]);if(r.s[k]>r.hi)r.hi=r.s[k]}r.js=null;return true};
function diff(i,f,j,n){let r=S.get(i);if(r)heal(r,n);const t=Math.max(n,r?r.hi+1:1);if(!r||!r.on){S.set(i,{e:t,on:true,s:{},x:{},f,j,hi:t,js:null});return}
 const o=facts(r),s=r.s,x=r.x;let hit=false;for(const k in f)if(o[k]!==f[k]){s[k]=t;delete x[k];hit=true}for(const k in o)if(!(k in f)){hit=true;const p=own(k);if(!p||p in f){s[k]=t;delete x[k]}}
 r.f=f;r.j=j;if(!hit)return;for(const k in s){const p=own(k);if(p&&s[p]>s[k]){delete s[k];delete x[k]}}
 for(const k in x){const p=own(k);if(!p||p in f){s[k]=t;delete x[k]}} // what the person saw while changing this goal is now the truth
 r.hi=t;r.js=null}
// compare the data with what it was and stamp the differences. all: everything counts as changed now
function stamp(all){const n=now(),live=new Set(D.g.map(g=>g.id));order(D.g);
 S.forEach((r,i)=>{if(!i||!r.on)return;if(!live.has(i)){heal(r,n);const t=Math.max(n,r.hi+1);S.set(i,{e:t,on:false,s:{},x:{},f:{},j:'',hi:t,js:null})}else if(all)r.on=false});
 D.g.forEach(g=>{const r=S.get(g.id);let j=JSON.stringify(g);if(r&&r.on&&r.j===j)return;orderAll(g.subs);j=JSON.stringify(g);diff(g.id,flat(g),j,n)});
 const r=S.get(''),j=JSON.stringify(D.rev);if(all){const t=Math.max(n,r.hi+1);for(const k in facts(r))r.s[k]=t;r.hi=t;r.js=null}if(r.j!==j)diff('',flatRev(D.rev),j,n)}
// saved form of the stamps: {id: [goal stamp, minus when deleted, {path: later by}, leftovers]}; nothing for a goal untouched since before syncing
function pack(i,r){if(r.js!=null)return r.js;const s={},f=facts(r);let n=0;for(const k in r.s)if(r.s[k]!=r.e||!(k in f)||k in r.x){s[k]=r.s[k]-r.e;n++}const x=Object.keys(r.x).length;return r.js=!n&&!x&&r.on&&r.e==1?'':JSON.stringify(i)+':'+JSON.stringify(x?[r.on?r.e:-r.e,s,r.x]:n?[r.on?r.e:-r.e,s]:[r.on?r.e:-r.e])}
// the list with its stamps. An unreadable one gives way to the copy from an earlier day, which has its own
function read(){const o=[from('gl'),(from('glb')||{}).d].find(x=>x&&typeof x=='object')||null,t=o&&o.t&&typeof o.t=='object'?o.t:{},int=n=>Number.isInteger(n),obj=x=>x&&typeof x=='object'?x:{};D=load(o);order(D.g);S=new Map();
 const rec=(i,j)=>{const a=Array.isArray(t[i])&&int(t[i][0])&&t[i][0]>0?t[i]:[1],r={e:a[0],on:true,s:{},x:obj(a[2]),f:null,j,hi:a[0],js:null},s=obj(a[1]);for(const k in s)if(int(s[k])&&s[k]>=0){r.s[k]=r.e+s[k];if(r.s[k]>r.hi)r.hi=r.s[k]}S.set(i,r);return r};
 rec('',JSON.stringify(D.rev)).rev=1;D.g.forEach(g=>{orderAll(g.subs);rec(g.id,JSON.stringify(g))});
 Object.keys(t).forEach(i=>{const a=t[i];if(i&&!S.has(i)&&Array.isArray(a)&&int(a[0])&&a[0]<0){t[i]=[-a[0],a[1],a[2]];rec(i,'').on=false}})}
function put(){const d=day(),t=[];S.forEach((r,i)=>{const p=pack(i,r);if(p)t.push(p)});
 try{if(localStorage.gl&&!(localStorage.glb||'').startsWith(`{"day":"${d}"`)){const o=from('gl');if(o)localStorage.glb=JSON.stringify({day:d,d:o})}}catch{} // no room for the copy must not stop the save
 try{localStorage.gl='{"v":1,"g":['+D.g.map(g=>S.get(g.id).j).join()+'],"rev":'+S.get('').j+',"t":{'+t.join()+'}}';full=false}catch{full=true}}
function save(all){stamp(all);put();tell()}
const one=v=>v===1,txt=n=>v=>typeof v=='string'&&v!==''&&str(v,n)===v,when=v=>typeof v=='number'&&v>0&&ms(v)===v,date=v=>typeof v=='string'&&isDay(v),nr=v=>typeof v=='number'&&isFinite(v),ID=/^[\w.-]{1,40}$/,idd=v=>typeof v=='string'&&ID.test(v),wk=v=>typeof v=='string'&&/^[0-6]{1,7}$/.test(v)&&days([...v]).join('')===v;
const RULE=Object.assign(Object.create(null),{t:txt(300),why:txt(1e3),plan:txt(500),area:txt(40),start:date,due:date,made:when,note:txt(2e3),o:nr,st:v=>v==='paused'||v==='dropped'||when(v),n:one,h:one,
 's/*':one,'s/*/t':txt(300),'s/*/d':date,'s/*/p':idd,'s/*/o':nr,'s/*/x':when,'r/*':one,'r/*/t':v=>typeof v=='string'&&TIME.test(v),'r/*/d':wk,'r/*/on':v=>v===0,'r/*/c':v=>typeof v=='string'&&CAL.test(v),'r/*/l':date,
 'n/s':v=>{const a=typeof v=='string'?v.split(' '):[],u=a.slice(2).join(' ');return a.length>2&&a[0]!==''&&a[1]!==''&&fin(a[0])&&fin(a[1])&&+a[0]!=+a[1]&&str(u,20)===u},'h/d':wk});
const rule=k=>{const a=k.split('/'),c=a[0];if(a.length<2||k=='n/s'||k=='h/d')return RULE[k];if(c=='s'||c=='r')return a.length<4&&ID.test(a[1])?RULE[c+'/*'+(a[2]!=null?'/'+a[2]:'')]:0;if(a.length>2)return 0;return c=='l'?/^\d{1,15}_{0,20}$/.test(a[1])&&txt(2e3):(c=='n'||c=='h')&&isDay(a[1])?c=='n'?nr:one:0};
const rank=v=>v==null?'':JSON.stringify(v),beats=(t,v,t0,v0)=>t>t0||t==t0&&v!==v0&&rank(v)>rank(v0); // same moment: a fixed choice
const same=(a,b)=>{const k=Object.keys(a);return k.length==Object.keys(b).length&&k.every(k=>a[k]===b[k])};
// a goal from all its facts and stamps
function make(i,e,on,s,v){const x={};let g=null,f={},hi=e;if(i)for(const k in s){const p=own(k);if(s[k]<e||p&&s[p]>s[k]){delete s[k];delete v[k]}}
 if(on){g=i?view(i,v):viewRev(v);f=i?flat(g):flatRev(g);for(const k in f)if(!(k in s)){s[k]=e;v[k]=null}}
 for(const k in s){if(s[k]>hi)hi=s[k];if(v[k]!==(k in f?f[k]:null))x[k]=v[k]}
 for(const k in s)if(s[k]==e&&k in f&&!(k in x))delete s[k];return{r:{e,on,s,x,f,j:on?JSON.stringify(g):'',hi,js:null,rev:i?0:1},g}}
function merge(doc){const m=doc&&doc.v===1&&doc.m;if(!m||typeof m!='object'||Array.isArray(m))return false;const K=Object.keys(m),lim=now()+DAY,W=new Map(),w=i=>W.get(i)||W.set(i,{e:null,m:{}}).get(i);if(K.length>3e5)return false;let size=0;
 for(const p of K){const a=m[p];if(!Array.isArray(a)||!Number.isInteger(a[0])||a[0]<1||a[0]>lim)continue;const t=a[0],v=a[1]===undefined?null:a[1];let i='',k;
  if(p.startsWith('v/')){k=p.slice(2);if(!isDay(k)||v!==null&&!txt(4e3)(v))continue}else if(p.startsWith('g/')){const c=p.indexOf('/',2);i=c<0?p.slice(2):p.slice(2,c);if(!i)continue;k=c<0?null:p.slice(c+1)}else continue;
  const r=S.get(i);if(k===null){if(ID.test(i)&&(v===1||v===null)&&(!r||beats(t,v,r.e,r.on?1:null)))w(i).e=[t,v];continue}
  if(r&&(t<r.e||!beats(t,v,at(r,k),val(r,k))||i&&own(k)&&t<at(r,own(k))))continue;if(i){const q=rule(k);if(!q||v!==null&&!q(v))continue}
  size+=p.length+(typeof v=='string'?v.length:8);if(size>4e6)return false;w(i).m[k]=[t,v]}
 const N=[];W.forEach((c,i)=>{const r=S.get(i);if(!r&&!c.e)return;const s={},v={};if(r){for(const k in facts(r)){s[k]=at(r,k);v[k]=val(r,k)}for(const k in r.s){s[k]=r.s[k];v[k]=val(r,k)}}for(const k in c.m){s[k]=c.m[k][0];v[k]=c.m[k][1]}
  N.push([i,r,make(i,c.e?c.e[0]:r.e,c.e?c.e[1]===1:r.on,s,v)])});if(!N.length)return false;
 const G=new Map(D.g.map(g=>[g.id,g]));let ch=false,rev=D.rev;N.forEach(([i,r,n])=>{const was=!!r&&r.on;if(was==n.r.on&&(!was||same(facts(r),n.r.f))){n.r.j=r?r.j:'';return}ch=true;if(!i)rev=n.g;else if(n.r.on)G.set(i,n.g);else G.delete(i)});
 N.forEach(([i,,n])=>S.set(i,n.r));if(ch)D={v:1,g:[...G.values()].sort(sorted),rev};put();if(ch)tell();return ch}
// everything as one plain list: {v:1, m:{'g/ID': [stamp, 1 or null when deleted], 'g/ID/path': [stamp, value or null], 'v/DAY': review}}. Same data, same text
function out(){const n=now(),m={},o={};let h=false;S.forEach((r,i)=>{if(heal(r,n))h=true;const b=i?'g/'+i+'/':'v/';if(i)m['g/'+i]=[r.e,r.on?1:null];for(const k in facts(r))m[b+k]=[at(r,k),val(r,k)];for(const k in r.s)m[b+k]=[r.s[k],val(r,k)]});
 let j;if(h||!kept&&(kept=true,(j=from('gl'))&&!j.t&&D.g.length))put();Object.keys(m).sort().forEach(k=>o[k]=m[k]);return{v:1,m:o}}
let kept=false; // ids given to old data that had none must be saved before they are sent
const get=i=>D.g.find(g=>g.id==i)||null,edit=(i,f)=>{const g=get(i);if(!g)return null;f(g);save();return g};

// --- the maths ---
const steps=g=>{let n=0,d=0;walk(g.subs,s=>{if(!s.subs.length){n++;if(s.done)d++}});return{n,done:d}};
const value=g=>g.num?(g.num.log.length?g.num.log[g.num.log.length-1][1]:g.num.from):null;
const habit=(g,t=day())=>{if(!g.hab)return null;const on=d=>g.hab.days.includes(wd(d)),h=d=>!!g.hab.log[d];let k=t,streak=0,best=0,run=0,miss=0,open=true;
 // streak: days kept in a row on the planned days. One miss is forgiven, two in a row end it; today doesn't count against you yet
 for(let i=0;i<3700&&k>=g.start||h(k);i++,k=add(k,-1)){if(h(k)){streak++;miss=0}else if(on(k)&&k!=t&&++miss>1)break}
 miss=0;const last=t;for(let d=g.start<last?g.start:last,i=0;d<=last&&i<3700;d=add(d,1),i++){if(h(d)){run++;miss=0;best=Math.max(best,run)}else if(on(d)&&d!=t&&++miss>1)run=0}
 const rate=n=>{let a=0,b=0;for(let i=0;i<n;i++){const d=add(t,-i);if(d<g.start)break;if(h(d)){a++;if(on(d))b++;else b++}else if(on(d)&&d!=t)b++}return b?a/b:null};
 return{today:h(t),planned:on(t),streak,best:Math.max(best,streak),rate30:rate(30),total:Object.keys(g.hab.log).length}};
// 0 to 1. Steps and a number count equally; a habit counts only when there is nothing else, as kept days out of the planned days up to the due date (or 66 days, the usual time to form one)
function progress(g){if(g.st=='done')return 1;const a=[],s=steps(g);if(s.n)a.push(s.done/s.n);if(g.num)a.push(Math.max(0,Math.min(1,(value(g)-g.num.from)/(g.num.to-g.num.from))));
 if(!a.length&&g.hab){let n=0;if(g.due){const k=gap(g.start,g.due)+1;for(let i=0;i<Math.min(k,3700);i++)if(g.hab.days.includes(wd(add(g.start,i))))n++}else n=66;a.push(Math.min(1,Object.keys(g.hab.log).length/Math.max(1,n)))}
 return a.length?a.reduce((x,y)=>x+y)/a.length:0}
// how it stands against its own calendar: {left days or null, time 0 to 1 or null, state 'done'|'paused'|'dropped'|'late'|'behind'|'ok'|'ahead'|'open' (no due date)}
function pace(g){const t=day();if(g.st!='active')return{left:null,time:null,state:g.st};if(!g.due)return{left:null,time:null,state:'open'};const len=Math.max(1,gap(g.start,g.due)),left=gap(t,g.due),time=Math.max(0,Math.min(1,1-left/len)),p=progress(g);
 return{left,time,state:left<0?'late':p>=1?'ahead':time<.05?'ok':p-time>.1?'ahead':p-time<-.15?'behind':'ok'}}
// next open step (deepest first, soonest due first)
const nextStep=g=>{const o=[];walk(g.subs,s=>{if(!s.subs.length&&!s.done)o.push(s)});return o.filter(s=>s.due).sort((a,b)=>a.due<b.due?-1:1)[0]||o[0]||null};
// what to do today, most pressing first: habits planned and not ticked, steps due by today
const today=()=>{const t=day(),o=[];D.g.filter(g=>g.st=='active').forEach(g=>{if(g.hab&&g.start<=t&&(g.hab.days.includes(wd(t))||g.hab.log[t]))o.push({g,k:'hab',t:g.t,done:!!g.hab.log[t],late:0});walk(g.subs,s=>{if(!s.subs.length&&s.due&&s.due<=t&&!s.done)o.push({g,k:'sub',s,t:s.t,done:false,late:gap(s.due,t)})})});return o.sort((a,b)=>a.done-b.done||b.late-a.late)};

const api={AREAS,clock:null,day,add,gap,wd,isDay,get all(){return D.g},get reviews(){return D.rev},get full(){return full},get,walk,sub,steps,value,habit,progress,pace,nextStep,today,
 on:f=>{L.push(f);return()=>L=L.filter(x=>x!=f)},
 add_:o=>{const g=fix({...o,id:'',made:now(),done:0,st:'active',o:null});D.g.push(g);save();return g},
 // change the plain fields, or num / hab / rem as a whole
 set:(i,o)=>{const k=D.g.findIndex(g=>g.id==i);if(k<0)return null;D.g[k]=fix({...D.g[k],...clone(o),id:i,o:D.g[k].o});save();return D.g[k]},
 finish:(i,note)=>edit(i,g=>{g.st='done';g.done=now();if(note!=null)g.note=str(note,2e3)}),
 state:(i,st)=>edit(i,g=>{g.st=st;g.done=st=='done'?g.done||now():0}),
 remove:i=>{const k=D.g.findIndex(g=>g.id==i);if(k<0)return null;const g=D.g.splice(k,1)[0];save();return()=>{if(!get(i)){D.g.splice(k,0,g);save()}}}, // returns an undo
 move:(i,to)=>{const k=D.g.findIndex(g=>g.id==i);if(k<0)return;const[g]=D.g.splice(k,1);D.g.splice(Math.max(0,Math.min(D.g.length,to)),0,g);save()},
 addSub:(i,t,due='',under='')=>{let n=null;edit(i,g=>{const p=under&&sub(g,under);if(!str(t))return;n=fixSub({t,due});(p?p.s.subs:g.subs).push(n);settle(g.subs)});return n},
 setSub:(i,s,o)=>edit(i,g=>{const r=sub(g,s);if(r)Object.assign(r.s,{t:o.t!=null?str(o.t)||r.s.t:r.s.t,due:o.due!=null?isDay(o.due)?o.due:'':r.s.due})}),
 // ticking a step ticks everything under it
 tick:(i,s,on)=>edit(i,g=>{const r=sub(g,s);if(!r)return;const v=on==null?!r.s.done:on,t=now();r.s.done=v?t:0;walk(r.s.subs,x=>x.done=v?x.done||t:0);settle(g.subs)}),
 delSub:(i,s)=>{const g=get(i);if(!g)return null;const r=sub(g,s);if(!r)return null;const k=r.a.indexOf(r.s),up=r.p&&r.p.id;r.a.splice(k,1);settle(g.subs);save();
  return()=>edit(i,g=>{if(sub(g,s))return;const p=up&&sub(g,up),h=new Set(),cut=a=>a.filter(x=>!h.has(x.id)&&(x.subs=cut(x.subs),true));walk(g.subs,x=>h.add(x.id));r.s.subs=cut(r.s.subs);(p?p.s.subs:g.subs).splice(k,0,r.s);settle(g.subs)})},
 moveSub:(i,s,by)=>edit(i,g=>{const r=sub(g,s);if(!r)return;const k=r.a.indexOf(r.s),n=Math.max(0,Math.min(r.a.length-1,k+by));r.a.splice(k,1);r.a.splice(n,0,r.s)}),
 log:(i,v,d=day())=>edit(i,g=>{if(!g.num||!fin(v)||!isDay(d))return;g.num.log=g.num.log.filter(x=>x[0]!=d).concat([[d,+v]]).sort((a,b)=>a[0]<b[0]?-1:1)}),
 keep:(i,d=day(),on)=>edit(i,g=>{if(!g.hab||!isDay(d)||d>day())return;const v=on==null?!g.hab.log[d]:on;if(v)g.hab.log[d]=1;else delete g.hab.log[d]}),
 note:(i,t)=>edit(i,g=>{if(str(t)){g.log.push([now(),str(t,2e3)]);g.log.sort((a,b)=>a[0]-b[0])}}),
 dismiss:(i,r,d=day())=>edit(i,g=>{const x=g.rem.find(x=>x.id==r);if(x)x.last=d}),
 review:t=>{if(str(t)){D.rev=D.rev.filter(r=>r[0]!=day()).concat([[day(),str(t,4e3)]]).sort((a,b)=>a[0]<b[0]?-1:1);save()}},
 export:()=>clone(D),import:x=>{if(!x||!Array.isArray(x.g))return false;D=load(x);save(true);return true},
 sync:{out,in:doc=>{try{return merge(doc)}catch(e){setTimeout(()=>{throw e});return false}}}};
read();
addEventListener('storage',e=>{if(e.key=='gl'){read();tell()}});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
return api})();
