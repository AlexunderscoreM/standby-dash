'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DEF={set:{city:'New York',ntfy:'',gid:'',nightFrom:22,nightTo:6},
 pages:[[{t:'clock',s:'l'},{t:'weather',s:'m'},{t:'cal',s:'m'}],[{t:'mail',s:'m'},{t:'feed',s:'l'}]],
 dock:[{i:'💡',l:'Lights',k:'shortcut',v:'Lights'},{i:'🎵',l:'Music',k:'url',v:'music://'},{i:'🏠',l:'Hook',k:'hook',v:'https://example.com/hook'}]};
let C;try{C=JSON.parse(localStorage.c)}catch{}C=C||structuredClone(DEF);
const save=()=>localStorage.c=JSON.stringify(C);
const J=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)throw Error(r.status);return r.json()};

// Google: token lasts ~1h, so shortcut: re-tap a tile to sign in hourly (no refresh tokens without a server)
let tok;try{tok=JSON.parse(localStorage.g)}catch{}
const G=u=>{if(!C.set.gid)throw Error('gid');if(!tok||tok.e<Date.now())throw Error('signin');return J(u,{headers:{Authorization:'Bearer '+tok.t}})};
const signIn=()=>new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:C.set.gid,
 scope:'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly',
 callback:r=>{if(r.error)return no(Error(r.error));tok={t:r.access_token,e:Date.now()+r.expires_in*1e3-6e4};localStorage.g=JSON.stringify(tok);ok()},
 error_callback:no}).requestAccessToken());

const wx=c=>c==0?'☀️':c<4?'⛅':c<50?'🌫':c<70?'🌧':c<80?'❄️':c<95?'🌧':'⛈';
const L={
 clock:()=>{const d=new Date();return `<div class=clk>${d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</div><div>${d.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'})}</div>`},
 weather:async()=>{const s=C.set;
  if(s.geo?.q!==s.city){const r=(await J('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(s.city))).results?.[0];if(!r)throw Error('city not found');s.geo={q:s.city,lat:r.latitude,lon:r.longitude};save()}
  const w=await J(`https://api.open-meteo.com/v1/forecast?latitude=${s.geo.lat}&longitude=${s.geo.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=auto`);
  return `<h3>${esc(s.city)}</h3><span class=big>${wx(w.current.weather_code)} ${Math.round(w.current.temperature_2m)}°F</span><p>H ${Math.round(w.daily.temperature_2m_max[0])}° · L ${Math.round(w.daily.temperature_2m_min[0])}°</p>`},
 cal:async()=>{const d=await G('https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=5&timeMin='+encodeURIComponent(new Date().toISOString()));
  return '<h3>Calendar</h3>'+(d.items.map(e=>{const t=e.start.dateTime?new Date(e.start.dateTime):new Date(e.start.date+'T00:00');
   return `<p><small>${t.toLocaleString([],e.start.dateTime?{weekday:'short',hour:'numeric',minute:'2-digit'}:{weekday:'short'})}</small>${esc(e.summary||'(no title)')}</p>`}).join('')||'<p>Nothing upcoming</p>')},
 mail:async()=>{const B='https://gmail.googleapis.com/gmail/v1/users/me/';
  const [lb,ls]=await Promise.all([G(B+'labels/INBOX'),G(B+'messages?labelIds=INBOX&labelIds=UNREAD&maxResults=4')]);
  const ms=await Promise.all((ls.messages||[]).map(m=>G(`${B}messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`)));
  const h=(m,n)=>m.payload.headers.find(x=>x.name==n)?.value||'';
  return `<h3>Mail · ${lb.messagesUnread} unread</h3>`+ms.map(m=>`<p><small>${esc(h(m,'From').replace(/<.*/,''))}</small>${esc(h(m,'Subject'))}</p>`).join('')},
 feed:async()=>{if(!C.set.ntfy)throw Error('ntfy');
  const t=await(await fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy)+'/json?poll=1&since=24h')).text();
  const ev=t.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message').slice(-6).reverse();
  return '<h3>Feed</h3>'+(ev.map(e=>`<p><small>${new Date(e.time*1e3).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</small>${esc((e.title?e.title+': ':'')+e.message)}</p>`).join('')||'<p>Nothing new</p>')}
};
const ERR={signin:'<p class=si>Tap to sign in to Google</p>',401:'<p class=si>Tap to sign in to Google</p>',gid:'<p>Set Google client ID in ⚙ Config</p>',ntfy:'<p>Set ntfy topic in ⚙ Config</p>'};
async function load(el){try{el.innerHTML=await L[el.dataset.t]()}catch(e){el.innerHTML=ERR[e.message]||'<p>⚠ '+esc(e.message)+'</p>'}}
const refresh=()=>document.querySelectorAll('.b').forEach(load);

const idx=()=>Math.round($('#pages').scrollLeft/$('#pages').clientWidth)||0;
const dots=()=>document.querySelectorAll('#dots b').forEach((d,i)=>d.classList.toggle('on',i==idx()));
function render(){
 $('#pages').innerHTML=C.pages.map((p,pi)=>`<section>${p.map((t,i)=>`<div class="tile ${t.s}" data-p=${pi} data-i=${i}><i class=rm>✕</i><i class=sz>⤢</i><div class=b data-t=${t.t}></div></div>`).join('')}</section>`).join('');
 $('#dots').innerHTML=C.pages.map(()=>'<b></b>').join('');
 $('#dock').innerHTML=C.dock.map((b,i)=>`<button data-k=${i}><span>${esc(b.i)}</span><small>${esc(b.l)}</small></button>`).join('');
 dots();refresh()}
$('#pages').onscroll=dots;

const edit=on=>{document.body.classList.toggle('edit',on);$('#bar').hidden=!on};
function fire(b){if(b.k=='hook')fetch(b.v,{method:'POST',mode:'no-cors'}).catch(()=>{});
 else location.href=b.k=='shortcut'?'shortcuts://run-shortcut?name='+encodeURIComponent(b.v):b.v}
function editBtn(i){const b=C.dock[i]||{i:'⭐',l:'',k:'url',v:''};
 const ic=prompt('Icon (emoji). Blank = delete',b.i);if(ic===null)return;
 if(!ic)C.dock.splice(i,1);else{let k=(prompt('Action: url, shortcut or hook',b.k)||b.k).trim();if(!['url','shortcut','hook'].includes(k))k='url';
  C.dock[i]={i:ic,l:prompt('Label',b.l)??b.l,k,v:prompt(k=='shortcut'?'Shortcut name':k=='hook'?'Webhook URL':'URL or app link',b.v)??b.v}}
 save();render()}

$('#app').addEventListener('click',e=>{
 const ed=document.body.classList.contains('edit'),tl=e.target.closest('.tile'),bt=e.target.closest('#dock button');
 if(bt)return ed?editBtn(+bt.dataset.k):fire(C.dock[+bt.dataset.k]);
 if(!tl)return;
 const a=C.pages[tl.dataset.p],i=+tl.dataset.i;
 if(ed){if(e.target.closest('.rm'))a.splice(i,1);else if(e.target.closest('.sz'))a[i].s='sml'['sml'.indexOf(a[i].s)+1]||'s';else return;save();render()}
 else if(tl.querySelector('.si'))signIn().then(refresh,e=>alert('Sign-in failed: '+e.message))});
$('#addT').onclick=()=>{const t=prompt('Tile: '+Object.keys(L).join(', '));if(L[t]){C.pages[idx()].push({t,s:'m'});save();render()}};
$('#addP').onclick=()=>{C.pages.push([]);save();render();$('#pages').scrollTo({left:1e5})};
$('#addB').onclick=()=>editBtn(C.dock.length);
$('#done').onclick=()=>edit(false);
$('#cfg').onclick=()=>{$('#ta').value=JSON.stringify(C,null,1);$('#dlg').showModal()};
$('#dlg').onclose=()=>{if($('#dlg').returnValue!='ok')return;
 try{const n=JSON.parse($('#ta').value);if(!n.set||!Array.isArray(n.pages)||!Array.isArray(n.dock))throw 0;C=n;save();render()}catch{alert('Invalid config')}};

// long-press to enter edit mode; drag a tile onto another on the same page to reorder (shortcut: no cross-page drag, use ⚙ JSON)
let lp,drag,o0;
$('#pages').addEventListener('pointerdown',e=>{const t=e.target.closest('.tile');if(!t||e.target.closest('.rm,.sz'))return;
 if(!document.body.classList.contains('edit')){o0=[e.clientX,e.clientY];lp=setTimeout(()=>edit(true),600);return}
 drag={t,x:e.clientX,y:e.clientY};t.setPointerCapture(e.pointerId);t.classList.add('drag')});
$('#pages').addEventListener('pointermove',e=>{
 if(lp&&Math.hypot(e.clientX-o0[0],e.clientY-o0[1])>10)clearTimeout(lp);
 if(drag)drag.t.style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px)`});
['pointerup','pointercancel'].forEach(n=>$('#pages').addEventListener(n,e=>{clearTimeout(lp);if(!drag)return;
 const {t}=drag;drag=null;t.style.transform='';t.classList.remove('drag');
 t.style.visibility='hidden';const o=document.elementFromPoint(e.clientX,e.clientY)?.closest('.tile');t.style.visibility='';
 if(o&&o!==t&&o.dataset.p==t.dataset.p){const a=C.pages[t.dataset.p],[m]=a.splice(+t.dataset.i,1);a.splice(+o.dataset.i,0,m);save();render()}}));

// night dimming + small random drift each minute against burn-in
const rnd=()=>Math.round(Math.random()*16-8);
function tick(){const h=new Date().getHours(),{nightFrom:a,nightTo:b}=C.set;
 document.body.classList.toggle('night',a>b?h>=a||h<b:h>=a&&h<b);
 $('#app').style.transform=`translate(${rnd()}px,${rnd()}px)`}
const wl=async()=>{try{await navigator.wakeLock?.request('screen')}catch{}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){wl();refresh()}});
setInterval(()=>document.querySelectorAll('.b[data-t=clock]').forEach(el=>el.innerHTML=L.clock()),1e3);
setInterval(tick,6e4);setInterval(refresh,3e5);
render();tick();wl();
