'use strict';
/* Motion. Loads after app.js and wraps its functions (swap, zoom, zoomTo, render, spMain), so the dashboard works the same without it.
   Rules: moves say where something came from or went; 120-420 ms; only transform, opacity and clip-path; nothing when the device asks for less motion. */
const Motion=(()=>{
const OUT='cubic-bezier(.22,1,.36,1)',POP='cubic-bezier(.3,1.5,.5,1)',off=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||document.hidden||!Element.prototype.animate||document.body.classList.contains('amb');
const an=(e,f,ms,o)=>e&&e.animate(f,{duration:ms,easing:OUT,fill:'backwards',...o}),up=(y,o=0)=>[{opacity:o,transform:`translateY(${y}px)`},{opacity:1,transform:'none'}];
const box=e=>e&&e.isConnected&&e.getBoundingClientRect(),all=(q,r=document)=>[...r.querySelectorAll(q)];
addEventListener('touchstart',()=>{},{passive:true}); // lets iOS show :active press states

// --- content changes: only what changed moves ---
const NUM='.big,.mid,.q b,.st b,.ti,.by',arcs=e=>all('.val',e).map(a=>a.getAttribute('stroke-dasharray'));
function digits(c,old){const s=c&&c.firstChild,n=s&&s.textContent;if(!s||!old||old.length!=n.length||old==n)return; // the clock: old digit rolls up and out, new one follows
 let i=0;const w=document.createTreeWalker(s,4),t=[];while(w.nextNode())t.push(w.currentNode);
 t.forEach(x=>{const f=document.createDocumentFragment();[...x.data].forEach(ch=>{const o=old[i++];if(o==ch)return f.append(ch);const d=document.createElement('i'),a=document.createElement('i'),g=document.createElement('i');d.className='dg';a.textContent=ch;g.textContent=o;g.className='gh';d.append(a,g);f.append(d);
  an(a,[{opacity:0,transform:'translateY(55%)'},{opacity:1,transform:'none'}],520);const q=an(g,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-55%)'}],380,{fill:'both'});q.onfinish=q.oncancel=()=>g.remove()});x.replaceWith(f)})}
swap=(el,h)=>{const first=!el._h,clk=el.querySelector('.clk span'),oc=clk&&all('.gh',clk).forEach(g=>g.remove())||clk&&clk.textContent,on=first?[]:all(NUM,el).map(e=>e.textContent),oa=arcs(el),oi=(el.querySelector('.cov img')||{}).src;
 el._h=h;el.innerHTML=h;if(off()||document.body.classList.contains('edit'))return;
 if(first){[...el.children].forEach((c,i)=>an(c,up(14),420,{delay:i*45}));if(el.querySelector('.scene'))return}
 else{digits(el.querySelector('.clk'),oc);const nn=all(NUM,el);if(nn.length==on.length)nn.forEach((e,i)=>e.textContent!=on[i]&&an(e,up(e.offsetHeight*.35),360));
  const im=el.querySelector('.cov img');if(im&&im.src!=oi)an(im,[{opacity:0,transform:'scale(1.12)'},{opacity:1,transform:'none'}],480)}
 all('.val',el).forEach((a,i)=>{const n=a.getAttribute('stroke-dasharray'),o=first||!oa[i]?'0 '+n.split(' ')[1]:oa[i];if(o==n)return;a.setAttribute('stroke-dasharray',o);a.getBoundingClientRect();a.setAttribute('stroke-dasharray',n)});
 if(first)all('.ml,.ev,.r',el).slice(0,14).forEach((e,i)=>an(e,up(10),340,{delay:60+i*24}))};

// --- a tile grows into the full screen, and shrinks back to where it came from ---
const Z=$('#zoom'),zoomTo0=zoomTo,zoom0=zoom;let from=null,closing=null;
const clip=(o,z)=>`inset(${Math.max(0,o.top-z.top)}px ${Math.max(0,z.right-o.right)}px ${Math.max(0,z.bottom-o.bottom)}px ${Math.max(0,o.left-z.left)}px round 10px)`;
const FULL='inset(0px 0px 0px 0px round 0px)',shrink=(o,t)=>`translate(${o.left-t.left}px,${o.top-t.top}px) scale(${Math.max(.2,Math.min(1,o.width/t.width))})`;
zoomTo=(ty,src={})=>{if(closing){closing.onfinish=null;closing.cancel();closing=null}
 const at=src.at||(src.closest&&src.closest('.tile'))||$('#dock .hit')||null,o=box(at),inside=at&&Z.contains(at);zoomTo0(ty,src);Z.classList.remove('bye');if(!inside)from=at;
 if(off()||!o||document.body.classList.contains('sw'))return;const z=box(Z),t=Z.querySelector('.tile'),b=box(t);
 an(Z,[{clipPath:clip(o,z)},{clipPath:FULL}],400);an(Z.lastElementChild,up(8),260,{delay:180});an($('#pages'),[{opacity:1,transform:'none'},{opacity:.25,transform:'scale(.965)'}],400);
 if(o.width>b.width*.12&&ty!='msg'){t.style.transformOrigin='0 0';const a=an(t,[{transform:shrink(o,b)},{transform:'none'}],400);a.onfinish=()=>Z.querySelectorAll('.b').forEach(fit)}else an(t,up(24),380)};
zoom=tl=>{if(tl)return zoom0(tl);if(Z.hidden||closing)return;const o=box(from)||null;if(off()||document.body.classList.contains('idle')||!o||!o.width)return zoom0();
 const z=box(Z),t=Z.querySelector('.tile'),b=box(t);Z.classList.add('bye');an($('#pages'),[{opacity:.25,transform:'scale(.965)'},{opacity:1,transform:'none'}],260);t.style.transformOrigin='0 0';
 if(o.width>b.width*.12)an(t,[{transform:'none'},{transform:shrink(o,b)}],250,{fill:'both'});
 closing=an(Z,[{clipPath:FULL,opacity:1},{clipPath:clip(o,z),opacity:1,offset:.8},{clipPath:clip(o,z),opacity:0}],250,{fill:'both'});closing.onfinish=()=>{const c=closing;closing=null;Z.classList.remove('bye');zoom0();c.cancel()}};

// --- layout changes: tiles glide to their new place and size ---
const glide=(e,o)=>{const n=box(e);if(!o||!n||!n.width)return;const x=o.left-n.left,y=o.top-n.top;if(Math.abs(x)+Math.abs(y)>1)an(e,[{transform:`translate(${x}px,${y}px)`},{transform:'none'}],420)};
const render0=render,mark=()=>all('#pages .tile:not(.dyn)').forEach(e=>e._o=(C.pages[e.dataset.p]||[])[e.dataset.i]);
render=()=>{const m=new Map();if(!off())all('#pages .tile:not(.dyn)').forEach(e=>e._o&&m.set(e._o,{r:box(e),b:e.querySelector('.b')}));render0();mark();if(!m.size)return;
 all('#pages .tile:not(.dyn)').forEach(e=>{const o=m.get(e._o);if(!o)return an(e,[{opacity:0,transform:'scale(.85)'},{opacity:1,transform:'none'}],320,{easing:POP});
  const b=e.querySelector('.b');if(b&&o.b&&o.b._h&&!o.b.querySelector('canvas')&&!b._h){b._h=o.b._h;b.innerHTML=o.b._h;fit(b)}glide(e,o.r)})};mark();
const spMain0=spMain;spMain=()=>{const s=$('#pages section');if(!s)return;const had=!!s.querySelector('.dyn'),t=off()?[]:all('.tile',s).map(e=>[e,box(e)]),c=s.querySelector('.clk span'),w=c&&c.offsetWidth;spMain0();const d=s.querySelector('.dyn');if(!!d==had||!t.length)return;
 t.forEach(([e,o])=>e.isConnected&&glide(e,o));const n=s.querySelector('.clk span');if(n&&w&&n.offsetWidth!=w){n.style.transformOrigin='0 50%';an(n,[{transform:`scale(${w/n.offsetWidth})`},{transform:'none'}],460)}
 if(d)an(d,[{opacity:0,transform:'translateX(60px)'},{opacity:1,transform:'none'}],460)};

// --- swiping: tiles trail the finger a little, each at its own depth ---
const P=$('#pages');let raf=0;const depth=()=>{raf=0;const w=P.clientWidth,ed=document.body.classList.contains('edit')||off();all('section',P).forEach((s,k)=>{const d=k-P.scrollLeft/w,near=Math.abs(d)<1&&Math.abs(d)>.002&&!ed;if(!near&&!s._d)return;s._d=near;
 [...s.children].forEach((e,i)=>{e.style.transform=near?`translateX(${(d*(26+(i%5)*26)).toFixed(1)}px)`:'';e.style.opacity=near?(1-Math.abs(d)*.55).toFixed(2):''})})};
P.addEventListener('scroll',()=>raf=raf||requestAnimationFrame(depth),{passive:true});
const enter=i=>{if(off())return;depth();all('section',P)[i]&&[...all('section',P)[i].children].forEach((e,k)=>an(e,up(22),520,{delay:650+k*70}))};
return{enter}})();
