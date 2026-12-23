'use strict';
/* Outlines that fade in around buttons, tabs and tiles as a cursor (trackpad or mouse) comes close, brightest on the side nearest to it.
   Drawn in one layer on top, so nothing moves and tiles can't clip them. Touch never shows them. */
{const REACH=130,REST=4e3,layer=document.createElement('div'),pool=new Map();layer.id='near';document.body.append(layer);let x=0,y=0,raf=0,rest,re,mouse=0;
const clear=()=>{pool.forEach(o=>o.style.opacity=0)};
function draw(){raf=0;const root=$('dialog[open]')||document.body;if(layer.parentNode!=root)root.append(layer);const seen=new Set();
 if(!document.body.classList.contains('amb'))for(const e of root.querySelectorAll('button,.tile,#beat canvas')){const r=e.getBoundingClientRect();if(!r.width||r.right<0||r.left>innerWidth)continue;
  const nx=Math.max(r.left,Math.min(x,r.right)),ny=Math.max(r.top,Math.min(y,r.bottom)),d=Math.hypot(x-nx,y-ny);if(d>=REACH)continue;
  // skip anything covered by a panel or the full-screen view
  const hit=document.elementFromPoint(Math.max(r.left+3,Math.min(nx,r.right-3)),Math.max(r.top+3,Math.min(ny,r.bottom-3)));if(!hit||!e.contains(hit))continue;
  const tile=e.classList.contains('tile'),p=tile?5:e.closest('.tile')||!/^rgba?\(0, 0, 0(, 0)?\)$|transparent/.test(getComputedStyle(e).backgroundColor)?2:4;let o=pool.get(e);if(!o){o=document.createElement('i');layer.append(o);pool.set(e,o);o.style.opacity=0;o.getBoundingClientRect()}
  const L=r.left-p,T=r.top-p,m=`radial-gradient(circle ${tile?260:190}px at ${(x-L).toFixed(0)}px ${(y-T).toFixed(0)}px,#000 25%,rgba(0,0,0,.12))`,s=o.style;s.transform=`translate(${L}px,${T}px)`;s.width=r.width+2*p+'px';s.height=r.height+2*p+'px';s.webkitMaskImage=s.maskImage=m;
  s.opacity=(Math.pow(1-d/REACH,1.4)*(tile?.45:1)).toFixed(3);seen.add(e)}
 pool.forEach((o,e)=>{if(seen.has(e))return;o.style.opacity=0;if(!e.isConnected||pool.size>60){o.remove();pool.delete(e)}});
 if(seen.size){clearTimeout(re);re=setTimeout(go,300)}} // the page can change under a still cursor
const go=()=>raf=raf||requestAnimationFrame(draw);
addEventListener('pointermove',e=>{if(e.pointerType!='mouse')return;mouse=1;x=e.clientX;y=e.clientY;go();clearTimeout(rest);rest=setTimeout(()=>{clearTimeout(re);clear()},REST)},{passive:true});
addEventListener('pointerdown',e=>{if(e.pointerType!='mouse'){mouse=0;clearTimeout(re);clear()}},true);addEventListener('click',e=>{if(mouse)setTimeout(()=>mouse&&go(),450)});
document.documentElement.addEventListener('pointerleave',clear)}
