'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DEF={set:{city:'New York',ntfy:'',gid:'',nightFrom:22,nightTo:6,uadded:1,ushrunk:1,v2:1,v3:1,v4:1,v5:1,v6:1,v7:1,v8:1,v9:1},
 pages:[[{t:'clock',s:'w'},{t:'weather',s:'s'},{t:'cal',s:'s'},{t:'usage',s:'m'}],[{t:'plan',s:'w'}],[{t:'mail',s:'l'},{t:'cal',s:'l'}],[{t:'pace',s:'w'},{t:'today',s:'m'},{t:'stats',s:'m'}],[{t:'focus',s:'w'}],[{t:'dome',s:'w'}],[{t:'goals',s:'w'}]],
 dock:[{i:'🎵',l:'Music',k:'spotify',v:''},{i:'🗓️',l:'Plan',k:'plan',v:''},{i:'🎯',l:'Goals',k:'goals',v:''}]};
const PRE={Swiss:{bg:'#000000',tile:'#161616',text:'#ffffff',sub:'#949494',accent:'#f5c400'},Dark:{bg:'#000000',tile:'#1c1c1e',text:'#ffffff',sub:'#8e8e93',accent:'#0a84ff'},Midnight:{bg:'#0b1020',tile:'#161d36',text:'#e8ecff',sub:'#8791b8',accent:'#7c9cff'},Forest:{bg:'#06100a',tile:'#10241a',text:'#e6f4ea',sub:'#7fa38c',accent:'#34c759'},Sunset:{bg:'#14080a',tile:'#2a1216',text:'#fff1e6',sub:'#c49a8a',accent:'#ff9f0a'},Light:{bg:'#f2f2f7',tile:'#ffffff',text:'#1c1c1e',sub:'#6e6e73',accent:'#007aff'}};
let C;try{C=JSON.parse(localStorage.c)}catch{}
// only there, so a link from someone else can't plant a setup. First opening of the Home Screen app: it can't see what was set up in Safari, so the setup comes along in the address (update.js). After the # nothing is sent to a server
{const m=/^#set=(.+)/.exec(location.hash);if(m&&navigator.standalone){if(!C)try{const n=JSON.parse(decodeURIComponent(m[1]));if(n.set&&Array.isArray(n.pages)&&Array.isArray(n.dock)){if(n.goals&&!localStorage.gl)localStorage.gl=JSON.stringify({v:1,...n.goals});delete n.goals;if(n.plan&&!localStorage.pl)localStorage.plin=JSON.stringify(n.plan);delete n.plan;C=n;localStorage.c=JSON.stringify(C)}}catch{}history.replaceState(null,'',location.pathname+location.search)}}
C=C||JSON.parse(JSON.stringify(DEF));
// goals only, for a phone: opened with ?goals (from the code the iPad shows), or a phone that has never been here. The layout from before is kept in localStorage.full
const Q=new URLSearchParams(location.search);
if(!C.set.solo&&(Q.has('goals')||(C.set.solo==null&&!localStorage.c&&Math.min(screen.width,screen.height)<500&&navigator.maxTouchPoints>0))){
 if(localStorage.c)localStorage.full=localStorage.c;else Object.assign(C,JSON.parse(JSON.stringify(DEF)),{full:undefined});
 for(let i=2;i<10;i++)C.set['v'+i]=1;C.set.uadded=C.set.ushrunk=1;C.set.solo=1;C.set.amb={...C.set.amb,cyc:false};C.pages=[[{t:'goals',s:'w'}]];C.dock=[];localStorage.c=JSON.stringify(C)}
['gid','sid'].forEach(k=>{if(Q.get(k)&&!C.set[k]){C.set[k]=Q.get(k).trim();localStorage.c=JSON.stringify(C)}});
const solo=!!C.set.solo;document.body.classList.toggle('solo',solo);
// the part of the screen that can really be seen, and the room the status bar needs in the Home Screen app (style.css)
const fitScreen=()=>{const R=document.documentElement,vv=window.visualViewport,a=document.activeElement,st=!!navigator.standalone,up=innerHeight>innerWidth,l=Math.max(screen.width,screen.height),s=Math.min(screen.width,screen.height);
 R.classList.toggle('home',st);R.style.setProperty('--floor',(s>=600?32:!up?0:l>=800?47:20)+'px');if(a&&/INPUT|TEXTAREA|SELECT/.test(a.nodeName)&&!/checkbox|range/.test(a.type))return; // the keyboard is not a smaller screen
 const H=Math.round(Math.min(innerHeight,vv&&vv.scale<1.1?vv.height:1e5));R.style.setProperty('--vh',H+'px');R.style.setProperty('--off',Math.max(0,R.clientHeight-H)+'px');R.style.setProperty('--low',(st?Math.max(0,(up?l:s)-H):0)+'px');
 if(scrollX||scrollY||vv&&vv.offsetTop>1)scrollTo(0,0)}; // iOS can leave the page pushed up after the keyboard
fitScreen();['resize','pageshow','scroll'].forEach(k=>addEventListener(k,fitScreen));if(window.visualViewport)['resize','scroll'].forEach(k=>visualViewport.addEventListener(k,fitScreen));
document.addEventListener('focusout',()=>setTimeout(fitScreen,250));document.addEventListener('visibilitychange',()=>setTimeout(fitScreen,300));addEventListener('orientationchange',()=>[300,900].forEach(t=>setTimeout(fitScreen,t)));
// back to the whole dashboard, with the layout from before
const unsolo=()=>{let f;try{f=JSON.parse(localStorage.full)}catch{}const s=C.set;C=f||JSON.parse(JSON.stringify(DEF));C.set={...C.set,gid:s.gid,gds:s.gds,gcw:s.gcw,gpw:s.gpw,pr:s.pr,solo:0};save();location.replace(location.pathname)};
if(C.set.uauto==null)C.set.uauto=true;
if(!C.set.ushrunk){C.set.ushrunk=1;C.pages.forEach(p=>p.forEach(t=>{if(t.t=='usage')t.s='m'}));localStorage.c=JSON.stringify(C)}
if(!C.set.uadded){C.set.uadded=1;if(!C.pages.some(p=>p.some(t=>t.t=='usage')))C.pages.push([{t:'usage',s:'m'}]);localStorage.c=JSON.stringify(C)}if(!C.set.urefresh)C.set.urefresh=2;
// one-time move to the Swiss look: wide clocks, the untouched default page gets the new layout, the untouched default colours become Swiss
if(!C.set.v2){C.set.v2=1;const P=C.pages;
 if(P[0]&&P[0].map(t=>t.t+t.s).join()=='clockl,weatherm,calm'){const k=P.findIndex(p=>p.length==1&&p[0].t=='usage');if(k>0){P.splice(k,1);P[0]=JSON.parse(JSON.stringify(DEF.pages[0]))}}
 P.forEach(p=>p.forEach(t=>{if(t.t=='clock'&&t.s=='l')t.s='w'}));
 if(C.theme&&Object.keys(PRE.Dark).every(k=>C.theme[k]==PRE.Dark[k]))delete C.theme;localStorage.c=JSON.stringify(C)}
if(!C.set.v3){C.set.v3=1;C.pages.push(JSON.parse(JSON.stringify(DEF.pages[2])));localStorage.c=JSON.stringify(C)}
if(!C.set.v4){C.set.v4=1;C.pages.splice(1,0,[{t:'dome',s:'w'}]);localStorage.c=JSON.stringify(C)}
// the Music button now opens the Spotify player
if(!C.set.v5){C.set.v5=1;const b=C.dock.find(b=>/^music/i.test((b.l||'').trim())||/^(music|spotify):/.test(b.v));if(b){b.k='spotify';b.v=''}else C.dock.push({i:'🎵',l:'Music',k:'spotify',v:''});localStorage.c=JSON.stringify(C)}
// feed tiles become a full calendar, the Lights and Hook buttons go, and Claude checks run on the PC only
if(!C.set.v6){C.set.v6=1;C.set.uipad=false;C.dock=C.dock.filter(b=>!/^(lights?|hook)$/i.test((b.l||'').trim()));
 C.pages.forEach(p=>{if(!p.some(t=>t.t=='feed'))return;let done=0;for(let i=0;i<p.length;i++)if(p[i].t=='feed'){if(done++)p.splice(i--,1);else p[i]={t:'cal',s:'l'}}if(p.length==2)p.forEach(t=>{if(t.t=='mail')t.s='l'})});localStorage.c=JSON.stringify(C)}
// the focus timer gets the fourth page
if(!C.set.v7){C.set.v7=1;if(!C.pages.some(p=>p.some(t=>t.t=='focus')))C.pages.splice(3,0,[{t:'focus',s:'w'}]);localStorage.c=JSON.stringify(C)}
// goals: a page at the end and a button in the bar
if(!C.set.v8){C.set.v8=1;if(!C.pages.some(p=>p.some(t=>t.t=='goals')))C.pages.push([{t:'goals',s:'w'}]);if(!C.dock.some(b=>b.k=='goals'))C.dock.push({i:'🎯',l:'Goals',k:'goals',v:''});localStorage.c=JSON.stringify(C)}
// the planner: the second page, and a button in the bar
if(!C.set.v9){C.set.v9=1;if(!C.pages.some(p=>p.some(t=>t.t=='plan')))C.pages.splice(1,0,[{t:'plan',s:'w'}]);if(!C.dock.some(b=>b.k=='plan')){const g=C.dock.findIndex(b=>b.k=='goals');C.dock.splice(g<0?C.dock.length:g,0,{i:'🗓️',l:'Plan',k:'plan',v:''})}localStorage.c=JSON.stringify(C)}
// the commits tile was removed: take it out of saved layouts and let the pace tile fill the gap on the Stats page
if(C.pages.some(p=>p.some(t=>t.t=='code'))){C.pages=C.pages.map(p=>{if(p.map(t=>t.t+t.s).join()=='pacem,todaym,codem,statsm')p[0].s='w';return p.filter(t=>t.t!='code')});delete C.set.repo;localStorage.c=JSON.stringify(C)}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,p)=>{const y=rgb(b);return `rgb(${rgb(a).map((v,i)=>Math.round(v+(y[i]-v)*p))})`};
const applyTheme=()=>{const t=C.theme={...PRE.Swiss,...C.theme},[r,g,b]=rgb(t.accent),
 v={...t,line:mix(t.bg,t.text,.17),ctl:mix(t.tile,t.text,.1),on:r*.3+g*.59+b*.11>140?'#000':'#fff',bad:rgb(t.bg)[1]>140?'#c4261b':'#ff5a4f'};for(const k in v)document.documentElement.style.setProperty('--'+k,v[k]);if(solo)document.body.classList.toggle('lit',rgb(t.bg)[1]>140)};applyTheme();
const save=()=>localStorage.c=JSON.stringify(C);
const J=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)throw Error(r.status);return r.json()};

// Google: token lasts ~1h, so shortcut: re-tap a tile to sign in hourly (no refresh tokens without a server)
let tok;try{tok=JSON.parse(localStorage.g)}catch{}
const G=u=>{if(!C.set.gid)throw Error('gid');if(!tok||tok.e<Date.now())throw Error('signin');return J(u,{headers:{Authorization:'Bearer '+tok.t}})};
// goal reminders write to the calendar, and ask for that only once they are used (gsync.js)
// so does the planner: gcr = a phone shows the calendar, gpw = planned blocks go into it (psync.js)
// quiet: renew without showing anything, by going to Google and straight back. If Google wants to ask something it comes back with an error, kept in localStorage.gq until the next normal sign-in
const SC='https://www.googleapis.com/auth/',signIn=quiet=>{const st=crypto.getRandomValues(new Uint32Array(2)).join('');localStorage.gs=st;
 location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:C.set.gid,redirect_uri:location.origin+location.pathname,response_type:'token',state:st,include_granted_scopes:'true',...(quiet===true?{prompt:'none'}:{}),...(localStorage.gu?{authuser:localStorage.gu}:{}),
  scope:[...(solo?C.set.gcr?['calendar.readonly']:[]:['gmail.modify','calendar.readonly']),...(C.set.gcw||C.set.gpw?['calendar.events']:[]),...(C.set.gds||solo?['drive.appdata']:[])].map(x=>SC+x).join(' ')});return new Promise(()=>{})};
{const h=new URLSearchParams(location.hash.slice(1));if(h.get('access_token')||h.get('error')){
 if(h.get('access_token')&&h.get('state')===localStorage.gs){tok={t:h.get('access_token'),e:Date.now()+h.get('expires_in')*1e3-6e4,s:h.get('scope')||''};localStorage.g=JSON.stringify(tok);delete localStorage.gq;if(h.get('authuser'))localStorage.gu=h.get('authuser')}
 else if(h.get('error')&&h.get('state')===localStorage.gs)localStorage.gq=h.get('error');
 history.replaceState(null,'',location.pathname)}
 // usage results handed back by the userscript
 const us=h.get('usage');if(us){try{const v=JSON.parse(us);if(v&&v.t&&v.sites)localStorage.usage=JSON.stringify(v)}catch{}history.replaceState(null,'',location.pathname)}}
// keep the address that opens goals only, and drop the manifest, so that Add to Home Screen saves exactly this
if(solo){document.querySelectorAll('link[rel=manifest]').forEach(x=>x.remove());document.querySelector('meta[name=apple-mobile-web-app-title]').content=document.title='Goals';if(!/^#ics=/.test(location.hash))history.replaceState(null,'',location.pathname+'?goals'+(C.set.gid?'&gid='+encodeURIComponent(C.set.gid):''))}

const wx=c=>c==0?'Clear':c<3?'Partly cloudy':c==3?'Cloudy':c<50?'Fog':c<60?'Drizzle':c<70?'Rain':c<80?'Snow':c<83?'Showers':c<95?'Snow showers':'Thunderstorm';
// times follow the clock's 24-hour switch; parts() keeps AM/PM out of the big numerals
const parts=(d,tz)=>{const o={};new Intl.DateTimeFormat('en-US',{hour:C.set.h24?'2-digit':'numeric',minute:'2-digit',hourCycle:C.set.h24?'h23':'h12',timeZone:tz}).formatToParts(d).forEach(p=>o[p.type]=p.value);return o};
const tm=d=>{const p=parts(d);return p.hour+':'+p.minute+(p.dayPeriod?' '+p.dayPeriod:'')};
const head=(l,x='',btn='')=>`<h3><span>${l}</span><em class=x>${x}</em>${btn}</h3>`;
const rel=at=>{const m=Math.round((at-Date.now())/6e4);return m<=0?'now':m<60?`in ${m} min`:m<720?`in ${Math.round(m/60)} hr`:''};
// rows: [label, text, start time for a live countdown]; the first one is the hero
const rows=a=>`<div class=rows>${a.map(([b,t,at,m],i)=>`<div class="r${i?'':' n'}"${m?` data-m="${esc(m)}"`:''}><b>${esc(b)}</b><span>${esc(t)}</span>${at?`<i data-at=${at}>${rel(at)}</i>`:''}</div>`).join('')}</div>`;
const geo=async()=>{const s=C.set;if(s.geo?.q!==s.city){const r=(await J('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(s.city))).results?.[0];if(!r)throw Error('city not found');s.geo={q:s.city,lat:r.latitude,lon:r.longitude};save()}return s};
// Claude usage: newest result wins; every result also feeds the pace history (localStorage.uh, [time, 5-hour % left])
const hist=()=>{try{return JSON.parse(localStorage.uh)||[]}catch{return[]}};
let offline=0;
async function usage(){let ev=[];
 if(C.set.ntfy){const t=await fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy+'-usage')+'/json?poll=1&since=all',{cache:'no-store'}).then(q=>{if(!q.ok)throw 0;offline=0;return q.text()}).catch(()=>{offline=1;return''});
  ev=t.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message').map(e=>{try{return JSON.parse(e.message)}catch{}}).filter(d=>d&&d.t&&d.sites)}
 try{const l=JSON.parse(localStorage.usage||'null');if(l)ev.push(l)}catch{}
 ev.sort((a,b)=>a.t-b.t);if(ev.length)localStorage.usage=JSON.stringify(ev[ev.length-1]);const h=new Map(hist());ev.forEach(d=>{const x=d.sites.claude&&d.sites.claude.h5;if(x&&x.left!=null)h.set(d.t,+x.left)});
 // keep a day, dropping repeats less than 5 minutes apart
 const out=[];[...h].sort((a,b)=>a[0]-b[0]).forEach(p=>{const q=out[out.length-1];if(p[0]>Date.now()-864e5&&(!q||p[1]!=q[1]||p[0]-q[0]>3e5))out.push(p)});
 localStorage.uh=JSON.stringify(out);return ev.pop()||null}
// "3 hr 20 min", "3:44 PM", "Thu 9:00 AM", "Dec 21" (as read at time t) -> timestamp, or 0 if unclear
function resetAt(x,t){x=String(x||'');const n=re=>+(x.match(re)||[])[1]||0,d=n(/(\d+)\s*d/i),h=n(/(\d+)\s*h/i),m=n(/(\d+)\s*m(?:in|\b)/i);
 if(d||h||m)return t+(d*1440+h*60+m)*6e4;
 const c=x.match(/(\d+)(?::(\d+))?\s*([ap])m/i),w=['sun','mon','tue','wed','thu','fri','sat'].findIndex(k=>new RegExp('\\b'+k,'i').test(x)),o=new Date(t);
 if(c)o.setHours(c[1]%12+(/p/i.test(c[3])?12:0),+c[2]||0,0,0);else if(w>=0)o.setHours(0,0,0,0);
 if(w>=0){o.setDate(o.getDate()+(w-o.getDay()+7)%7);if(+o<=t)o.setDate(o.getDate()+7);return +o}
 if(c){if(+o<=t)o.setDate(o.getDate()+1);return +o}
 const md=/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d/i.test(x)&&Date.parse(x+' '+o.getFullYear());return md?(md<t-864e5?Date.parse(x+' '+(o.getFullYear()+1)):md):0}
// burn rate since the last refill, over at most the past 90 minutes; null until two checks are 10+ minutes apart
function pace(h){let i=h.length-1;if(i<1)return null;const e=h[i];while(i&&h[i-1][1]>=h[i][1]&&e[0]-h[i-1][0]<=54e5)i--;
 const hrs=(e[0]-h[i][0])/36e5;return hrs<1/6?null:(h[i][1]-e[1])/hrs}
const dur=ms=>{const m=Math.max(0,Math.round(ms/6e4)),h=Math.floor(m/60);return m<60?m+' min':h<48?h+' hr'+(m%60&&h<10?' '+m%60+' min':''):Math.round(h/24)+' days'};
const cell=(l,v,n)=>`<div><small>${l}</small><b>${v}</b><small>${n||''}</small></div>`;
// one forecast call shared by the weather and dome tiles
let wetSoon;let fc;const forecast=async s=>{const k=s.geo.lat+','+s.geo.lon;if(!fc||fc.k!=k||Date.now()-fc.t>6e4){fc={k,t:Date.now(),p:J(`https://api.open-meteo.com/v1/forecast?latitude=${s.geo.lat}&longitude=${s.geo.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation,snow_depth,wind_speed_10m,wind_direction_10m&daily=temperature_2m_max,temperature_2m_min&hourly=temperature_2m&forecast_hours=12&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`)};fc.p.catch(()=>fc=0)}
 const w=await fc.p;if(w.timezone&&s.tz!==w.timezone){s.tz=w.timezone;save();tock()}return w};
const temps=w=>`<div class=big>${Math.round(w.current.temperature_2m)}°</div><p>${Math.round(w.daily.temperature_2m_max[0])}° high, ${Math.round(w.daily.temperature_2m_min[0])}° low</p>`;
const hours=w=>{const h=w.hourly,hr=t=>{const n=+t.slice(11,13);return C.set.h24?t.slice(11,16):(n%12||12)+(n<12?' AM':' PM')};
 return h?`<div class=hrs>${[2,4,6,8,10].filter(i=>h.time[i]).map(i=>`<div><small>${hr(h.time[i])}</small>${Math.round(h.temperature_2m[i])}°</div>`).join('')}</div>`:''};
// every calendar ticked in Google Calendar, merged, without the goal reminders gsync.js put there; shared by all calendar tiles for a minute
let evc;const events=()=>{if(!evc||Date.now()-evc.t>6e4){evc={t:Date.now(),p:(async()=>{const B='https://www.googleapis.com/calendar/v3/',q='/events?'+new URLSearchParams({singleEvents:'true',orderBy:'startTime',maxResults:'250',timeMin:new Date().toISOString(),timeMax:new Date(Date.now()+2592e6).toISOString()});
  const get=id=>G(B+'calendars/'+encodeURIComponent(id)+q),[main,list]=await Promise.all([get('primary'),G(B+'users/me/calendarList').catch(()=>({}))]);
  const more=await Promise.all((list.items||[]).filter(c=>c.selected&&!c.primary).map(c=>get(c.id).catch(()=>({})))),seen=new Set();
  return[main,...more].flatMap(d=>d.items||[]).filter(e=>e.start&&e.status!='cancelled'&&!((e.extendedProperties||{}).private||{}).dash).map(e=>({all:!e.start.dateTime,t:new Date(e.start.dateTime||e.start.date+'T00:00'),n:e.summary||'(no title)'})).filter(e=>{const k=+e.t+e.n;return!seen.has(k)&&seen.add(k)}).sort((a,b)=>a.t-b.t||b.all-a.all).slice(0,40)})()};evc.p.catch(()=>evc=0)}return evc.p};
let mid='';const mails=new Map(),hdr=(m,n)=>((m.payload.headers||[]).find(x=>x.name.toLowerCase()==n.toLowerCase())||{}).value||'';
const ago=t=>{const d=new Date(t);return d.toDateString()==new Date().toDateString()?tm(d):d.toLocaleDateString('en-US',Date.now()-t<5184e5?{weekday:'short'}:{month:'short',day:'numeric'})};
const link=(u,t)=>/^(https?|mailto):/i.test(u)?`<a href="${esc(u)}" target=_blank rel="noopener noreferrer">${t}</a>`:t;
function mailHtml(m){let html='',text='';const files=[];
 (function walk(p){if(p.filename)files.push(p.filename);else if(p.body&&p.body.data&&/^text\/(html|plain)/.test(p.mimeType)){
   const cs=(/charset="?([\w-]+)/i.exec(((p.headers||[]).find(h=>/^content-type$/i.test(h.name))||{}).value||'')||[])[1]||'utf-8',by=Uint8Array.from(atob(p.body.data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
   let t;try{t=new TextDecoder(cs).decode(by)}catch{t=new TextDecoder().decode(by)}if(/html/.test(p.mimeType))html+=t;else text+=t+'\n'}
  (p.parts||[]).forEach(walk)})(m.payload);
 let out='';if(html){const doc=new DOMParser().parseFromString(html,'text/html'); // inert: nothing in it runs or loads
  (function go(n){for(const c of n.childNodes){if(c.nodeType==3){out+=esc(c.data.replace(/[\s\u200b-\u200f\u034f\u00ad\ufeff]+/g,' '));continue}if(c.nodeType!=1)continue;const T=c.tagName;
   if(/^(STYLE|SCRIPT|HEAD|TITLE|TEMPLATE|NOSCRIPT|SVG|IFRAME|OBJECT)$/i.test(T)||/display:\s*none|max-height:\s*0/i.test(c.getAttribute('style')||''))continue;
   if(T=='BR'){out+='\n';continue}if(T=='IMG'){continue}const bl=/^(P|DIV|TR|LI|UL|OL|TABLE|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE|HR|PRE)$/.test(T);if(bl)out+='\n';if(T=='LI')out+='• ';
   if(T=='A'){const o=out;out='';go(c);const t=out;out=o+(t.trim()?link(c.getAttribute('href')||'',t.trim())+' ':'')}else if(/^(B|STRONG|H[1-6])$/.test(T)){const o=out;out='';go(c);const t=out;out=o+(t.trim()?`<b>${t}</b>`:t)}else go(c);
   if(T=='TD')out+=' ';if(bl&&T!='LI')out+=/^(P|H[1-6]|UL|OL)$/.test(T)?'\n\n':'\n'}})(doc.body)}
 else out=text.split(/(https?:\/\/[^\s<>")\]]+)/).map((t,i)=>{if(i%2){let h=t;try{h=new URL(t).hostname.replace(/^www\./,'')}catch{}return link(t,esc(h))}return esc(t)}).join('');
 out=out.replace(/[ \t\u00a0]+/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
 return head(esc(hdr(m,'From').replace(/"/g,'')),new Date(+m.internalDate).toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+tm(new Date(+m.internalDate)))
  +`<div class=mt>${esc(hdr(m,'Subject')||'(no subject)')}</div><div class=mb>${out||'<p>This email has no text, only pictures.</p>'}${files.length?`<p class=at2>Attached: ${files.map(esc).join(', ')}</p>`:''}<p><a href="https://mail.google.com/mail/u/0/#all/${esc(m.id)}" target=_blank rel=noopener>Open in Gmail</a></p></div>`}
// every Claude percentage on screen goes through these two, so they always agree. Stored as % left; C.set.um shows % used instead
const cp=l=>C.set.um?100-l:l,cw=()=>C.set.um?'used':'left';
let run=0,lastU=0; // run: the last tap on the refresh arrow {at}
function useHead(d){const old=d&&Date.now()-d.t>45*6e4,at=d&&d.t?tm(new Date(d.t)):'',a=run?Date.now()-run.at:9e9,wait=a<900;
 return[wait?'Checking…':a<1e4?(offline?'Couldn\'t load, check your internet':!d?'Nothing from your PC yet':old?'PC not checking, last '+at:'Newest from your PC, '+at):at?(old?'PC not checking, last ':'Checked ')+at:'',
  (C.set.uipad?'<button class="ur uv">Visible check</button>':'')+`<button class="ur${wait?' spin':''}" aria-label="Get the newest"><i>↻</i></button>`]}
function useBody(d){const s=d&&d.sites.claude||{},pct=x=>Math.max(0,Math.min(100,+(x&&x.left)||0));
 const ring=(r,x,cls)=>{const c=2*Math.PI*r;return `<circle r=${r} class="trk ${cls}"/>`+(x?`<circle r=${r} class="val ${cls}${pct(x)<20?' low':''}" stroke-dasharray="${c*cp(pct(x))/100} ${c}"/>`:'')};
 const stat=(n,x)=>`<div><small>${n}</small><b>${x?cp(pct(x))+'%':'–'}</b><small>${x?(pct(x)<20?(C.set.um?'High, ':'Low, '):'')+(x.reset?'resets '+esc(String(x.reset).replace(/(\d|resets|in) /g,'$1\u00a0')):''):''}</small></div>`;
 return `<div class=use><svg class=dial viewBox="-50 -50 100 100"><g transform="rotate(-90)">${ring(46,s.h5,'o')}${ring(36,s.week,'i')}</g><text dy=".35em">${s.err?'!':s.h5?cp(pct(s.h5))+'<tspan>%</tspan>':'–'}</text></svg>`
  +(s.err?`<p>${esc(s.err)}</p>`:d?`<div class=st>${stat('5-hour',s.h5)}${stat('Week',s.week)}</div>`:`<p>${C.set.ntfy?'Waiting for your PC. Add the Dash extension to Chrome there and this updates by itself.':'Hold, tap this tile and set an ntfy topic to start.'}</p>`)+'</div>'}
const domeSet=(s,w)=>{const c=w.current;Dome.set({lat:s.geo.lat,lon:s.geo.lon,radius:+s.domeR||300,code:c.weather_code,cloud:c.cloud_cover,rain:c.precipitation,wind:c.wind_speed_10m,windDir:c.wind_direction_10m,snowDepth:c.snow_depth,hour:+c.time.slice(11,13)})};
const L={
 plan:()=>head('Planner')+'<p>Loading your plan</p>',
 goals:()=>head('Goals')+'<p>Loading your goals</p>', // replaced by gpage.js; here so render() keeps the tile
 focus:()=>head('Focus')+'<p>Loading the timer</p>', // replaced by focus.js; here so render() keeps the tile
 pace:async()=>{const d=await usage(),c=d&&d.sites.claude||{},h=hist(),e=h[h.length-1],lab='Claude pace';
  if(!e)return head(lab)+'<p>Fills in after your first Claude check.</p>';
  const p=pace(h),left=e[1],now=Date.now(),old=now-e[0]>36e5,rs=c.h5?resetAt(c.h5.reset,d.t):0,out=p>0?e[0]+left/p*36e5:0;
  const big=old?'Check again':left<=0?'Used up':p==null?cp(left)+'% '+cw():!(p>0)?'Idle':out>=(rs||e[0]+18e6)?'On track':'Out at '+tm(new Date(out));
  const sub=old?`Last check was ${dur(now-e[0])} ago`:left<=0?(rs>now?'Refills at '+tm(new Date(rs)):''):p==null?'Learning your pace, needs 10 more minutes':!(p>0)?`${cp(left)}% ${cw()}, idle right now`:`Using ${Math.round(p)}% an hour`+(rs>now?`, refills at ${tm(new Date(rs))}`:'');
  const wr=c.week?resetAt(c.week.reset,d.t):0,wk=c.week&&wr>now?`${cp(c.week.left)}% of the week ${cw()}, room for ${Math.round(c.week.left/Math.max(1,(wr-now)/864e5))}% a day until ${new Date(wr).toLocaleDateString('en-US',{weekday:'long'})}`:'';
  const t0=now-432e5,pt=h.filter(q=>q[0]>=t0),X=q=>((q[0]-t0)/432e3).toFixed(2),Y=q=>(100-cp(q[1])).toFixed(1);
  const bad=/^Out|^Used/.test(big)&&!old;
  return head(lab,'as of '+tm(new Date(e[0])))+`<div class="mid${bad?' warn':''}">${big}</div><p>${sub}</p>${wk?`<p class=x>${wk}</p>`:''}`
   +(pt.length>1?`<div class=plot><svg viewBox="0 0 100 100" preserveAspectRatio=none><path d="M0 100H100" class=ax /><path d="M${pt.map(q=>X(q)+' '+Y(q)).join('L')}"/></svg><i style="left:${X(e)}%;top:${Y(e)}%"></i></div><div class=cap><span>12 hr ago</span><span>5-hour % ${cw()}</span><span>now</span></div>`:'')},
 today:async()=>{const s=await geo(),q=`latitude=${s.geo.lat}&longitude=${s.geo.lon}&timezone=auto`;
  const [w,a]=await Promise.all([J(`https://api.open-meteo.com/v1/forecast?${q}&current=apparent_temperature,wind_speed_10m&daily=sunrise,sunset&hourly=precipitation_probability&forecast_hours=12&forecast_days=2&temperature_unit=fahrenheit&wind_speed_unit=mph`),
   J(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi`).catch(()=>null)]);
  const n=w.current.time,y=w.daily,ev=[['Sunrise',y.sunrise[0]],['Sunset',y.sunset[0]],['Sunrise',y.sunrise[1]]].find(x=>x[1]>n)||['Sunset',y.sunset[1]];
  const P=w.hourly.precipitation_probability,mx=Math.max(...P),at=w.hourly.time[P.indexOf(mx)],lt=t=>{const H=+t.slice(11,13),M=t.slice(14,16);return C.set.h24?t.slice(11,16):(H%12||12)+(M=='00'?'':':'+M)+(H<12?' AM':' PM')};
  wetSoon={p:mx,at:lt(at)};
  const q1=a&&a.current.us_aqi,aq=v=>v<=50?'Good':v<=100?'Moderate':v<=150?'Poor if sensitive':v<=200?'Unhealthy':'Very unhealthy';
  return head('Outside',esc(s.city))+'<div class=q>'+cell('Feels like',Math.round(w.current.apparent_temperature)+'°','Wind '+Math.round(w.current.wind_speed_10m)+' mph')
   +cell('Rain or snow',mx+'%',mx>=20?'most likely '+lt(at):'next 12 hours')+cell(ev[0],lt(ev[1]),'in '+dur(new Date(ev[1])-new Date(n)))+cell('Air quality',q1==null?'–':Math.round(q1),q1==null?'':aq(q1))+'</div>'},
 // any "name number unit" message sent to <topic>-stats, e.g. "iPhone battery 82%"; the last value of each name is kept on this device
 stats:async()=>{if(!C.set.ntfy)throw Error('ntfy');let v={};try{v=JSON.parse(localStorage.stats)||{}}catch{}
  const t=await(await fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy+'-stats')+'/json?poll=1&since=all')).text();
  t.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message').forEach(e=>{const m=String(e.message).trim().match(/^(.{1,40}?)[\s:=]+(-?[\d.,]+)\s*(\S{0,8})$/);if(m&&(!v[m[1]]||v[m[1]].t<=e.time))v[m[1]]={n:m[2],u:m[3],t:e.time}});
  localStorage.stats=JSON.stringify(v);const a=Object.entries(v).sort((x,y)=>y[1].t-x[1].t).slice(0,6);
  return head('My stats')+(a.length?'<div class=q>'+a.map(([k,x])=>{const low=x.u=='%'&&/batter/i.test(k)&&parseFloat(x.n)<20;return cell(esc(k),`<span class="${low?'warn':''}">${esc(x.n)}<u>${esc(x.u)}</u></span>`,(low?'Low, ':'')+dur(Date.now()-x.t*1e3)+' ago')}).join('')+'</div>':'<p>Nothing sent yet. In Shortcuts, post a line like “iPhone battery 82%” to your ntfy topic with -stats on the end.</p>')},
 clock:()=>{const d=new Date(),z=C.set.tz,p=parts(d,z),f=o=>d.toLocaleDateString('en-US',{...o,timeZone:z});
  return `<h3 class=cols><span>${f({weekday:'long'})}</span><span>${f({month:'long',day:'numeric'})}</span><span>${esc(C.set.city)}</span><em>${p.dayPeriod||''}</em></h3><div class=clk><span>${p.hour}<u>:</u>${p.minute}</span></div>`},
 dome:async()=>{const s=await geo(),w=await forecast(s),c=w.current;
  domeSet(s,w);
  return head(wx(c.weather_code),esc(s.city))+`<div class=scene><div class=globe></div><div class=read>${temps(w)}</div><small class=gs></small><small class=osm>Map © OpenStreetMap</small></div>`+hours(w)},
 weather:async()=>{const s=await geo(),w=await forecast(s);
  return head(wx(w.current.weather_code),esc(s.city))+temps(w)+hours(w)},
 cal:async el=>{const ev=await events(),big=el.closest('.l,.w'),now=Date.now(),day=t=>t.toDateString(),td=day(new Date()),tw=day(new Date(now+864e5)),dt=(t,o)=>t.toLocaleDateString('en-US',o);
  if(!ev.length)return head('Next')+'<p>Nothing in the next 30 days</p>';
  if(!big)return head('Next')+rows(ev.slice(0,8).map(e=>{const today=e.t<now||day(e.t)==td;return[e.all?(today?'Today':dt(e.t,{weekday:'short'})):(today?'':dt(e.t,{weekday:'short'})+' ')+tm(e.t),e.n,e.all?0:+e.t]}));
  let last='';return head('Calendar',ev.length+(ev.length==1?' event':' events')+', next 30 days')+'<div class=ag>'+ev.map((e,i)=>{const t=e.t<now?new Date():e.t,d=day(t),h=d==last?'':`<h4>${d==td?'Today':d==tw?'Tomorrow':dt(t,{weekday:'long'})}<small>${dt(t,{month:'short',day:'numeric'})}</small></h4>`;last=d;
   return h+`<div class="ev${e.all||e.t>now?'':' on'}"><b>${e.all?'All day':e.t<now?'Now':tm(e.t)}</b><span>${esc(e.n)}</span>${!e.all&&e.t>now&&e.t-now<432e5?`<i data-at=${+e.t}>${rel(+e.t)}</i>`:''}</div>`}).join('')+'</div>'},
 mail:async el=>{const B='https://gmail.googleapis.com/gmail/v1/users/me/';
  // Primary tab only: no Promotions, Social, Updates or Forums
  const ls=await G(B+'messages?maxResults=100&q='+encodeURIComponent('in:inbox category:primary is:unread')),ids=(ls.messages||[]).filter(m=>!(window.Mail&&Mail.gone.has(m.id)));
  const big=el.closest('.l,.w'),ms=await Promise.all(ids.slice(0,big?15:8).map(m=>G(`${B}messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`))),un=document.createElement('textarea');
  const n=ls.nextPageToken?'99+':ids.length,who=m=>hdr(m,'From').replace(/<.*/,'').replace(/"/g,'').trim()||hdr(m,'From'),sub=m=>hdr(m,'Subject')||'(no subject)',plain=t=>{un.innerHTML=t||'';return un.value};
  if(big&&ids.length)return head(localStorage.ms?'Unread, Primary inbox':'Unread, slide left to remove',n)+`<div class=ag>${ms.map(m=>`<button class=ml data-m="${esc(m.id)}"><span><b>${esc(who(m))}</b><i>${ago(+m.internalDate)}</i></span><strong>${esc(sub(m))}</strong><small>${esc(plain(m.snippet))}</small></button>`).join('')}</div>`;
  return head(localStorage.ms?'Unread, Primary inbox':'Unread, slide left to remove')+`<div class=duo><div class=big>${n}</div>${ids.length?rows(ms.map(m=>[who(m),sub(m),0,m.id])):'<p>All caught up</p>'}</div>`},
 // one email, opened from the list. Shown as text: no scripts, no remote images, so senders can't tell it was opened
 msg:async()=>{if(!mails.has(mid)){const m=await G('https://gmail.googleapis.com/gmail/v1/users/me/messages/'+encodeURIComponent(mid)+'?format=full');if(mails.size>20)mails.clear();mails.set(mid,mailHtml(m))}return mails.get(mid)},
 feed:async()=>{if(!C.set.ntfy)throw Error('ntfy');
  const t=await(await fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy)+'/json?poll=1&since=24h')).text();
  const ev=t.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message').slice(-10).reverse();
  return head('Feed')+(ev.length?rows(ev.map(e=>[tm(new Date(e.time*1e3)),(e.title?e.title+': ':'')+e.message])):'<p>Nothing new</p>')},
 usage:async()=>{const d=await usage();lastU=d?d.t:0;const [x,b]=useHead(d);return head('Claude limit '+cw(),x,b)+useBody(d)}
};
// put the one 3D canvas in the full-screen view if open, else in the dome tile on the current page
const domeMount=()=>{const a=[...document.querySelectorAll('#pages .globe')],g=$('#zoom .globe')||a.find(x=>+x.closest('.tile').dataset.p==idx())||a[0];
 if(g&&!g.querySelector('canvas'))Dome.mount(g,m=>{const e=g.parentNode.querySelector('.gs');if(e)e.textContent=m})};
const NAME={clock:'Clock',weather:'Weather',cal:'Calendar',mail:'Mail',feed:'Feed',usage:'Claude usage',pace:'Claude pace',today:'Outside',stats:'My stats',dome:'Weather dome',music:'Spotify',focus:'Focus timer',goals:'Goals',plan:'Planner'};
const ERR={signin:'<p class=si>Tap to sign in to Google</p>',401:'<p class=si>Tap to sign in to Google</p>',gid:'<p>Hold, then tap this tile to add a Google client ID</p>',ntfy:'<p>Hold, then tap this tile to set an ntfy topic</p>'};
let swap=(el,h)=>{el._h=h;el.innerHTML=h};
async function load(el){let h;const mb=()=>el.dataset.t=='mail'&&window.Mail&&Mail.busy();if(mb())return;try{h=await L[el.dataset.t](el)}catch(e){h=head(NAME[el.dataset.t]||{cu:'Claude usage',wd:'Weather'}[el.dataset.t]||'Mail')+(ERR[e.message]||'<p>Couldn\'t load: '+esc(e.message)+'</p>')}
 if(mb())return;if(el._h!==h)swap(el,h);fit(el);if(el.dataset.t=='dome'||el.dataset.t=='wd')domeMount()}
// size the clock to its tile, and drop list rows that would be cut in half
function fit(el){const c=el.querySelector('.clk');
 if(c){const s=c.firstChild;c.style.fontSize='100px';c.style.fontSize=Math.floor(Math.min(c.clientWidth/s.offsetWidth*100,c.clientHeight/.8))+'px'}
 const a=[...el.querySelectorAll('.r,.hrs')];a.forEach(x=>x.style.visibility='');const b=el.getBoundingClientRect().top+el.clientHeight+1,k=innerWidth?el.getBoundingClientRect().height/el.clientHeight||1:1;
 if(k>.99&&k<1.01)a.forEach((x,i)=>{if((i||x.className=='hrs')&&x.getBoundingClientRect().bottom>b)x.style.visibility='hidden'})}
const fitAll=()=>document.querySelectorAll('.b').forEach(fit);addEventListener('resize',fitAll);if(document.fonts)document.fonts.ready.then(fitAll);
const tock=()=>document.querySelectorAll('.b[data-t=clock]').forEach(load);
const refresh=()=>document.querySelectorAll('.b').forEach(load);

const FLD={music:[['sid','Spotify client ID']],dome:[['city','City'],['domeR','Area around you (metres, 120 to 800)','num']],weather:[['city','City']],clock:[['h24','24-hour clock','check']],cal:[['gid','Google client ID']],mail:[['gid','Google client ID']],feed:[['ntfy','ntfy topic']],stats:[['ntfy','ntfy topic']],today:[['city','City']],pace:[['ntfy','ntfy topic']],usage:[['um','Show % used instead of % left','check'],['ntfy','ntfy topic'],['uauto','Auto-check','check'],['urefresh','Check every (minutes)','num'],['uipad','Add a button to check on this iPad (opens Claude)','check']]};
const back=t=>(FLD[t]||[]).map(([k,l,ty])=>ty=='check'?`<label class=ck><input type=checkbox data-f=${k} ${C.set[k]?'checked':''}> ${l}</label>`:`<label>${l}<input data-f=${k} ${ty=='num'?'type=number min=1 inputmode=numeric':''} value="${esc(C.set[k]||'')}"></label>`).join('')
 +(t=='weather'||t=='today'||t=='dome'?'<button class=loc>Use my location</button>':'')+(t=='cal'||t=='mail'?'<button class=gsi>Sign in to Google</button>':'')+'<button class="ok go">Done</button>';
const idx=()=>Math.round($('#pages').scrollLeft/$('#pages').clientWidth)||0;
const dots=()=>document.querySelectorAll('#dots b').forEach((d,i)=>d.classList.toggle('on',i==idx()));
function render(){
 C.pages=C.pages.map(p=>p.filter(t=>L[t.t])); // drops tiles whose type no longer exists
 $('#pages').innerHTML=C.pages.map((p,pi)=>`<section>${p.map((t,i)=>`<div class="tile ${t.s} T-${t.t}" data-p=${pi} data-i=${i}><i class=sz>${t.s.toUpperCase()}</i><i class=rm>✕</i><div class=in><div class=f><div class=b data-t=${t.t}></div></div><div class='f bk'>${back(t.t)}</div></div></div>`).join('')}</section>`).join('');
 $('#dots').innerHTML=C.pages.map(()=>'<b></b>').join('');
 $('#dock').innerHTML=C.dock.map((b,i)=>`<button data-k=${i}>${esc(b.l||b.i)}${b.k=='spotify'?'<span class=np></span>':''}</button>`).join('');np();
 dots();refresh();spMain()}
$('#pages').onscroll=()=>{dots();domeMount()};

const edit=on=>{document.body.classList.toggle('edit',on);spMain();$('#bar').hidden=!on;if(!on){$('#card').hidden=true;document.querySelectorAll('.flipped').forEach(t=>t.classList.remove('flipped'));refresh()}fitAll()};
function fire(b){if(b.k=='spotify')return zoomTo('music');if(b.k=='goals')return zoomTo('goals');if(b.k=='plan')return PPage.show();if(b.k=='hook')fetch(b.v,{method:'POST',mode:'no-cors'}).catch(()=>{});
 else location.href=b.k=='shortcut'?'shortcuts://run-shortcut?name='+encodeURIComponent(b.v):/^\s*(javascript|data|vbscript):/i.test(b.v)?'#':b.v}
function editBtn(i){const b=C.dock[i]||{i:'⭐',l:'',k:'url',v:''},c=$('#card');
 c.innerHTML=`<input id=ci value="${esc(b.i)}" maxlength=4 placeholder=Icon><input id=cl placeholder=Label value="${esc(b.l)}"><select id=ck>${['url','shortcut','hook','spotify','goals','plan'].map(k=>`<option ${k==b.k?'selected':''}>${k}</option>`).join('')}</select><input id=cv placeholder="URL / Shortcut name / webhook URL" value="${esc(b.v)}"><div><button id=cs>Save</button><button id=cd>Delete</button><button id=cx>Cancel</button></div>`;
 c.hidden=false;c.style.animation='none';c.offsetWidth;c.style.animation='';
 const done=()=>{c.hidden=true;save();render()};
 $('#cs').onclick=()=>{if(!$('#ci').value)return;C.dock[i]={i:$('#ci').value,l:$('#cl').value,k:$('#ck').value,v:$('#cv').value};done()};
 $('#cd').onclick=()=>{if(C.dock[i])C.dock.splice(i,1);done()};
 $('#cx').onclick=()=>c.hidden=true}

// tap a tile to see it full screen; tap again to go back
function zoom(tl){const src=tl&&tl.querySelector('.b');if(src)return zoomTo({weather:'wd',usage:'cu'}[src.dataset.t]||src.dataset.t,src); // details, see detail.js
 $('#zoom').hidden=true;$('#zoom').innerHTML='';domeMount()}
function zoomTo(ty,src={}){const z=$('#zoom');z.hidden=false;
 z.innerHTML=`<div class="tile l T-${ty}"><div class=f><div class=b data-t=${ty}></div></div></div><button>Close</button>`;
 const b=z.querySelector('.b');if(ty=='dome'||ty=='focus'||ty=='goals'||ty=='plan'||ty=='music'||ty=='msg'||ty=='cu'||ty=='wd'){if(ty=='music')spPoll();return load(b)}b.innerHTML=b._h=src._h||'';fit(b);if(!src._h||ty=='cal'||ty=='mail')load(b)}
addEventListener('keydown',e=>{if(e.key=='Escape')zoom()});

$('#app').addEventListener('click',e=>{
 const ml=e.target.closest('.ml');if(ml&&!document.body.classList.contains('edit')&&!lm){mid=ml.dataset.m;return zoomTo('msg',{at:ml})}
 if(e.target.closest('#zoom')){const x=e.target;if(x.closest('.T-msg')&&!x.closest('.si'))return;if(x.closest('.T-cu,.T-wd')&&!x.closest('.ur'))return Detail.tap(x);if(x.closest('.ly'))return Lyr.tap(x);if(x.closest('.ctl,.spset,.spo,.bar'))return spTap(x);return x.closest('.uv')?runUsage(true):x.closest('.ur')?runUsage():x.closest('.si')?signIn():zoom()}
 const ed=document.body.classList.contains('edit'),tl=e.target.closest('.tile'),bt=e.target.closest('#dock button');
 if(bt)return ed?editBtn(+bt.dataset.k):(bt.classList.add('hit'),setTimeout(()=>bt.classList.remove('hit'),500),fire(C.dock[+bt.dataset.k]));
 if(!tl||solo)return; // goals only: the page is already the full view
 const a=C.pages[tl.dataset.p],i=+tl.dataset.i;
 if(lm){lm=0;return}
 if(ed){const x=e.target;
  if(x.closest('.rm'))a.splice(i,1);else if(x.closest('.sz'))a[i].s='smlw'['smlw'.indexOf(a[i].s)+1]||'s';
  else if(x.closest('.ok')){tl.classList.remove('flipped');save();refresh();return}
  else if(x.closest('.loc')){const btn=x.closest('.loc');btn.textContent='Locating…';
   if(!navigator.geolocation)return btn.textContent='Use my location',alert('Location not available in this browser');
   return navigator.geolocation.getCurrentPosition(async p=>{const lat=p.coords.latitude,lon=p.coords.longitude;let n='My location';
    try{const r=await Promise.race([new Promise((_,no)=>setTimeout(no,5e3)),J(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`)]);n=r.city||r.locality||n}catch{}
    try{C.set.city=n;C.set.geo={q:n,lat,lon};save();const ci=tl.querySelector('[data-f=city]');if(ci)ci.value=n;refresh()}finally{btn.textContent='Use my location'}},
    er=>{btn.textContent='Use my location';alert('Location failed: '+er.message+(er.code==1?'\nAllow it in Settings → Privacy & Security → Location Services → Safari Websites (While Using).':''))},
    {timeout:15000,maximumAge:6e5})}
  else if(x.closest('.gsi'))return signIn().catch(er=>alert('Sign-in failed: '+er.message));
  else if(x.closest('.bk'))return;
  else{tl.classList.add('flipped');setTimeout(()=>tl.querySelector('.bk').scrollIntoView({block:'nearest',inline:'nearest'}),460);return}
  save();render()}
 else if(e.target.closest('.ctl,.spo,.bar'))spTap(e.target);
 else if(e.target.closest('.uv'))runUsage(true);
 else if(e.target.closest('.ur'))runUsage();
 else if(tl.querySelector('.si'))signIn().then(refresh,e=>alert('Sign-in failed: '+e.message));
 else zoom(tl)});
$('#addT').onclick=()=>{$('#kinds').innerHTML=Object.keys(NAME).map(t=>`<button data-t=${t}>${NAME[t]}</button>`).join('');show($('#adlg'))};
$('#kinds').onclick=e=>{const t=e.target.dataset.t;if(t){C.pages[idx()].push({t,s:t=='clock'||t=='focus'||t=='goals'||t=='plan'?'w':'m'});save();render();hide($('#adlg'))}};
$('#acan').onclick=()=>hide($('#adlg'));
$('#delP').onclick=()=>{const i=idx();if(C.pages.length<2)return alert('Can\'t delete the last page');
 if(C.pages[i].length&&!confirm(`Delete page ${i+1} and its ${C.pages[i].length} tile(s)?`))return;C.pages.splice(i,1);save();render();$('#pages').scrollTo({left:Math.max(0,i-1)*$('#pages').clientWidth})};
$('#addP').onclick=()=>{C.pages.push([]);save();render();$('#pages').scrollTo({left:1e5})};
$('#addB').onclick=()=>editBtn(C.dock.length);
$('#done').onclick=()=>edit(false);
const show=d=>d.showModal?d.showModal():d.setAttribute('open',''),hide=d=>d.close?d.close():d.removeAttribute('open');
$('#cfg').onclick=()=>{$('#ta').value=JSON.stringify({...(solo?whole():C),goals:window.Goals?Goals.export():undefined,plan:planOut()},null,1);goals0=window.Goals?JSON.stringify(Goals.export()):'';plan0=JSON.stringify(planOut());show($('#dlg'))};let goals0='',plan0;
const planOut=()=>window.Plan&&Plan.export&&Plan.data&&Plan.data.set.on?Plan.export():undefined;
// a backup made on a goals-only phone also opens as a normal dashboard, and one from the iPad only brings its goals and colours here
const whole=()=>{let f;try{f=JSON.parse(localStorage.full)}catch{}f=f||DEF;return{...C,pages:f.pages,dock:f.dock,set:{...C.set,solo:0,amb:(f.set||{}).amb}}};
$('#ccan').onclick=()=>hide($('#dlg'));
$('#csave').onclick=()=>{
 try{const n=JSON.parse($('#ta').value);if(!n.set||!Array.isArray(n.pages)||!Array.isArray(n.dock))throw 0;const gl=n.goals,pn=n.plan;delete n.goals;delete n.plan;if(gl&&window.Goals&&JSON.stringify(gl)!=goals0)Goals.import(gl);if(pn&&window.Plan&&Plan.import&&JSON.stringify(pn)!=plan0&&Plan.import(pn)===false)alert('The planner part of this backup is damaged. Your plan was left as it is.');if(solo||n.set.solo){if(solo&&n.theme)C.theme=n.theme;if(!C.set.gid&&n.set.gid)C.set.gid=n.set.gid}else C=n;applyTheme();save();render();hide($('#dlg'))}catch{alert('Invalid config')}};

// long-press to enter edit mode; drag a tile onto another on the same page to reorder (shortcut: no cross-page drag, use ⚙ JSON)
let lp,drag,o0,lm;
$('#pages').addEventListener('input',e=>{const k=e.target.dataset.f;if(k){C.set[k]=e.target.type=='checkbox'?e.target.checked:e.target.value;save()}});
$('#pages').addEventListener('pointerdown',e=>{if(solo)return;lm=0;const t=e.target.closest('.tile');if(e.target.closest('.rm,.sz,.bk,.bar,.ctl,.fc'))return;
 if(!document.body.classList.contains('edit')){o0=[e.clientX,e.clientY];lp=setTimeout(()=>{edit(true);lm=1},600);return}
 if(drag||!t)return;drag={t,x:e.clientX,y:e.clientY};t.setPointerCapture(e.pointerId);t.classList.add('drag')});
$('#pages').addEventListener('pointermove',e=>{
 if(lp&&Math.hypot(e.clientX-o0[0],e.clientY-o0[1])>10)clearTimeout(lp);
 if(drag){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.m=1;drag.t.style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px)`}});
$('#pages').addEventListener('pointercancel',()=>{clearTimeout(lp);if(drag){drag.t.style.transform='';drag.t.classList.remove('drag');drag=null}});
['pointerup'].forEach(n=>$('#pages').addEventListener(n,e=>{clearTimeout(lp);if(lm&&!drag)setTimeout(()=>lm=0,100);if(!drag)return;
 const {t}=drag;if(drag.m){lm=1;setTimeout(()=>lm=0,100)}drag=null;t.style.transform='';t.classList.remove('drag');
 t.style.visibility='hidden';const o=document.elementFromPoint(e.clientX,e.clientY)?.closest('.tile');t.style.visibility='';
 if(o&&o!==t&&o.dataset.p==t.dataset.p){const a=C.pages[t.dataset.p],[m]=a.splice(+t.dataset.i,1);a.splice(+o.dataset.i,0,m);save();render()}}));

const TN=[['bg','Background'],['tile','Tiles'],['text','Text'],['sub','Secondary text'],['accent','Accent']];
function themeUI(){$('#pre').innerHTML=Object.keys(PRE).map(n=>`<button data-n=${n}>${n}</button>`).join('');
 $('#cols').innerHTML=TN.map(([k,l])=>`<label>${l}<input type=color data-c=${k} value=${C.theme[k]}></label>`).join('')}
$('#tdone').onclick=()=>hide($('#tdlg'));
$('#thm').onclick=()=>{themeUI();show($('#tdlg'))};
$('#tdlg').addEventListener('click',e=>{const n=e.target.dataset.n;if(n){C.theme={...PRE[n]};applyTheme();save();themeUI()}});
$('#tdlg').addEventListener('input',e=>{const k=e.target.dataset.c;if(k){C.theme[k]=e.target.value;applyTheme();save()}});

// Claude usage: the Chrome extension on the PC (chrome-extension/) checks in the background and posts to ntfy; this page only reads the results. Nothing here leaves the
// dashboard unless "Visible check" is tapped (Claude answers 403 to hidden checks from the iPad, so that one has to open Claude)
const uload=()=>document.querySelectorAll('.b[data-t=usage],.b[data-t=pace],.b[data-t=cu]').forEach(load);
// live connection: a new result shows the moment the PC sends it
let live,lt=0;function liveOn(){const t=C.set.ntfy;if(live&&(document.hidden||live.t!=t||live.es.readyState==2)){live.es.close();live=0}
 if(live||!t||document.hidden||!window.EventSource||Date.now()-lt<6e4||!document.querySelector('.b[data-t=usage],.b[data-t=pace]'))return;
 lt=Date.now();live={t,es:new EventSource('https://ntfy.sh/'+encodeURIComponent(t+'-usage')+'/sse')};live.es.onmessage=uload} // at most one try a minute, or retries use up ntfy's limit
if(!solo)setInterval(liveOn,5e3);
// The arrow fetches the newest result. It can't ask the PC for one: ntfy refuses messages sent from web pages (403 "blocked"). The PC checks every 2 minutes by itself.
function runUsage(visible){
 if(!visible){run={at:Date.now()};uload();[1e3,1.02e4].forEach(t=>setTimeout(uload,t));return}
 const u='https://claude.ai/settings/usage#dashrun='+encodeURIComponent(C.set.ntfy||''),d=document.documentElement;
 if(!navigator.standalone){if(d.dataset.dashus){d.dataset.dashtopic=C.set.ntfy||'';return dispatchEvent(new Event('dashrun'))}
  return alert('The Dash AI usage script is not running in this Safari tab.\n\n1. Reinstall it from '+location.origin+location.pathname+'dash-usage.user.js (puzzle icon → Userscripts → Install, version 11).\n2. Settings → Apps → Safari → Extensions → Userscripts: allow on alexunderscorem.github.io and claude.ai.\n3. Reload this page and try again.')}
 // Safari extensions don't run inside Home Screen apps; x-safari- opens real Safari on iPadOS 17+ only
 location.href='x-safari-'+u;setTimeout(()=>{if(!document.hidden)alert('Checking on the iPad needs Safari. Open the dashboard in a Safari tab:\n'+location.origin+location.pathname+'\nthen tap Visible check there.')},2500)}
setInterval(()=>{if(!C.set.uauto||document.hidden||document.body.classList.contains('edit')||!document.querySelector('.b[data-t=usage]'))return;
 if(Date.now()-(+localStorage.ul||0)>=Math.max(1,+C.set.urefresh||2)*6e4){localStorage.ul=Date.now();uload()}},15e3);

// Spotify: sign-in with PKCE (no secret, no server). Token in localStorage.sp {t: access, e: expiry, r: refresh}; never part of the config backup
let sp=null,now,spErr='',spMid=0,spN=0,spT=0,spJob;try{sp=JSON.parse(localStorage.sp)}catch{}
// now: undefined = not read yet, null = nothing playing, else {id,name,by,img,uri,len,pos,at,on,dev}
const SPU=location.origin+location.pathname,b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
async function spSignIn(){const v=b64(crypto.getRandomValues(new Uint8Array(48))),st=b64(crypto.getRandomValues(new Uint8Array(12)));localStorage.ss=JSON.stringify({v,st});
 location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:C.set.sid,response_type:'code',redirect_uri:SPU,state:st,code_challenge_method:'S256',
  code_challenge:b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),scope:'user-read-playback-state user-modify-playback-state'})}
async function spToken(o){const q=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:C.set.sid,...o})}),d=await q.json().catch(()=>({}));
 if(!q.ok){if(d.error=='invalid_grant'){sp=null;delete localStorage.sp;throw Error('Spotify signed you out. Connect again.')}throw Error('Spotify sign-in failed: '+(d.error_description||q.status))}
 sp={t:d.access_token,e:Date.now()+d.expires_in*1e3-6e4,r:d.refresh_token||(sp&&sp.r)};localStorage.sp=JSON.stringify(sp)}
async function spApi(path,method='GET',again){
 if(sp.e<Date.now()){spJob=spJob||spToken({grant_type:'refresh_token',refresh_token:sp.r}).finally(()=>spJob=0);await spJob}
 const t0=Date.now(),q=await fetch('https://api.spotify.com/v1/me/player'+path,{method,headers:{Authorization:'Bearer '+sp.t}});spMid=(t0+Date.now())/2; // when Spotify answered, for the beat
 if(q.status==401&&!again){sp.e=0;return spApi(path,method,1)}
 if(q.status==429){spT=Date.now()+(+q.headers.get('Retry-After')||60)*1e3;throw Error('Spotify asked for a short break')}
 const d=await q.json().catch(()=>null);
 if(!q.ok)throw Error(q.status==404?'Start a song in the Spotify app first, then control it here':(d&&d.error&&d.error.message)||'Spotify error '+q.status);
 return d}
async function spPoll(){if(!sp||!C.set.sid)return spShow();const n=++spN;spT=Date.now()+($('.b[data-t=music]')?5e3:15e3);
 try{const d=await spApi('?additional_types=track,episode');if(n!=spN)return;const i=d&&d.item;
  now=!d||(!i&&d.currently_playing_type!='ad')?null:{id:i?i.id||i.uri:'ad',name:i?i.name:'Advertisement',by:i?(i.artists||[]).map(a=>a.name).join(', ')||(i.show||{}).name||'':'',ar:i&&(i.artists||[])[0]?i.artists[0].name:'',alb:i&&i.album&&i.album.name||'',rel:i&&i.album&&i.album.release_date||'',
   img:(((i&&(i.album||i).images)||[])[0]||{}).url||'',uri:i?i.uri:'spotify:',len:i?i.duration_ms:0,pos:d.progress_ms||0,at:spMid,on:d.is_playing,dev:(d.device||{}).name||''};spErr=''}
 catch(e){if(n!=spN)return;spErr=e instanceof TypeError?'Can\'t reach Spotify, trying again':e.message}
 spShow()}
const spPos=()=>Math.min(now.len,now.pos+(now.on?Date.now()-now.at:0)),ms=t=>{t=Math.floor(t/1e3);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const spShow=()=>{document.querySelectorAll('.b[data-t=music]').forEach(b=>{if(!b.contains($('#sid'))||document.activeElement!=$('#sid'))load(b).then(spBar)});np();spMain()};
function np(){const t=sp&&now&&now.on?now.name+(now.by?', '+now.by:''):'';document.querySelectorAll('.np').forEach(e=>{if(e._t!==t){e._t=t;e.innerHTML=t?'<i class=eq><u></u><u></u><u></u></i>'+esc(t):''}})}
let spDrag=0;const spFill=(e,p)=>e.style.setProperty('--p',(now&&now.len?p/now.len*100:0)+'%');
function spBar(){if(!now||spDrag)return;const p=spPos();document.querySelectorAll('.bar').forEach(e=>{e.value=p;spFill(e,p)});document.querySelectorAll('.pos').forEach(e=>e.textContent=ms(p))}
const IC={previous:'M6 5h2v14H6zM19 5v14L9 12z',next:'M16 5h2v14h-2zM5 5v14l10-7z',play:'M7 4v16l13-8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z'};
const spBtn=(k,l)=>`<button data-sp=${k} aria-label="${l}"><svg viewBox="0 0 24 24"><path d="${IC[k]}"/></svg></button>`;
L.music=async el=>{
 if(!sp||!C.set.sid)return head('Spotify')+(!el.closest('#zoom')?'<p>Tap to connect Spotify</p>':`<div class=spset><p class=si>Connect Spotify</p><p>1. At developer.spotify.com/dashboard, create an app and choose Web API.</p><p>2. Add this redirect address to it:</p><p class=uri>${esc(SPU)}</p><p>3. Paste the app's client ID here.</p><input id=sid aria-label="Spotify client ID" placeholder="Client ID" autocomplete=off autocapitalize=off spellcheck=false value="${esc(C.set.sid||'')}"><button class=go data-sp=connect>Connect</button>${spErr?`<p class=er>${esc(spErr)}</p>`:''}</div>`);
 const big=el.closest('#zoom'),er=spErr?`<p class=er>${esc(spErr)}</p>`:'',open=u=>`<a class=spo href="${esc(u)}">Open Spotify</a>`;
 if(!now)return head('Spotify')+(now===null?'<div class=mid>Nothing playing</div><p>Start a song on any device and it shows up here.</p>':spErr?'':'<p>Connecting…</p>')+er+open('spotify:');
 return head('Spotify',esc(now.dev))+`<div class=mus><div class=cov>${now.img?`<img src="${esc(now.img)}" alt="">`:''}</div><div class=inf><div class=ti>${esc(now.name)}</div><p class=by>${esc(now.by)}</p>${er}<input type=range class=bar aria-label="Position in song" min=0 step=1000 max=${now.len||1} ${now.len?'':'disabled'}><div class=tms><span class=pos></span><span>${now.len?ms(now.len):''}</span></div><div class=ctl>${spBtn('previous','Previous')+(now.on?spBtn('pause','Pause'):spBtn('play','Play'))+spBtn('next','Next')+(big?open(now.uri):'')}</div>${big?'':open(now.uri)}</div></div>`};
async function spTap(x){const b=x.closest('[data-sp]'),k=b&&b.dataset.sp;if(!k)return;
 if(k=='connect'){const v=$('#sid').value.trim();if(!/^[0-9a-z]{32}$/i.test(v)){spErr='That doesn\'t look like a client ID. It has 32 letters and numbers.';document.activeElement.blur();C.set.sid=v;return spShow()}C.set.sid=v;save();return spSignIn()}
 const n=++spN;spErr='';if(k=='play'||k=='pause'){now.pos=spPos();now.at=Date.now();now.on=k=='play';spShow()}
 try{await spApi('/'+k,k=='play'||k=='pause'?'PUT':'POST');setTimeout(()=>n==spN&&spPoll(),500)}
 catch(e){const m=e instanceof TypeError?'Can\'t reach Spotify':e.message;await spPoll();spErr=m;spShow()}}
// drag the bar to move through the song
$('#app').addEventListener('input',e=>{if(!e.target.matches('.bar')||!now)return;spDrag=1;spFill(e.target,+e.target.value);document.querySelectorAll('.pos').forEach(x=>x.textContent=ms(+e.target.value))});
$('#app').addEventListener('change',e=>{if(!e.target.matches('.bar')||!now)return;spDrag=0;e.target.blur();spSeek(+e.target.value)});
async function spSeek(v){const n=++spN;now.pos=v;now.at=Date.now();spErr='';spBar();
 try{await spApi('/seek?position_ms='+v,'PUT');setTimeout(()=>n==spN&&spPoll(),700)}catch(x){await spPoll();spErr=x instanceof TypeError?'Can\'t reach Spotify':x.message;spShow()}}
// while music plays, the first page makes room for it at the top right; it goes 5 minutes after pausing. Never saved to the layout
let spOn=0;function spMain(){const s=$('#pages section');if(!s)return;if(sp&&now&&now.on&&Date.now()-now.at<6e4)spOn=Date.now(); // no answer from Spotify for a minute no longer counts as playing
 const want=sp&&now&&Date.now()-spOn<3e5&&!document.body.classList.contains('edit')&&!s.querySelector('.tile:not(.dyn) .b[data-t=music]'),d=s.querySelector('.dyn');if(!!want==!!d)return;
 if(d){d.remove();if($('#zoom .T-music .mus,#zoom .T-music .mid')&&!document.body.classList.contains('edit'))zoom()}else{const e=document.createElement('div'),c=s.querySelector('.T-clock');e.className='tile m T-music dyn';e.innerHTML='<div class=in><div class=f><div class=b data-t=music></div></div></div>';c?c.after(e):s.prepend(e);load(e.querySelector('.b')).then(spBar)}
 s.classList.toggle('play',!!want);fitAll()}
if(!solo)setInterval(()=>{if(document.hidden||!sp)return;spBar();spMain();if(now&&now.on&&now.len&&spPos()>=now.len&&spT-Date.now()>1500&&spT-Date.now()<16e3)spT=Date.now()+1500;if(Date.now()>=spT)spPoll()},1e3);
// back from Spotify's sign-in page
{const q=new URLSearchParams(location.search);let s={};try{s=JSON.parse(localStorage.ss)||{}}catch{}
 if(q.get('state')&&(q.get('code')||q.get('error'))){history.replaceState(null,'',location.pathname);
  if(q.get('state')==s.st){delete localStorage.ss;setTimeout(()=>{zoomTo('music');if(q.get('error')){spErr='Spotify access was not allowed.';return spShow()}
   spToken({grant_type:'authorization_code',code:q.get('code'),redirect_uri:SPU,code_verifier:s.v}).then(spPoll,e=>{spErr=e.message;spShow()})})}}}

// night colours (the burn-in drift is in ambient.js)
function tick(){document.querySelectorAll('[data-at]').forEach(e=>e.textContent=rel(+e.dataset.at));
 const h=+new Date().toLocaleString('en-US',{hour:'2-digit',hourCycle:'h23',timeZone:C.set.tz}),{nightFrom:a,nightTo:b}=C.set;
 document.body.classList.toggle('night',a>b?h>=a||h<b:h>=a&&h<b)}
const wl=async()=>{try{await navigator.wakeLock?.request('screen')}catch{}};
document.addEventListener('visibilitychange',()=>{liveOn();if(!document.hidden){if(solo)tick();else wl();refresh()}});
if(!solo)setInterval(tock,1e3);
setInterval(tick,6e4);setInterval(refresh,3e5);
// email every minute (about 15 small Gmail requests; the free allowance is thousands a minute)
setInterval(()=>{if(!document.hidden)document.querySelectorAll('#pages .b[data-t=mail]').forEach(load)},6e4);
render();tick();if(!solo)wl();
