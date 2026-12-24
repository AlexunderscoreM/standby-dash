'use strict';
/* iPad and computer: everything on a page fits on the screen, nothing scrolls. Loads last. A list or goals view that is too long is first laid out in more columns, then made smaller down to MIN;
   what still doesn't fit gets page buttons (.pgr). Phones scroll as usual. It runs again when content, size or an open field changes. */
if(!solo)(()=>{
const big=()=>Math.min(innerWidth,innerHeight)>=600,MIN=.66,Z=$('#zoom'),PG=$('#pages'),over=e=>e.scrollHeight>e.clientHeight+1||e.classList.contains('two')&&e.scrollWidth>e.clientWidth+2;
const R=document.documentElement,typing=()=>{const a=document.activeElement;return a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName)&&!/checkbox|range/.test(a.type)?a:null};
// the page itself: rows share the height, and the type gets smaller when there are many rows
function sect(s){if(!s.clientHeight)return;s.style.setProperty('--u','');s.style.fontSize='';const n=getComputedStyle(s).gridTemplateRows.split(' ').length,u=parseFloat(getComputedStyle(document.body).fontSize),k=s.clientHeight/(n*u*5.6);
 if(k<1){s.style.setProperty('--u',u*Math.max(.5,k)+'px');s.style.fontSize='var(--u)'}}
const SH=[1,.94,.88,.82,.76,.7,MIN];
// a sheet or the settings behind a tile: just smaller
function shrink(e,h){e.style.zoom='';for(const z of SH){e.style.zoom=z==1?'':z;if(e.scrollHeight<=e.clientHeight+1&&e.getBoundingClientRect().height<=h+1)return}}
function shape(e,c,z){e.dataset.cols=c;e.style.zoom=z==1?'':z}
// the goals views: the largest size that fits, with as few columns as possible
function view(e){flat(e);const kb=e.classList.contains('kb');e.classList.remove('kb');const top=e.scrollTop,mx=innerWidth>innerHeight?3:2;let ok=0;
 const f=(c,z)=>{shape(e,c,z);return!over(e)};
 if(f(1,1))ok=1;else{let any=0;for(let c=mx;c;c--)if(f(c,MIN)){any=1;break}
  if(any)out:for(const z of SH)for(let c=1;c<=mx;c++)if(f(c,z)){ok=1;break out}
  if(!ok)shape(e,1,.8)}
 if(kb)e.classList.add('kb');e.scrollTop=top;pager(e,!ok&&!kb,e.dataset.key[0]=='d'||e.dataset.key=='today'?mx:mx-1||1)}
// lists: email, calendar, the sky, one email
function list(e){flat(e);const top=e.scrollTop,wide=e.clientWidth>640;e.classList.remove('two','tight');e.style.fontSize='';e.style.setProperty('--rows','');let ok=!over(e);
 const step=[()=>wide&&e.classList.add('two'),()=>e.classList.add('tight')];if(e.classList.contains('sk-p')&&e.querySelector('button'))step[0]=()=>e.classList.add('two');
 for(const s of step){if(ok)break;s();ok=!over(e)}
 const b=parseFloat(getComputedStyle(e).fontSize),lo=Math.max(e.classList.contains('sk-p')?12.5:14,b*.6);for(let f=b;!ok&&f>lo;){f=Math.max(lo,f-1);e.style.fontSize=f+'px';ok=!over(e)}
 if(!ok)e.classList.remove('two');if(!ok&&!e.classList.contains('sk-p'))e.style.fontSize=Math.max(lo,Math.min(b,17))+'px';e.scrollTop=top;pager(e,!ok,wide&&!e.classList.contains('mb')?2:1)}
// ‹ 2 of 4 › under what is too long: it is laid out like a book, in columns as tall as the screen, so no row is ever cut in half
const flat=e=>{if(e.classList.contains('pgd')){e._x=e.scrollLeft;e.scrollLeft=0}e.classList.remove('pgd');e.style.height=e.style.flex=e.style.columnCount=''};
function pager(e,on,n=1){let p=e.nextElementSibling;if(p&&!p.classList.contains('pgr'))p=null;
 if(!on){e._x=0;if(p)p.remove();return}
 if(!p){p=document.createElement('div');p.className='pgr fc';p.dataset.key='pgr';p.innerHTML='<button data-pg=-1 aria-label="Previous page">‹ Previous</button><span role=status></span><button data-pg=1 aria-label="Next page">Next ›</button>';e.after(p)}
 e.scrollTop=0;const h=e.clientHeight,c=getComputedStyle(e);e.classList.add('pgd');e.style.flex='none';e.style.height=(c.boxSizing=='border-box'?h:h-parseFloat(c.paddingTop)-parseFloat(c.paddingBottom))+'px';e.style.columnCount=n;e.scrollLeft=Math.round((e._x||0)/step(e))*step(e);say(e)}
addEventListener('click',v=>{const b=v.target.closest&&v.target.closest('[data-pg]');if(!b)return;v.stopPropagation();const e=b.parentNode.previousElementSibling;e.scrollLeft=Math.round(e.scrollLeft/step(e)+ +b.dataset.pg)*step(e);say(e)},true);
const step=e=>{const c=getComputedStyle(e);return e.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)+parseFloat(c.columnGap)};
const say=e=>{const p=e.nextElementSibling,s=step(e),n=Math.max(1,Math.ceil((e.scrollWidth-e.clientWidth)/s-.05)+1),i=Math.min(n,Math.round(e.scrollLeft/s)+1);p.children[1].textContent=`${i} of ${n}`;p.children[0].disabled=i<2;p.children[2].disabled=i>=n};

const sig=new WeakMap();let raf=0;
function fit(){raf=0;const on=big();document.body.classList.toggle('fits',on);const st=innerWidth+'x'+innerHeight+on;
 PG.querySelectorAll('section').forEach(s=>{const k=st+s.children.length+[...s.children].map(t=>t.className.match(/tile (\w+)/)[1]).join('')+s.clientHeight+s.className;if(sig.get(s)!=k){sig.set(s,k);if(on)sect(s);else s.removeAttribute('style');s.querySelectorAll('.bk').forEach(b=>{b.style.zoom='';if(!on)return;const h=b.parentNode.clientHeight;for(const z of SH){b.style.zoom=z==1?'':z;if(b.offsetHeight*z<=h+1)break}})}});
 document.querySelectorAll('dialog[open]').forEach(d=>{const k=st+d.innerHTML.length;if(sig.get(d)!=k){sig.set(d,k);on?shrink(d,innerHeight*.9):d.style.zoom=''}});
 document.querySelectorAll('.g-v,.ag,.sk-p,.mb,.grl').forEach(e=>{if(e.classList.contains('grl')&&!e.closest('#gro')||!e.clientHeight&&!e.scrollHeight)return;const g=e.classList.contains('g-v'),k=st+e.innerHTML.length+'/'+e.textContent.length+'/'+(e.parentNode.clientHeight+'x'+e.clientWidth*(g?0:1))+(g?e.dataset.key+e.classList.contains('kb'):'');
  if(sig.get(e)==k&&(!e.classList.contains('pgd')||e.nextElementSibling&&e.nextElementSibling.classList.contains('pgr')))return;
  if(g&&typing()&&e.contains(typing())&&sig.has(e)&&!e.classList.contains('kb')&&matchMedia('(pointer:coarse)').matches)return; // the size stays put while someone types
  if(on)g?view(e):list(e);else{flat(e);e.removeAttribute('style');e.classList.remove('two','tight');delete e.dataset.cols;pager(e,0)}
  sig.set(e,st+e.innerHTML.length+'/'+e.textContent.length+'/'+(e.parentNode.clientHeight+'x'+e.clientWidth*(g?0:1))+(g?e.dataset.key+e.classList.contains('kb'):''))})}
const soon=()=>{if(!raf)raf=requestAnimationFrame(fit)};
new MutationObserver(soon).observe(PG,{childList:true,subtree:true});new MutationObserver(soon).observe(Z,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});document.querySelectorAll('dialog').forEach(d=>new MutationObserver(()=>{sig.delete(d);soon()}).observe(d,{attributes:true,attributeFilter:['open']}));
addEventListener('resize',soon);addEventListener('orientationchange',()=>setTimeout(soon,400));document.addEventListener('focusout',()=>setTimeout(soon,200));document.fonts&&document.fonts.ready.then(soon);
document.addEventListener('visibilitychange',soon);setInterval(()=>{if(!document.hidden)soon()},2e3);soon()})();
