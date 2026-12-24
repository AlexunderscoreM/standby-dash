'use strict';
/* Full-screen Spotify: lyrics that follow the song, and an About page. Loads after beat.js and adds a panel next to the player (L.music).
   Everything shown comes from Beat.info() (song.js); without it the player looks as it does in app.js. The panel is separate from the player's
   own HTML, so pausing or skipping never resets the lyrics. */
const Lyr=(()=>{
let tab='ly',key='',el,list,ln=[],T=[],cur=-1,at=-2,set=0,hold=0,ht=0,raf=0; // cur: line being sung, at: line last centred, hold: when to follow again after a scroll by hand
const pos=()=>{const a=spPos(),b=Beat.pos();return Math.abs(a-b)>1500?a:b}; // Beat takes a moment to notice a seek or a new song
const kind=i=>i&&i.lines&&i.lines.some(l=>l[1])?'timed':i&&i.plain?'plain':i&&i.sung&&!i.sung.length?'none, instrumental':i&&i.lines===undefined?(i.busy?'wait':'fail'):'none';
const SAY={wait:'Looking for the lyrics…','none, instrumental':'This song is instrumental.',none:'No lyrics found for this song.',fail:'Couldn’t load the lyrics.'},CR='<small class=cr>Lyrics from LRCLIB</small>';
const lyrics=(i,k)=>k=='timed'?i.lines.map((l,n)=>`<button data-n=${n}>${esc(l[1]||'♪')}</button>`).join('')+CR:k=='plain'?`<div class=pl>${esc(i.plain)}</div>`+CR:`<p>${SAY[k]}</p>`;
const day=i=>{const d=new Date(i.date||'');return String(i.date).length>9&&+d?d.toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}):i.year};
function about(i){i=i||{};const s=Beat.song()||{},b=i.about||{},ar=esc(now.ar);let site='';try{site=new URL(b.url).hostname.replace(/^(www|en)\./,'')}catch{}
 return'<dl>'+[['Album',i.album||now.alb],['Released',day(i)],['Track',i.track],['Genre',i.genre],['Tempo',s.b?Math.round(s.b)+' BPM':''],['Key',s.k],['Length',now.len?ms(now.len):''],['Playing on',now.dev],['Explicit',i.explicit?'Yes':'']].map(([l,v])=>v?`<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`:'').join('')+'</dl>'
  +(b.text?`<h4>${ar}</h4><p class=bio>${esc(b.text)}</p>${site?link(b.url,'Read more on '+esc(site)):''}`:'')
  +(i.more&&i.more.length?`<h4>More by ${ar}</h4><dl>${i.more.map(m=>`<div><dd>${esc(m.name)}<small>${esc([m.album,m.year].filter(Boolean).join(', '))}</small></dd></div>`).join('')}</dl>`:'')+(i.busy?'<p>Looking for more…</p>':'')}
function to(y,jump){cancelAnimationFrame(raf);y=Math.max(0,Math.min(y,list.scrollHeight-list.clientHeight));const y0=list.scrollTop,t0=performance.now(),put=v=>{list.scrollTop=v;set=list.scrollTop};
 if(jump||matchMedia('(prefers-reduced-motion:reduce)').matches)return put(y);
 (function step(t){const f=Math.max(0,Math.min(1,(t-t0)/480));put(y0+(y-y0)*(1-Math.pow(1-f,3)));if(f<1)raf=requestAnimationFrame(step)})(t0)}
const byHand=()=>{cancelAnimationFrame(raf);at=-2;hold=Date.now()+4e3};
function follow(jump){const p=pos()+150;let n=T.length-1;while(n>=0&&T[n][0]>p)n--;
 if(n!=cur){if(ln[cur])ln[cur].classList.remove('on');if(ln[n])ln[n].classList.add('on');cur=n}
 if(ht!=list.clientHeight){ht=list.clientHeight;at=-2;jump=1} // turned, or the player above changed size
 if(n!=at&&Date.now()>hold){at=n;to(n<0?0:ln[n].offsetTop-(ht-ln[n].offsetHeight)/2,jump)}}
function tick(){const t=$('#zoom .T-music');if(!t||document.hidden)return;let i,on=sp&&C.set.sid&&now&&now.ar&&now.len;try{if(on)i=Beat.info()}catch{on=0}
 t.classList.toggle('lyr',!!on);if(!on){if(el)el.remove();el=null;return}
 if(!el||!t.contains(el)){el=document.createElement('div');el.className='ly';el.innerHTML='<div class=seg><button data-v=ly>Lyrics</button><button data-v=ab>About</button></div><div class=lyb></div>';t.querySelector('.f').append(el);list=el.lastChild;key='';
  ['touchmove','wheel'].forEach(n=>list.addEventListener(n,byHand,{passive:true}));list.addEventListener('scroll',()=>{if(Math.abs(list.scrollTop-set)>3)byHand()})}
 const k=kind(i),h=tab=='ab'?about(i):'',id=tab+now.id,nk=id+(h||k);let fresh=nk!=key;
 if(fresh){const same=key.indexOf(id)==0;key=nk;cancelAnimationFrame(raf);el.querySelectorAll('.seg button').forEach(b=>b.classList.toggle('on',b.dataset.v==tab));list.className=h?'lyb ab':'lyb';list.innerHTML=h||lyrics(i,k);if(!same)list.scrollTop=set=0;
  T=!h&&k=='timed'?i.lines:[];ln=T.length?[...list.querySelectorAll('button')]:[];cur=-1;at=-2;hold=0}
 if(T.length)follow(fresh)}
const m=L.music;L.music=async b=>{const h=await m(b);if(b.closest('#zoom'))tick();return h};
if(!solo)setInterval(tick,150);
return{tick,tap:x=>{const v=x.closest('[data-v]'),b=x.closest('[data-n]');if(v){tab=v.dataset.v;tick()}else if(b&&T[b.dataset.n]){hold=0;at=-2;spSeek(Math.round(T[b.dataset.n][0]));follow()}}}})();
