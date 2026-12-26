'use strict';
/* Plan: the planner's data and scheduler. No drawing here (ppage.js timeline, pform.js forms, ptext.js words, psync.js Google and the second device). Loads after goals.js.
   A day is 'YYYY-MM-DD' in the dashboard's zone. Times are minutes from its midnight (a, b) on the wall clock, 0 <= a < 1440; b may pass 1440 and then the thing belongs to the day it starts.

   Plan.data (read only, change it only through the functions):
   set {on 0|1 setup finished, sleep:[7]{wake,bed} by weekday, Sunday 0 (bed at or before wake = after midnight), wind, ready, gap, chunk:{min,max}, brk, cap, fun (minutes a day kept for leisure, 0 = off), snap, days, when 'any'|'morning'|'afternoon'|'evening',
     meals:[{id,t,at 'HH:MM',len,flex,days,on}], color, cal, out, buf (percent added to every guess, 0)}
   secs [{id,t,c 0..7,hours:[{days,from,to,busy}],rest 0|1 (its tasks don't count as focus),off:{day:1} no fixed hours that day,o}]
   evs [{id,t,sec,day | rep:{days,from,until,every weeks},a,b,all,busy,go,back,place,note,skip:{day:1},move:{day:{day,a,b}}}]
   tasks [{id,t,sec,need,due,dueAt,from,pri,min,max,split,perDay,when,days,any 0|1 (may use hours outside its section's),gid,rep:null|{n,days,len},note,st,made day,log:[[day,minutes,blockId]]}]
   blks [{id,tid,day,a,b,lock,st ''|'done'|'skip',got,s ms when started or 0,x 1 = removed by hand, never shown}]
   meal {day:{mealId or 'fun':{a} or {skip:1}}}, night {day:{wake,bed}}: changes for one day

   Plan.items(day) -> [{id,ref (id of the object),k,t,sec,a,b,day (the day to pass back to functions),...}] sorted by a. k: sec (background, busy 0|1), sleep, wind, ready, meal (inSec: during fixed hours), ev, cal, go, task, brk, gap.
     fun ('Free time', ref 'fun'): what leisure tasks and events leave of set.fun that day, in the evening or in the leisure hours. Moves and skips like a meal (Plan.meal.move/skip/reset). Tasks with a date may use it when they would miss the date, unless it was moved by hand.
     task also: tid, n, of, lock, st, got, late 1 = past and nobody said how it went, run 1 = started, fix 1 = will not move by itself now. clash '' or words. prev 1 = began the day before (a < 0). ev and cal: all, busy, src 'own'|calendar name, rep.
     Functions that take the id of a meal or event also take the item's id.
   Plan.group(label,fn): everything changed inside fn is one undo step (none if nothing changed). Returns what fn returns.
   Every changing function saves, tells the listeners, replans what is needed and is one undo step. Plan.last = what the last replan did.
   replan(why,{dry,fresh}) -> {why,placed,moved,added:[blk],moves:[{id,tid,t,from:{day,a,b},to:{day,a,b}}],gone:[blk],short:[{tid,min,why,msg,fix:[{label,fn,args}]}]}. fresh: 1 plans everything not locked again from nothing.
   fix is worked out when read. Plan.fix(tid,i) applies one.

   Saved as localStorage.pl = {v:1,m:{path:[stamp,value|null]}}, a copy from an earlier day in localStorage.plb. Paths: set/KEY, sec/ID, ev/ID, task/ID, log/TASK/BLOCK, blk/ID (locked, started, done, skipped), auto (all other blocks as one set), meal/DAY, night/DAY.
   Two devices: newest stamp per path wins, null = deleted. The same doc goes through Plan.sync.out() and in(doc). */
window.Plan=(()=>{
const DAY=864e5,D1=1440,clone=o=>JSON.parse(JSON.stringify(o)),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),{min:lo2,max:hi2,floor,ceil,round,abs}=Math;
const ms=()=>api.clock?api.clock():Date.now();
let dz,dfm;const zf=()=>{const z=C.set.tz;return dfm&&dz===z?dfm:(OFF.clear(),dz=z,dfm=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:z}))};
const OFF=new Map(),wall=t=>{const p={};zf().formatToParts(new Date(t)).forEach(x=>p[x.type]=+x.value);return Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute)/6e4}; // wall clock minutes since 1970
let nT=-1,nW=0;const nowA=()=>{const t=floor(ms()/6e4);zf();if(t!==nT||dz!==nZ){nT=t;nZ=dz;nW=wall(t*6e4)}return nW};let nZ;
// days as whole numbers since 1970
const num=d=>Date.UTC(+d.slice(0,4),d.slice(5,7)-1,+d.slice(8,10))/DAY,SD=new Map(),str=n=>{let s=SD.get(n);if(!s)SD.set(n,s=new Date(n*DAY).toISOString().slice(0,10));return s},add=(d,n)=>str(num(d)+n),wdn=n=>((n+4)%7+7)%7,wd=d=>wdn(num(d));
const isDay=d=>typeof d=='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(d)&&!isNaN(num(d))&&str(num(d))==d,today=()=>floor(nowA()/D1),day=t=>t==null?str(today()):str(floor(wall(t)/D1)),now=()=>nowA()%D1;
const TIME=/^([01]\d|2[0-3]):[0-5]\d$/,hm=s=>+s.slice(0,2)*60+ +s.slice(3),ID=/^[\w.-]{1,80}$/;
// minutes of the wall clock that don't exist on this day (clocks go forward): [from,to] or null
function hole(n){zf();if(OFF.has(n))return OFF.get(n);const off=t=>wall(t)-t/6e4;let r=null,u=n*D1-off(n*DAY-12*36e5),t0=u,t1=u+1500;const o1=off(t0*6e4),o2=off(t1*6e4);
 if(o2>o1){while(t1-t0>1){const m=floor((t0+t1)/2);if(off(m*6e4)===o1)t0=m;else t1=m}r=[t1+o1,t1+o2]}OFF.set(n,r);return r}

// --- words ---
const len=m=>{m=round(m);const h=floor(m/60),r=m%60;return h&&r?h+' h '+r+' min':h?h+' h':r+' min'};
const time=m=>{m=((round(m)%D1)+D1)%D1;const h=floor(m/60),i=String(m%60).padStart(2,'0');return C.set.h24?String(h).padStart(2,'0')+':'+i:(h%12||12)+':'+i+(h<12?' AM':' PM')};
const W3=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],dn=d=>{const n=num(d),g=n-today();return g==0?'today':g==1?'tomorrow':g==-1?'yesterday':W3[wdn(n)]+', '+MO[+d.slice(5,7)-1]+' '+ +d.slice(8)};

// --- making loaded or typed data safe. The same input always gives the same output, two devices rely on it ---
const txt=(x,n=300)=>String(x==null?'':x).trim().slice(0,n).trim(),fin=x=>x!==''&&x!=null&&typeof x!='object'&&isFinite(x),int=(x,a,b,d)=>fin(x)?lo2(b,hi2(a,round(+x))):d,bit=(x,d=0)=>x==null||x===''?d:x&&x!=='0'?1:0,obj=x=>x&&typeof x=='object'&&!Array.isArray(x)?x:{},arr=x=>Array.isArray(x)?x:[];
const wks=(a,d=[0,1,2,3,4,5,6])=>{const r=[...new Set(arr(a).filter(fin).map(Number).filter(x=>x>=0&&x<7&&x%1==0))].sort();return r.length?r:d},some=a=>{const r=wks(a,null);return r&&r.length<7?r:null},tm=(x,d)=>TIME.test(x)?x:d,part=(x,d)=>/^(any|morning|afternoon|evening)$/.test(x)?x:d;
const key=(x,p='x',i=0)=>typeof x=='string'&&ID.test(x)||typeof x=='number'&&ID.test(x=String(x))?String(x):txt(x,80).replace(/[^\w.-]/g,'')||p+i,byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0,uniq=a=>{const h=new Set();return a.filter(x=>!h.has(x.id)&&h.add(x.id))};
const dayMap=(o,f)=>{const r={};o=obj(o);Object.keys(o).filter(isDay).sort().forEach(d=>{const v=f(o[d],d);if(v)r[d]=v});return r};
const night1=(x,d)=>({wake:tm(obj(x).wake,d.wake),bed:tm(obj(x).bed,d.bed)}),SL={wake:'07:00',bed:'23:00'};
const MEALS=[['breakfast','Breakfast','07:30'],['lunch','Lunch','12:30'],['dinner','Dinner','18:30']].map(m=>({id:m[0],t:m[1],at:m[2],len:30,flex:60,days:[0,1,2,3,4,5,6],on:1}));
const SET={on:x=>bit(x),sleep:x=>[0,1,2,3,4,5,6].map(i=>night1(Array.isArray(x)?x[i]:x,SL)),wind:x=>int(x,0,180,30),ready:x=>int(x,0,180,30),gap:x=>int(x,0,60,10),
 chunk:x=>{const o=obj(x),a=int(o.min,10,90,25);return{min:a,max:hi2(a,int(o.max,10,90,50))}},brk:x=>int(x,0,60,10),cap:x=>int(x,30,960,240),fun:x=>int(x,0,300,60),snap:x=>[5,10,15,30].includes(+x)?+x:5,days:x=>int(x,3,28,14),when:x=>part(x,'any'),
 meals:x=>x===undefined?clone(MEALS):uniq(arr(x).filter(m=>m&&typeof m=='object').slice(0,10).map((m,i)=>({id:m.id==='fun'?'meal-fun':key(m.id,'meal',i),t:txt(m.t,60)||'Meal',at:tm(m.at,'12:30'),len:int(m.len,5,180,30),flex:int(m.flex,0,240,60),days:wks(m.days),on:bit(m.on,1)}))),
 color:x=>bit(x,1),cal:x=>bit(x,1),out:x=>bit(x),buf:x=>int(x,0,100,0)};
const SECS=[['school','School'],['work','Work'],['leisure','Leisure'],['home','Everything else']].map((s,i)=>({id:s[0],t:s[1],c:i,hours:[],rest:s[0]=='leisure'?1:0,off:{},o:i}));
const fixSec=s=>{const id=key(s.id);return{id,t:txt(s.t,60)||'Section',c:int(s.c,0,7,0),hours:arr(s.hours).filter(h=>h&&TIME.test(h.from)&&TIME.test(h.to)&&h.from!=h.to).slice(0,30).map(h=>({days:wks(h.days),from:h.from,to:h.to,busy:bit(h.busy)})),rest:bit(s.rest,id=='leisure'?1:0),off:dayMap(s.off,x=>x?1:0),o:fin(s.o)?+s.o:99}};
const span=(o,l=60)=>{const a=int(o.a,0,D1-1,540);let b=fin(o.b)?round(+o.b):a+l;if(b==a)b=a+l;if(b<a)b+=D1;return{a,b:lo2(a+D1,hi2(a+5,b))}};
const fixEv=e=>{const r=e.rep&&typeof e.rep=='object'?e.rep:null,all=bit(e.all),s=all?{a:0,b:D1}:span(e),d=isDay(e.day)?e.day:'';if(!r&&!d)return null;
 return{id:key(e.id),t:txt(e.t)||'Event',sec:txt(e.sec,80),day:r?'':d,rep:r?{days:wks(r.days,d?[wd(d)]:undefined),from:isDay(r.from)?r.from:d,until:isDay(r.until)?r.until:'',every:int(r.every,1,8,1)}:null,a:s.a,b:s.b,all,busy:all?0:bit(e.busy,1),go:all?0:int(e.go,0,600,0),back:all?0:int(e.back,0,600,0),place:txt(e.place),note:txt(e.note,2e3),
  skip:r?dayMap(e.skip,x=>x?1:0):{},move:r?dayMap(e.move,(m,d)=>m&&typeof m=='object'?{day:isDay(m.day)?m.day:d,...span(m)}:0):{}}};
const fixTask=t=>{const r=t.rep&&typeof t.rep=='object'?{n:int(t.rep.n,1,21,1),days:some(t.rep.days),len:int(t.rep.len,5,720,int(t.need,5,720,60))}:null,mn=fin(t.min)&&+t.min>0?int(t.min,5,480,null):null,mx=fin(t.max)&&+t.max>0?hi2(mn||5,int(t.max,5,480,null)):null;
 return{id:key(t.id),t:txt(t.t)||'Task',sec:txt(t.sec,80),need:r?r.len:int(t.need,5,6e4,60),due:isDay(t.due)?t.due:'',dueAt:isDay(t.due)&&fin(t.dueAt)?int(t.dueAt,0,D1,null):null,from:isDay(t.from)?t.from:'',pri:int(t.pri,1,3,2),min:mn,max:mx,split:bit(t.split,1),perDay:fin(t.perDay)&&+t.perDay>0?int(t.perDay,5,D1,null):null,when:part(t.when,''),days:some(t.days),any:bit(t.any),gid:txt(t.gid,80),rep:r,note:txt(t.note,2e3),st:t.st=='done'?'done':'active',made:isDay(t.made)?t.made:''}};
const fixBlk=b=>{const s=span(b,30);return isDay(b.day)&&b.tid?{id:key(b.id),tid:txt(b.tid,80),day:b.day,a:s.a,b:s.b,lock:bit(b.lock),st:b.st=='done'||b.st=='skip'?b.st:'',got:b.st=='done'?int(b.got,0,D1,s.b-s.a):0,s:int(b.s,0,2e14,0),x:b.st=='skip'?bit(b.x):0}:null};
const fixMeal=o=>{const r={};o=obj(o);Object.keys(o).filter(k=>ID.test(k)).sort().forEach(k=>{const v=o[k];if(v&&v.skip)r[k]={skip:1};else if(v&&fin(v.a))r[k]={a:int(v.a,-D1,2*D1,720)}});return Object.keys(r).length?r:null};
const fixNight=o=>{const w=tm(obj(o).wake,''),b=tm(obj(o).bed,'');return w||b?{wake:w,bed:b}:null};
const fixLog=x=>Array.isArray(x)&&isDay(x[0])&&fin(x[1])&&+x[1]>0?[x[0],int(x[1],1,D1,1)]:null;
const packAuto=a=>a.map(b=>[b.id,b.tid,b.day,b.a,b.b]).sort((x,y)=>x[2]<y[2]?-1:x[2]>y[2]?1:x[3]-y[3]||(x[0]<y[0]?-1:1)),fixAuto=v=>packAuto(uniq(arr(v).filter(x=>Array.isArray(x)&&ID.test(x[0])&&ID.test(x[1])).slice(0,5e3).map(x=>fixBlk({id:x[0],tid:x[1],day:x[2],a:x[3],b:x[4]})).filter(Boolean)));
// one saved value as text, or '' if it makes no sense
function canon(k,v){const c=k.split('/'),p=c[0],i=c[1],own=(f,o)=>{if(c.length!=2||!ID.test(i)||!o||typeof o!='object')return'';const r=f({...o,id:i});return r?JSON.stringify(r):''},on=f=>c.length==2&&isDay(i)&&(v=f(v))?JSON.stringify(v):'';
 if(k=='auto')return Array.isArray(v)?JSON.stringify(fixAuto(v)):'';
 return p=='set'?c.length==2&&Object.prototype.hasOwnProperty.call(SET,i)&&v!==undefined&&v!==null?JSON.stringify(SET[i](v)):'':p=='sec'?own(fixSec,v):p=='ev'?own(fixEv,v):p=='task'?own(fixTask,v):p=='blk'?own(fixBlk,v):p=='meal'?on(fixMeal):p=='night'?on(fixNight):p=='log'&&c.length==3&&ID.test(i)&&ID.test(c[2])?(v=fixLog(v))?JSON.stringify(v):'':''}

// --- storage: a flat list of path -> [stamp, text or null when deleted] ---
let M=new Map(),D,V=0,EP=0,L=[],full=false,last=null;const U=[],R=[];
const PATH=/^(auto$|(set|sec|ev|task|blk|meal|night|log)\/)/,SURE=176e10,OLD=200*DAY; // a clock before late 2025 is not set yet
const blkSort=(x,y)=>x.day<y.day?-1:x.day>y.day?1:x.a-y.a||byId(x,y),solo=b=>b.lock||b.st||b.s||b.x;
function facts(d){const f=new Map(),j=JSON.stringify;for(const k in SET)f.set('set/'+k,j(d.set[k]));d.secs.forEach(s=>f.set('sec/'+s.id,j(s)));d.evs.forEach(s=>f.set('ev/'+s.id,j(s)));
 d.tasks.forEach(t=>{const{log,...o}=t;f.set('task/'+t.id,j(o));log.forEach(l=>f.set('log/'+t.id+'/'+l[2],j([l[0],l[1]])))});
 f.set('auto',j(packAuto(d.blks.filter(b=>!solo(b)))));d.blks.forEach(b=>{if(solo(b))f.set('blk/'+b.id,j(b))});for(const k in d.meal)f.set('meal/'+k,j(d.meal[k]));for(const k in d.night)f.set('night/'+k,j(d.night[k]));return f}
// facts -> data. Depends on nothing but the facts, so every device shows the same
function view(m){const d={v:1,set:{},secs:[],evs:[],tasks:[],blks:[],meal:{},night:{}},T=new Map(),B=new Set(),logs=[],bl=[];let auto=[];for(const k in SET)d.set[k]=SET[k](undefined);
 m.forEach((r,k)=>{if(r[1]===null||!PATH.test(k))return;const v=JSON.parse(r[1]),c=k.split('/'),p=c[0];if(p=='set')d.set[c[1]]=v;else if(p=='sec')d.secs.push(v);else if(p=='ev')d.evs.push(v);else if(p=='task'){v.log=[];T.set(v.id,v);d.tasks.push(v)}else if(p=='log')logs.push([c[1],[v[0],v[1],c[2]]]);else if(p=='blk')bl.push(v);else if(p=='auto')auto=v;else d[p][c[1]]=v});
 logs.forEach(l=>{const t=T.get(l[0]);if(t)t.log.push(l[1])});bl.forEach(b=>{if(T.has(b.tid)){B.add(b.id);d.blks.push(b)}});auto.forEach(x=>{if(T.has(x[1])&&!B.has(x[0])){B.add(x[0]);d.blks.push(fixBlk({id:x[0],tid:x[1],day:x[2],a:x[3],b:x[4]}))}});
 if(!d.secs.length)d.secs.push({...SECS[3],off:{},hours:[]});d.secs.sort((a,b)=>a.o-b.o||byId(a,b));d.evs.sort(byId);d.tasks.sort(byId);d.tasks.forEach(t=>t.log.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[2]<b[2]?-1:1));d.blks.sort(blkSort);
 ['meal','night'].forEach(p=>{const o={};Object.keys(d[p]).sort().forEach(k=>o[k]=d[p][k]);d[p]=o});return d}
// text of every fact in {path:[stamp,value]} form; drops what is broken, deletions nobody needs any more and blocks over a year old
function load(o){const m=new Map(),n=ms(),old=n>SURE?str(floor(n/DAY)-400):'';if(o&&typeof o.m=='object'&&o.m)for(const k in o.m){const r=o.m[k];if(!Array.isArray(r)||!Number.isInteger(r[0])||r[0]<1||!PATH.test(k))continue;if(r[1]==null){if(r[0]>n-OLD||n<SURE)m.set(k,[r[0],null]);continue}const j=canon(k,r[1]);if(j&&!stale(k,j,old))m.set(k,[r[0],j])}return m}
const stale=(k,j,old)=>k.startsWith('blk/')?JSON.parse(j).day<old:/^(meal|night)\//.test(k)&&k.slice(-10)<old;
// a new device starts with the defaults, stamped so that anything real wins over them
const seed=m=>{for(const k in SET)if(!m.has('set/'+k))m.set('set/'+k,[1,JSON.stringify(SET[k](undefined))]);SECS.forEach(s=>{if(!m.has('sec/'+s.id))m.set('sec/'+s.id,[1,JSON.stringify(s)])});if(!m.has('auto'))m.set('auto',[1,'[]']);return m};
const from=k=>{try{return JSON.parse(localStorage[k])}catch{return null}},good=x=>x&&typeof x=='object'&&!Array.isArray(x)&&(x.m&&typeof x.m=='object'||x.set||Array.isArray(x.tasks));
function read(){const b=from('plb'),x=[from('pl'),b&&b.d].find(good);M=new Map();try{if(x)M=x.m?load(x):new Map([...facts(plain(x))].map(([k,j])=>[k,[ms(),j]]))}catch(e){M=new Map()}seed(M);D=view(M);V++}
function text(){const p=[];M.forEach((r,k)=>p.push(JSON.stringify(k)+':['+r[0]+','+(r[1]===null?'null':r[1])+']'));return'{"v":1,"m":{'+p.join()+'}}'}
function put(){const d=day();try{if(localStorage.pl&&!(localStorage.plb||'').startsWith(`{"day":"${d}"`)&&good(from('pl')))localStorage.plb=`{"day":"${d}","d":${localStorage.pl}}`}catch{} // no room for the copy must not stop the save
 try{localStorage.pl=text();full=false}catch{full=true}}
const tell=()=>G?G.told=1:L.slice().forEach(f=>{try{f()}catch(e){setTimeout(()=>{throw e})}});
// compare the data with what it was, stamp the differences, save. Returns [[path, before, after]...]
function commit(at){const n=ms(),f=facts(D),ch=[];let h=0;if(at)M.forEach(r=>{if(r[0]>h)h=r[0]});const set=(k,r,j)=>{ch.push([k,r?r[1]:null,j]);let o=r?r[0]:0;if(o>n+DAY&&n>SURE)o=n;M.set(k,[at?h+1:hi2(n,o+1),j])};
 f.forEach((j,k)=>{const r=M.get(k);if(!r||r[1]!==j)set(k,r,j)});M.forEach((r,k)=>{if(r[1]!==null&&!f.has(k))set(k,r,null)});D=view(M);V++;if(ch.length)put();return ch}
let busy=0,G=null; // G: the steps of an open group
const step=e=>{if(G){G.push(e);return}U.push(e);if(U.length>60)U.shift();R.length=0;tell()};
// several changes as one undo step. Listeners hear about it once, at the end
function group(label,f){if(G||busy)return f();const g=G=[];try{return f()}finally{G=null;const m=new Map();g.forEach(e=>e.ch.forEach(c=>{const o=m.get(c[0]);if(o)o[2]=c[2];else m.set(c[0],c.slice())}));const ch=[...m.values()].filter(c=>c[1]!==c[2]);if(ch.length)step({label:txt(label,80)||g[0].label,ch,ep:g[0].ep});else if(g.length||g.told)tell()}}
// did f change anything besides the plan itself?
const same=()=>{const f=facts(D);let n=0;for(const[k,j]of f){const r=M.get(k);if(!r||r[1]!==j)return false}M.forEach((r,k)=>{if(r[1]!==null&&!f.has(k))n++});return!n};
// one change by the person: f changes D, then the plan is repaired and all of it becomes one undo step
function act(label,f,o={}){if(busy)return f();busy=1;V++;let r,ch;try{r=f();if(r===null||r===false){D=view(M);V++;return r}if(o.edit!==0&&!o.still&&same()){D=view(M);V++;last={why:label,placed:0,moved:0,added:[],moves:[],gone:[],get short(){return state().short}};return r}if(!o.still)last=run({why:label,edit:1,...o});ch=commit()}catch(e){D=view(M);V++;throw e}finally{busy=0}
 if(ch.length)step({label,ch,ep:EP});return r}
// a change nobody asked for (a new day, Google's events, the other device): no undo step
function quiet(why,at){if(busy)return false;busy=1;let ch;V++;try{last=run({why,edit:!/^(New day|Due time)$/.test(why)});ch=commit(at)}catch(e){D=view(M);V++;throw e}finally{busy=0}if(ch.length)EP++;return ch.length>0}
function flip(A,B){if(G)return'';const u=A.pop();if(!u)return'';hold=0;const n=ms(),out=[];u.ch.forEach(([k,to,was])=>{const r=M.get(k),c=r?r[1]:null;if(c===to||k!='auto'&&c!==was)return;M.set(k,[hi2(n,(r?r[0]:0)+1),to]);out.push([k,c,to])});
 D=view(M);V++;if(u.ep!=EP){last=run({why:u.label,edit:1});commit().forEach(c=>{const o=out.find(x=>x[0]==c[0]);if(o)o[2]=c[2];else out.push(c)})}else put();
 if(!out.length)return flip(A,B);B.push({label:u.label,ch:out,ep:EP});tell();return u.label}

// --- finding things ---
const task=i=>D.tasks.find(t=>t.id==i)||null,blk=i=>D.blks.find(b=>b.id==i)||null,secOf=i=>D.secs.find(s=>s.id==i)||D.secs.find(s=>s.id=='home')||D.secs[0],ref=(p,i)=>{const m=typeof i=='string'&&i.startsWith(p+':')?i.split(':'):null;return m?{id:m[1],day:m[2]}:{id:String(i==null?'':i),day:''}};
const absA=b=>num(b.day)*D1+b.a,absB=b=>num(b.day)*D1+b.b,logged=t=>t.log.reduce((s,l)=>s+l[1],0),FRZ=30;let frz=FRZ,hold=0; // hold: running late, nothing new starts before this

const live=b=>!b.st&&!b.x,fixed=(b,N)=>b.lock||b.s||b.st=='done'||absA(b)<N+frz&&!pushed(b,N); // blocks the planner leaves where they are

// a block that was started takes the time it needs: anything not locked that is in its way moves, however soon it is
const pushed=(b,N)=>{const c=cache();if(!c.go)c.go=D.blks.filter(x=>x.s&&!x.st&&absB(x)>N);return absB(b)>N&&c.go.some(x=>{const g=x.tid==b.tid?D.set.brk:hi2(D.set.gap,D.set.brk);return x.id!=b.id&&absA(b)<absB(x)+g&&absB(b)+g>absA(x)})};
// --- what a day looks like before any task. Everything is in minutes since 1970 on the wall clock ---
let CAL=[],cb=null,kv='',kc=null;
const cache=()=>{const k=V+' '+nowA()+' '+frz+dz;if(k!==kv){kv=k;const p=kc;kc={base:p&&p.v===V&&p.z===dz?p.base:new Map(),meal:new Map(),pin:null,it:new Map(),v:V,z:dz}}return kc};
const calOn=n=>{if(!cb){cb=new Map();CAL.forEach(e=>{const A=num(e.day)*D1+e.a,B=num(e.day)*D1+e.b;for(let x=floor(A/D1),i=0;x*D1<B&&i<62;x++,i++){let l=cb.get(x);if(!l)cb.set(x,l=[]);l.push({A,B,e})}})}return cb.get(n)||[]};
const wakeAt=n=>{const o=D.night[str(n)],s=D.set.sleep[wdn(n)];return n*D1+hm(o&&o.wake||s.wake)},bedAt=n=>{const o=D.night[str(n)],s=D.set.sleep[wdn(n)],b=n*D1+hm(o&&o.bed||s.bed);return b<=wakeAt(n)?b+D1:b};
function base(n){const m=cache().base;let r=m.get(n);if(r)return r;const d=str(n),n0=n*D1,w=wdn(n),W=wakeAt(n),nx=wakeAt(n+1),Z=hi2(W,lo2(bedAt(n),nx)),ev=[],band=[];
 D.evs.forEach(e=>{const put=(x,a,b)=>ev.push({A:n0+a,B:n0+b,go:e.go,back:e.back,id:'e:'+e.id+':'+x,ref:e.id,day:x,t:e.t,sec:e.sec,all:e.all,busy:e.busy,src:'own',rep:e.rep?1:0,own:e});
  if(!e.rep){if(e.day==d)put(d,e.a,e.b);return}const p=e.rep;for(const x in e.move)if(e.move[x].day==d&&!e.skip[x])put(x,e.move[x].a,e.move[x].b);
  if(!p.days.includes(w)||p.from&&d<p.from||p.until&&d>p.until||e.skip[d]||e.move[d])return;if(p.every>1&&p.from&&(floor((n+3)/7)-floor((num(p.from)+3)/7))%p.every)return;put(d,e.a,e.b)});
 calOn(n).forEach(({A,B,e})=>ev.push({A,B,go:0,back:0,id:'c:'+e.id,ref:e.id,day:e.day,t:e.t,sec:'',all:e.all,busy:e.busy&&D.set.cal&&!e.all?1:0,src:e.cal||'Calendar',cal:1,rep:0}));
 D.secs.forEach(s=>s.hours.forEach((h,i)=>{if(!h.days.includes(w)||h.busy&&s.off[d])return;const a=hm(h.from),b=hm(h.to);band.push({A:n0+a,B:n0+(b<=a?b+D1:b),sec:s.id,t:s.t,busy:h.busy,id:'h:'+s.id+':'+d+':'+i})}));
 m.set(n,r={n,W,Z,nx,ev,band,hole:hole(n)});return r}
// blocks that stay put, by day: meals are planned around them
const pins=()=>{const c=cache();if(!c.pin){const N=nowA();c.pin=new Map();D.blks.forEach(b=>{if(b.x||b.st=='skip'||!fixed(b,N))return;const n=num(b.day);let l=c.pin.get(n);if(!l)c.pin.set(n,l=[]);l.push([absA(b),absB(b)])})}return c.pin};
// the start nearest to z, at most f away, for l minutes with g around it, inside W to Z
const nearest=(o,z,l,f,g,W,Z)=>{let best=null;const all=[z,...o.map(i=>ceil((i[1]+g)/5)*5),...o.map(i=>floor((i[0]-g-l)/5)*5)];for(const a of all){const q=abs(a-z);if(q>f||a<W||a+l>Z||best!=null&&(q>abs(best-z)||q==abs(best-z)&&a>=best))continue;if(o.every(i=>a+l+g<=i[0]||a>=i[1]+g))best=a}return best};
// free time put somewhere by hand: [from,to] or null
const funHand=n=>{const m=(D.meal[str(n)]||{}).fun;return m&&m.a!=null&&D.set.fun?[n*D1+m.a,n*D1+m.a+D.set.fun]:null};
// the meals of the waking day n: [{A,B,id,t,day,moved,inSec}], as near to their time as things allow. miss: those with no room
function meals(n){const m=cache().meal;let r=m.get(n);if(r)return r;r=[];r.miss=[];const list=D.set.meals.filter(x=>x.on&&x.days.includes(wdn(n)));if(!list.length){m.set(n,r);return r}
 const s=D.set,d=str(n),g=s.gap,b=base(n),mv=D.meal[d]||{},hard=[],soft=[];let W=b.W+s.ready,Z=b.Z-s.wind;if(Z-W<60){W=b.W;Z=b.Z}
 for(let x=n-1;x<=n+2;x++){const q=base(x);q.ev.forEach(e=>{if(e.busy)hard.push([e.A-e.go,e.B+e.back])});q.band.forEach(e=>{if(e.busy)soft.push([e.A,e.B])});if(q.hole)hard.push(q.hole);const h=funHand(x);if(h)hard.push(h);(pins().get(x)||[]).forEach(p=>hard.push(p))}
 const near=(o,z,l,f,g)=>nearest(o,z,l,f,g,W,Z);
 list.map(x=>{let z=n*D1+hm(x.at);if(mv[x.id]&&mv[x.id].a!=null)return[x,n*D1+mv[x.id].a,1];if(z<W&&z+D1+x.len<=Z)z+=D1;const c=hi2(W,lo2(Z-x.len,z));return[x,c,abs(c-z)>180?-1:0]}).sort((a,b)=>b[2]-a[2]||a[1]-b[1]).forEach(([x,z,k])=>{
  if(k<0||mv[x.id]&&mv[x.id].skip)return;const o={id:'m:'+x.id+':'+d,ref:x.id,day:d,t:x.t,moved:k,inSec:0};let a=z,l=x.len;
  if(!k){a=near(hard.concat(soft),z,l,x.flex,g);if(a==null)a=near(hard.concat(soft),z,l,x.flex,0);if(a==null&&(a=near(hard,z,l,x.flex,0))!=null)o.inSec=1;if(a==null&&l>15){l=15;a=near(hard,z,l,x.flex,0)}if(a==null){r.miss.push(o);return}}
  if(!o.inSec)o.inSec=soft.some(i=>a<i[1]&&a+l>i[0])?1:0;o.A=a;o.B=a+l;hard.push([a,a+l]);r.push(o)});
 r.sort((a,b)=>a.A-b.A);m.set(n,r);return r}
const merge=a=>{a.sort((x,y)=>x[0]-y[0]);const r=[];a.forEach(i=>{const l=r[r.length-1];if(l&&i[0]<=l[1])l[1]=hi2(l[1],i[1]);else r.push([i[0],i[1]])});return r},minus=(a,b)=>{const r=[];let j=0;a.forEach(([s,e])=>{while(j<b.length&&b[j][1]<=s)j++;for(let k=j;k<b.length&&b[k][0]<e;k++){if(b[k][0]>s)r.push([s,b[k][0]]);s=hi2(s,b[k][1])}if(s<e)r.push([s,e])});return r},cross=(a,b)=>{const r=[];let i=0,j=0;while(i<a.length&&j<b.length){const s=hi2(a[i][0],b[j][0]),e=lo2(a[i][1],b[j][1]);if(s<e)r.push([s,e]);if(a[i][1]<b[j][1])i++;else j++}return r};
// taken stretches from day x to y (not tasks), each with g minutes kept around it
function taken(x,y,g){const o=[];for(let n=x-1;n<=y+1;n++){const b=base(n);b.ev.forEach(e=>{if(e.busy)o.push([e.A-e.go-g,e.B+e.back+g])});b.band.forEach(e=>{if(e.busy)o.push([e.A-g,e.B+g])});meals(n).forEach(e=>o.push([e.A-g,e.B+g]));const h=funHand(n);if(h)o.push([h[0]-g,h[1]+g]);if(b.hole)o.push(b.hole)}return merge(o)}
const awake=(x,y,ed)=>{const o=[];for(let n=x-1;n<=y+1;n++){const b=base(n),s=ed?b.W+D.set.ready:b.W,e=ed?b.Z-D.set.wind:b.Z;if(s<e)o.push([s,e])}return merge(o)};
// free time of the waking day n: [from,to] or null. bl: all blocks around it as [A,B,leisure]. What leisure already has that day counts
function funAt(n,bl){const s=D.set;if(!s.fun||(D.meal[str(n)]||{}).fun&&D.meal[str(n)].fun.skip)return null;const h=funHand(n);if(h)return h;const b=base(n),g=s.gap,W=b.W+s.ready,Z=b.Z-s.wind;let need=s.fun;const got=(A,B)=>{if(A>=b.W&&A<b.nx)need-=B-A};
 const c=cache();if(!c.fs)c.fs=new Map();let q0=c.fs.get(n);if(!q0){const o=[],open=[];for(let x=n-1;x<=n+1;x++){const q=base(x);q.ev.forEach(e=>{if(!e.busy)return;o.push([e.A-e.go,e.B+e.back]);if(e.sec&&secOf(e.sec).rest)got(e.A,e.B)});q.band.forEach(e=>{const r=secOf(e.sec).rest;if(e.busy){o.push([e.A,e.B]);if(r)got(e.A,e.B)}else if(r&&x==n)open.push([e.A,e.B])});meals(x).forEach(e=>o.push([e.A,e.B]));if(q.hole)o.push(q.hole)}
  const win=cross(merge(open),[[W,Z]]);win.push([hi2(W,lo2(n*D1+1020,Z-300)),Z]);c.fs.set(n,q0={o:merge(o).filter(i=>i[0]<Z+60&&i[1]>W-60),win,need})}
 need=q0.need;const o=q0.o.slice(),win=q0.win;bl.forEach(x=>{if(x[2])got(x[0],x[1]);if(x[0]<b.nx&&x[1]>b.W)o.push([x[0],x[1]])});need=floor(need/5)*5;if(need<lo2(15,s.fun))return null;
 for(const l of need>=40?[need,ceil(need/10)*5]:[need])for(const w of win){if(w[1]-w[0]<l)continue;const z=hi2(w[0],lo2(w[1]-l,ceil((Z-l-60)/5)*5));let a=nearest(o,z,l,D1,g,w[0],w[1]);if(a==null)a=nearest(o,z,l,D1,0,w[0],w[1]);if(a!=null)return[a,a+l]}return null}
const near3=(n,by)=>{const l=[];for(let x=n-1;x<=n+1;x++)(by.get(x)||[]).forEach(b=>l.push(b));return l};
// free time as it is now, from today on
const funs=n=>{const c=cache();if(n<today())return null;if(!c.fun){c.fun=new Map();c.fb=new Map();D.blks.forEach(b=>{if(b.x||b.st=='skip')return;const x=num(b.day),t=task(b.tid);let l=c.fb.get(x);if(!l)c.fb.set(x,l=[]);l.push([absA(b),absB(b),t&&secOf(t.sec).rest])})}if(!c.fun.has(n))c.fun.set(n,funAt(n,near3(n,c.fb)));return c.fun.get(n)};
// what events leave of the sleep after the waking day n, in minutes
const slept=n=>{const b=base(n),o=[];if(b.nx<=b.Z)return 0;for(let x=n;x<=n+1;x++)base(x).ev.forEach(e=>{if(e.busy)o.push([e.A-e.go,e.B+e.back])});return minus([[b.Z,b.nx]],merge(o)).reduce((s,i)=>s+i[1]-i[0],0)};
// the morning after a night that lost an hour or more to an event is no time for work: [from,to] or null
const tired=n=>{const b=base(n-1),l=b.nx-b.Z-slept(n-1);return b.nx>b.Z&&l>=60?[b.nx,b.nx+D.set.ready+lo2(l,180)]:null};
// does a task with a date stand where free time would have been?
const usesFun=t=>!!(D.set.fun&&t.due&&!t.rep&&!secOf(t.sec).rest&&D.blks.some(b=>{if(b.tid!=t.id||!live(b)||absB(b)<=nowA())return false;const n=num(b.day),f=base(n),i=funAt(n,[]),j=funs(n);return i&&absA(b)<f.nx&&absA(b)<i[1]&&absB(b)>i[0]&&(!j||j[1]-j[0]<i[1]-i[0]-near3(n,cache().fb).reduce((s,x)=>s+(x[2]?x[1]-x[0]:0),0))}));
const PART={morning:[0,720],afternoon:[720,1020],evening:[1020,2*D1]};

// --- the scheduler ---
/* What still works stays. Blocks that no longer fit are placed again as near as possible, what is missing is added, most urgent first. Only when something with a date does not fit are less urgent blocks moved out of its way, one at a time, and only if they find another place.
    o: why, edit (something besides the clock changed: only then may a block already planned get longer or shorter), dry, fresh (nothing unlocked is kept), late (minutes the rest of today moves back), relax {tid,...}: what-if for one task */
function run(o={}){
 const s=D.set,N=nowA(),t0=today(),H=t0+s.days,SN=s.snap,LONG=hi2(25,s.brk),DIF=hi2(s.gap,s.brk),free0=taken(t0-1,H,s.gap),up=awake(t0-1,H,1),before=D.blks.map(b=>({...b}));
 const B=[],T=new Map(),S=new Map(),auto=new Set(),J=[],by=new Map(),used=new Map(),own=new Map(),was=new Map(),gone=[],lateTo=o.late?N+o.late:hold,open=new Map();
 D.secs.forEach(x=>S.set(x.id,x));const relax=o.relax||{},cap=relax.cap||s.cap,soon=ceil((N+5)/SN)*SN;
 // free stretches by day for a section, or 'any'
 const bandsAt=(id,busy)=>{const r=[];for(let n=t0-2;n<=H;n++)base(n).band.forEach(b=>{if(b.busy==busy&&(!id||b.sec==id))r.push([b.A,b.B])});return merge(r)};
 const freeOf=id=>{let r=open.get(id);if(r)return r;const x=id!='any'&&S.get(id);let a=minus(up,free0);if(x&&x.hours.some(h=>!h.busy))a=cross(a,bandsAt(id,0));r={d:new Map(),sum:new Map()};
  a.forEach(i=>{for(let n=floor(i[0]/D1);n*D1<i[1];n++){let l=r.d.get(n);if(!l)r.d.set(n,l=[]);l.push(i);r.sum.set(n,(r.sum.get(n)||0)+lo2(i[1],n*D1+D1)-hi2(i[0],n*D1,N))}});open.set(id,r);return r};
 const theirs=[];D.secs.forEach(x=>{if(x.hours.some(h=>!h.busy))theirs.push([x.id,bandsAt(x.id,0)])}); // time set aside for one section is a poor place for another's tasks
 const foreign=(id,a,b)=>theirs.some(t=>t[0]!=id&&t[1].some(i=>a<i[1]&&b>i[0]))&&!theirs.some(t=>t[0]==id);
 D.tasks.forEach(t=>{const x=secOf(t.sec),q={...t,...(relax.tid==t.id?relax:{}),S:x,rest:x.rest,L:0,bans:null,blks:[]};T.set(t.id,q)});
 const bump1=(m,k,v)=>m.set(k,(m.get(k)||0)+v),mins=b=>b.st=='done'?b.got:b.st?0:b.B-b.A,okey=(i,n)=>i+' '+n;
 const put=b=>{nc.clear();let l=by.get(b.n);if(!l)by.set(b.n,l=[]);let i=l.length;while(i&&l[i-1].A>b.A)i--;l.splice(i,0,b);if(!b.t.rest)bump1(used,b.n,mins(b));bump1(own,okey(b.tid,b.n),mins(b));b.t.blks.push(b)};
 const out=b=>{nc.clear();const l=by.get(b.n);l.splice(l.indexOf(b),1);if(!b.t.rest)bump1(used,b.n,-mins(b));bump1(own,okey(b.tid,b.n),-mins(b));b.t.blks.splice(b.t.blks.indexOf(b),1)};
 // when each day last got emptier: a task that found no place need not look at the other days again
 let ep=0;const de=new Map(),stir=n=>{ep++;for(let x=n-1;x<=n+1;x++){J.push([3,x,de.get(x)||0]);de.set(x,ep)}};
 const addB=b=>{put(b);auto.add(b);J.push([1,b])},cutB=b=>{stir(b.n);out(b);auto.delete(b);J.push([0,b])},size=(b,A,Z)=>{stir(b.n);const p=[2,b,b.A,b.B];out(b);b.A=A;b.B=Z;b.n=floor(A/D1);put(b);J.push(p)};
 const back=m=>{while(J.length>m){const j=J.pop(),b=j[1];if(j[0]==3)de.set(b,j[2]);else if(j[0]==1){out(b);auto.delete(b)}else if(j[0]==0){put(b);auto.add(b)}else{out(b);b.A=j[2];b.B=j[3];b.n=floor(b.A/D1);put(b)}}};
 const nc=new Map(),near=n=>{let l=nc.get(n);if(!l)nc.set(n,l=near1(n));return l},near1=n=>{const p=by.get(n-1),q=by.get(n),r=by.get(n+1);let l=q||[];if(p&&p.length)l=p.slice(-3).concat(l);if(r&&r.length)l=l.concat(r.slice(0,3));return l};
 const loose=[];
 before.forEach(b=>{const t=T.get(b.tid);if(!t){gone.push(b);return}b.t=t;b.n=num(b.day);b.A=b.n*D1+b.a;b.B=b.n*D1+b.b;if(b.st=='skip'){(t.bans=t.bans||[]).push(b);B.push(b);return}
  if(t.st=='done'&&!b.st){gone.push(b);return}const lateMove=o.late&&!b.lock&&!b.st&&!b.s&&b.n==t0&&b.A>=N;
  if(!lateMove&&(b.lock||b.s||b.st=='done'||b.A<N+FRZ&&!pushed(b,N))){put(b);B.push(b);b.pin=1}else{if(lateMove)b.want=b.A+o.late;loose.push(b)}});
 // units: one per task, or one per week for something done n times a week
 const units=[],minOf=t=>t.min||(t.max?lo2(t.max,s.chunk.min):s.chunk.min),maxOf=(t,m)=>hi2(m,t.max||hi2(s.chunk.max,m)),week=n=>floor((n+3)/7);
 T.forEach(t=>{if(t.st=='done')return;const from=t.from?num(t.from):t.made?num(t.made):t0,due=t.due?num(t.due):null,past=due!=null&&(due<t0||due==t0&&t.dueAt!=null&&t0*D1+t.dueAt<=N),key0=t.any?'any':t.S.id;
  const end=due!=null&&!past?(t.dueAt!=null?due*D1+t.dueAt:due*D1+D1):Infinity;
  if(t.rep){if(past)return;const L=t.rep.len,ok=n=>(!t.rep.days||t.rep.days.includes(wdn(n)))&&(!t.days||t.days.includes(wdn(n)));let wdF=0;for(let n=4;n<11;n++)if(ok(n))wdF++;if(!wdF)return;
   for(let w=week(t0);w<=week(H-1);w++){const m0=w*7-3,x0=hi2(t.from?from:hi2(m0,lo2(from,t0)),m0),x1=lo2(m0+6,due!=null?due:Infinity);let E=0,F=0;for(let n=x0;n<=x1;n++)if(ok(n)){E++;if(n<H)F++}
    if(!E)continue;const all=E==wdF?t.rep.n:hi2(1,round(t.rep.n*E/wdF)),want=F==E?all:floor(all*F/E);units.push({t,id:t.id+' '+w,rep:1,w,L,want,all,pd:ceil(t.rep.n/wdF),ok,lo:hi2(x0,t0),hi:lo2(x1,H-1),end,dated:1,key:key0,min:L,max:L,cap:()=>Infinity,left:0,R:0,olds:[]})}return}
  const got=logged(t);let left=hi2(0,ceil(t.need*(1+s.buf/100))-got);const wait=t.blks.reduce((x,b)=>x+(!b.st&&b.B<=N?b.B-b.A:0),0);left=hi2(0,left-wait);if(left<5)return;
  let mn=minOf(t);const per=n=>t.perDay||(due!=null&&(past||due-n<=3)?180:120);mn=lo2(mn,t.perDay||120,cap);if(!t.split)mn=left;let mx=t.split?maxOf(t,mn):left;if(t.split&&t.need<=mx*1.25)mx=hi2(mx,lo2(left,floor(mx*1.25)));const c=ceil(left/mx);if(c>1&&left/c<mn)mx=lo2(mx+mn,ceil(left/(c-1)/SN)*SN); // a task a little longer than one block stays whole; else longer only when nothing between min and max adds up
  const far=due!=null&&!past&&due>=H,lo=hi2(t0,t.from?from:t0),hi=lo2(H-1,past||due==null?Infinity:due);
  units.push({t,id:t.id,L:0,ok:n=>!t.days||t.days.includes(wdn(n)),lo,hi,end,dated:due!=null&&!far,far,past,key:key0,min:mn,max:mx,cap:t.split?per:()=>Infinity,left,wait,R:0,olds:[]})});
 // how urgent: least room to spare first, then things without a date, rest among them first
 units.forEach(u=>{const f=freeOf(u.key).sum;let r=0;if(u.dated||u.far)for(let n=u.lo;n<=u.hi;n++)if(u.ok(n))r+=lo2(hi2(0,f.get(n)||0),cap,u.cap(n));const t=u.t;u.rank=u.past?-1e6+num(t.due):u.rep?floor((r-u.want*u.L-(t.pri-2)*240)/60)+(u.w-week(t0))*20:u.dated?floor((r-u.left-(t.pri-2)*240)/60):u.far?5e3-t.pri*100+num(t.due)-t0:1e5-(t.rest?1e4:0)-t.pri*100;u.need=u.rep?u.L:u.left});
 units.sort((a,b)=>a.rank-b.rank||b.t.pri-a.t.pri||a.need-b.need||(a.id<b.id?-1:1));units.forEach((u,i)=>u.i=i);
 const uOf=new Map();units.forEach(u=>uOf.set(u.id,u));const unitOf=b=>uOf.get(b.t.rep?b.tid+' '+week(b.n):b.tid);
 const dist=(t,y)=>y.t===t?s.brk:DIF;
 // three in a row at most, then a longer break
 const row=(l,A,Z,skip)=>{let c=1,e=A,b=Z;for(let i=l.length-1;i>=0;i--){const y=l[i];if(y===skip||y.B>e)continue;if(e-y.B>=LONG)break;c++;e=y.A}for(const y of l){if(y===skip||y.A<b)continue;if(y.A-b>=LONG)break;c++;b=y.B}return c<4};
 const banned=(t,A,Z)=>t.bans&&t.bans.some(b=>A<b.B&&Z>b.A);
 const capLeft=(u,n,w)=>{if(u.t.rest)return Infinity;const c=used.get(n)||0;return(u.rep||!u.t.split)&&w>cap&&!c?Infinity:cap-c};
 const dayN=(u,n,skip)=>{let c=0;for(const b of u.t.blks)if(b.n==n&&b!==skip&&(b.st!='done'||b.got))c++;return c};
 // may this block stay at [A,Z]? b: itself, left out of the counting
 function fits(u,A,Z,b){const n=floor(A/D1),w=Z-A,t=u.t,had=b&&by.get(b.n)&&by.get(b.n).includes(b)?b.B-b.A:0;if(n<u.lo||n>u.hi||Z>u.end||!u.ok(n)||banned(t,A,Z)||A<N)return false;const f=freeOf(u.key).d.get(n);if(!f||!f.some(i=>A>=i[0]&&Z<=i[1]))return false;
  if(w>capLeft(u,n,w)+(t.rest||b&&b.n!=n?0:had)&&!(had==w&&(used.get(n)||0)==had&&!t.split))return false;if(w>u.cap(n)-(own.get(okey(t.id,n))||0)+(b&&b.n==n?had:0))return false;
  const l=near(n);for(const y of l)if(y!==b&&A<y.B+dist(t,y)&&Z+dist(t,y)>y.A)return false;return row(l,A,Z,b)}
 // free time by waking day, given everything that has a place now. Only leisure goes there; something with a date may when nothing else is left (use)
 let F=new Map(),use=false,dark=false,room=0,chk=false; // dark: also after midnight and in the morning after a cut night, the last resort
 const dm=new Map(),dawn=n=>{let v=dm.get(n);if(v==null){const b=base(n);dm.set(n,v=b.W-n*D1<900?b.W:n*D1)}return v},km=new Map(),dusk=n=>{let v=km.get(n);if(v==null)km.set(n,v=!!tiredAt(n)||base(n-1).Z-s.wind>n*D1);return v},tz=new Map(),tiredAt=n=>{if(!tz.has(n))tz.set(n,tired(n));return tz.get(n)};
const plot=()=>{const old=F;F=new Map();if(!s.fun)return'';const m=new Map();by.forEach((l,n)=>m.set(n,l.map(b=>[b.A,b.B,b.t.rest])));let k='';for(let n=t0-1;n<=H;n++){const f=funHand(n)?null:funAt(n,near3(n,m));if(f){F.set(n,{A:f[0]-s.gap,B:f[1]+s.gap});k+=n+' '+f+';'}const a=old.get(n),b=F.get(n);if(a&&(!b||a.A!=b.A||a.B!=b.B))stir(n)}return k};
 const block=(u,n)=>{const l=u.t.bans?u.t.bans.filter(b=>abs(b.n-n)<2):[];if(!dark&&!u.t.rest){const z=tiredAt(n);if(z)l.push({A:z[0],B:z[1]})}if(!use&&!u.t.rest)for(let x=n-1;x<=n+1;x++)if(F.has(x))l.push(F.get(x));return l.length?l:null}; 
 const calm=(u,A,Z)=>{const l=block(u,floor(A/D1));return!l||l.every(b=>Z<=b.A||A>=b.B)};
 const funLeft=(u,n,w)=>{let c=0;(by.get(n)||[]).forEach(b=>{if(b.t.rest)c+=b.st=='done'?b.got:b.B-b.A});return!c&&(u.rep||!u.t.split)?Infinity:s.fun-c};
 let tightR=false,freed=false; // tightR: something was passed over only because it would leave too little
 function find(u,w,small,only){const t=u.t,f=freeOf(u.key).d,pt=!u.past&&PART[t.when||(t.rest&&s.when=='any'?'evening':s.when)],soft=t.when?1:.4,mn=lo2(u.min,w),old=u.olds[0];let best=null,bs=1e9;tightR=false;const lastDay=u.dated&&!u.rep&&u.hi>u.lo?u.hi:-1;
  for(let n=only!=null?only:u.lo;n<=(only!=null?only:u.hi);n++){const iv=f.get(n);if(!iv||!u.ok(n)||dark&&!dusk(n)||use&&!dark&&!F.has(n)&&!F.has(n-1)||chk&&u.dead===u.R&&(de.get(n)||0)<=u.deadE)continue;let cl=capLeft(u,n,w),c0;const mine=own.get(okey(t.id,n))||0;
   if(u.rep){const k=dayN(u,n);if(k>=u.pd)continue;c0=(n-u.lo)*.3+(u.all*2<=8?2*(dayN(u,n-1)+dayN(u,n+1)):0)+k*3}else c0=(n-u.lo)*(u.past?6:u.dated?u.hi-u.lo>7&&u.rank>=10?.35:1:.8)+mine/hi2(w,25)*2.2+(n==lastDay?6:0);
   if(old)c0=abs(n-floor(old/D1))*3+mine/hi2(w,25)*.5;else c0+=(used.get(n)||0)/cap*2;if(c0>=bs)continue;const m0=lo2(w,cl,u.cap(n)-mine,room?funLeft(u,n,w):Infinity);let m=m0<w?floor(m0/SN)*SN:w;if(m<mn||(!t.split||u.rep)&&m<w)continue;
   const l=near(n),d0=n*D1,bn=block(u,n);for(const i of iv){const s0=hi2(i[0],dark?d0:dawn(n),soon,lateTo),e0=lo2(i[1],u.end);if(s0>=d0+D1||e0-s0<mn)continue;const ys=l.filter(y=>y.B>s0-DIF&&y.A<e0+DIF),add=c=>{if(c>=s0&&c<d0+D1&&c+mn<=e0)cs.push(c)}; // the blocks that matter here
    const cs=[ceil(s0/SN)*SN];if(pt&&d0+pt[0]>s0)cs.push(d0+pt[0]);if(old)cs.push(ceil(old/SN)*SN);if(bn)for(const y of bn)cs.push(ceil(y.B/SN)*SN,floor((y.A-m)/SN)*SN);for(const y of ys){const g=dist(t,y);add(ceil((y.B+g)/SN)*SN);add(floor((y.A-g-m)/SN)*SN)}if(l.length>2)for(const y of l){add(ceil((y.B+LONG)/SN)*SN);add(floor((y.A-LONG-m)/SN)*SN)}
    for(const A of cs){if(A<s0||A>=d0+D1||A+mn>e0)continue;let e=e0,bad=false;for(const y of ys){const g=dist(t,y);if(y.B+g<=A)continue;if(y.A-g<A+mn){bad=true;break}if(y.A-g<e)e=y.A-g}if(!bad&&bn)for(const y of bn){if(y.B<=A)continue;if(y.A<A+mn){bad=true;break}if(y.A<e)e=y.A}if(bad)continue;
     let z=lo2(m,e-A);if(z<w)z=floor(z/SN)*SN;if(z<mn||(!t.split||u.rep)&&z<w)continue;const rem=u.rep?0:u.R-z;if(!small&&rem>0&&rem<u.min){tightR=true;z=floor((u.R-u.min)/SN)*SN;if(z<mn)continue}
     let sc=c0+(w-z)/w*1.5;const h=A<dawn(n)?A-d0+D1:A-d0;if(old)sc+=abs(A-old)/480;else{sc+=h/D1*.5;if(pt){const q=h<pt[0]?pt[0]-h:h>=pt[1]?h-pt[1]+30:0;if(q)sc+=soft*(3+q/240)}}if(sc>=bs)continue;if(foreign(t.S.id,A,A+z)&&(sc+=1.5)>=bs)continue;
     if(!row(l,A,A+z))continue;bs=sc;best=[A,A+z]}}}return best}
 const mk=(u,p)=>{const b={id:'',tid:u.t.id,t:u.t,A:p[0],B:p[1],n:floor(p[0]/D1),st:'',got:0,lock:0,s:0,x:0};addB(b);u.R-=b.B-b.A;u.olds.shift();return b};
 // the last few minutes, too short for a block: make another block longer, or take some from one, or a short block
 function rest(u,only){const a=u.t.blks.filter(b=>auto.has(b)).sort((x,y)=>x.A-y.A),r=u.R;if(o.edit)for(const b of a){if(b.B-b.A+r>u.max||!calm(u,b.A,b.B+r)||!fits(u,b.A,b.B+r,b))continue;size(b,b.A,b.B+r);u.R=0;return true}
  const k=ceil((u.min-r)/SN)*SN;if(o.edit)for(let i=a.length-1;i>=0;i--){const b=a[i];if(b.B-b.A-k<u.min)continue;const m=J.length;size(b,b.A,b.B-k);u.R=r+k;const p=find(u,u.R,1,only);if(p&&p[1]-p[0]==u.R){mk(u,p);freed=true;return true}back(m);u.R=r}
  if(r<5){u.R=0;return false}if(u.t.blks.some(b=>!b.st&&b.B>N))return false;const m=u.min;u.min=r;const p=find(u,r,1,only);u.min=m;if(p&&p[1]-p[0]==r){mk(u,p);return true}return false}
 // long work with a date keeps a short review in the last two days before it
 const part1=u=>u.R<=u.max?u.R:hi2(u.min,lo2(u.max,ceil(u.R/ceil(u.R/u.max)/SN)*SN)),review=u=>{if(!u.dated||u.past||u.rep||!u.t.split||u.t.need<300||u.hi-u.lo<4||u.R<u.min*2||num(u.t.due)!=u.hi)return false;for(const b of u.t.blks)if(b.n>=u.hi-2&&b.n<u.hi&&b.st!='skip')return false;const w=part1(u);for(const n of[u.hi-1,u.hi-2]){const p=find(u,w,0,n);if(p){mk(u,p);return true}}return false};
 function place(u,only){let any=only==null&&!room&&!use&&!dark&&review(u);while(u.R>0){if(u.rep){const p=find(u,u.L,0,only);if(!p)break;mk(u,p);u.R=hi2(0,u.R);any=true;continue}
   if(u.R<u.min){if(rest(u,only))any=true;break}const w=part1(u);chk=!use&&!room&&!dark;const p=find(u,w,0,only)||tightR&&find(u,w,1,only);chk=false;if(!p)break;mk(u,p);any=true}if(u.R>0&&!use&&!room&&!dark&&only==null){u.dead=u.R;u.deadE=ep}return any}
 // 1. keep what still works. Overdue work picks its place before the others are put back
 loose.forEach(b=>{b.u=unitOf(b)});loose.sort((a,b)=>(a.u?a.u.i:1e9)-(b.u?b.u.i:1e9)||a.A-b.A||byId(a,b));
 const keep=b=>{const u=b.u,w=b.B-b.A;let ok=!!u&&!o.fresh&&!b.want;if(ok&&!b.t.rest&&/event|sleep|Calendar/i.test(o.why)){const z=tiredAt(b.n);if(z&&b.A<z[1]&&b.B>z[0])ok=false}if(ok){if(u.rep)ok=w==u.L&&dayN(u,b.n)<u.pd;else if(!u.t.split)ok=w==u.left;else ok=!o.edit||w<=u.max&&(w>=u.min||w==u.left)}
  if(ok&&fits(u,b.A,b.B,b)){put(b);auto.add(b)}else{(was.get(b.tid)||was.set(b.tid,[]).get(b.tid)).push(b);if(u&&!o.fresh)u.olds.push(b.want||b.A)}};
 // 2. too much planned: take it off the end
 const trim=u=>{const mine=u.t.blks.filter(b=>!b.st&&(u.rep?week(b.n)==u.w:b.B>N)),a=mine.filter(b=>auto.has(b)).sort((x,y)=>x.A-y.A);
  if(u.rep){const done=u.t.blks.filter(b=>b.st=='done'&&b.got&&week(b.n)==u.w).length,ex=u.t.log.filter(l=>l[1]&&week(num(l[0]))==u.w&&!u.t.blks.some(b=>b.id==l[2])).length;let have=mine.length+done+ex;while(have>u.all&&a.length){cutB(a.pop());have--}
   let can=0;for(let n=u.lo;n<=u.hi;n++)if(u.ok(n))can+=hi2(0,u.pd-dayN(u,n));u.R=lo2(hi2(0,u.want-have),can)*u.L;return}
  let p=mine.reduce((x,b)=>x+b.B-b.A,0),ex=p-u.left;while(ex>0&&a.length&&a[a.length-1].B-a[a.length-1].A<=ex){const b=a.pop();ex-=b.B-b.A;cutB(b)}
  for(let i=a.length-1;i>=0&&ex>0;i--){const b=a[i],k=lo2(ex,b.B-b.A-u.min);if(k>0){size(b,b.A,b.B-k);ex-=k}}if(ex>0&&a.length){const b=a.pop();ex-=b.B-b.A;cutB(b)}
  let want=u.left;if(u.far){const D0=num(u.t.due)-u.lo+1;want=lo2(u.left,ceil(u.left*hi2(1,H-u.lo)/D0));if(want<u.left)want=lo2(u.left,hi2(ceil(want/u.max)*u.max,u.min));if(u.left-want<u.min)want=u.left}
  p=u.left+ex;u.R=hi2(0,want-p);if(want<u.left&&u.R<u.min)u.R=0;u.later=u.left-want;if(!u.t.split&&u.R&&u.R<u.left)u.R=0};
 const past=units.filter(u=>u.past),mine=u=>!relax.tid||u.t.id==relax.tid; // a what-if only looks at its own task
 loose.forEach(b=>{if(b.u&&b.u.past)keep(b)});past.forEach(u=>{trim(u);if(o.edit&&u.R>0&&mine(u))place(u)});loose.forEach(b=>{if(!b.u||!b.u.past)keep(b)});units.forEach(u=>{if(!u.past)trim(u)});
 // 3. add what is missing, 4. make room for what has a date
 // could the task fit here at all once this block is gone?
 const hope=(u,b)=>{const iv=freeOf(u.key).d.get(b.n),mn=lo2(u.min,u.R),c=capLeft(u,b.n,u.R),m=u.cap(b.n)-(own.get(okey(u.t.id,b.n))||0);if(!iv||m<mn||c+(b.t.rest?0:b.B-b.A)<mn)return false;if(c<mn)return true;let p=-Infinity,q=Infinity;for(const y of near(b.n)){if(y===b)continue;if(y.A<b.A)p=hi2(p,y.B+dist(u.t,y));else q=lo2(q,y.A-dist(u.t,y))}return iv.some(i=>lo2(i[1],q)-hi2(i[0],p)>=mn)};
  // leisure gets its minutes of the day before anything that is not pressing (less than ten hours to spare is)
 const press=u=>u.dated&&!u.t.rest&&u.rank<10;let sig=plot();
 for(let pass=0;pass<40;pass++){freed=false;for(const u of units)if(u.R>0&&mine(u)&&press(u))place(u);if(s.fun){room=1;for(const u of units)if(u.R>0&&mine(u)&&u.t.rest)place(u);room=0}for(const u of units)if(u.R>0&&mine(u)&&!press(u))place(u);
  for(const u of units){if(u.R<=0||!u.dated||!mine(u))continue;const vs=[];for(const b of auto){const v=unitOf(b);if(v&&v.i>u.i&&b.n>=u.lo&&b.n<=u.hi&&u.ok(b.n)&&b.A<u.end&&hope(u,b))vs.push([b,v])}vs.sort((x,y)=>y[1].i-x[1].i||x[0].A-y[0].A||(x[0].tid<y[0].tid?-1:1));
   for(const[b,v]of vs.slice(0,10)){if(u.R<=0)break;const m=J.length,r=u.R,vr=v.R,vo=v.olds,uo=u.olds,vd=v.dead,ve=v.deadE,fr=freed;v.olds=[];u.olds=[];cutB(b);v.R+=b.B-b.A;place(u,b.n);let ok=u.R<r;if(ok){v.olds=[b.A];place(v);ok=v.R<=vr||!v.dated&&!v.far}v.olds=vo;u.olds=uo;if(ok){(was.get(b.tid)||was.set(b.tid,[]).get(b.tid)).push(b);freed=true}else{back(m);u.R=r;v.R=vr;v.dead=vd;v.deadE=ve;freed=fr}}}
  if(!freed){use=true;for(const u of units)if(u.R>0&&u.dated&&!u.rep&&!u.t.rest&&mine(u)&&place(u))freed=true;if(!freed){dark=true;for(const u of units){if(u.R<=0||!mine(u))continue;use=u.dated&&!u.rep;if(place(u))freed=true}dark=false}use=false}
  const q=plot();if(!freed&&q===sig)break;sig=q}
 // names for new blocks: a moved block keeps its own, a new one is named after its place, so two devices agree
 const ids=new Set(B.map(b=>b.id));before.forEach(b=>{if(auto.has(b))ids.add(b.id)});T.forEach(t=>t.log.forEach(l=>ids.add(l[2])));
 const fresh=[...auto].filter(b=>!b.id).sort((x,y)=>x.A-y.A),res={why:o.why||'',placed:0,moved:0,added:[],moves:[],gone:[],short:[]},pos=b=>({day:str(b.n),a:b.A-b.n*D1,b:b.B-b.n*D1}),orig=new Map(D.blks.map(b=>[b.id,b]));
 fresh.forEach(b=>{const w=(was.get(b.tid)||[]).filter(x=>x.id&&!ids.has(x.id)&&!auto.has(x));if(w.length){w.sort((x,y)=>abs(x.A-b.A)-abs(y.A-b.A));b.id=w[0].id}else{b.id=(b.tid.slice(0,60)+'.'+b.n.toString(36)+'.'+(b.A-b.n*D1).toString(36));while(ids.has(b.id)||orig.has(b.id))b.id+='_';b.nw=1}ids.add(b.id)});
 const list=B.concat([...auto]).map(b=>{const p=pos(b),r={id:b.id,tid:b.tid,...p,lock:b.lock,st:b.st,got:b.got,s:b.s,x:b.x};if(auto.has(b)){const w=orig.get(b.id);if(b.nw)res.added.push(r);else if(w&&(w.day!=r.day||w.a!=r.a||w.b!=r.b))res.moves.push({id:b.id,tid:b.tid,t:b.t.t,from:{day:w.day,a:w.a,b:w.b},to:p})}return r}).sort(blkSort),kept=new Set(list.map(b=>b.id));
 res.gone=D.blks.filter(b=>!kept.has(b.id)).map(b=>({...b}));res.placed=res.added.length;res.moved=res.moves.length;
 units.forEach(u=>{if(u.R<=0)return;const t=u.t,pl=t.blks.reduce((x,b)=>x+(!b.st&&b.B>N?b.B-b.A:0),0);if(!u.dated&&pl)return;const q=res.short.find(x=>x.tid==t.id);if(q){q.min+=u.R;q.n+=round(u.R/u.L);return}res.short.push(shortOf(t,u,pl))});
 if(o.units){res.units=units;res.list=list}if(!o.dry&&!o.relax)D.blks=list;return res}
const TX={hours:'No free time in its hours.',time:'No free time before then.',cap:'The days are at their focus limit.',day:'It is at its limit for a day.'};
function shortOf(t,u,pl){const q={tid:t.id,min:u.R,n:u.rep?round(u.R/u.L):0,why:'',msg:''},fits=pl+logged(t),s=D.set;
 Object.defineProperty(q,'why',{enumerable:true,get:()=>why(t.id)});Object.defineProperty(q,'msg',{enumerable:true,get:()=>u.rep?`${t.t}: ${q.n==1?'1 time does':q.n+' times do'} not fit this ${D.set.days>7?'week or next':'week'}.`:u.past?`${t.t} was due ${dn(t.due)}. ${len(q.min)} still ${q.min==1?'has':'have'} no place.`:t.due?`${t.t}: ${len(t.need)} needed, ${fits?len(lo2(fits,t.need))+' fits':'nothing fits'} by ${dn(t.due)}. ${len(q.min)} short${usesFun(t)?', even with your free time used':''}.`:`${t.t}: no free time for it in the next ${s.days} days.`});
 let f;Object.defineProperty(q,'fix',{enumerable:true,get:()=>f||(f=fixes(t.id))});return q}
// what-if runs for one task: minutes still without a place
const what=(tid,r)=>{try{const x=run({why:'',edit:1,relax:{...r,tid}}),q=x.short.find(s=>s.tid==tid);return q?q.min:0}catch(e){return Infinity}};
function why(tid){const t=task(tid);if(!t)return'';const n=what(tid,{});if(what(tid,{perDay:D1,cap:s0().cap})<n)return'day';if(what(tid,{cap:960})<n)return'cap';if(what(tid,{any:1})<n)return'hours';return'time'}
const s0=()=>D.set;
function fixes(tid){const t=task(tid);if(!t)return[];const o=[],n=what(tid,{});if(!n)return o;const left=x=>x?`, ${len(x)} still short`:'',S=secOf(t.sec),got=logged(t),far=t.due&&num(t.due)-today()<=3?180:120,per=t.perDay||far;
 if(!t.rep&&t.split)for(const p of[per+60,per+120,480]){const x=what(tid,{perDay:p});if(x<n){o.push({label:`Allow ${len(p)} a day${left(x)}`,fn:'task.save',args:[{id:tid,perDay:p}]});break}}
 if(!S.rest)for(const c of[60,120,240]){const p=lo2(960,D.set.cap+c),x=what(tid,{cap:p});if(x<n){o.push({label:`Allow ${len(p)} of focus a day${left(x)}`,fn:'setup',args:[{cap:p}]});break}}
 if(!t.any&&S.hours.some(h=>!h.busy)){const x=what(tid,{any:1});if(x<n)o.push({label:'Use other free hours'+left(x),fn:'task.save',args:[{id:tid,any:1}]})}
 if(!t.split){const x=what(tid,{split:1});if(x<n)o.push({label:'Split it into parts'+left(x),fn:'task.save',args:[{id:tid,split:1}]})}
 if(t.rep){if(t.rep.n>1)o.push({label:`Make it ${t.rep.n-1} times a week`,fn:'task.save',args:[{id:tid,rep:{...t.rep,n:t.rep.n-1}}]});if(t.rep.len>30)o.push({label:`Shorten to ${len(hi2(15,round(t.rep.len*.75/5)*5))}`,fn:'task.save',args:[{id:tid,rep:{...t.rep,len:hi2(15,round(t.rep.len*.75/5)*5)}}]})}
 else{const fit=t.need-n;if(fit>=got+5&&fit>=5)o.push({label:`Shorten to ${len(fit)}`,fn:'task.save',args:[{id:tid,need:fit}]});
  if(t.due){const b=today(),d=hi2(num(t.due),b);for(const k of[1,2,3,5,7,10,14,21])if(!what(tid,{due:str(d+k),dueAt:null})){o.push({label:`Move the date to ${dn(str(d+k))}`,fn:'task.save',args:[{id:tid,due:str(d+k),dueAt:null}]});break}}}
 return o}
const call=(fn,args)=>{const p=String(fn).split('.');let f=api,h=api;for(const k of p){if(!Object.prototype.hasOwnProperty.call(f,k))return null;h=f;f=f[k]}return typeof f=='function'?f.apply(h,args||[]):null};

// --- what the timeline draws ---
function items(d){if(!isDay(d))return[];const c=cache();let r=c.it.get(d);if(r)return r;const n=num(d),d0=n*D1,d1=d0+D1,N=nowA(),s=D.set,o=[],hit=(A,B)=>A<d1&&B>d0,solid=[];
 const push=x=>{x.a=x.A-d0;x.b=x.B-d0;if(x.a<0)x.prev=1;if(x.clash==null)x.clash='';o.push(x);return x},seen=new Set();
 for(let x=n-1;x<=n;x++){const b=base(x);
  if(hit(b.Z,b.nx)&&b.nx>b.Z)push({id:'s:'+str(x),ref:str(x),k:'sleep',t:'Sleep',sec:'',day:str(x),A:b.Z,B:b.nx});
  b.band.forEach(e=>{if(hit(e.A,e.B))push({id:e.id,ref:e.sec,k:'sec',t:e.t,sec:e.sec,busy:e.busy,day:str(x),A:e.A,B:e.B})});
  b.ev.forEach(e=>{if(seen.has(e.id)||!hit(e.A-e.go,e.B+e.back))return;seen.add(e.id);if(hit(e.A,e.B)){const i=push({id:e.id,ref:e.ref,k:e.cal?'cal':'ev',t:e.t,sec:e.sec?secOf(e.sec).id:'',all:e.all,busy:e.busy,src:e.src,rep:e.rep,day:e.day,A:e.A,B:e.B,place:e.own?e.own.place:''});if(e.busy)solid.push(i)}
   [[e.go,e.A-e.go,e.A,'go'],[e.back,e.B,e.B+e.back,'back']].forEach(g=>{if(g[0]&&hit(g[1],g[2]))solid.push(push({id:e.id+':'+g[3],ref:e.ref,k:'go',t:g[3]=='go'?'Go to '+e.t:'Way back',sec:'',day:e.day,A:g[1],B:g[2]}))})});
  meals(x).forEach(e=>{if(hit(e.A,e.B))solid.push(push({id:e.id,ref:e.ref,k:'meal',t:e.t,sec:'',day:e.day,moved:e.moved,inSec:e.inSec,A:e.A,B:e.B}))})}
 meals(n+1).forEach(e=>{if(hit(e.A,e.B))solid.push(push({id:e.id,ref:e.ref,k:'meal',t:e.t,sec:'',day:e.day,moved:e.moved,inSec:e.inSec,A:e.A,B:e.B}))});
 D.blks.forEach(b=>{if(b.x||b.day!=d&&b.day!=str(n-1))return;const A=absA(b),B=absB(b);if(!hit(A,B))return;const t=task(b.tid);if(!t)return;const q=order(t,b);const i=push({id:b.id,ref:b.id,k:'task',t:t.t,sec:secOf(t.sec).id,tid:t.id,n:q[0],of:q[1],lock:b.lock,st:b.st,got:b.got,late:live(b)&&B<=N?1:0,run:b.s&&!b.st?1:0,fix:fixed(b,N)?1:0,day:b.day,A,B});if(b.st!='skip')solid.push(i)});
 for(let x=n-1;x<=n+1;x++){const f=funs(x);if(f&&hit(f[0],f[1]))push({id:'m:fun:'+str(x),ref:'fun',k:'fun',t:'Free time',sec:'',day:str(x),moved:funHand(x)?1:0,A:f[0],B:f[1]})}
 // clashes, from today on
 solid.sort((x,y)=>x.A-y.A);if(n>=today())for(let i=0;i<solid.length;i++){const x=solid[i];for(let j=i+1;j<solid.length&&solid[j].A<x.B;j++){const y=solid[j];if(x.k=='go'&&y.k=='go'||x.ref===y.ref&&(x.k=='go'||y.k=='go'))continue;if(y.B<=N&&x.B<=N)continue;if(!x.clash)x.clash='Overlaps '+y.t;if(!y.clash)y.clash='Overlaps '+x.t}}
 o.forEach(x=>{if(x.k!='task'&&x.k!='ev'&&x.k!='cal'||x.k!='task'&&!x.busy||x.st||x.clash||x.B<=N)return;const z=o.find(y=>(y.k=='sleep'||x.k=='task'&&y.k=='sec'&&y.busy)&&y.A<x.B&&y.B>x.A);if(z)x.clash=z.k=='sleep'?'During sleep':'During '+z.t});
 // getting ready and winding down, where nothing else is
 const cov=merge(solid.concat(o.filter(x=>x.k=='fun')).map(x=>[x.A,x.B]));for(let x=n-1;x<=n;x++){const b=base(x);[['ready','Get ready',b.W,lo2(b.Z,b.W+s.ready)],['wind','Wind down',hi2(b.W,b.Z-s.wind),b.Z]].forEach(w=>{if(w[2]<w[3])minus([[w[2],w[3]]],cov).forEach((p,i)=>{if(p[1]-p[0]>=5&&hit(p[0],p[1]))push({id:(w[0]=='ready'?'r:':'w:')+str(x)+(i?':'+i:''),ref:str(x),k:w[0],t:w[1],sec:'',day:str(x),A:p[0],B:p[1]})})})}
 // short pauses between two things
 const line=o.filter(x=>x.k!='sec'&&!(x.k=='ev'||x.k=='cal')||x.busy&&x.k!='sec').filter(x=>x.k!='sleep'&&x.st!='skip').sort((x,y)=>x.A-y.A||x.B-y.B),mx=hi2(25,s.gap,s.brk);let e=null;
 line.forEach(y=>{if(e&&y.A>e.B&&y.A-e.B<=mx&&e.k!='ready'&&y.k!='wind'){const two=e.k=='task'&&y.k=='task';push({id:'g:'+e.id,ref:e.id,k:two?'brk':'gap',t:two?'Break':'Gap',sec:'',day:d,A:e.B,B:y.A})}if(!e||y.B>e.B)e=y});
 const K={sec:0,sleep:1};o.forEach(x=>{delete x.A;delete x.B});o.sort((x,y)=>x.a-y.a||(K[x.k]==null?2:K[x.k])-(K[y.k]==null?2:K[y.k])||x.b-y.b||(x.id<y.id?-1:1));c.it.set(d,o);return o}
function order(t,b){const c=cache();if(!c.ord)c.ord=new Map();let m=c.ord.get(t.id);if(!m){m=new Map();const w=x=>t.rep?floor((num(x.day)+3)/7):0,g=new Map();D.blks.forEach(x=>{if(x.tid==t.id&&x.st!='skip')(g.get(w(x))||g.set(w(x),[]).get(w(x))).push(x)});g.forEach(a=>a.forEach((x,i)=>m.set(x.id,[i+1,a.length])));c.ord.set(t.id,m)}return m.get(b.id)||[0,0]}
// free stretches of a day, today from now on
function free(d){if(!isDay(d))return[];const n=num(d),N=nowA(),bl=[];D.blks.forEach(b=>{if(b.st!='skip'&&!b.x&&abs(num(b.day)-n)<2)bl.push([absA(b),absB(b)])});for(let x=n-1;x<=n+1;x++){const f=funs(x);if(f)bl.push(f)}return cross(minus(awake(n,n,1),merge(taken(n,n,0).concat(bl))),[[hi2(n*D1,N),n*D1+D1]]).filter(i=>i[1]-i[0]>=5).map(i=>[i[0]-n*D1,i[1]-n*D1])}
// what is wrong with putting something at this time, in words
function check(d,a,b,q={}){if(!isDay(d)||!fin(a)||!fin(b))return[];const o=[],n=num(d),A=n*D1+ +a,B=n*D1+ +b,s=D.set,N=nowA(),over=(x,y)=>A<y&&B>x,say=x=>{if(!o.includes(x))o.push(x)},me=i=>q.id&&(i.id==q.id||i.ref==q.id),bk=q.id&&blk(q.id),t=bk?task(bk.tid):q.tid?task(q.tid):null,sec=q.sec||t&&t.sec;let tight='';
 for(let x=n-1;x<=n+1;x++){const g=base(x);if(over(g.Z,g.nx)&&g.nx>g.Z)say(`This cuts into your sleep (${time(g.Z)} to ${time(g.nx)}).`);else if(over(hi2(g.W,g.Z-s.wind),g.Z)&&g.Z-s.wind<g.Z)say('This is in your wind-down time.');
  g.ev.forEach(e=>{if(!e.busy||me(e))return;if(over(e.A,e.B))say(`Overlaps ${e.t}.`);else if(over(e.A-e.go,e.B+e.back))say(`No time to travel for ${e.t}.`);else if(over(e.A-e.go-s.gap,e.B+e.back+s.gap))tight=e.t});
  g.band.forEach(e=>{if(e.busy&&e.sec!=sec&&over(e.A,e.B))say(`During ${e.t} hours.`);else if(e.busy&&t&&over(e.A,e.B))say(`During ${e.t} hours.`)});meals(x).forEach(e=>{if(!me(e)&&over(e.A,e.B))say(`Overlaps ${e.t}. It moves if there is room.`)});if(g.hole&&over(g.hole[0],g.hole[1]))say(`The clocks change: ${time(g.hole[0])} to ${time(g.hole[1])} does not exist that day.`)}
 let foc=t&&!secOf(t.sec).rest?B-A:0;D.blks.forEach(x=>{if(x.st=='skip'||x.x||me(x)||abs(num(x.day)-n)>1)return;const y=task(x.tid);if(!y)return;const p=absA(x),z=absB(x);if(over(p,z))say(`Overlaps ${y.t}.`+(fixed(x,N)?'':' It moves.'));if(x.day==d&&!secOf(y.sec).rest)foc+=x.st=='done'?x.got:x.b-x.a});
 if(sec){const S=secOf(sec);if(S.hours.some(h=>!h.busy)&&t&&!t.any){const w=[];for(let x=n-1;x<=n;x++)base(x).band.forEach(e=>{if(!e.busy&&e.sec==S.id)w.push([e.A,e.B])});if(!merge(w).some(i=>A>=i[0]&&B<=i[1]))say(`Outside your ${S.t} hours.`)}}
 if(t){if(t.due&&(d>t.due||d==t.due&&t.dueAt!=null&&b>t.dueAt))say(`After it is due (${dn(t.due)}${t.dueAt!=null?', '+time(t.dueAt):''}).`);if(t.from&&d<t.from)say(`Before it can start (${dn(t.from)}).`);if(foc>s.cap)say(`More than ${len(s.cap)} of focus that day.`)}
 if(B<=N)say('This time has passed.');if(!o.length&&tight)say(`Less than ${len(s.gap)} from ${tight}.`);return o}

// --- the rest of the public functions ---
const upsert=(list,o,f)=>{if(!o||typeof o!='object')return null;const i=o.id!=null&&o.id!==''?list.findIndex(x=>x.id==o.id):-1,n=f(i<0?{...o,id:o.id||uid()}:{...list[i],...clone(o),id:list[i].id});if(!n)return null;if(i<0)list.push(n);else list[i]=n;return n};
const cut=(list,i)=>{const k=list.findIndex(x=>x.id==i);if(k<0)return null;return list.splice(k,1)[0]};
const sec={save:o=>act(o&&o.id&&D.secs.some(s=>s.id==o.id)?'Edit section':'Add section',()=>upsert(D.secs,o&&o.o==null&&!(o.id&&D.secs.some(s=>s.id==o.id))?{...o,o:hi2(-1,...D.secs.map(s=>s.o))+1,c:o.c==null?[0,1,2,3,4,5,6,7].find(c=>!D.secs.some(s=>s.c==c))||0:o.c}:o,fixSec)),
 del:i=>act('Delete section',()=>{if(D.secs.length<2)return null;const x=cut(D.secs,i);if(!x)return null;const h=secOf('home').id;D.tasks.forEach(t=>{if(t.sec==i)t.sec=h});D.evs.forEach(t=>{if(t.sec==i)t.sec=h});return x}),
 off:(i,d,on=1)=>act(on?'Day off':'Hours back',()=>{const s=D.secs.find(s=>s.id==i);if(!s||!isDay(d))return null;return upsert(D.secs,{id:i,off:{...s.off,[d]:on?1:0}},fixSec)})};
const ev={save:o=>act(o&&o.id&&D.evs.some(e=>e.id==ref('e',o.id).id)?'Edit event':'Add event',()=>o&&typeof o=='object'?upsert(D.evs,o.id?{...o,id:ref('e',o.id).id}:o,fixEv):null),
 // which: {day} one time of a repeating event, {from:day} that one and all later, {all:1} everything
 del:(i,w={})=>{const r=ref('e',i);return act('Delete event',()=>{const e=D.evs.find(e=>e.id==r.id);if(!e)return null;const d=w.day||(w.all||w.from?'':r.day);if(e.rep&&d&&isDay(d))return upsert(D.evs,{id:e.id,skip:{...e.skip,[d]:1}},fixEv);if(e.rep&&isDay(w.from)&&(!e.rep.from||w.from>e.rep.from))return upsert(D.evs,{id:e.id,rep:{...e.rep,until:add(w.from,-1)}},fixEv);return cut(D.evs,r.id)})},
 // one time only: day is the day it was on, to {day,a,b}
 move:(i,d,to)=>{const r=ref('e',i);d=d||r.day;return act('Move event',()=>{const e=D.evs.find(e=>e.id==r.id);if(!e||!to)return null;const L=(e.move[d]||e).b-(e.move[d]||e).a,p={day:isDay(to.day)?to.day:e.rep?(e.move[d]||{}).day||d:e.day,a:to.a==null?e.a:to.a};p.b=to.b==null?+p.a+L:to.b;return upsert(D.evs,e.rep?isDay(d)?{id:e.id,move:{...e.move,[d]:p}}:null:{id:e.id,...p},fixEv)})}};
const tk={save:o=>{const old=o&&o.id&&task(o.id);return act(old?'Edit task':'Add task',()=>{const g=old?old.log:o&&arr(o.log).filter(l=>fixLog(l)&&ID.test(l[2])).map(l=>[...fixLog(l),String(l[2])])||[],n=upsert(D.tasks,old?o:{sec:'home',...o,made:o&&o.made||day()},fixTask);if(n)n.log=g;return n})},
 del:i=>act('Delete task',()=>{const t=cut(D.tasks,i);if(t)D.blks=D.blks.filter(b=>b.tid!=i);return t}),
 done:i=>act('Finish task',()=>{const t=task(i);if(!t||t.st=='done')return null;t.st='done';D.blks=D.blks.filter(b=>b.tid!=i||b.st);return t}),reopen:i=>act('Reopen task',()=>{const t=task(i);if(!t||t.st!='done')return null;t.st='active';return t}),
 log:(i,m,d)=>act('Log time',()=>{const t=task(i);if(!t||!(+m>0))return null;t.log.push([isDay(d)?d:day(),int(m,1,D1,1),'x'+uid()]);return t})};
const setLog=(b,m)=>{const t=task(b.tid);if(!t)return;t.log=t.log.filter(l=>l[2]!=b.id);if(m>0)t.log.push([b.day,int(m,1,D1,1),b.id])};
const onBlk=(label,f,o)=>(i,...a)=>act(label,()=>{const b=blk(i);if(!b||b.x)return null;const r=f(b,...a);return r===undefined?b:r},o);
const finish=(b,m)=>{const N=nowA(),A=absA(b);m=m==null||!fin(m)?b.s&&N>=A&&N<absB(b)?hi2(1,N-A):b.b-b.a:hi2(0,round(+m));if(b.s&&N>A&&N<absB(b)||!b.s&&N>A+4&&N<absB(b))b.b=hi2(b.a+5,ceil((N-A)/5)*5+b.a);b.st='done';b.got=lo2(D1,m);setLog(b,b.got)};
const bk={move:onBlk('Move block',(b,d,a,z)=>{if(!isDay(d)||!fin(a))return null;const l=b.b-b.a,s=span({a,b:fin(z)?z:+a+l});if(+a>=D1||+a<0){d=add(d,floor(a/D1));s.a=((round(a)%D1)+D1)%D1;s.b=s.a+l}b.day=d;b.a=s.a;b.b=s.b;b.lock=1;if(b.st=='skip')b.st='';if(b.st=='done')setLog(b,b.got)}),
 lock:onBlk('Lock block',(b,on=1)=>{b.lock=on?1:0}),done:onBlk('Mark done',finish),part:onBlk('Mark part done',(b,m)=>finish(b,m||0)),skip:onBlk('Skip block',b=>{setLog(b,0);b.st='skip';b.got=0;b.s=0}),
 open:onBlk('Not done after all',b=>{setLog(b,0);b.st='';b.got=0}),del:onBlk('Remove block',b=>{if(b.st=='done'){setLog(b,0);D.blks=D.blks.filter(x=>x!=b);return b}b.st='skip';b.got=0;b.s=0;b.x=1}),
 start:onBlk('Start block',b=>{if(b.st)return null;const N=nowA(),n=today(),l=b.b-b.a;if(absA(b)>N||absA(b)<N-5){b.day=str(n);b.a=N%D1;b.b=b.a+l;let e=absB(b);for(let x=n-1;x<=n+1;x++)base(x).ev.forEach(v=>{const q=v.A-v.go;if(v.busy&&q>=N+10&&q<e)e=q});b.b=b.a+e-N}b.s=ms();D.blks.forEach(x=>{if(x!==b&&x.s&&live(x)&&absA(x)<N&&absB(x)>N)x.b=hi2(x.a+5,N-num(x.day)*D1)})}),
 add:(tid,d,a,z)=>act('Add block',()=>{const t=task(tid);if(!t||!isDay(d)||!fin(a))return null;const s=span({a,b:z==null?+a+(t.rep?t.rep.len:lo2(t.max||D.set.chunk.max,t.need)):z}),b=fixBlk({id:'x'+uid(),tid,day:d,...s,lock:1});D.blks.push(b);D.blks.sort(blkSort);return b})};
const dayMeal=(i,d,v)=>{const r=ref('m',i),k=r.day||d;return act(v?v.skip?'Skip meal':'Move meal':'Put meal back',()=>{if(!isDay(k)||r.id!='fun'&&!D.set.meals.some(m=>m.id==r.id))return null;if(v&&!v.skip)v={a:(num(isDay(d)?d:k)-num(k))*D1+v.a};const o=fixMeal({...D.meal[k],[r.id]:v});if(o)D.meal[k]=o;else delete D.meal[k];return true})};
const meal={move:(i,d,a)=>fin(a)?dayMeal(i,d,{a:+a}):null,skip:(i,d)=>dayMeal(i,d,{skip:1}),reset:(i,d)=>dayMeal(i,d,null)};
const sleep={set:(d,o)=>act('Change sleep',()=>{if(!isDay(d))return null;const v=o?fixNight({...D.night[d],...o}):null;if(v)D.night[d]=v;else delete D.night[d];return true})};
const setup=(o,secs)=>act('Settings',()=>{o=obj(o);for(const k in SET)if(o[k]!==undefined)D.set[k]=SET[k](k=='chunk'||k=='sleep'&&!Array.isArray(o[k])?k=='sleep'?D.set.sleep.map(x=>({...x,...o.sleep})):{...D.set.chunk,...o[k]}:o[k]);arr(secs).forEach((s,i)=>upsert(D.secs,{o:i,...s},fixSec));return true});
const missed=()=>{const N=nowA();return D.blks.filter(b=>live(b)&&absB(b)<=N&&(task(b.tid)||{}).st=='active')};
const catchUp=()=>act('Catch up',()=>{const m=missed();if(!m.length)return null;m.forEach(b=>{b.st='skip';b.got=0;b.s=0});return last={n:m.length,min:m.reduce((s,b)=>s+b.b-b.a,0)}});
const late=m=>{m=int(m,5,600,0);if(!m)return null;return act('Running late',()=>{frz=0;V++;try{last=run({why:'Running late',late:m,edit:1});hold=nowA()+m}finally{frz=FRZ;V++}return last},{still:1})};
let live0=null;const state=()=>{const k=V+' '+nowA()+dz;if(!live0||live0.k!==k){const r=run({why:'',dry:1,units:1});r.added.concat(r.moves.map(m=>({tid:m.tid,late:1}))).forEach(b=>{const u=!b.late&&r.units.find(u=>u.past&&u.t.id==b.tid);if(!u||r.short.some(q=>q.tid==b.tid))return;const m=r.added.reduce((s,x)=>s+(x.tid==b.tid?x.b-x.a:0),0);r.short.push({tid:b.tid,min:m,n:0,why:'late',msg:`${u.t.t} was due ${dn(u.t.due)}. ${len(m)} still ${m==1?'has':'have'} no place.`,fix:[{label:'Plan it now',fn:'replan',args:['Overdue']}]})});live0={k,r}}return live0.r}; // what the plan needs right now
function status(i){const t=task(i);if(!t)return null;const N=nowA(),bl=D.blks.filter(b=>b.tid==i&&live(b)),up=bl.filter(b=>absB(b)>N),wait=bl.filter(b=>absB(b)<=N).reduce((s,b)=>s+b.b-b.a,0),plan=up.reduce((s,b)=>s+b.b-b.a,0),pos=b=>({id:b.id,day:b.day,a:b.a,b:b.b}),r={need:t.need,done:logged(t),planned:plan,left:0,short:0,later:0,wait,next:up[0]?pos(up[0]):null,last:up.length?pos(up[up.length-1]):null,pace:'ok',msg:''};
 const nx=up[0]?`Next ${dn(up[0].day)} at ${time(up[0].a)}.`:'';if(t.st=='done'){r.pace='done';r.msg='Done.';return r}const q=state().short.find(s=>s.tid==i);
 if(t.rep){const w=floor((today()+3)/7),wk=d=>floor((num(d)+3)/7)==w;r.n=t.rep.n;r.did=t.log.filter(l=>wk(l[0])).length;r.need=t.rep.n*t.rep.len;r.done=t.log.reduce((s,l)=>s+(wk(l[0])?l[1]:0),0);r.left=hi2(0,t.rep.n-r.did)*t.rep.len;r.short=q?q.min:0;r.pace=q?'short':'ok';r.msg=q?q.msg:`${r.did} of ${t.rep.n} this week. ${nx}`.trim();return r}
 r.left=hi2(0,t.need-r.done);if(r.left<5)r.left=0;let rest=hi2(0,r.left-plan-wait);if(rest<5)rest=0;if(!r.left){r.pace='done';r.msg='All the time is done. Finish it or add more.';return r}
 const u=state().units.find(u=>u.t.id==i);if(q)r.short=q.min;r.later=hi2(0,rest-r.short);const over=t.due&&(num(t.due)<today()||num(t.due)==today()&&t.dueAt!=null&&t.dueAt<=now());
 r.pace=over?'late':r.short?'short':t.due&&r.last&&(r.last.day==t.due&&today()<num(t.due)||u&&u.dated&&u.rank<2)?'tight':'ok';
 const fu=r.fun=usesFun(t)?1:0;r.msg=over?`It was due ${dn(t.due)}. ${len(r.left)} left. ${nx}`.trim():q?q.msg:wait?`${len(wait)} went by without a word. Done or missed?`:r.later&&!plan?'No free time for it yet.':`${len(r.left)} left. ${nx}${r.later?' '+len(r.later)+' is planned later.':r.pace=='tight'?' It only just fits.':''}${fu?' It uses some of your free time.':''}`;return r}
function stats(a,b){const r={sec:{},done:{},ev:{},sleep:0,focus:0,meal:0,fun:0,free:0,days:0};if(!isDay(a))return r;b=isDay(b)?b:a;D.secs.forEach(s=>r.sec[s.id]=r.done[s.id]=r.ev[s.id]=0);const N=nowA();for(let n=num(a),e=lo2(num(b),n+400);n<=e;n++){r.days++;const g=base(n),d=str(n);r.sleep+=slept(n);meals(n).forEach(m=>r.meal+=m.B-m.A);const f=funs(n);if(f)r.fun+=f[1]-f[0];
  g.ev.forEach(e=>{if(e.sec&&!e.all&&floor(e.A/D1)==n){const s=secOf(e.sec).id;r.ev[s]+=e.B-e.A;r.sec[s]+=e.B-e.A}});g.band.forEach(e=>{if(e.busy){r.ev[e.sec]+=e.B-e.A;r.sec[e.sec]+=e.B-e.A}});free(d).forEach(i=>r.free+=i[1]-i[0])}
 D.blks.forEach(x=>{if(x.day<a||x.day>b||x.st=='skip')return;const t=task(x.tid);if(!t||!x.st&&absB(x)<=N)return;const s=secOf(t.sec),m=x.st=='done'?x.got:x.b-x.a;r.sec[s.id]+=m;if(x.st=='done')r.done[s.id]+=m;if(!s.rest)r.focus+=m});
 D.tasks.forEach(t=>t.log.forEach(l=>{if(l[2][0]=='x'&&l[0]>=a&&l[0]<=b&&!blk(l[2])){const s=secOf(t.sec);r.sec[s.id]+=l[1];r.done[s.id]+=l[1];if(!s.rest)r.focus+=l[1]}}));return r}
// [{t words, why kind, tid, label button, fn, args}] most useful first
function suggest(d=day(),n=3){const o=[],T=today(),m=missed();if(!isDay(d))return o;if(m.length)o.push({why:'missed',t:`${m.length==1?'1 block went':m.length+' blocks went'} by without a word. That is ${len(m.reduce((s,b)=>s+b.b-b.a,0))}.`,label:'Put the time back',fn:'catchUp',args:[]});
 for(const q of state().short.slice(0,3)){if(o.length>=n)break;const f=q.fix[0];o.push({why:'short',tid:q.tid,t:q.msg,label:f?f.label:'',fn:f?f.fn:'',args:f?f.args:[]})}
 D.tasks.forEach(t=>{if(o.length<n&&t.st=='active'&&!t.rep&&t.due&&!o.some(q=>q.tid==t.id)){const s=status(t.id);if(s.pace=='late')o.push({why:'late',tid:t.id,t:`${t.t}: ${s.msg}`,label:'',fn:'',args:[]})}});
 if(o.length<n&&num(d)>=T){const g=base(num(d)),z=slept(num(d));if(z<420)o.push({why:'sleep',t:`Only ${len(z)} of sleep that night. ${z<g.nx-g.Z-4?'Something runs into it, a later start the next day would help.':'Going to bed earlier would help.'}`,label:'',fn:'',args:[]});
  meals(num(d)).miss.forEach(x=>{if(o.length<n)o.push({why:'meal',t:`No room for ${x.t.toLowerCase()} that day.`,label:'',fn:'',args:[]})});
  const f=free(d).filter(i=>i[1]-i[0]>=30).sort((x,y)=>(y[1]-y[0])-(x[1]-x[0]))[0];if(f&&o.length<n){const c=D.tasks.filter(t=>t.st=='active'&&!t.rep&&t.split).map(t=>{const s=status(t.id);return[t,s.later||s.short,s]}).filter(x=>x[1]>0&&(!x[0].from||x[0].from<=d)&&(!x[0].due||x[0].due>=d)&&(!x[0].days||x[0].days.includes(wd(d)))).sort((x,y)=>y[0].pri-x[0].pri||(x[0].due||'9')<(y[0].due||'9')?-1:1)[0];
   if(c){const l=lo2(c[0].max||D.set.chunk.max,c[1],f[1]-f[0]),a=lo2(ceil(f[0]/5)*5,f[1]-l);o.push({why:'free',tid:c[0].id,t:`${len(f[1]-f[0])} free at ${time(f[0])}. Good for ${c[0].t}.`,label:`Add ${len(l)}`,fn:'blk.add',args:[c[0].id,d,a,a+l]})}else o.push({why:'free',t:`${len(f[1]-f[0])} free at ${time(f[0])}.`,label:'',fn:'',args:[]})}}
 return o.slice(0,n)}
let calSig='[]';const calFix=[];
function cal(l){const c=arr(l).filter(e=>e&&typeof e=='object'&&isDay(e.day)&&fin(e.a)&&fin(e.b)).slice(0,5e3).map((e,i)=>{const A=round(+e.a),B=hi2(A+(e.all?D1:0),round(+e.b)),k=floor(A/D1);return{id:key(e.id,'c',i),t:txt(e.t)||'Busy',day:add(e.day,k),a:A-k*D1,b:lo2(B,A+62*D1)-k*D1,all:bit(e.all),cal:txt(e.cal,80),busy:B>A?bit(e.busy,1):0}}),j=JSON.stringify(c);if(j===calSig)return false;calSig=j;CAL=c;cb=null;V++;EP++;if(D.blks.length||D.tasks.length)quiet('Calendar');tell();return true}
// the other device's list: newest of each path wins, then the plan is repaired. The repair is the same on both sides and stamped the same, so they settle
const beats=(t,j,r)=>!r||t>r[0]||t==r[0]&&j!==r[1]&&(j||'')>(r[1]||'');
function inn(doc){const m=doc&&doc.v===1&&doc.m;if(!m||typeof m!='object'||Array.isArray(m)||busy)return false;const K=Object.keys(m),n=ms(),lim=n+DAY,old=str(floor(n/DAY)-400);if(K.length>3e5)return false;let ch=false,vis=false;
 for(const k of K){const r=m[k];if(!Array.isArray(r)||!Number.isInteger(r[0])||r[0]<1||r[0]>lim||!PATH.test(k))continue;const had=M.get(k);if(had&&r[0]<had[0])continue;let j=null;if(r[1]!=null){j=canon(k,r[1]);if(!j||n>SURE&&stale(k,j,old))continue}else if(k=='auto'||k.startsWith('set/')||k.length>250||n>SURE&&r[0]<n-OLD)continue;if(!beats(r[0],j,had))continue;if((had?had[1]:null)!==j)vis=true;M.set(k,[r[0],j]);ch=true}
 if(!ch)return false;if(!vis){put();return false}D=view(M);V++;EP++;
 // two devices with different Google calendars could keep correcting each other: after a few times this one lets it be until the next change
 while(calFix.length&&calFix[0]<n-6e5)calFix.shift();if(calFix.length<4||!CAL.length){if(quiet('Other device',1)&&CAL.length)calFix.push(n)}put();tell();return true}
function heal(){const n=ms();let h=false;if(n>SURE)M.forEach(r=>{if(r[0]>n+DAY){r[0]=n;h=true}});return h}
function out(){if(heal())put();const o={};[...M.keys()].sort().forEach(k=>{const r=M.get(k);o[k]=[r[0],r[1]===null?null:JSON.parse(r[1])]});return{v:1,m:o}}
// a backup or a list from elsewhere -> data
function plain(x){const l=(a,f)=>uniq(arr(a).filter(o=>o&&typeof o=='object').map((o,i)=>f({...o,id:key(o.id,'i',i)})).filter(Boolean)),d={v:1,set:{},secs:l(x.secs,fixSec),evs:l(x.evs,fixEv),tasks:l(x.tasks,fixTask),blks:l(x.blks,fixBlk),meal:dayMap(x.meal,fixMeal),night:dayMap(x.night,fixNight)},s=obj(x.set),T=new Map();for(const k in SET)d.set[k]=SET[k](s[k]===null?undefined:s[k]);if(!d.secs.length)d.secs=clone(SECS);
 d.tasks.forEach(t=>{const o=x.tasks.find(o=>o&&key(o.id)==t.id),h=new Set();t.log=arr(o&&o.log).map((g,i)=>{const f=fixLog(g);return f&&[...f,key(g[2],'x',i)]}).filter(g=>g&&!h.has(g[2])&&h.add(g[2]));T.set(t.id,t)});d.blks=d.blks.filter(b=>T.has(b.tid)).sort(blkSort);return d}
// is this really a plan? Only lists where lists belong, and something in it that makes sense
const real=x=>{if(!good(x))return false;if(x.m)return x.v===1&&!Array.isArray(x.m)&&Object.keys(x.m).some(k=>Array.isArray(x.m[k])&&x.m[k][1]!=null&&canon(k,x.m[k][1]));const l=['tasks','evs','secs','blks'].filter(k=>x[k]!=null);if(!l.length&&!x.set||!l.every(k=>Array.isArray(x[k]))||x.set!=null&&(typeof x.set!='object'||Array.isArray(x.set)))return false;
 return Object.keys(obj(x.set)).some(k=>Object.prototype.hasOwnProperty.call(SET,k))||l.some(k=>x[k].some(o=>o&&typeof o=='object'&&(typeof o.t=='string'&&o.t.trim()||o.tid)))};
function imp(x){if(typeof x=='string')try{x=JSON.parse(x)}catch{return false}if(!real(x))return false;let d;try{d=x.m?view(seed(load(x))):plain(x)}catch{return false}const n=ms();act('Import',()=>{D=d;return true});M.forEach(r=>{if(r[1]!==null)r[0]=hi2(n,r[0]+1)});put();return true}
// a new day: plan one day further
let seenDay='';let seenAt=0;const tick=()=>{const d=day(),w=seenAt;seenAt=nowA();if(d===seenDay){if(D.tasks.some(t=>{const x=t.st=='active'&&t.due==d&&t.dueAt!=null&&num(d)*D1+t.dueAt;return x&&x>w&&x<=seenAt})&&quiet('Due time'))tell();return}const f=seenDay;seenDay=d;if(f&&D.tasks.length){V++;if(quiet('New day'))tell()}else if(f)tell()};

const api={clock:null,day,now,add,wd,isDay,on:f=>{L.push(f);return()=>{L=L.filter(x=>x!=f)}},get data(){return D},get full(){return full},get last(){return last},task:tk,ev,sec,blk:bk,meal,sleep,setup,items,free,check,status,stats,suggest,missed,catchUp,late,cal,
 get:(k,i)=>k=='task'?task(i):k=='blk'?blk(i):k=='ev'?D.evs.find(e=>e.id==ref('e',i).id)||null:k=='sec'?D.secs.find(s=>s.id==i)||null:k=='meal'?D.set.meals.find(m=>m.id==ref('m',i).id)||null:null,secOf,
 replan:(why,o={})=>{why=txt(why,80)||'Replan';if(o.dry){const r=run({why,dry:1,fresh:o.fresh?1:0});return r}act(why,()=>true,{edit:0,fresh:o.fresh?1:0});return last},
 plan:i=>{if(!task(i))return null;act('Plan task',()=>true,{edit:0});return status(i)},get short(){return state().short},
 fix:(i,k)=>{const f=fixes(i)[k||0];return f?call(f.fn,f.args):null},run:call,
 group,undo:()=>flip(U,R),redo:()=>flip(R,U),get can(){return{undo:U.length?U[U.length-1].label:'',redo:R.length?R[R.length-1].label:''}},
 export:()=>clone(D),import:imp,sync:{out,in:d=>{try{return inn(d)}catch(e){setTimeout(()=>{throw e});return false}}},tick,len,time,dayName:dn};
read();seenDay=day();seenAt=nowA();
addEventListener('storage',e=>{if(e.key=='pl'){read();EP++;tell()}});
if(typeof setInterval=='function')setInterval(tick,6e4);
if(typeof document!='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
return api})();
