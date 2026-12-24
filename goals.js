'use strict';
/* Goals: the stored data and all the maths. No drawing here (gpage.js page, gmap.js mind map, gremind.js reminders). Loads after app.js.
   localStorage.gl = {v:1, g:[goal...], rev:[[day, text]...]}, a copy from an earlier day in localStorage.glb. Config backup carries it as `goals`.
   goal = {id, t title, why, plan ("When..., I will..."), area, start 'YYYY-MM-DD', due 'YYYY-MM-DD' or '', st 'active'|'paused'|'done'|'dropped', made ms, done ms or 0, note (written on finishing),
     subs:[{id, t, done ms or 0, due, subs:[...]}]   any depth
     num: null or {unit, from, to, log:[[day, value]...]}   one value per day, sorted; may go down (from > to)
     hab: null or {days:[0..6] weekdays, Sunday 0, log:{day:1}}
     rem:[{id, time 'HH:MM', days:[0..6], on, last day it was dismissed}], log:[[ms, text]...] notes}
   Change things only through the functions here: each one saves and tells the listeners. Days are calendar days in the dashboard's time zone. */
window.Goals=(()=>{
const DAY=864e5,clone=o=>JSON.parse(JSON.stringify(o)),id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const AREAS=['Health','Money','Career','School','Relationships','Personal','Creative','Home'];
const now=()=>api.clock?api.clock():Date.now();
const day=(t=now())=>{const p={};new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:C.set.tz}).formatToParts(new Date(t)).forEach(x=>p[x.type]=x.value);return p.year+'-'+p.month+'-'+p.day};
const num=d=>Date.UTC(+d.slice(0,4),d.slice(5,7)-1,+d.slice(8,10))/DAY,add=(d,n)=>new Date((num(d)+n)*DAY).toISOString().slice(0,10),wd=d=>(num(d)+4)%7,gap=(a,b)=>num(b)-num(a); // gap: days from a to b
const isDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(num(d))&&add(d,0)==d;
const days=a=>Array.isArray(a)&&a.length?[...new Set(a.map(Number).filter(x=>x>=0&&x<7&&x%1==0))].sort():[0,1,2,3,4,5,6];
const str=(x,n=300)=>String(x==null?'':x).trim().slice(0,n),fin=x=>x!==''&&x!=null&&isFinite(x);
// make anything loaded or pasted safe to use
const fixSub=s=>({id:str(s.id,40)||id(),t:str(s.t),done:+s.done||0,due:isDay(s.due||'')?s.due:'',subs:Array.isArray(s.subs)?s.subs.filter(x=>x&&x.t).map(fixSub):[]});
function fix(g){const o={id:str(g.id,40)||id(),t:str(g.t)||'Goal',why:str(g.why,1e3),plan:str(g.plan,500),area:str(g.area,40)||'Personal',start:isDay(g.start||'')?g.start:day(+g.made||now()),due:isDay(g.due||'')?g.due:'',st:/^(active|paused|done|dropped)$/.test(g.st)?g.st:'active',made:+g.made||now(),done:+g.done||0,note:str(g.note,2e3),subs:Array.isArray(g.subs)?g.subs.filter(x=>x&&x.t).map(fixSub):[],num:null,hab:null,rem:[],log:Array.isArray(g.log)?g.log.filter(x=>Array.isArray(x)&&x[1]).map(x=>[+x[0]||0,str(x[1],2e3)]):[]};
 if(o.st=='done'&&!o.done)o.done=now();if(o.due&&o.due<o.start)o.start=o.due;
 if(g.num&&fin(g.num.to)&&+g.num.to!=+(g.num.from||0))o.num={unit:str(g.num.unit,20),from:+g.num.from||0,to:+g.num.to,log:(Array.isArray(g.num.log)?g.num.log:[]).filter(x=>Array.isArray(x)&&isDay(x[0]||'')&&fin(x[1])).map(x=>[x[0],+x[1]]).sort((a,b)=>a[0]<b[0]?-1:1)};
 if(g.hab){const l={};Object.keys(g.hab.log||{}).forEach(d=>{if(isDay(d)&&g.hab.log[d])l[d]=1});o.hab={days:days(g.hab.days),log:l}}
 o.rem=(Array.isArray(g.rem)?g.rem:[]).filter(r=>r&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)).map(r=>({id:str(r.id,40)||id(),time:r.time,days:days(r.days),on:r.on===false?false:true,last:isDay(r.last||'')?r.last:''}));return o}
const load=x=>({v:1,g:(x&&Array.isArray(x.g)?x.g:[]).filter(g=>g&&typeof g=='object').map(fix),rev:(x&&Array.isArray(x.rev)?x.rev:[]).filter(r=>Array.isArray(r)&&isDay(r[0]||'')).map(r=>[r[0],str(r[1],4e3)])});
const from=k=>{try{return JSON.parse(localStorage[k])}catch{return null}};
let D=load(from('gl')||(from('glb')||{}).d),L=[],full=false;
const tell=()=>L.forEach(f=>{try{f()}catch(e){setTimeout(()=>{throw e})}});
function save(){const d=day(),b=from('glb');try{if((!b||b.day!=d)&&localStorage.gl)localStorage.glb=JSON.stringify({day:d,d:from('gl')});localStorage.gl=JSON.stringify(D);full=false}catch{full=true}tell()}
const get=i=>D.g.find(g=>g.id==i)||null,edit=(i,f)=>{const g=get(i);if(!g)return null;f(g);save();return g};
const walk=(a,f,p=null)=>a.forEach(s=>{f(s,p,a);walk(s.subs,f,s)}),sub=(g,i)=>{let r=null;walk(g.subs,(s,p,a)=>{if(s.id==i)r={s,p,a}});return r};
// a step with steps under it is done when all of those are
const settle=(a,t)=>a.forEach(s=>{settle(s.subs,t);if(s.subs.length){const all=s.subs.every(x=>x.done);if(all&&!s.done)s.done=t;else if(!all)s.done=0}});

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
 add_:o=>{const g=fix({...o,id:'',made:now(),done:0,st:'active'});D.g.push(g);save();return g},
 // change the plain fields, or num / hab / rem as a whole
 set:(i,o)=>{const k=D.g.findIndex(g=>g.id==i);if(k<0)return null;D.g[k]=fix({...D.g[k],...clone(o),id:i});save();return D.g[k]},
 finish:(i,note)=>edit(i,g=>{g.st='done';g.done=now();if(note!=null)g.note=str(note,2e3)}),
 state:(i,st)=>edit(i,g=>{g.st=st;g.done=st=='done'?g.done||now():0}),
 remove:i=>{const k=D.g.findIndex(g=>g.id==i);if(k<0)return null;const g=D.g.splice(k,1)[0];save();return()=>{D.g.splice(k,0,g);save()}}, // returns an undo
 move:(i,to)=>{const k=D.g.findIndex(g=>g.id==i);if(k<0)return;const[g]=D.g.splice(k,1);D.g.splice(Math.max(0,Math.min(D.g.length,to)),0,g);save()},
 addSub:(i,t,due='',under='')=>{let n=null;edit(i,g=>{const p=under&&sub(g,under);if(!str(t))return;n=fixSub({t,due});(p?p.s.subs:g.subs).push(n);settle(g.subs,now())});return n},
 setSub:(i,s,o)=>edit(i,g=>{const r=sub(g,s);if(r)Object.assign(r.s,{t:o.t!=null?str(o.t)||r.s.t:r.s.t,due:o.due!=null?isDay(o.due)?o.due:'':r.s.due})}),
 // ticking a step ticks everything under it
 tick:(i,s,on)=>edit(i,g=>{const r=sub(g,s);if(!r)return;const v=on==null?!r.s.done:on,t=now();r.s.done=v?t:0;walk(r.s.subs,x=>x.done=v?x.done||t:0);settle(g.subs,t)}),
 delSub:(i,s)=>{const g=get(i);if(!g)return null;const old=clone(g.subs),r=sub(g,s);if(!r)return null;r.a.splice(r.a.indexOf(r.s),1);settle(g.subs,now());save();return()=>edit(i,g=>{g.subs=old})},
 moveSub:(i,s,by)=>edit(i,g=>{const r=sub(g,s);if(!r)return;const k=r.a.indexOf(r.s),n=Math.max(0,Math.min(r.a.length-1,k+by));r.a.splice(k,1);r.a.splice(n,0,r.s)}),
 log:(i,v,d=day())=>edit(i,g=>{if(!g.num||!fin(v)||!isDay(d))return;g.num.log=g.num.log.filter(x=>x[0]!=d).concat([[d,+v]]).sort((a,b)=>a[0]<b[0]?-1:1)}),
 keep:(i,d=day(),on)=>edit(i,g=>{if(!g.hab||!isDay(d)||d>day())return;const v=on==null?!g.hab.log[d]:on;if(v)g.hab.log[d]=1;else delete g.hab.log[d]}),
 note:(i,t)=>edit(i,g=>{if(str(t))g.log.push([now(),str(t,2e3)])}),
 dismiss:(i,r,d=day())=>edit(i,g=>{const x=g.rem.find(x=>x.id==r);if(x)x.last=d}),
 review:t=>{if(str(t)){D.rev=D.rev.filter(r=>r[0]!=day()).concat([[day(),str(t,4e3)]]);save()}},
 export:()=>clone(D),import:x=>{if(!x||!Array.isArray(x.g))return false;D=load(x);save();return true}};
addEventListener('storage',e=>{if(e.key=='gl'){D=load(from('gl'));tell()}});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
return api})();
