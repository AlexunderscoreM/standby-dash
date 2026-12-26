'use strict';
/* Planner forms: quick add, edit sheets, setup, settings, sections, task list, the Claude box. The data is in plan.js, the words in ptext.js, the timeline in ppage.js.
   One sheet (#pf): a panel at the right on the iPad, the full height on a phone. ST is the stack of open views; each view v = {k: which one in VW, d: what is typed and not saved yet, base: the same as it was opened}.
   draw() makes the HTML again and morph() only touches what differs, so a redraw never loses typed text, the cursor or the scroll position.
   Fields: data-d = path in v.d, data-t = dur|time|num|'' says how it is read. Taps: data-pf = an action in A. After an action that returns a field's path the cursor goes there. */
window.PForm=(()=>{
const P=window.Plan,ST=[],WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],W3=WD.map(x=>x.slice(0,3)),ALL=[0,1,2,3,4,5,6];
const clone=o=>JSON.parse(JSON.stringify(o)),str=o=>JSON.stringify(o),n_=(n,w)=>n+' '+w+(n==1?'':'s'),pad=n=>String(n).padStart(2,'0'),calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const hm=m=>{m=Math.max(0,Math.round(m||0));const h=Math.floor(m/60),r=m%60;return h?h+' h'+(r?' '+r+' min':''):r+' min'}; // 90 -> 1 h 30 min
const clk=m=>{m=((Math.round(m)%1440)+1440)%1440;const h=Math.floor(m/60);return C.set.h24?hhmm(m):(h%12||12)+':'+pad(m%60)+(h<12?' AM':' PM')};
const hhmm=m=>{m=((Math.round(m)%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)},mins=t=>{const m=/^(\d\d?):(\d\d)/.exec(t||'');return m?+m[1]*60+ +m[2]:null};
const date=(d,o)=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...(o||{weekday:'short',month:'short',day:'numeric'})});
const day=(d,cap=1)=>{const t=P.day(),n=d==t?'today':d==P.add(t,1)?'tomorrow':d==P.add(t,-1)?'yesterday':'';return n?cap?n[0].toUpperCase()+n.slice(1):n:date(d)};
// "5", "1.5h", "1h30", "90 min", "1:30" -> minutes. A bare small number means hours where hours are expected
function dur(s,big){s=String(s||'').toLowerCase().replace(',','.').trim();let m=/^(\d+):([0-5]\d)$/.exec(s);if(m)return+m[1]*60+ +m[2];
 m=/^(\d*\.?\d+)\s*(?:h|hr|hrs|hour|hours)\.?\s*(?:(\d+)\s*(?:m|min|mins|minutes?)?\.?)?$/.exec(s);if(m)return Math.round(m[1]*60)+ +(m[2]||0);
 m=/^(\d*\.?\d+)\s*(m|min|mins|minutes?)?\.?$/.exec(s);if(!m||!isFinite(m[1]))return null;return Math.round(!m[2]&&big&&m[1]<=12?m[1]*60:+m[1])}
const get=(o,p)=>p.split('.').reduce((x,k)=>x==null?x:x[k],o),put=(o,p,v)=>{const a=p.split('.'),k=a.pop();get({o},['o',...a].join('.'))[k]=v};
const dayset=a=>!a||!a.length||a.length==7?'every day':a.length==5&&!a.includes(0)&&!a.includes(6)?'weekdays':a.length==2&&a.includes(0)&&a.includes(6)?'weekends':a.map(i=>W3[i]).join(', ');
const sc=id=>P.data.secs.find(s=>s.id==id),tk=id=>P.data.tasks.find(t=>t.id==id),bk=id=>P.data.blks.find(b=>b.id==id),evt=id=>P.data.evs.find(e=>e.id==id),goals=()=>window.Goals?Goals.all.filter(g=>g.st=='active'):[];
const COL=['Blue','Orange','Green','Purple','Pink','Teal','Red','Gray']; // the colors and patterns are .p-c0 to .p-c7 in plan.css

// --- small pieces ---
const at=o=>Object.keys(o).map(k=>/^aria/.test(k)&&typeof o[k]=='boolean'?` ${k}="${o[k]}"`:o[k]===true?` ${k}`:o[k]==null||o[k]===false?'':` ${k}="${esc(o[k])}"`).join('');
const B=(a,l,c='',o={})=>`<button type=button class="${c}" data-pf=${a}${at(o)}>${l}</button>`;
const er=k=>{const v=top();return v.er&&v.er.k==k?`<p class=pf-er id=pf-er role=alert>${esc(v.er.m)}</p>`:''},bad=k=>{const v=top();return v.er&&v.er.k==k?{'aria-invalid':'true','aria-describedby':'pf-er'}:{}};
const inp=(k,o={})=>`<input data-d="${k}" autocomplete=off${at({maxlength:200,enterkeyhint:'done',...bad(k),...o})}>`;
// a name in big letters: grows with the text, Enter never makes a new line
const ti=(k,o={})=>`<textarea class=pf-ti rows=1 data-d="${k}" autocomplete=off${at({'aria-label':'Name',maxlength:200,enterkeyhint:'done',...bad(k),...o})}></textarea>`;
const time=(k,l)=>inp(k,{type:'time','data-t':'time','aria-label':l}),dayf=(k,l,o={})=>inp(k,{type:'date','aria-label':l,...o});
// one line: words at the left, the control at the right
const R=(l,c,h='',o={})=>`<div class="pf-r${o.c?' '+o.c:''}" data-key="${o.k||l.replace(/\W/g,'')}"><span>${l}${h?`<small>${h}</small>`:''}</span><div>${c}</div></div>`;
// a group. Inside: rows, or anything
const S=(t,h,o={})=>`<div class="pf-s${o.c?' '+o.c:''}" data-key="${o.k||'s'+(t||'').replace(/\W/g,'')}">${t?`<h3>${t}${o.x?`<em>${o.x}</em>`:''}</h3>`:''}${h}</div>`;
const step=(k,l,o={})=>`<div class=pf-n>${B('step','−','',{'data-k':k,'data-v':-1,'aria-label':'Less: '+l})}${inp(k,{'data-t':o.num?'num':'dur','data-big':o.big?1:null,'data-by':o.by,'data-lo':o.lo||0,'data-hi':o.hi,'data-w':o.w,'data-nul':o.nul,placeholder:o.nul,'aria-label':l,inputmode:o.num?'numeric':null,maxlength:14})}${B('step','+','',{'data-k':k,'data-v':1,'aria-label':'More: '+l})}</div>`;
const sw=(k,l,on)=>`<button type=button class="pf-sw" role=switch aria-checked=${!!on} aria-label="${esc(l)}" data-pf=sw data-k="${k}"><i></i></button>`;
const chips=(k,a,cur,l)=>`<div class=pf-c role=group aria-label="${esc(l||'')}">${a.map(([v,t])=>B('pick',t,cur===v?'on':'',{'data-k':k,'data-v':str(v),'aria-pressed':cur===v})).join('')}</div>`;
const seg=(k,a,cur,l)=>`<div class=pf-g role=group aria-label="${esc(l||'')}">${a.map(([v,t])=>B('pick',t,cur===v?'on':'',{'data-k':k,'data-v':str(v),'aria-pressed':cur===v})).join('')}</div>`;
const wds=(k,a,l)=>`<div class=pf-w role=group aria-label="${esc(l||'Days')}">${WD.map((w,i)=>B('wd',w[0],a.includes(i)?'on':'',{'data-k':k,'data-v':i,'aria-pressed':a.includes(i),'aria-label':w})).join('')}</div>`;
const bar=c=>`<span class="pf-b p-c${c==null?'x':c}" aria-hidden=true><i class=p-br></i></span>`,secName=id=>{const s=sc(id);return s?bar(s.c)+esc(s.t):''};
const secs=(k,cur)=>`<div class=pf-c role=group aria-label=Section>${P.data.secs.map(s=>B('pick',bar(s.c)+`<span>${esc(s.t)}</span>`,'pf-se'+(cur==s.id?' on':''),{'data-k':k,'data-v':str(s.id),'aria-pressed':cur==s.id})).join('')}</div>`;
const go=(a,l,h='',o={},c='')=>`<button type=button class="pf-go ${c}" data-pf=${a}${at(o)}><span>${l}${h?`<small>${h}</small>`:''}</span><i aria-hidden=true></i></button>`;
const more=(v,h)=>go('more',v.more?'Fewer options':'More options','',{'aria-expanded':!!v.more},'pf-mo'+(v.more?' on':''))+(v.more?h():'');
const note=k=>S('Note',`<textarea data-d="${k}" rows=2 maxlength=2000 aria-label=Note placeholder="Anything to remember"></textarea>`);
const when=(k,cur)=>S('Best time of day',seg(k,[['any','Any'],['morning','Morning'],['afternoon','Afternoon'],['evening','Evening']],cur,'Best time of day'));
// due date: the usual answers as buttons, the calendar only when it is needed
function due(v,k,x){const t=P.day(),w=P.wd(t),fri=P.add(t,(5-w+7)%7||7),a=[['','No date'],[t,'Today'],[P.add(t,1),'Tomorrow']];if(!a.some(q=>q[0]==fri))a.push([fri,'Friday']);const sun=P.add(t,(7-w)%7||7);if(!a.some(q=>q[0]==sun))a.push([sun,'Sunday']);
 const own=v.pickd||(x&&!a.some(q=>q[0]==x));return`<div class=pf-c role=group aria-label="Finish by">${a.map(([q,l])=>B('due',l,!own&&q==x?'on':'',{'data-k':k,'data-v':q,'aria-pressed':!own&&q==x})).join('')}${own?dayf(k,'Finish by',{min:t,class:'on'}):B('due','Pick a date','',{'data-k':k,'data-v':'?'})}</div>${er(k)}`}

// --- the first setup, and what it turns into ---
const DS=()=>{const s=P.data.set,h=id=>{const x=sc(id);return x&&(x.hours||[]).find(q=>q.busy)},H=(id,d,f,t)=>{const x=h(id);return x?{on:1,days:[...x.days],a:tmin(x.from),b:tmin(x.to)}:{on:0,days:d,a:f,b:t}},sl=s.sleep||[];
 return{wake:mins((sl[1]||{}).wake)||420,bed:mins((sl[1]||{}).bed)||1380,school:H('school',[1,2,3,4,5],480,900),work:H('work',[6],540,1020),meals:clone(s.meals||[]),fun:s.fun==null?60:s.fun}},tmin=x=>typeof x=='number'?x:mins(x)||0;
const span=(a,b)=>b<=a?b+1440:b,overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
// a small picture of the week from what is filled in so far
function week(d){const wk=d.wake,bd=span(wk,d.bed),L=bd-wk,pc=m=>Math.max(0,Math.min(100,(m-wk)/L*100)).toFixed(2),free=[];
 const cols=[1,2,3,4,5,6,0].map(w=>{const put_=[],take=[];['school','work'].forEach(k=>{const h=d[k];if(!h.on)return;[0,-1].forEach(q=>{if(!h.days.includes((w+q+7)%7))return;const a=h.a+q*1440,b=span(h.a,h.b)+q*1440;if(overlap(a,b,wk,bd))take.push([Math.max(a,wk),Math.min(b,bd)]),put_.push(`<i class="p-c${(sc(k)||{}).c||0}" style="top:${pc(a)}%;bottom:${(100-pc(b)).toFixed(2)}%"></i>`)})});
  d.meals.forEach(m=>{if(!m.on||m.days&&m.days.length&&!m.days.includes(w))return;const a=tmin(m.at);take.push([a,a+m.len]);put_.push(`<u style="top:${pc(a)}%;bottom:${(100-pc(a+m.len)).toFixed(2)}%"></u>`)});
  let f=0,at=wk;take.sort((x,y)=>x[0]-y[0]).forEach(([a,b])=>{if(a>at)f+=a-at;at=Math.max(at,b)});f+=Math.max(0,bd-at);free[w]=f;return`<div><b>${W3[w][0]}</b><span>${put_.join('')}</span></div>`}).join('');
 const wd=[1,2,3,4,5].map(i=>free[i]),av=wd.reduce((a,b)=>a+b)/5,we=(free[0]+free[6])/2,r=m=>hm(Math.round(m/10)*10);
 return`<div class=pf-pv data-key=pv><div class=pf-wk role=img aria-label="Your week so far">${cols}</div><p>Sleep <b>${hm(1440-L)}</b>. ${r(av)==r(we)?`Free about <b>${r(av)}</b> every day.`:`Free about <b>${r(av)}</b> on weekdays, <b>${r(we)}</b> on weekend days.`}</p><p class=pf-lg>${['school','work'].filter(k=>d[k].on).map(k=>`<span><i class="p-c${(sc(k)||{c:k=='work'?1:0}).c}"></i>${k=='work'?'Work':'School'}</span>`).join('')}${d.meals.some(m=>m.on)?'<span><u></u>Meals</span>':''}${d.school.on||d.work.on?'':'<span>Turn on school or work to see it here.</span>'}</p></div>`}

// --- quick add ---
const NEWT=()=>({t:'',sec:misc(),need:60,due:'',dueAt:null,from:'',pri:2,min:null,max:null,split:1,perDay:null,when:'',days:null,any:0,gid:'',rep:null,note:''});
const NEWE=o=>({t:'',sec:misc(),day:o.day||P.day(),all:0,a:o.a==null?nextHour():o.a,b:o.b==null?(o.a==null?nextHour():o.a)+60:o.b,rp:0,days:[],until:'',every:1,go:0,back:0,place:'',note:''}),nextHour=()=>Math.min(1380,Math.ceil((P.now()+1)/60)*60);
const EX=['Study chemistry 5 hours by Friday','Work Saturday 9 to 5','Gym 1h three times a week evenings','Dentist Tuesday 2:30 PM for 45 min'];
const rep=e=>{const r=e.rep;return r?{rp:1,days:[...(r.days&&r.days.length?r.days:ALL)],day:r.from||e.day||P.day(),until:r.until||'',every:r.every||1}:{rp:0,days:[],until:'',every:1}};
// what was understood goes into the fields the person has not changed by hand
const CMD=[[/^(please )?undo( (that|it|this|last|the last (one|thing|change)))?[.!]?$/i,'undo'],[/^redo( (that|it))?[.!]?$/i,'redo'],[/^(please )?(delete|remove|clear|erase|wipe) (everything|all|it all|all (of )?(my |the )?(tasks|events|plans?|blocks|data)|my (whole )?(plan|calendar|week|day))[.!]?$/i,'no']],cmd=s=>(CMD.find(c=>c[0].test(s))||[])[1]||'';
const cmdQ=c=>{const l=P.can&&P.can[c];return c=='no'?'You can’t delete everything from here. Open one thing and tap Delete.':l?`${c=='undo'?'Undo':'Redo'} this: ${l}?`:`There is nothing to ${c}.`};
function read(v){const o=v.o,s=(v.d.words||'').trim();v.res=[];v.p=null;if(v.cmd=cmd(s)){v.d.kind='';return}if(!s||!window.PText||!PText.parse)return;let a=[];try{a=PText.all?PText.all(s,{day:o.day||P.day()}):[PText.parse(s,{day:o.day||P.day()})]}catch{}
 a=(a||[]).filter(r=>r&&!(v.had||[]).includes(sig(r)));v.res=a.length>1?a:[];const p=v.p=a[0]||null;if(!p)return;const q={...p.o},keep=(d,n)=>{const x={...n};for(const k in v.hand)if(k.startsWith(d+'.')&&k.split('.')[1]in x)x[k.split('.')[1]]=v.d[d][k.split('.')[1]];return x};
 if(o.a!=null&&p.kind=='ev'&&q.a==null){delete q.day;p.ask=''} // the tapped place says when
 if(!v.hand.kind&&/^(task|ev)$/.test(p.kind))v.d.kind=p.kind;else if(!v.hand.kind&&p.kind!='?')v.d.kind=p.kind;else if(!v.hand.kind&&o.a==null)v.d.kind='task';
 if(o.a!=null&&!v.hand.kind&&!(p.kind=='task'&&q.need)&&/^(task|\?)$/.test(p.kind))v.d.kind='ev'; // a tapped place on the timeline is a set time, unless a length was given
 const cl=x=>{const y={};for(const k in x)if(x[k]!==undefined&&!(k=='sec'&&!x[k]))y[k]=x[k];if(y.rep&&!('a' in y))y.rep={days:null,...y.rep,len:y.rep.len||y.need||60};return y};
 v.d.task=keep('task',{...NEWT(),...(o.sec?{sec:o.sec}:{}),...(p.kind=='task'?cl(q):{t:q.t||s})});
 v.d.ev=keep('ev',{...NEWE(o),...(p.kind=='ev'?{...cl(q),...rep(q)}:{t:q.t||s})})}
const long=(k,o)=>o.rep?R('Times a week',step(k+'rep.n','Times a week',{num:1,by:1,lo:1,hi:14}))+R('Each time',step(k+'rep.len','Each time',{by:15,lo:5,hi:600})):`${R('How long',step(k+'need','How long',{big:1,lo:5,hi:6000}),o.need>90&&o.split?'Split into blocks':'')}${er(k+'need')}`;
function repTask(k,o,v){const r=o.rep;return S('Repeats',seg(k+'rep',[[null,'Once'],[r||{n:3,days:null,len:o.need},'Every week']],r,'Repeats'))}
const taskMore=(k,o,v)=>`${S('Priority',seg(k+'pri',[[1,'Low'],[2,'Normal'],[3,'High']],o.pri,'Priority'))}${when(k+'when',o.when||P.data.set.when||'any')}${repTask(k,o,v)}`
 +S('Blocks',R('Split into blocks',sw(k+'split','Split into blocks',o.split))+(o.split?R('Shortest',step(k+'min','Shortest block',{by:5,lo:5,hi:90,nul:hm(P.data.set.chunk.min)}))+R('Longest',step(k+'max','Longest block',{by:5,lo:10,hi:180,nul:hm(P.data.set.chunk.max)}))+R('Most a day',step(k+'perDay','Most a day',{by:15,lo:15,hi:720,nul:'Automatic'})):''))
 +S('Limits',R('Not before',dayf(k+'from','Not before',{class:o.from?'':'nul'}))+(o.due?R('Finish by, time',inp(k+'dueAt',{type:'time','data-t':'time','aria-label':'Time it is due',class:o.dueAt==null?'nul':''}),'End of the day if empty'):'')+((sc(o.sec)||{hours:[]}).hours.some(h=>!h.busy)?R('Other free hours too',sw(k+'any','Other free hours too',o.any),`Not only the open hours of ${esc(sc(o.sec).t)}`):'')+`<div class=pf-l>Only on these days</div>${wds(k+'days',o.days||ALL,'Only on these days')}`)
 +(goals().length?S('Goal',`<select data-d="${k}gid" aria-label=Goal><option value="">Not part of a goal</option>${goals().map(g=>`<option value="${esc(g.id)}">${esc(g.t)}</option>`).join('')}</select>`):'')+note(k+'note');
const evTimes=(k,o,rp)=>S('When',(rp&&o.rp?'':R('Day',dayf(k+'day','Day'),o.day?day(o.day):''))+(o.all?'':R('Starts',time(k+'a','Starts'))+er(k+'a')+R('Ends',time(k+'b','Ends'),o.b>1440?'The next day':hm(o.b-o.a)))+er(k+'b')+(rp?`<div class=pf-l></div>${seg(k+'rp',[[0,'Once'],[1,'Every week']],o.rp,'Repeats')}${o.rp?wds(k+'days',o.days)+er(k+'days'):''}`:''));
const evMore=(k,o)=>(o.rp?S('Repeats',seg(k+'every',[[1,'Every week'],[2,'Every 2 weeks']],o.every,'How often')+R('First day',dayf(k+'day','First day'))+R('Last day',dayf(k+'until','Last day',{class:o.until?'':'nul'}),'Empty: no end')):'')+S('',R('All day',sw(k+'all','All day',o.all),'Takes no time from your plan'))+(o.all?'':S('Getting there',R('Travel before',step(k+'go','Travel before',{by:5,hi:240}))+R('Travel after',step(k+'back','Travel after',{by:5,hi:240}))+`<input class=pf-pl data-d="${k}place" placeholder="Place (optional)" aria-label=Place maxlength=200 autocomplete=off>`))+note(k+'note');
const SENT='<p class=pf-h>What is sent: your request, your free times, section names, and open tasks (name, section, length and due date). Event names are not sent. Anthropic keeps these requests for up to 30 days.</p>';
// reminders and Google act at once: they belong to this device, and asking Google leaves the page, so what is typed is saved first
function google(d){const y=window.PSync;if(!y||!y.state)return'';const r=y.remind(),o=y.out(),here=o.on&&o.here,st=y.state(),go_=!!C.set.gid;
 return S('Reminders',R('Tell me when a block starts',swx('rem','Tell me when a block starts',r.on),'While the app is open')+(r.on?R('Also 5 minutes before',swx('early','Also 5 minutes before',r.early)):''),{k:'rem'})
  +S('Google Calendar',(go_&&solo?R('Show my Google Calendar',swx('gcal','Show my Google Calendar',y.calendar())):'')+(go_&&(!solo||y.calendar())?R('Its events are busy time',sw('cal','Google events are busy time',d.cal)):'')
  +(go_?R('Put my plan in Google Calendar',swx('gout','Put my plan in Google Calendar',here),'Apple Calendar shows it too, if this Google account is added there')+`<p class=pf-h>${here?'Turning it off also removes past planned blocks from Google.':o.on?'Your other device does this now. Turning it on here takes over from it.':'Turning it on here takes over from any other device.'}</p>`+(o.on&&!here?`<p>${B('goff','Turn it off')}</p><p class=pf-h>That also removes past planned blocks from Google.</p>`:''):'')
  +(v_no?`<p class=pf-er role=alert>${v_no}</p>`:'')+`<div class=pf-sn data-key=sync role=status><span>${esc(st.txt)}</span>${st.act?B('sync',esc(st.act.label)):''}</div>`,{k:'google'})}
let v_no='';const swx=(a,l,on)=>`<button type=button class="pf-sw" role=switch aria-checked=${!!on} aria-label="${esc(l)}" data-pf=${a}><i></i></button>`;
const toGoogle=f=>{const v=top();v_no=navigator.onLine===false?'No internet connection. Connect and try again.':'';if(v_no)return;if(dirty(v)){if(!keepSet(v))return;v.base=str(v.d)}f()};
function keepSet(v){const d=v.d;if(d.chunk.max<d.chunk.min)return fail('chunk.max','The longest block has to be at least as long as the shortest.');d.meals.forEach(m=>{m.t=(m.t||'').trim()||'Meal'});const x={},was=JSON.parse(v.base);['sleep','wind','ready','meals','chunk','brk','gap','cap','fun','when','days','snap','cal','color','buf'].forEach(k=>{if(k in d&&str(d[k])!=str(was[k]))x[k]=d[k]});if('buf' in x)x.buf=d.buf?P.data.set.buf||25:0;P.setup(x);return 1}
const FUN=()=>S('Free time',R('Keep free for fun',step('fun','Keep free for fun',{by:15,hi:300}),'Every day. 0 is off.'),{k:'fun'});
const KN={task:'Task',ev:'Event',meal:'Meal',sleep:'Sleep',done:'Done',move:'Move'};
const said=q=>{const p={...q,chips:(q.chips||[]).filter((c,i,a)=>!(q.kind=='task'&&c.k=='after'&&a.some(d=>d.k=='when'))).map(c=>q.kind=='task'&&c.k=='after'?{...c,label:{evening:'Evening',afternoon:'Afternoon'}[q.o.when]||'Any time of day'}:c)};const no=p.chips.filter(c=>c.k=='left'),yes=p.chips.filter(c=>c.k!='left'&&c.label);return`<div class=pf-u data-key=u aria-live=polite>${yes.length?`<small>Understood</small>${yes.map(c=>`<span${c.g?' class=g':''}>${esc(c.label)}</span>`).join('')}`:''}</div>${no.length?`<p class=pf-no data-key=no role=status>Not used: <b>${esc(no.map(c=>c.label.replace(/^Not used: /,'')).join(', '))}</b></p>`:''}`};

const VW={
add:{go:v=>v.cmd=='undo'?'Undo':v.cmd=='redo'?'Redo':v.d.kind&&!/^(task|ev|\?)$/.test(v.d.kind)&&!v.fi&&v.res.length<2?'Save':'Add',t:()=>'New',html(v){const d=v.d,o=v.o,s=(d.words||'').trim(),p=v.p,slot=o.a!=null,open=d.kind&&(s||v.fi||slot||v.hand.kind);
 let h=v.fi?'':`<div class=pf-wb><textarea data-d=words data-en=save rows=2 maxlength=600 enterkeyhint=done autocapitalize=sentences aria-label="What do you want to plan?" placeholder="${o.a==null?'What do you want to plan?':'What is it?'}"></textarea></div>${er('words')}`+(v.next&&v.next.length?`<p class=pf-h data-key=next>After this: ${v.next.map(x=>esc(x.w)).join(', ')}</p>`:'');
 if(v.cmd)return h+`<p class="pf-ask pf-cm" data-key=ask role=status>${esc(cmdQ(v.cmd))}</p>`;
 if(v.res.length>1)return h+S(n_(v.res.length,'thing'),`<div class=pf-l0>${v.res.map((r,i)=>`<div class=pf-it data-key=r${i}><small>${KN[r.kind]||'Not clear'}</small>${r.o&&r.o.t?`<b>${esc(r.o.t)}</b>`:''}${said(r)}${r.ask||r.kind=='?'?`<p class=pf-ask>${esc(r.ask||'Try it in other words.')}</p>`:''}</div>`).join('')}</div>`);
 if(p&&s)h+=said(p)+(p.ask&&!v.hand.ask&&(!d.kind||d.kind=='?'||p.kind==d.kind)?`<p class=pf-ask data-key=ask>${esc(p.ask)}</p>`:'');
 if(!open)return h+S('Try it like this',EX.map((x,i)=>B('ex',esc(x),'pf-ex',{'data-v':i})).join(''),{k:'ex'})+S('Or fill it in',go('kind','Task','The planner finds the time',{'data-v':'task'})+go('kind','Event','At a set time',{'data-v':'ev'}),{k:'fill'})+(window.PText&&PText.ai?go('ask','Ask Claude',PText.ai.on()?'For bigger changes to your plan':'Optional'):'');
 if(!/^(task|ev)$/.test(d.kind))return h;
 h+=seg('kind',slot?[['ev','Event'],['task','Task']]:[['task','Find me time'],['ev','Set time']],d.kind,'Kind');const x=d[d.kind],k=d.kind,nm=v.fi?ti(k+'.t',{'data-en':'save',placeholder:k=='task'?'Study chemistry':'Dentist'})+er(k+'.t'):'';
 return h+nm+(k=='task'?S('',long('task.',x))+(slotT(v)?`<p class=pf-h>Starts ${day(o.day,0)} at ${clk(o.a)}</p>`:'')+(x.rep?'':S('Finish by',due(v,'task.due',x.due)))+S('Section',secs('task.sec',x.sec))+more(v,()=>(s?S('Name',inp('task.t',{'aria-label':'Name'})):'')+taskMore('task.',x,v))
  :evTimes('ev.',x,1)+warn(x)+S('Section',secs('ev.sec',x.sec))+more(v,()=>(s?S('Name',inp('ev.t',{'aria-label':'Name'})):'')+evMore('ev.',x)))},
 save(v){const d=v.d,s=(d.words||'').trim();if(v.cmd){const l=v.cmd!='no'&&P.can&&P.can[v.cmd]?P[v.cmd]():'';if(!l)return fail('words',v.cmd=='no'?'Nothing was deleted.':'Nothing was changed.');say(`${v.cmd=='undo'?'Undone':'Redone'}: ${l}`,0);return ahead(v)}
  if(v.res.length>1){const did=[],left=[];grp('Add '+n_(v.res.length,'thing'),()=>v.res.forEach(r=>{const x=r.ask||r.kind=='?'?{er:r.ask}:apply(r);if(x.er||r.ask||r.kind=='?')left.push({r,er:r.ask?'':x.er});else did.push({r,id:x.id})}));
   const n=left.length;if(did.length)after(did.map(x=>x.id),n?`Added ${did.length}. ${n==1?'One needs':n+' need'} an answer.`:n_(did.length,'thing')+' added',did.length);if(!n)return 1;
   // what still needs an answer stays, one at a time. A thing that came from the same words as one that is saved must not come back
   v.next=left.map(({r,er})=>({w:s.slice(r.from,r.to).trim()||s,er,had:v.res.filter(q=>q!=r&&q.from<r.to&&q.to>r.from).map(sig)}));return ahead(v)}
  if(!d.kind||d.kind=='?')return fail('words',s?'Pick Find me time or Set time below.':'Type what you want to plan first.');if(!s&&!v.fi)return fail('words','Type what you want to plan first.');
  if(!/^(task|ev)$/.test(d.kind)){const r=apply(v.p);if(r.er)return fail('words',v.p.ask||r.er);after([],'');return ahead(v)}
  if(s&&v.p&&!v.hand.ask){const p=v.p,tk_=d.kind=='task',k=tk_?'task.need':'ev.a',ask=p.kind==d.kind?p.ask:(tk_?p.o.need:v.o.a!=null||p.o.a!=null)?'':tk_?'How long does it take?':'What time does it start?';if(ask&&!v.hand[k]){v.hand.ask=1;swap=Date.now();return fail(k,ask+' Check it, then tap Add.')}} // ask once, then take what is there
  if(d.kind=='task'){const t=clean('task',d.task,s?'words':'');if(!t)return 0;const id=grp('Add task',()=>{const i=P.task.save(t).id;if(slotT(v)){const b=P.data.blks.filter(b=>b.tid==i&&!b.st).sort(byT)[0];if(b)P.blk.move(b.id,v.o.day,v.o.a,v.o.a+(b.b-b.a));else P.blk.add(i,v.o.day,v.o.a)}return i});after([id],'');return ahead(v)}
  const e=cleanE('ev',d.ev,s?'words':'');if(!e)return 0;P.ev.save(e);say(`${e.t} added, ${e.rep?dayset(e.rep.days):day(e.day,0)}${e.all?'':' at '+clk(e.a)}`,1);shorts();return ahead(v)}},

task:{go:'Save',t:v=>v.id?'Task':'New task',html(v){const x=v.d,t=tk(v.id),s=t&&P.status(v.id),bl=t?P.data.blks.filter(b=>b.tid==v.id&&!b.st&&(b.day>P.day()||b.day==P.day()&&b.b>P.now())).sort(byT):[];
 return ti('t')+er('t')+(s?`<div class=pf-st data-key=st>${t.rep?'':prog(s)}<p>${esc(!t.rep&&t.st!='done'&&(s.wait||s.short)?sum(t,s):s.msg||PACE[s.pace]||'')}</p><div class=pf-ac>${t.st=='done'?B('reopen','Open it again'):B('half','Did '+hm(did(s)),'',{'data-v':did(s)})+B('fin','Finished')}</div></div>`:'')+(t&&t.st!='done'?waitS(v.id,v):'')
  +(s&&s.short>0?go('shorts',hm(s.short)+' does not fit','See what you can do',{},'bad'):'')
  +(bl.length?S('Planned',bl.slice(0,v.allb?99:3).map(b=>go('blk',`${day(b.day)}, ${clk(b.a)}`,hm(b.b-b.a)+(b.lock?', locked':''),{'data-id':b.id})).join('')+(bl.length>3&&!v.allb?B('allb',`Show all ${bl.length}`,'pf-q'):''),{x:n_(bl.length,'block')}):'')
  +S('',long('',x))+(x.rep?'':S('Finish by',due(v,'due',x.due)))+S('Section',secs('sec',x.sec))+more(v,()=>taskMore('',x,v))+`<div class=pf-dl>${B('delT','Delete task','pf-q')}</div>`},
 save(v){const t=clean('',v.d,'');if(!t)return 0;P.task.save({...clone(tk(v.id)||{}),...t,id:v.id});after([v.id],'Saved');return 1}},

ev:{go:'Save',t:()=>'Event',html(v){const x=v.d,e=evt(v.id),one=v.one&&v.o.day;
 return ti('t',{disabled:!!one})+er('t')+(e&&e.rep&&v.o.day?`<div data-key=one>${segA('one',[[1,'Only '+day(v.o.day,0)],[0,'Every time']],v.one?1:0)}</div>`:'')
  +(one?S('When',R('Day',dayf('day','Day'),x.day?day(x.day):'')+R('Starts',time('a','Starts'))+R('Ends',time('b','Ends'),x.b>1440?'The next day':hm(x.b-x.a))+er('b'))+warn(x,v.id):evTimes('',x,1)+warn(x,v.id)+S('Section',secs('sec',x.sec))+more(v,()=>evMore('',x)))
  +`<div class=pf-dl>${e&&e.rep&&v.o.day?B('skipE',`Remove ${day(v.o.day,0)} only`,'pf-q')+B('delE','Delete every time','pf-q'):B('delE','Delete event','pf-q')}</div>`},
 save(v){const e=evt(v.id);if(v.one){const x=v.d;if(!(x.b>x.a))return fail('b','The end has to be after the start.');const k={};['sec','go','back','place','note'].forEach(q=>{if(v.x0&&q in v.x0)k[q]=v.x0[q]});if(x.t.trim()&&x.t.trim()!=e.t)k.t=x.t.trim();P.ev.save({id:v.id,...k,move:{...(e.move||{}),[v.o.day]:{day:x.day||v.o.day,a:x.a,b:x.b}}});say(`Changed ${day(v.o.day,0)} only`,1);shorts();return 1}
  const n=cleanE('',v.d,'');if(!n)return 0;P.ev.save({...n,id:v.id});say('Saved',1);shorts();return 1}},

blk:{go:'Save',t:()=>'Block',html(v){const b=bk(v.id);if(!b)return'<p>This block is gone.</p>';const t=tk(b.tid)||{t:'Task'},x=v.d,i=v.i||{},on=b.day==P.day()&&b.a<=P.now()&&P.now()<b.b,st=b.st||(b.s?'run':'');
 return`<h2>${esc(t.t)}</h2><p class=pf-h>${secName(t.sec)}${i.of>1?`, block ${i.n} of ${i.of}`:''}</p>`
  +(b.st=='done'?`<div class=pf-st><p><b>Done</b>${b.got?', '+hm(b.got):''}</p><div class=pf-ac>${B('redo_','Not done after all')}</div></div>`:b.st=='skip'?`<div class=pf-st><p><b>Missed</b></p><div class=pf-ac>${B('bdone','I did do it')}</div></div>`
   :`<div class="pf-x4${b.day==P.day()?'':' x3'}">${b.day==P.day()?B('bstart',st=='run'?'Started':'Start',on&&st!='run'?'go':'',{disabled:st=='run'}):''}${B('bdone','Done',st=='run'||!on&&(b.day<P.day()||b.day==P.day()&&b.b<=P.now())?'go':'')}${B('bpart','Part of it',v.part!=null?'on':'',{'aria-expanded':v.part!=null})}${B('bskip','Missed')}</div>`)
  +(v.part!=null&&!b.st?S('How much did you do?',`<div class=pf-c>${parts(b.b-b.a).map(m=>B('part',hm(m),'',{'data-v':m})).join('')}</div><p class=pf-h>The rest is planned again.</p>`,{k:'part'}):'')
  +(b.st?'':S('When',`<div class=pf-5>${[-15,-5,5,15].map(m=>B('nud',(m<0?'−':'+')+Math.abs(m)+' min','',{'data-v':m,'aria-label':Math.abs(m)+(m<0?' minutes earlier':' minutes later')})).join('')}</div>`+R('Day',dayf('day','Day',{min:P.day()}),x.day?day(x.day):'')+R('Starts',time('a','Starts'))+R('Ends',time('b','Ends'),hm(x.b-x.a))+er('b')+R('Keep it here',sw('lock','Keep it here',x.lock),'The planner will not move it'))+warn({...x,sec:t.sec},v.id))
  +S('',go('btask','Open the task',(()=>{const s=P.status(b.tid);return s?`${hm(s.done)} of ${hm(s.need)} done`:''})()))+(b.st?'':`<div class=pf-dl>${B('delB','Remove this block','pf-q')}</div>`)},
 save(v){const x=v.d,o=JSON.parse(v.base);if(!(x.b>x.a))return fail('b','The end has to be after the start.');if(!x.day)return fail('b','Pick a day.');const mv=x.day!=o.day||x.a!=o.a||x.b!=o.b;grp('Move block',()=>{if(mv)P.blk.move(v.id,x.day,x.a,x.b);const l=(bk(v.id)||{}).lock;if(!!x.lock!=!!o.lock&&!!l!=!!x.lock)P.blk.lock(v.id,x.lock?1:0)});say(mv?`Moved to ${day(x.day,0)} at ${clk(x.a)}`:x.lock?'It stays here now':'The planner may move it again',1);shorts();return 1}},

meal:{go:'Save',t:v=>v.i.k=='fun'?'Free time':'Meal',html(v){return`<h2>${esc(v.i.t||'Meal')}</h2><p class=pf-h>${day(v.o.day)}${v.i.k=='fun'?', kept free for leisure':''}</p>`+S('',R('Starts',time('a','Starts'),`Until ${clk(v.d.a+(v.i.b-v.i.a||30))}`)+er('a'))+(v.i.k=='fun'&&!dirty(v)?'':warn({day:v.o.day,a:v.d.a,b:v.d.a+(v.i.b-v.i.a||30)},v.i.id))+S('',go('set','Change it for every day','In Settings',{'data-v':v.i.k=='fun'?'fun':'meals'}))+`<div class=pf-dl>${B('skipM',`Skip it ${day(v.o.day,0)}`,'pf-q')}${((P.data.meal||{})[v.o.day]||{})[mid(v)]?B('backM','Back to the usual time','pf-q'):''}</div>`},
 save(v){P.meal.move(mid(v),v.o.day,v.d.a);say(`${v.i.t} ${day(v.o.day,0)} at ${clk(v.d.a)}`,1);return 1}},

sleep:{go:'Save',t:()=>'Sleep',html(v){const w=day(v.o.day,0);return`<h2>Sleep${/^[a-z]/.test(w)?' '+w:', '+date(v.o.day,{weekday:'short',month:'long',day:'numeric'})}</h2><p class=pf-h>This day only</p>`+S('',R('Wake up',time('wake','Wake up'))+R('Go to sleep',time('bed','Go to sleep'),lies(v)))+S('',go('set','Change every night','In Settings',{'data-v':'sleep'}))+((P.data.night||{})[v.o.day]?`<div class=pf-dl>${B('backS','Back to the usual times','pf-q')}</div>`:'')},
 save(v){const x=v.d;P.sleep.set(v.o.day,{wake:hhmm(x.wake),bed:hhmm(x.bed)});say(`Sleep changed ${day(v.o.day,0)}`,1);shorts();return 1}},

cal:{t:()=>'Google Calendar',html(v){const i=v.i;return`<h2>${esc(i.t||'Event')}</h2><p class=pf-h>${day(v.o.day)}${i.all?', all day':`, ${clk(i.a)} to ${clk(i.b)}`}</p><p>This comes from your Google Calendar${i.cal?', '+esc(i.cal):''}. Change it there and it changes here. Your plan keeps this time free.</p>`+S('',go('set','Use Google events as busy time','In Settings',{'data-v':'google'}))}},

setup:{go:'Build my week',t:()=>'Your week',pin:v=>week(v.d),html(v){const d=v.d,H=(k,l)=>S(l,`<div class=pf-l0>${R('I have '+l.toLowerCase(),sw(k+'.on','I have '+l.toLowerCase(),d[k].on))}</div>`+(d[k].on?wds(k+'.days',d[k].days,l+' days')+er(k+'.days')+two(time(k+'.a',l+' starts'),time(k+'.b',l+' ends'),'From','To'):''),{k});
 return S('Sleep',two(time('wake','Wake up'),time('bed','Go to sleep'),'Wake up','Go to sleep')+(1440-(span(d.wake,d.bed)-d.wake)<420?'<p class=pf-h>That is under 7 hours. Most people feel better with a bit more.</p>':''))+H('school','School')+H('work','Work')+S('Meals',d.meals.map((m,i)=>`<div class=pf-r data-key="m${esc(m.id)}"><span>${esc(m.t)}</span><div>${m.on?inp(`meals.${i}.at`,{type:'time','aria-label':m.t+' time'}):''}${sw(`meals.${i}.on`,m.t,m.on)}</div></div>`).join(''))+FUN()+'<p class=pf-h>Different hours on some days, breaks and more: change them any time in Settings.</p>'},
 save(v){const d=v.d;for(const k of['school','work'])if(d[k].on&&!d[k].days.length)return fail(k+'.days','Pick at least one day, or switch it off.');
  // only what was changed here: days with their own sleep times and all other hours stay as they are
  const first=!P.data.set.on,o=JSON.parse(v.base),ch=k=>first||str(d[k])!=str(o[k]),ss=[],x={on:1};
  ['school','work'].forEach(k=>{if(!ch(k))return;let s=sc(k)&&clone(sc(k));if(!s){if(!d[k].on)return;s={id:k,t:k=='school'?'School':'Work',c:k=='school'?0:1,hours:[]}}const b=(s.hours||[]).filter(h=>h.busy),h={days:d[k].days,from:hhmm(d[k].a),to:hhmm(d[k].b),busy:1};s.hours=(s.hours||[]).filter(q=>!q.busy).concat(d[k].on?[h,...b.slice(1)]:[]);ss.push(s)});
  if(ch('wake')||ch('bed'))x.sleep=ALL.map(i=>{const q={...(P.data.set.sleep||[])[i]};['wake','bed'].forEach(k=>{if(first||!q[k]||q[k]==hhmm(o[k]))q[k]=hhmm(d[k])});return q});['meals','fun'].forEach(k=>{if(ch(k))x[k]=d[k]});
  P.setup(x,ss);v.base=str(v.d);
  if(first){ST.length=0;ST.push(mk('add',{}));top().sub='Your week is ready. Now add the first thing.';draw(1);foc('words');return 2}say(ups>u0?'Your week is changed':'Nothing changed',1);return 1}},

set:{go:'Save',t:()=>'Settings',html(v){const d=v.d,s=P.data.set,one=d.sleep.every(x=>x.wake==d.sleep[1].wake&&x.bed==d.sleep[1].bed)&&!v.nights,ai=window.PText&&PText.ai;
 return S('Sleep',(one?two(inp('sleep.1.wake',{type:'time','data-all':'wake','aria-label':'Wake up'}),inp('sleep.1.bed',{type:'time','data-all':'bed','aria-label':'Go to sleep'}),'Wake up','Go to sleep')+B('nights','Different on some days','pf-q'):`<div class=pf-ng><span></span><small>Wake up</small><small>Go to sleep</small>${[1,2,3,4,5,6,0].map(i=>`<b>${W3[i]}</b>${inp(`sleep.${i}.wake`,{type:'time','aria-label':WD[i]+' wake up'})}${inp(`sleep.${i}.bed`,{type:'time','aria-label':WD[i]+' go to sleep'})}`).join('')}</div>`)+R('Get ready',step('ready','Get ready',{by:5,hi:180}),'After waking up')+R('Wind down',step('wind','Wind down',{by:5,hi:180}),'Nothing demanding before sleep'),{k:'sleep'})
  +S('Meals',d.meals.map((m,i)=>`<div class=pf-me data-key="m${esc(m.id)}"><div class=pf-r><span>${B('meal',esc(m.t||'Meal')+`<small>${hm(m.len)}</small>`,'pf-q',{'data-v':i,'aria-expanded':v.meal==i})}</span><div>${m.on?inp(`meals.${i}.at`,{type:'time','aria-label':(m.t||'Meal')+' time'}):''}${sw(`meals.${i}.on`,m.t||'Meal',m.on)}</div></div>${v.meal==i?`<div class=pf-in>${inp(`meals.${i}.t`,{'aria-label':'Name of the meal',placeholder:'Name'})}${R('How long',step(`meals.${i}.len`,'How long',{by:5,lo:5,hi:180}))}${R('Can move by',step(`meals.${i}.flex`,'Can move by',{by:15,hi:180}),'Earlier or later')}${wds(`meals.${i}.days`,m.days&&m.days.length?m.days:ALL,'Days')}${B('delMeal','Delete meal','pf-q',{'data-v':i})}</div>`:''}</div>`).join('')+B('addMeal','Add a meal or snack','pf-q'),{k:'meals'})+('fun'in d?FUN():'')
  +S('Work blocks',R('Shortest',step('chunk.min','Shortest block',{by:5,lo:5,hi:90}))+R('Longest',step('chunk.max','Longest block',{by:5,lo:10,hi:90}))+er('chunk.max')+R('Break after a block',step('brk','Break after a block',{by:5,hi:60}))+R('Between activities',step('gap','Between activities',{by:5,hi:90}))+R('Focused time a day, at most',step('cap','Focused time a day, at most',{by:30,lo:30,hi:960,big:1})))
  +when('when',d.when||'any').replace('Best time of day','Plan tasks in the')+S('Planning',R('Plan ahead',step('days','Plan ahead',{num:1,by:1,lo:3,hi:28,w:'days'}))+('buf'in d?R('Extra time for tasks',sw('buf','Extra time for tasks',d.buf),'A quarter more than you guess'):'')+`<div class=pf-l>Move things by steps of</div>${seg('snap',[[5,'5 min'],[10,'10 min'],[15,'15 min']],d.snap,'Steps')}`)
  +S('Sections',go('secs','Sections and hours',P.data.secs.map(s=>esc(s.t)).join(', ')))
  +google(d)
  +S('Look',R('Colors for sections',sw('color','Colors for sections',d.color),'Off: patterns and names only'))+(ai?S('Claude',go('ask',ai.on()?'Claude is on':'Claude is off','Optional helper')):'')+S('',go('again','Set up again','Sleep, school, work and meals'))},
 save(v){if(!keepSet(v))return 0;say('Settings saved'+moved(),1);shorts();return 1}},

secs:{t:()=>'Sections',html(v){return'<p class=pf-h>Parts of your life, each with its own hours. Tap one to change it.</p>'+S('',P.data.secs.map(s=>go('sec',bar(s.c)+esc(s.t),(s.hours||[]).map(h=>`${h.busy?'Taken':'Open'} ${dayset(h.days)}, ${clk(tmin(h.from))} to ${clk(tmin(h.to))}`).join('<br>')||'Any free time',{'data-id':s.id},'pf-gb')).join(''))+B('addSec','Add a section','')}},

sec:{go:'Save',t:v=>v.id?'Section':'New section',html(v){const d=v.d;return ti('t',{placeholder:'Sports',maxlength:40})+er('t')+S('Color and pattern',`<div class=pf-k role=group aria-label="Color and pattern">${COL.map((c,i)=>B('pick',bar(i),d.c==i?'on':'',{'data-k':'c','data-v':i,'aria-label':c,'aria-pressed':d.c==i})).join('')}</div>`)
  +S('Hours',(d.hours.length?'':'<p class=pf-h>No hours: its tasks go in any free time.</p>')+d.hours.map((h,i)=>`<div class=pf-hr data-key=h${h.k||i}>${seg(`hours.${i}.busy`,[[1,'Taken'],[0,'Open']],h.busy?1:0,'Kind of hours')}<p class=pf-h>${h.busy?'You are there, like a class or a shift. Nothing else is planned.':'Its tasks are planned in these hours.'}</p>${wds(`hours.${i}.days`,h.days)}${er(`hours.${i}.days`)}${two(inp(`hours.${i}.from`,{type:'time','aria-label':'From'}),inp(`hours.${i}.to`,{type:'time','aria-label':'To'}),'From','To')}${B('delHr','Remove these hours','pf-q',{'data-v':i})}</div>`).join('')+B('addHr',d.hours.length?'Add more hours':'Add hours'),{k:'hours'})
  +S('',R('Counts as focused time',sw('foc','Counts as focused time',d.foc),`Up to ${hm(P.data.set.cap)} a day`))+(v.id&&v.o.day&&d.hours.some(h=>h.busy)?S('Just one day',B('offD',(sc(v.id).off||{})[v.o.day]?`Put the hours back ${day(v.o.day,0)}`:`No ${esc(sc(v.id).t)} ${day(v.o.day,0)}`)):'')+(v.id&&P.data.secs.length>1?`<div class=pf-dl>${B('delS','Delete section','pf-q')}</div>`:'')},
 save(v){const d=v.d;if(!d.t.trim())return fail('t','Give it a name first.');for(let i=0;i<d.hours.length;i++){const h=d.hours[i];if(!h.days.length)return fail(`hours.${i}.days`,'Pick at least one day.');if(!h.from||!h.to||h.from==h.to)return fail(`hours.${i}.days`,'Pick when these hours start and end.')}
  const o={...(v.id?clone(sc(v.id)):{}),t:d.t.trim(),c:d.c,rest:d.foc?0:1,hours:d.hours.map(h=>({days:h.days,from:h.from,to:h.to,busy:h.busy?1:0}))};if(v.id)o.id=v.id;P.sec.save(o);say((v.id?'Section saved':'Section added')+moved(),1);shorts();return 1}},

ask:{t:()=>'Ask Claude',html(v){const ai=window.PText&&PText.ai;if(!ai)return'<p>Claude is not here yet. The planner works without it.</p>';
 if(!ai.on())return`<p>Claude can change your plan from a longer request, like “I have exams next week, plan my studying around work”. It uses your own Claude API account and costs a little money for each question; the planner works fine without it.</p>`+S('API key',`<input data-d=key type=password aria-label="API key" placeholder="sk-ant-" maxlength=300 autocomplete=off autocapitalize=off spellcheck=false data-en=aikey enterkeyhint=done>${er('key')}<p class=pf-h>Make one at platform.claude.com. It stays on this device and is never part of a backup.</p>${SENT}<div class=pf-ac>${B('aikey',v.wait?'Checking':'Turn on','go',{disabled:!!v.wait})}</div>`);
 return(v.no?`<p class=pf-er role=alert>${esc(v.no)}</p><div class=pf-ac>${B('aitest','Try again','',{disabled:!!v.wait})}</div>`:'')+`<div class=pf-wb><textarea data-d=q rows=3 maxlength=2000 aria-label="Ask Claude" placeholder="Plan my studying for two exams next week, mostly in the evening"></textarea></div>${er('q')}<div class=pf-ac>${B('ai',v.wait?'Thinking':'Ask','go',{disabled:!!v.wait})}</div>`+(v.say?`<p class=pf-sy data-key=say aria-live=polite>${esc(v.say)}</p>`:'')
  +(v.acts&&v.acts.length?S('Suggestions',v.acts.map((a,i)=>`<div class="pf-it pf-pr${a.st?' off':''}" data-key=a${i}><span>${esc(a.label)}${(a.warn||[]).slice(0,2).map(w=>`<small>${esc(w)}</small>`).join('')}${a.er?`<small class=pf-er>${esc(a.er)}</small>`:''}</span>${a.st?`<em>${a.st=='add'?'Added':'Skipped'}</em>`:`<div>${B('aadd','Add','go',{'data-v':i})}${B('askip','Skip','',{'data-v':i})}</div>`}</div>`).join('')+(v.acts.filter(a=>!a.st).length>1?`<div class=pf-ac>${B('aall','Add all')}</div>`:''),{x:'Nothing changes until you add it'}):'')
  +`${SENT}<p class=pf-h>Each question costs a little money on your own Claude account.</p><div class=pf-dl>${B('aioff','Turn off and forget the key','pf-q')}</div>`}},

short:{t:()=>'Not enough time',html(v){const l=v.l=lack();if(!l.length)return'<p class=pf-ok>Everything fits now.</p>'+`<div class=pf-ac>${B('close','Done','go')}</div>`;
 return l.map(s=>{const t=tk(s.tid);if(!t)return'';const q=P.status(s.tid)||{},fx=s.fix||[];return S(esc(t.t),`<p class=pf-big>${hm(s.min)} <small>short</small></p><p>${esc(t.rep?(s.msg||'').replace(t.t+': ',''):sum(t,{...q,short:s.min}))}</p>`+waitS(s.tid,v)+(fx.length?'<h3>Make it fit</h3>':'')+fx.map((f,i)=>go('fix',esc(f.label||f),f.sub?esc(f.sub):'',{'data-id':s.tid,'data-v':i})).join('')+go('btask','Change the task','',{'data-id':s.tid}),{k:'l'+s.tid})}).join('')+'<p class=pf-h>You can also leave it. The rest of your plan is safe.</p>'}},

replan:{go:'Apply',t:()=>'New plan',html(v){const g=v.g=v.g||diff(v.r),c={m:0,n:0,x:0};g.forEach(q=>q.l.forEach(l=>c[l.k]++));const sh=g.filter(q=>q.s).length,w=x=>day(x.day,0)+(/^[A-Z]/.test(day(x.day,0))?', ':' ')+clk(x.a).replace(' ','\u00a0');
 const o=[[c.m,' moves',' move'],[c.n,' is new',' are new'],[c.x,' goes away',' go away']].filter(q=>q[0]).map((q,i)=>(i?q[0]:n_(q[0],'block'))+(q[0]==1?q[1]:q[2])).join(', ');
 return`<p>${o?o+'.':'All times stay the same.'}${sh?` ${n_(sh,'task')} ${sh==1?'does':'do'} not fit.`:''}</p>`+g.map(q=>S(esc(q.t),q.l.map((l,i)=>`<div class=pf-mv data-key=l${i}>${l.k=='n'?`New, ${w(l.to)}`:l.k=='x'?`Goes away, was ${w(l.from)}`:l.from.day==l.to.day&&l.from.a==l.to.a?`${cap(w(l.to))}, now ${hm(l.to.b-l.to.a)} long`:`Was ${w(l.from)}, now ${l.from.day==l.to.day?clk(l.to.a).replace(' ','\u00a0'):w(l.to)}`}</div>`).join('')+(q.s?`<div class="pf-mv bad" data-key=s>${hm(q.s)} does not fit</div>`:''),{k:'g'+q.id})).join('')},
 save(v){P.replan(v.why,v.fresh?{fresh:1}:{});say('New plan applied',1);shorts();return 1}},
};
const cap=t=>t[0].toUpperCase()+t.slice(1);
// what changes, per task, by time: blocks of one task that only trade places are no change
function diff(r){const m=new Map(),of=(id,t)=>m.get(id)||m.set(id,{id,t:t||(tk(id)||{}).t||'Task',A:[],Z:[],l:[],s:0}).get(id),key=x=>[x.day,x.a,x.b].join();(r.moves||[]).forEach(x=>{const q=of(x.tid,x.t);q.A.push(x.from);q.Z.push(x.to)});(r.gone||[]).forEach(x=>of(x.tid).A.push(x));(r.added||[]).forEach(x=>of(x.tid).Z.push(x));(r.short||[]).forEach(x=>of(x.tid).s=x.min);
 m.forEach(q=>{q.A=q.A.filter(x=>{const i=q.Z.findIndex(z=>key(z)==key(x));if(i<0)return 1;q.Z.splice(i,1)}).sort(byT);q.Z.sort(byT);const n=Math.max(q.A.length,q.Z.length);for(let i=0;i<n;i++){const a=q.A[i],z=q.Z[i];q.l.push(a&&z?{k:'m',from:a,to:z}:z?{k:'n',to:z}:{k:'x',from:a})}});return[...m.values()].filter(q=>q.l.length||q.s)}
const sig=r=>r.kind+' '+((r.o||{}).t||'');
// quick add: the next thing that needs an answer goes into the box -> 2, or 1 when there is none
function ahead(v){const x=(v.next||[]).shift();if(!x)return 1;swap=Date.now();v.multi=1;v.had=x.had;v.o={...v.o,a:null,b:null};v.d={words:x.w,kind:''};v.hand={};v.raw={};v.more=v.pickd=v.fi=v.sc=0;v.er=x.er?{k:'words',m:x.er}:null;read(v);draw(1);const k=v.d.kind;foc(v.p&&v.p.ask&&/^(task|ev)$/.test(k)&&E.querySelector(`[data-d="${k=='ev'?'ev.a':'task.need'}"]`)?k=='ev'?'ev.a':'task.need':'words');return 2}
const two=(a,b,la,lb)=>`<div class=pf-2><label>${la}${a}</label><label>${lb}${b}</label></div>`;
const segA=(a,o,cur)=>`<div class=pf-g role=group>${o.map(([v,l])=>B(a,l,cur==v?'on':'',{'data-v':v,'aria-pressed':cur==v})).join('')}</div>`;
const lies=v=>{const n=P.wd(P.add(v.o.day,1)),w=mins((P.data.set.sleep[n]||{}).wake)||420;return hm(((w-v.d.bed)%1440+1440)%1440)+' of sleep'};
// planned blocks that went by and were not answered yet
const past=b=>{const t=P.day(),n=P.now();return b.day<t?!(b.b>1440&&P.add(b.day,1)==t&&b.b-1440>n):b.day==t&&b.b<=n},waits=id=>P.data.blks.filter(b=>b.tid==id&&!b.st&&!b.x&&past(b)).sort(byT);
const waitS=(id,v)=>{const l=waits(id),k='w'+id;if(!l.length)return'';return S('Did you do '+(l.length==1?'this?':'these?'),(v[k]?l:l.slice(0,3)).map(b=>`<div class="pf-r pf-wa" data-key="${esc(b.id)}"><span>${day(b.day)}, ${clk(b.a)}<small>${hm(b.b-b.a)}</small></span><div>${B('wdone','Done','',{'data-id':b.id,'aria-label':`Done: ${day(b.day)}, ${clk(b.a)}`})}${B('wskip','Missed','',{'data-id':b.id,'aria-label':`Missed: ${day(b.day)}, ${clk(b.a)}`})}</div></div>`).join('')+(l.length>1?`<div class=pf-ac>${B('wall','All done','',{'data-id':id,'data-v':'done'})}${B('wall','All missed','',{'data-id':id,'data-v':'skip'})}${l.length>3&&!v[k]?B('wmore',`Show all ${l.length}`,'pf-q',{'data-v':k}):''}</div>`:''),{k,x:l.length>1?n_(l.length,'block'):''})};
// where all the time of a task is. The parts add up, what does not fit is said next to it
const sum=(t,s)=>{const tot=s.done+s.planned+s.wait+s.short+s.later,ex=tot>=s.need+5,p=[s.done&&nb(s.done)+' done',s.planned&&nb(s.planned)+' planned',s.wait&&nb(s.wait)+' waiting for your answer',s.later&&nb(s.later)+' for later'].filter(Boolean),od=t.due&&t.due<P.day();return`${od?`It was due ${day(t.due,0)}. `:''}${nb(ex?tot:s.need)} needed${t.due&&!od?' by '+day(t.due,0):''}${ex?', extra time included':''}: ${p.length?p.join(', '):'nothing planned yet'}.${s.fun?' Your free time is already used for it.':''}`};
const byT=(x,y)=>x.day<y.day?-1:x.day>y.day?1:x.a-y.a,mid=v=>v.i.ref||v.i.id;
const parts=L=>{const s=Math.max(5,Math.round(L/6/5)*5),a=[];for(let m=s;m<L;m+=s)a.push(m);return a.slice(0,6)};
const PACE={ok:'On track',tight:'Tight, but it fits',short:'Not enough time',late:'Past its date',done:'Done'};
const prog=s=>{const n=Math.max(1,s.need),d=Math.min(100,s.done/n*100),p=Math.min(100-d,s.planned/n*100);return`<div class=pf-pg role=img aria-label="${hm(s.done)} done, ${hm(s.planned)} planned of ${hm(s.need)}"><i style="width:${d.toFixed(1)}%"></i><u style="width:${p.toFixed(1)}%"></u></div><div class=pf-3><div><b>${hm(s.done)}</b><small>done</small></div><div><b>${hm(s.planned)}</b><small>planned</small></div><div><b>${hm(Math.max(0,s.need-s.done))}</b><small>left of ${hm(s.need)}</small></div></div>`};
const warn=(x,id)=>{if(x.all||x.a==null||!(x.b>x.a)||!x.day&&!x.rp)return'';const d=x.rp?nextOn(x):x.day;let w=[];try{w=d?P.check(d,x.a,x.b,{sec:x.sec,id})||[]:[]}catch{}if(id&&!dirty(top()))w=w.filter(q=>!/passed/.test(q));return w.length?`<div class=pf-wr data-key=wr role=status>${w.slice(0,3).map(q=>`<p>${esc(near(q.t||q,d,x))}</p>`).join('')}</div>`:''};
// "less than 10 min from ..." becomes what is wrong and what to do about it
const near=(q,d,x)=>{const m=/^Less than .+? from (.+)\.$/.exec(q);if(!m)return q;const g=P.data.set.gap,I=P.items(d);let r='';I.filter(i=>(i.k=='ev'||i.k=='cal')&&i.t==m[1]).forEach(e=>{const s=I.filter(i=>i==e||i.k=='go'&&i.id.startsWith(e.id+':')),a=Math.min(...s.map(i=>i.a)),b=Math.max(...s.map(i=>i.b)),af=a>=x.b,f=af?a-x.b:x.a-b;if(f<0||f>=g)return;
 r=`${f?`Only ${hm(f)}`:'No time'} between this and ${m[1]}. To keep your ${hm(g)} between activities, ${af?'end by '+clk(a-g):'start at '+clk(b+g)+' or later'}.`});return r||`This is very close to ${m[1]}. Leave ${hm(g)} between them, or change that in Settings.`};
const nextOn=x=>{for(let i=0;i<7&&x.days.length;i++){const d=P.add(x.day||P.day(),i);if(x.days.includes(P.wd(d)))return d}return''};
// what plan.js says does not fit at the moment
// the button for work done outside the plan: half an hour, or what is left of it
const did=s=>s.left>0&&s.left<30?s.left:30;
const lack=()=>P.short||[],slotT=v=>v.o.a!=null&&!v.d.task.due&&!v.d.task.rep;

// --- checks before saving ---
const misc=()=>(sc('home')||P.data.secs[P.data.secs.length-1]||{}).id||'';
const fail=(k,m)=>{top().er={k,m};draw();foc(k);return 0},pre=(p,k)=>p?p+'.'+k:k;
function clean(p,d,w){const t=clone(d);t.t=(t.t||'').trim();if(!t.t)return fail(w||pre(p,'t'),'Give it a name first.');if(t.rep){t.need=t.rep.len;t.due=''}if(!(t.need>0))return fail(pre(p,'need'),'Say how long it takes, like 45 min or 2 h.');if(t.due&&t.from&&t.from>t.due)return fail(pre(p,'due'),'It can only start after the day it is due. Change one of the two dates.');if(t.min&&t.max&&t.min>t.max)t.max=t.min;if(t.days&&(!t.days.length||t.days.length==7))t.days=null;if(!t.due)t.dueAt=null;if(!sc(t.sec))t.sec=misc();return t}
function cleanE(p,d,w){const {rp,days,until,every,...e}=clone(d);e.t=(e.t||'').trim();if(!e.t)return fail(w||pre(p,'t'),'Give it a name first.');if(!e.day)return fail(pre(p,'b'),'Pick a day.');if(!e.all&&(e.a==null||!(e.b>e.a)))return fail(pre(p,'b'),'Pick when it starts and ends.');if(rp&&!days.length)return fail(pre(p,'days'),'Pick at least one day.');if(!sc(e.sec))e.sec=misc();e.rep=rp?{days,from:e.day,until:until||'',every}:null;return e}
// save one understood thing that needs no form -> {id} of the task it made, or {er}
function apply(r){try{const x=PText.run(r);if(x==null||x===false)return{er:'That did not change anything. Say which one you mean, or do it on the timeline.'};return{id:r.kind=='task'?x.id:''}}catch{return{er:'That did not work. Try it in other words.'}}}
const logT=(id,m)=>P.task.log(id,m);
// say where it went, and speak up when it does not fit
function after(ids,t,u=1){const id=ids.filter(Boolean)[0],x=id&&tk(id),s=x&&P.status(id),b=x&&P.data.blks.filter(b=>b.tid==id&&!b.st).sort(byT)[0];
 const n=x?P.data.blks.filter(b=>b.tid==id&&!b.st).length:0;say(t&&ids.length!=1?t:x?b?`${t?t+'. ':''}${x.t}: ${n>1?n+' blocks, first ':''}${day(b.day,0)} at ${clk(b.a)}`:(t||x.t+' added'):t||'Done',u);shorts(ids)}
let shq=0;const shorts=ids=>{const v=top();shq=(v&&v.multi?shq:0)+lack().filter(s=>!ids||ids.includes(s.tid)).length};
// settings change the plan at once: say how much moved
const moved=()=>{const l=P.last,n=l?(l.moves||[]).length+(l.gone||[]).length:0;return n?`, ${n_(n,'block')} moved`:''};

// --- drawing ---
const E=document.createElement('div');E.id='pf';E.hidden=true;E.tabIndex=-1;E.setAttribute('role','dialog');E.setAttribute('aria-labelledby','pf-h');document.body.append(E);
const top=()=>ST[ST.length-1],dirty=v=>!!v&&!!VW[v.k].save&&(str(v.d)!=v.base||!!v.x0&&Object.keys(v.x0).length>0)||!!v&&v.k=='ask'&&!!((v.d.q||'').trim()&&!v.say||(v.d.key||'').trim()),typed=v=>v.k=='add'?v.fi?!!((v.d.task||{}).t||(v.d.ev||{}).t):!!(v.d.words||'').trim()||Object.keys(v.hand).some(k=>k!='kind'):dirty(v),busy=()=>ST.some(typed);
const mk=(k,o={})=>{const v={k,o,raw:{},hand:{},er:null,id:o.id,i:o.i,...(o.v||{})};v.d=o.d||{};v.res=[];v.base=str(v.d);return v};
const kid=n=>n.nodeType==1?n.getAttribute('data-key'):null;
function morph(a,b){const m=new Map();a.childNodes.forEach(n=>{const k=kid(n);if(k)m.set(k,n)});let x=a.firstChild;
 [...b.childNodes].forEach(y=>{const k=kid(y),o=k?m.get(k):x&&!kid(x)?x:null;if(!o||o.nodeName!=y.nodeName||kid(o)!=kid(y)||o.nodeName=='INPUT'&&(o.type!=y.type||o.dataset.d!=y.dataset.d))return a.insertBefore(y,x);
  if(o!=x&&o.contains(document.activeElement))while(x!=o){const n=x.nextSibling;a.insertBefore(x,o.nextSibling);x=n}if(o==x)x=x.nextSibling;else a.insertBefore(o,x);same(o,y)});
 while(x){const n=x.nextSibling;x.remove();x=n}}
// two groups without a name in one place still need their own key
const uniq=d=>{const m=new Map();d.querySelectorAll('[data-key]').forEach(e=>{const l=m.get(e.parentNode)||m.set(e.parentNode,{}).get(e.parentNode),k=e.dataset.key;l[k]=(l[k]||0)+1;if(l[k]>1)e.dataset.key=k+'~'+l[k]})};
function same(a,b){if(a.nodeType==3){if(a.data!=b.data)a.data=b.data;return}if(a.nodeType!=1)return;[...a.attributes].forEach(t=>{if(!b.hasAttribute(t.name)&&t.name!='style')a.removeAttribute(t.name)});[...b.attributes].forEach(t=>{if(a.getAttribute(t.name)!=t.value)a.setAttribute(t.name,t.value)});if(a.nodeName!='TEXTAREA')morph(a,b)}
const show=(v,e)=>{const k=e.dataset.d;if(k in v.raw)return v.raw[k];const x=get(v.d,k),t=e.dataset.t;return x==null?'':t=='time'?hhmm(x):t=='dur'?hm(x):t=='num'?x+(e.dataset.w?' '+e.dataset.w:''):String(x)};
let drew='',serial=0;
// taking away the field someone was in makes it say "changed" halfway: finish drawing first
let paint=0;function draw(fresh){if(paint)return;paint=1;try{draw_(fresh)}finally{paint=0}draft()}
function draw_(fresh){const v=top();if(!v)return;const w=VW[v.k],back=ST.length>1,ch=typed(v);if(!v.n)v.n=++serial;
 const h=`<header data-key=hd>${B('close',ch&&v.k!='add'||v.k=='add'||w.go&&!back?'Cancel':back?'‹ Back':'Close','pf-cl')}<h1 id=pf-h>${esc(w.t(v))}</h1>${w.go?B('save',typeof w.go=='function'?w.go(v):w.go,'go'):'<span></span>'}</header>`
  +(v.q?`<div class=pf-qq data-key=q role=alertdialog aria-label="Unsaved changes"><p>${v.k=='add'?'This is not added yet.':'Your changes are not saved.'}</p><div>${w.go?B('qsave',v.k=='add'?'Add it':'Save','go'):''}${B('qno',v.k=='add'?'Throw away':'Don’t save')}${B('qstay','Keep editing')}</div></div>`:'')
  +(v.sub&&!(v.d.words||'').trim()&&!v.fi?`<p class=pf-sub data-key=sub>${esc(v.sub)}</p>`:'')+(w.pin?w.pin(v):'')+`<div class=pf-v data-key=v${v.n}>${w.html(v)}</div>`+(note_?`<div class=pf-say data-key=say role=status><span>${esc(note_.t)}</span>${note_.u?B('undo','Undo'):''}</div>`:'');
 const d=document.createElement('div');d.innerHTML=h;uniq(d);morph(E,d);fill(E,v);grow();E.classList.toggle('p-plain',P.data.set.color===0);if(fresh||drew!=v.n){drew=v.n;const s=E.querySelector('.pf-v');s.scrollTop=v.sc||0;s.onscroll=()=>v.sc=s.scrollTop}}
const fill=(r,v)=>r.querySelectorAll('[data-d]').forEach(e=>{const x=show(v,e);if(e.value!=x)e.value=x});
const grow=()=>{E.querySelectorAll('.pf-wb textarea').forEach(t=>{t.style.height='auto';t.style.height=Math.min(200,t.scrollHeight)+'px'}),E.querySelectorAll('.pf-ti').forEach(t=>{t.style.height='auto';t.style.height=t.scrollHeight+t.offsetHeight-t.clientHeight+'px'})};
function foc(k){const f=E.querySelector(`[data-d="${k}"]`)||E.querySelector(`[data-k="${k}"]`);if(f)f.focus({preventScroll:false});else{const e=E.querySelector('.pf-er');if(e)e.scrollIntoView({block:'center'})}}

// --- opening and closing ---
let last=null,wide=()=>innerWidth>=700&&!solo;
function open(v,o={}){if(!ST.length||o.new){if(ST.length&&busy()&&!o.force){const t=top();t.q=1;pend=()=>open(v,o);draw();return}const was=ST.length;ST.length=0;ST.push(v);if(!was){last=document.activeElement;E.hidden=false;E.classList.remove('out');document.body.classList.add('pf-on');if(!wide())$('#app').setAttribute('aria-hidden','true');fit()}}else ST.push(v);
 note_=null;draw(1);const w=E.querySelector('[data-d=words]');if(v.k=='add'&&w)w.focus({preventScroll:true});else if(v.f)foc(v.f);else{E.focus({preventScroll:true})}}
let pend=null,ot;
// the second tap of a double tap: not on what is behind a closed sheet, not on the button that is now in the same place
let swap=0,shutAt=0,down=0;const EV=['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click'],eat=e=>{const n=Date.now(),t=e.type;if(ST.length&&E.contains(e.target)||e.detail===0&&t=='click')return;if(n-shutAt<350){if(/down|start/.test(t))down=n}else if(!(down&&n-down<800))return calm_();e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();if(/click|touchend/.test(t))down=0};
const calm_=()=>EV.forEach(t=>removeEventListener(t,eat,true));let et;const guard=()=>{shutAt=Date.now();down=0;EV.forEach(t=>addEventListener(t,eat,{capture:true,passive:false}));clearTimeout(et);et=setTimeout(calm_,1200)};
function gone(){if(ST.some(v=>v.k=='ask'&&v.wait))PText.ai.stop();ST.length=0;pend=null;note_=null;guard();draft();const a=document.activeElement;if(a&&E.contains(a))a.blur();document.body.classList.remove('pf-on');$('#app').removeAttribute('aria-hidden');E.classList.add('out');clearTimeout(ot);ot=setTimeout(()=>{if(!ST.length){E.hidden=true;E.textContent='';drew=''}},calm()?0:200);if(last&&last.isConnected&&last.focus&&!/INPUT|TEXTAREA/.test(last.nodeName))last.focus({preventScroll:true});last=null;
 if(shq){shq=0;setTimeout(()=>{if(!ST.length&&lack().length)open(mk('short'))},calm()?0:240)}}
// what a sheet is about may be gone by now, like the block of a task that was just deleted
const dead=v=>v.k=='blk'?!bk(v.id)||bk(v.id).x||!tk(bk(v.id).tid):v.k=='task'?v.id&&!tk(v.id):v.k=='ev'?!evt(v.id):v.k=='sec'?v.id&&!sc(v.id):false;
function back(){swap=Date.now();const v=ST.pop();while(ST.length&&dead(top()))ST.pop();if(!ST.length){ST.push(v);return gone()}draw(1);if(shq){shq=0;open(mk('short'))}if(!E.contains(document.activeElement))E.focus({preventScroll:true})}
function leave(){const v=top();if(!v)return;if(typed(v)&&!v.q){v.q=1;draw();const b=E.querySelector('.pf-qq button');if(b)b.focus();return}back()}
let note_=null,nt;
// several changes that belong together: one undo step. Without Plan.group the steps are counted
const grp=(l,f)=>{if(!P.group)return f();let r;P.group(l,()=>r=f());return r};
// ups = changes so far, u0 = the same when the tap began: Undo never goes further back than this tap
let ups=0,u0=0;if(P&&P.on)P.on(()=>{ups++});const steps=()=>P.group?+(ups>u0):ups-u0;
// a line with Undo: in the sheet while it is open, otherwise on the page
function say(t,u){pmsg={t,u:u?steps():0};if(ST.length){note_=pmsg;clearTimeout(nt);nt=setTimeout(()=>{note_=null;if(ST.length)draw()},7e3)}}let pmsg=null;
function toast(){const m=pmsg;pmsg=null;if(!m)return;note_=null;clearTimeout(nt);const u=m.u?()=>{for(let i=0;i<m.u;i++)P.undo()}:null;if(window.PPage&&PPage.toast)PPage.toast(m.t,u)}

// what is typed in quick add outlives a reload. Only on this device, for a day, never in the backup or the sync
function draft(){try{const v=ST.find(v=>v.k=='add'&&typed(v));if(!v){if(localStorage.pdr)delete localStorage.pdr;return}const {day,a,b,kind,sec}=v.o,j=str({v:{o:{day,a,b,kind,sec},d:v.d,hand:v.hand,fi:v.fi,more:v.more,pickd:v.pickd,next:v.next,had:v.had,multi:v.multi}});if(j!=dj)localStorage.pdr=j.slice(0,-1)+',"at":'+Date.now()+'}';dj=j}catch{}}let dj='';
function again(){let r;try{r=JSON.parse(localStorage.pdr||'null')}catch{}if(!r||!r.v||!(Date.now()-r.at<864e5)){try{delete localStorage.pdr}catch{}return}if(ST.length)return;try{const v=mk('add',{...r.v.o,d:r.v.d});v.base=str({words:'',kind:''});['hand','fi','more','pickd','next','had','multi'].forEach(k=>{if(r.v[k]!=null)v[k]=r.v[k]});if((v.d.words||'').trim())read(v);open(v)}catch(e){ST.length=0;gone()}}
if(document.readyState=='complete')setTimeout(again);else addEventListener('load',()=>setTimeout(again));

// --- actions ---
const sel=i=>top().acts[i];
function doAct(a){try{if(PText.ai.run(a)==null)throw 0;a.st='add';delete a.er}catch{a.er='That did not work any more. Skip it, or add it by hand.'}}
const A={
 close:()=>leave(),qstay:()=>{top().q=0;pend=null},qno:()=>{const p=pend;pend=null;top().q=0;if(p){ST.length=0;E.hidden=true;p()}else back()},qsave:()=>{top().q=0;A.save()},
 save:()=>{const v=top(),w=VW[v.k];v.er=null;v.q=0;commit();const r=w.save(v);if(!r)return pend=null;if(r==2)return;if(w.go){v.base=str(v.d);const p=pend;pend=null;if(p){ST.length=0;E.hidden=true;toast();return p()}const n=note_;back();if(ST.length){note_=n;draw()}else toast()}},
 undo:()=>{const n=note_?+note_.u:0;note_=null;for(let i=0;i<n;i++)P.undo()},more:()=>{top().more=!top().more},
 sw:o=>{const v=top(),x=get(v.d,o.k);put(v.d,o.k,typeof x=='boolean'?!x:x?0:1);hand(v,o.k)},
 pick:o=>{const v=top(),x=JSON.parse(o.v);if(v.k=='add'&&o.k=='kind'){v.hand.kind=1;v.p&&(v.hand.ask=1)}put(v.d,o.k,x);hand(v,o.k);if(/(^|\.)rp$/.test(o.k)&&x){const p=o.k.replace(/\.?rp$/,''),e=p?get(v.d,p):v.d;if(!e.days.length)e.days=[P.wd(e.day||P.day())];hand(v,pre(p,'days'))}},
 wd:o=>{const v=top(),i=+o.v,a=[...(get(v.d,o.k)||(/days$/.test(o.k)?ALL:[]))],n=a.indexOf(i);if(!(get(v.d,o.k)||[]).length&&/^(task\.)?days$/.test(o.k)&&v.k!='ev'||/^meals/.test(o.k)&&!(get(v.d,o.k)||[]).length){put(v.d,o.k,ALL.filter(q=>q!=i))}else{n<0?a.push(i):a.splice(n,1);put(v.d,o.k,a.sort())}hand(v,o.k);if(v.er&&v.er.k==o.k)v.er=null},
 step:o=>{const v=top(),e=E.querySelector(`input[data-d="${o.k}"]`),s=e.dataset,lo=+s.lo||0,hi=s.hi?+s.hi:1e4,dn=o.v<0;let x=get(v.d,o.k);const nul=x==null;if(nul)x=s.nul?dur(s.nul,0)||120:lo;delete v.raw[o.k];
  const by=s.by?+s.by:(dn?x<=60:x<60)?15:(dn?x<=240:x<240)?30:60;x=nul&&!dur(s.nul||'',0)?x:dn?Math.ceil(x/by-1)*by:Math.floor(x/by+1)*by;put(v.d,o.k,Math.max(lo,Math.min(hi,x)));hand(v,o.k);if(v.er&&v.er.k==o.k)v.er=null},
 due:o=>{const v=top();if(o.v=='?'){v.pickd=1;const d=P.add(P.day(),7);put(v.d,o.k,get(v.d,o.k)||d)}else{v.pickd=0;put(v.d,o.k,o.v)}hand(v,o.k);if(v.er&&v.er.k==o.k)v.er=null;return o.v=='?'?o.k:''},
 kind:o=>{const v=top();v.hand.kind=1;v.fi=1;v.d.kind=o.v;v.d.task=v.d.task||{...NEWT(),sec:v.o.sec||misc()};v.d.ev=v.d.ev||{...NEWE(v.o),sec:v.o.sec||misc()};if(v.o.b&&v.o.a!=null&&!v.hand['task.need'])v.d.task.need=v.o.b-v.o.a;return o.v+'.t'},
 ex:o=>{const v=top();v.d.words=EX[o.v];read(v);return'words'},ask:()=>open(mk('ask',{d:{q:'',key:''}})),
 set:o=>{const v=mk('set',{d:setD()});v.f=o.v;open(v);const s=E.querySelector(`.pf-v [data-key="${o.v}"]`);if(s)s.scrollIntoView({block:'start'})},secs:()=>open(mk('secs')),again:()=>open(mk('setup',{d:DS()})),sync:()=>{const a=PSync.state().act;if(a)toGoogle(a.fn)},rem:()=>PSync.remind({on:PSync.remind().on?0:1}),early:()=>PSync.remind({early:PSync.remind().early?0:1}),
 gcal:()=>PSync.calendar()?PSync.calendar(0):toGoogle(()=>PSync.calendar(1)),gout:()=>{const o=PSync.out();if(o.on&&o.here)PSync.out(0);else toGoogle(()=>PSync.out(1))},goff:()=>PSync.out(0),
 nights:()=>{top().nights=1},meal:o=>{const v=top();v.meal=v.meal==o.v?null:+o.v},addMeal:()=>{const v=top();v.d.meals.push({id:'m'+Date.now().toString(36),t:'Snack',at:'16:00',len:15,flex:60,days:[...ALL],on:1});v.meal=v.d.meals.length-1;return`meals.${v.meal}.t`},delMeal:o=>{const v=top();v.d.meals.splice(+o.v,1);v.meal=null},
 sec:o=>{const s=sc(o.id);if(s)open(mk('sec',{id:s.id,day:o.day,d:secD(s)}))},
 addSec:()=>{const u=P.data.secs.map(s=>s.c),c=ALL.concat(7).find(i=>!u.includes(i));const v=mk('sec',{d:{t:'',foc:1,c:c==null?0:c,hours:[]}});v.f='t';open(v)},addHr:()=>{const h=top().d.hours,l=h[h.length-1];h.push({k:Date.now(),days:l?[]:[1,2,3,4,5],from:l?l.from:'16:00',to:l?l.to:'20:00',busy:l?l.busy:0})},delHr:o=>{top().d.hours.splice(+o.v,1)},
 delS:()=>{const v=top(),s=sc(v.id);P.sec.del(v.id);say(`${s.t} deleted`,1);v.base=str(v.d);back()},
 delT:()=>bye(v=>{const t=tk(v.id);P.task.del(v.id);return`${t.t} deleted`}),fin:()=>bye(v=>{P.task.done(v.id);return`${tk(v.id).t} finished`}),reopen:()=>{P.task.reopen(top().id);say('Open again',1)},half:o=>{logT(top().id,+o.v);say(hm(+o.v)+' added',1)},wdone:o=>{P.blk.done(o.id);say('Done. Nice work.',1)},wskip:o=>{P.blk.skip(o.id);say('Marked as missed. The time is planned again.',1)},wmore:o=>{top()[o.v]=1},wall:o=>{const l=waits(o.id).map(b=>b.id);grp(o.v=='done'?'Mark done':'Mark missed',()=>l.forEach(i=>P.blk[o.v](i)));say(`${n_(l.length,'block')} ${o.v=='done'?'done':'missed'}`,1)},allb:()=>{top().allb=1},
 shorts:()=>open(mk('short')),fix:o=>{P.fix(o.id,+o.v);say('Changed',1)},blk:o=>{const v=blkV({id:o.id});if(v)open(v)},btask:o=>{const id=o.id||(bk(top().id)||{}).tid,v=taskV(id);if(v)open(v)},
 bstart:()=>bye(v=>{P.blk.start(v.id);return'Started'}),bdone:()=>bye(v=>{P.blk.done(v.id);return'Done. Nice work.'}),bpart:()=>{const v=top();v.part=v.part==null?0:null},part:o=>bye(v=>{P.blk.part(v.id,+o.v);return`${hm(+o.v)} done, the rest is planned again`}),bskip:()=>bye(v=>{P.blk.skip(v.id);return'Marked as missed. The time is planned again.'}),delB:()=>bye(v=>{P.blk.del(v.id);return'Block removed'}),
 redo_:()=>{const b=bk(top().id);P.blk.open(b.id)},nud:o=>{const d=top().d,m=+o.v;if(d.a+m<0)return;d.a+=m;d.b+=m},one:o=>{const v=top(),e=evt(v.id);if(v.one==+o.v)return;const b=JSON.parse(v.base),x=v.x0={...v.x0};Object.keys(v.d).forEach(k=>{if(k=='day'&&v.one)return;if(str(v.d[k])!=str(b[k]))x[k]=v.d[k];else delete x[k]});v.one=+o.v;const n=v.one?one(e,v.o.day):all(e);v.d={...n};for(const k in x)if(k in n&&!(k=='day'&&v.one))v.d[k]=x[k];v.base=str(n)},
 backM:()=>bye(v=>{P.meal.reset(mid(v),v.o.day);return'Back to the usual time'}),backS:()=>bye(v=>{P.sleep.set(v.o.day,null);return'Back to the usual times'}),offD:()=>bye(v=>{const s=sc(v.id),d=v.o.day,off={...s.off};if(off[d])delete off[d];else off[d]=1;P.sec.save({id:v.id,off});return off[d]?`No ${s.t} ${day(d,0)}`:`${s.t} is back ${day(d,0)}`}),
 skipE:()=>bye(v=>{P.ev.del(v.id,{day:v.o.day});return`Removed ${day(v.o.day,0)}`}),delE:()=>bye(v=>{const e=evt(v.id);P.ev.del(v.id,{all:1});return`${e.t} deleted`}),skipM:()=>bye(v=>{P.meal.skip(mid(v),v.o.day);return`${v.i.t} skipped ${day(v.o.day,0)}`}),
 aikey:()=>{const v=top();try{PText.ai.key(v.d.key||'')}catch(e){return fail('key',e.message)}v.d.key='';return A.aitest()},
 // only a key Claude refused is forgotten; without a connection it stays
 aitest:async()=>{const v=top();v.wait=1;v.er=null;v.no='';draw();let r;try{r=await PText.ai.test()}catch(e){r={ok:false,msg:e.message}}v.wait=0;if(!r.ok){if(/did not accept/.test(r.msg)){PText.ai.off();v.er={k:'key',m:r.msg}}else v.no=r.msg}if(top()==v)draw()},
 ai:async()=>{const v=top(),q=(v.d.q||'').trim();if(!q)return fail('q','Type what you want to change first.');v.wait=1;v.er=null;v.acts=[];v.say='';draw();try{const r=await PText.ai.ask(q);v.say=r.say||(r.acts&&r.acts.length?'':'No changes needed.');v.acts=(r.acts||[]).map(a=>({...a}))}catch(x){v.er={k:'q',m:x&&x.message||'Claude did not answer. Check your connection and try again.'}}v.wait=0;if(top()==v)draw()},
 aadd:o=>{doAct(sel(+o.v));if(!sel(+o.v).er)say('Done',1)},askip:o=>{sel(+o.v).st='skip'},aall:()=>{let n=0;grp('Changes by Claude',()=>top().acts.forEach(a=>{if(!a.st){doAct(a);if(a.st)n++}}));if(n)say(n_(n,'change')+' made',1)},aioff:()=>{PText.ai.off();const v=top();v.say='';v.acts=[]}};
const bye=f=>{const v=top(),t=f(v);v.base=str(v.d);v.q=0;say(t,1);shorts([v.id]);const n=note_;back();if(ST.length){note_=n;draw()}else toast()};
const hand=(v,k)=>{if(v.k=='add')v.hand[k]=1};
const one=(e,d)=>{const m=(e.move||{})[d];return{t:e.t,day:m?m.day:d,a:m?m.a:e.a,b:m?m.b:e.b}},all=e=>({t:e.t,sec:e.sec||'',day:e.day||P.day(),a:e.a,b:e.b,go:e.go||0,back:e.back||0,place:e.place||'',note:e.note||'',all:e.all?1:0,...rep(e)});
// the data changed while a sheet is open: take the new values, keep what the person edited
const plain=x=>x&&typeof x=='object'&&!Array.isArray(x),alike=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length==b.length&&a.every((x,i)=>plain(x)&&plain(b[i])&&x.id===b[i].id);
const mix=(b,d,n)=>{if(str(d)===str(b))return n;if(plain(b)&&plain(d)&&plain(n)){const r={};Object.keys({...n,...d}).forEach(k=>{const x=mix(b[k],d[k],n[k]);if(x!==undefined)r[k]=x});return r}return alike(b,d)&&alike(b,n)?d.map((x,i)=>mix(b[i],x,n[i])):d};
const NEW={set:()=>setD(),setup:()=>DS(),task:v=>v.id&&(taskV(v.id)||{}).d,blk:v=>(blkV({id:v.id})||{}).d,sec:v=>v.id&&sc(v.id)&&secD(sc(v.id)),ev:v=>{const e=evt(v.id);return e&&(v.one?one(e,v.o.day):all(e))}};
const renew=v=>{const n=NEW[v.k]&&NEW[v.k](v);if(!n||str(n)==v.base)return;v.d=mix(JSON.parse(v.base),v.d,n);v.base=str(n);if(v.k=='blk')v.i=blkV({id:v.id}).i};
const secD=s=>({t:s.t,c:s.c,foc:s.rest?0:1,hours:(s.hours||[]).map((h,i)=>({k:i+1,days:[...h.days],from:hhmm(tmin(h.from)),to:hhmm(tmin(h.to)),busy:h.busy?1:0}))});
const setD=()=>{const s=clone(P.data.set);delete s.on;delete s.out;s.buf=s.buf?1:0;s.meals=s.meals||[];s.meals.forEach(m=>{if(typeof m.at=='number')m.at=hhmm(m.at)});return s};
const taskV=id=>{const t=tk(id);if(!t)return null;const {log,st,id:_,...d}=clone(t);return mk('task',{id,d:{...NEWT(),...d}})};
const blkV=i=>{const b=bk(i.id);if(!b)return null;if(!i.of){const l=P.data.blks.filter(x=>x.tid==b.tid).sort(byT);i={...i,n:l.indexOf(b)+1,of:l.length}}return mk('blk',{id:b.id,i,d:{day:b.day,a:b.a,b:b.b,lock:b.lock?1:0}})};

// --- typing ---
function set(e,end){const v=top(),k=e.dataset.d,t=e.dataset.t,x=e.value;if(t=='dur'||t=='num'){const n=t=='num'?(/\d+/.exec(x)||[null])[0]:x.trim()?dur(x,e.dataset.big):null;if(!end)v.raw[k]=x;else delete v.raw[k];if(n!=null)put(v.d,k,end?Math.max(+e.dataset.lo||0,Math.min(e.dataset.hi?+e.dataset.hi:1e4,+n)):+n);else if(!x.trim()&&e.dataset.nul)put(v.d,k,null)}
 else if(t=='time'){const n=mins(x);if(n==null){if(/dueAt$/.test(k))put(v.d,k,null);else return}else if(/(^|\.)[ab]$/.test(k)){const p=k.slice(0,-1),A_=p+'a',B_=p+'b',a=get(v.d,A_),b=get(v.d,B_);if(b==null)put(v.d,k,n);else if(/a$/.test(k)){const L=b-a;put(v.d,A_,n);put(v.d,B_,n+(L>0?L:60));hand(v,B_)}else put(v.d,B_,n<=a?n+1440:n)}else put(v.d,k,n)}
 else{put(v.d,k,e.classList.contains('pf-ti')?x.replace(/\s*[\r\n]+\s*/g,' '):x);const al=e.dataset.all;if(al&&x)v.d.sleep.forEach(s=>s[al]=x)}
 if(v.er&&v.er.k==k)v.er=null;if(k=='words'){v.hand={kind:v.hand.kind&&/^(task|ev)$/.test(v.d.kind)?v.hand.kind:0,...keepHand(v)};if(!v.hand.kind)delete v.hand.kind;read(v)}else hand(v,k)}
const keepHand=v=>{const o={};for(const k in v.hand)if(k.includes('.')&&!/\.t$/.test(k))o[k]=1;return o};
const commit=()=>{const a=document.activeElement;if(a&&a.dataset&&a.dataset.d&&E.contains(a))set(a,1)};
const run=(b)=>{const f=A[b.dataset.pf];if(!f||b.disabled||!ST.length)return;if(/^q?save$/.test(b.dataset.pf)&&Date.now()-swap<350)return;swap=0;u0=ups;const k=f({...b.dataset},b);if(!/save$/.test(b.dataset.pf))swap=0;if(ST.length){draw();if(typeof k=='string'&&k&&E.querySelector(`[data-d="${k}"]`)){foc(k);if(b.dataset.pf=='addMeal')document.activeElement.select()}}};
E.addEventListener('click',e=>{const b=e.target.closest('[data-pf]');if(b)run(b)});
E.addEventListener('input',e=>{swap=0;const t=e.target;if(!t.dataset.d)return;const p=t.type=='date'||t.type=='time'||t.nodeName=='SELECT';if(p)return;set(t);draw()});
E.addEventListener('change',e=>{const t=e.target;if(!t.dataset.d||!ST.length||paint)return;set(t,1);draw()});
E.addEventListener('keydown',e=>{const t=e.target;if(e.key=='Enter'&&!e.isComposing&&/INPUT|TEXTAREA/.test(t.nodeName)){if(t.dataset.en&&(!e.shiftKey||t.classList.contains('pf-ti'))){e.preventDefault();if(t.dataset.en=='save'&&Date.now()-swap<350)return;u0=ups;A[t.dataset.en]();if(ST.length)draw()}else if(t.nodeName=='INPUT'||t.classList.contains('pf-ti')){e.preventDefault();t.blur()}}
 if(e.key=='Tab'&&!wide()){const a=[...E.querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea')].filter(x=>x.offsetParent),f=a[0],l=a[a.length-1];if(e.shiftKey&&t==f){e.preventDefault();l.focus()}else if(!e.shiftKey&&t==l){e.preventDefault();f.focus()}}});
// before the dashboard hears it, or Escape would also close what is under the sheet
addEventListener('keydown',e=>{if(e.key!='Escape'||!ST.length||e.isComposing)return;e.stopPropagation();e.preventDefault();const v=top();if(v.q){v.q=0;pend=null;draw()}else leave()},true);
// the keyboard: the sheet takes the part of the screen that is left, and the field being typed in stays in view
const vv=window.visualViewport,R_=document.documentElement;
function fit(){if(E.hidden)return;const a=document.activeElement,ty=a&&E.contains(a)&&/INPUT|TEXTAREA/.test(a.nodeName),kb=vv&&vv.scale<1.1&&ty&&R_.clientHeight-vv.height>120;E.classList.toggle('kb',!!kb);E.style.top=kb?Math.round(vv.offsetTop)+'px':'';E.style.height=kb?Math.round(vv.height)+'px':'';if(kb)see(a)}
const see=a=>{const s=a.closest('.pf-v');if(!s)return;const r=a.getBoundingClientRect(),q=s.getBoundingClientRect(),d=r.bottom+16-q.bottom,u=r.top-40-q.top;if(d>0)s.scrollTop+=Math.min(d,Math.max(0,u));else if(u<0)s.scrollTop+=u};
if(vv)['resize','scroll'].forEach(n=>vv.addEventListener(n,fit));addEventListener('resize',()=>{fit();if(ST.length)grow()});E.addEventListener('focusin',()=>setTimeout(fit,60));E.addEventListener('focusout',()=>setTimeout(fit,160));
P&&P.on&&P.on(()=>{if(ST.length&&!drawing){drawing=1;setTimeout(()=>{drawing=0;if(!ST.length)return;ST.forEach(renew);draw()})}lists.forEach(list)});let drawing=0;

if(window.PSync){const o=PSync.draw;PSync.draw=()=>{if(o)o();const v=top();if(v&&v.k=='set')draw()}}
// --- the task list, drawn into the planner's page ---
const lists=new Set(),LS={done:0,all:{}};
function groups(){const t=P.day(),wk=P.add(t,7),a=P.data.tasks.filter(x=>x.st!='done').map(x=>({x,s:P.status(x.id)||{need:x.need,done:0,planned:0,wait:0,later:0,left:x.need,short:0,pace:'ok'}})),bad=o=>/late|short/.test(o.s.pace)||o.s.short>0||o.s.wait>0||bare(o),by=(p,q)=>(p.x.due||'9')<(q.x.due||'9')?-1:(p.x.due||'9')>(q.x.due||'9')?1:q.x.pri-p.x.pri;
 a.sort(by);const soon=o=>o.x.due?o.x.due<=wk:o.s.next&&(o.s.next.day||o.s.next)<=wk;
 return[['bad','Needs attention',a.filter(bad)],['wk','This week',a.filter(o=>!bad(o)&&soon(o))],['later','Later',a.filter(o=>!bad(o)&&!soon(o))],['done','Done',P.data.tasks.filter(x=>x.st=='done').reverse().map(x=>({x,s:P.status(x.id)||{need:x.need,done:x.need,planned:0,left:0,pace:'done'}}))]]}
const nb=m=>hm(m).replace(/ /g,'\u00a0'),bare=({x,s})=>!x.rep&&x.st!='done'&&!!x.due&&x.due<=P.day()&&s.left>0&&!s.planned&&!s.wait;
// "50 min done, 1 h of 3 h planned": no zeros, and a length never breaks in two
const amt=s=>{const p=s.done>0&&s.planned>0?`${nb(s.done)} done, ${nb(s.planned)} planned of ${nb(s.need)}`:s.done>0?`${nb(s.done)} of ${nb(s.need)} done`:s.planned>0?s.planned<s.need?`${nb(s.planned)} of ${nb(s.need)} planned`:`${nb(s.need)} planned`:s.wait>=s.need?'':nb(s.need)+' needed';return p+(s.later>0?`, ${nb(s.later)} for later`:'')};
function trow({x,s}){const g=x.gid&&goals().find(q=>q.id==x.gid),dn=x.st=='done',n=Math.max(1,s.need),d=Math.min(100,s.done/n*100),p=Math.min(100-d,s.planned/n*100),bad=/late|short/.test(s.pace)||s.short>0,sub=[x.due?(x.due<P.day()?'Was due ':'Due ')+day(x.due,0):'',g?esc(g.t):''].filter(Boolean).join(', ');
 return`<div class="pf-t${dn?' dn':''}" data-key="${esc(x.id)}"><button type=button class=pf-tk data-pt=${dn?'open_':'fin'} data-id="${esc(x.id)}" aria-pressed=${dn} aria-label="${dn?'Open again':'Finish'}: ${esc(x.t)}"><i><svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg></i></button>`
  +`<button type=button class=pf-tt data-pt=edit data-id="${esc(x.id)}">${bar((sc(x.sec)||{}).c)}<span class=pf-tx><b>${esc(x.t)}</b>${sub?`<small>${sub}</small>`:''}${dn?`<small>${hm(s.done)}</small>`:x.rep?`<small>${esc(s.msg)}</small>`:`<span class=pf-pg><i style="width:${d.toFixed(1)}%"></i><u style="width:${p.toFixed(1)}%"></u></span>${(q=>q&&`<small>${q}</small>`)(amt(s))}`}${!dn&&s.wait>0?`<small>${nb(s.wait)} waiting for your answer</small>`:''}${bad?`<small class=bad>${s.short>0?nb(s.short)+' does not fit':PACE[s.pace]}</small>`:!dn&&bare({x,s})?'<small class=bad>Not planned yet</small>':!dn&&s.pace=='tight'?`<small>${PACE.tight}</small>`:''}</span></button>`
  +(dn?'':(([p,l,a,m])=>`<button type=button class=pf-30 data-pt=${p} data-id="${esc(x.id)}" data-k="${m||''}" aria-label="${a}: ${esc(x.t)}">${l}</button>`)(bad&&s.short>0?['short','Fix','See how to make it fit']:s.wait>0?['edit','Answer','Say if you did it']:['half','Did '+hm(did(s)),`Add ${hm(did(s))} done`,did(s)]))+'</div>'}
function list(el){if(!el.isConnected)return lists.delete(el);const h=groups(),n=h.reduce((a,g)=>a+(g[0]=='done'?0:g[2].length),0),w=document.createElement('div');
 w.innerHTML=n||h[3][2].length?h.map(([k,t,a])=>{if(!a.length)return'';const cl=k=='done'&&!LS.done,m=LS.all[k]?999:k=='done'?20:30;return`<div class=pf-s data-key=${k}><h3>${k=='done'?`<button type=button class=pf-q data-pt=done aria-expanded=${!cl}>${cl?'Show done':'Done'}</button>`:t}<em>${a.length}</em></h3>${cl?'':a.slice(0,m).map(trow).join('')+(a.length>m?`<button type=button class=pf-q data-pt=all data-k=${k}>Show all ${a.length}</button>`:'')}</div>`}).join('')+(n?'':'<p class=pf-h>All your tasks are done.</p>')
  :`<div class=pf-0><h2>No tasks yet</h2><p>Say what you want to do and by when. The planner breaks it into blocks and finds the time.</p><button type=button class=go data-pt=add>Add a task</button><p class=pf-h>For example: ${EX[0]}</p></div>`;morph(el,w)}
const T={fin:id=>{const t=tk(id);P.task.done(id);say(`${t.t} finished`,1);toast()},open_:id=>{P.task.reopen(id)},edit:id=>api.edit({k:'task',id}),half:(id,m)=>{logT(id,+m);say(`${hm(+m)} added to ${tk(id).t}`,1);toast()},short:()=>open(mk('short'),{new:1}),done:()=>{LS.done=!LS.done},all:(_,k)=>{LS.all[k]=1},add:()=>api.add()};
const taps=e=>{const b=e.target.closest('[data-pt]');if(!b)return;e.stopPropagation();u0=ups;const el=e.currentTarget;T[b.dataset.pt](b.dataset.id,b.dataset.k);if(el.isConnected)list(el)};

// --- for the others ---
const api={
 add(o){o={...(o||{})};if(o.kind=='event')o.kind='ev';if(o.a!=null&&!o.day)o.day=P.day();if(o.a!=null&&o.b==null)o.b=o.a+60;const v=mk('add',{...o,d:{words:o.text||'',kind:''}}),K=o.kind=='task'||o.kind=='ev'?o.kind:'';if(o.text)read(v);if(K||o.a!=null&&!v.d.kind){v.d.kind=K||'ev';if(K)v.hand.kind=1;v.d.task=v.d.task||{...NEWT(),sec:o.sec||misc(),...(o.a!=null?{need:o.b-o.a}:{})};v.d.ev=v.d.ev||{...NEWE(o),sec:o.sec||misc()}}v.base=str(v.d);open(v,{new:1})},
 edit(i){if(!i)return;const k=i.k,d=i.day||P.day();let v;if(k=='task'){const b=bk(i.ref||i.id);v=b?blkV({...i,id:b.id}):taskV(i.tid||i.id)}else if(k=='block'||k=='blk')v=blkV({...i,id:i.ref||i.id});else if(k=='ev'||k=='event'||k=='go'){const e=evt(i.ref)||P.get('ev',i.id),id=e&&e.id;if(e){v=mk('ev',{id,day:i.day||(e.rep?'':e.day),d:e.rep&&i.day?one(e,i.day):all(e)});v.one=e.rep&&i.day?1:0}}
  else if(k=='meal'||k=='fun')v=mk('meal',{id:i.id,i:{...i},day:d,d:{a:i.a}});else if(k=='sleep'||k=='wind'||k=='ready'){const q=k=='sleep'&&i.prev&&i.day&&i.day<P.day()?P.add(i.day,1):d,n=P.items(q).filter(x=>x.k=='sleep'),s=P.data.set.sleep[P.wd(q)]||{},w=n.find(x=>x.a<=0&&x.b>0),b=n.find(x=>x.a>0);v=mk('sleep',{day:q,d:{wake:w?w.b:mins(s.wake),bed:b?b.a%1440:mins(s.bed)}})}
  else if(k=='cal')v=mk('cal',{i:{...i},day:d});else if(k=='sec'){const s=sc(i.sec||i.id);if(s){const o={new:1};if(ST.length&&busy())return open(mk('secs'),o);open(mk('secs'),o);A.sec({id:s.id,day:i.day});return}}else if(k=='gap'||k=='brk'||k=='free')return api.add({day:d,a:i.a,b:i.b});if(v)open(v,{new:1})},
 setup(){if(!P.data.set.on)open(mk('setup',{d:DS()}),{new:1});else open(mk('set',{d:setD()}),{new:1})},secs(){open(mk('secs'),{new:1})},ask(q){open(mk('ask',{d:{q:q||'',key:''}}),{new:1})},
 short(){if(lack().length)open(mk('short'),{new:1})},replan(why,o={}){why=why||'Replan';const r=P.replan(why,{dry:1,fresh:o.fresh});if(!r)return;if(!r.moves.length&&!r.added.length&&!r.gone.length){if((r.short||[]).length)return api.short();if(window.PPage&&PPage.toast)PPage.toast('Your plan is already the best fit');return}const v=mk('replan');v.r=r;v.why=why;v.fresh=o.fresh;open(v,ST.length?{}:{new:1})},
 tasks(el){if(!el)return;if(!el._pf){el._pf=1;el.classList.add('pf-tl');el.addEventListener('click',taps)}lists.add(el);list(el)},close(){if(ST.length)leave()},busy,
 // standby starts: closes a sheet nobody typed in -> true, or false when something would be lost
 idle(){if(!ST.length)return true;if(busy()||ST.some(v=>v.wait))return false;shq=0;gone();return true},get open(){return ST.length?top().k:''}};
return api})();
