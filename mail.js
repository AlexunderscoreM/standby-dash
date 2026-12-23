'use strict';
/* Slide an email left to remove it from the list and mark it as read in Gmail (it stays in the inbox). Undo for 6 seconds.
   If Google can't be told right now (needs a new sign-in with the "gmail.modify" permission, or offline), the email still leaves the list;
   its ID waits in localStorage.mg and is sent later. Loads after app.js. */
{let P0=[];try{P0=JSON.parse(localStorage.mg)||[]}catch{}const pend=new Set(P0),gone=new Set(P0),jobs={},T=$('#mt');let d=null,hold=0,tt=0;
const B='https://gmail.googleapis.com/gmail/v1/users/me/messages/';
// one change at a time per email, so a quick Undo can't overtake the swipe
const label=(id,o)=>jobs[id]=(jobs[id]||Promise.resolve()).catch(()=>{}).then(()=>{if(!tok||tok.e<Date.now())throw Error('signin');return J(B+encodeURIComponent(id)+'/modify',{method:'POST',headers:{Authorization:'Bearer '+tok.t,'Content-Type':'application/json'},body:JSON.stringify(o)})});
const again=()=>document.querySelectorAll('.b[data-t=mail]').forEach(load);
const say=(t,...bs)=>{T.innerHTML='<span></span>'+bs.map(()=>'<button></button>').join('');T.firstChild.textContent=t;bs.forEach(([b,f],i)=>{const e=T.children[i+1];e.textContent=b;e.onclick=()=>{T.hidden=true;f()}});T.hidden=false;clearTimeout(tt);tt=setTimeout(()=>T.hidden=true,6e3)};
const keep=()=>localStorage.mg=JSON.stringify([...pend].slice(-300)),denied=e=>/^(401|403|signin)$/.test(e.message);let no=0;
const send=id=>label(id,{removeLabelIds:['UNREAD']}).then(()=>{pend.delete(id);keep();setTimeout(()=>gone.delete(id),6e4)});
const undo=id=>['Undo',()=>{const told=!pend.has(id);pend.delete(id);keep();(told?label(id,{addLabelIds:['UNREAD']}):(jobs[id]||Promise.resolve()).catch(()=>{}).then(()=>gone.has(id)&&!no&&label(id,{addLabelIds:['UNREAD']}))).catch(()=>{}).then(()=>{gone.delete(id);again()})}];
const read=id=>{localStorage.ms=1;gone.add(id);pend.add(id);keep();say('Removed and marked as read',undo(id));send(id).then(()=>no=0,e=>{if(!pend.has(id))return;no=denied(e);no?say('Removed here. Sign in to also mark it read in Gmail.',undo(id),['Sign in',signIn]):say('Removed. Gmail gets updated when it can be reached.',undo(id))})};
// what Gmail hasn't been told yet: right after a sign-in, then every minute
const flush=async()=>{if(no||document.hidden||!C.set.gid)return;for(const id of[...pend])try{if(pend.has(id))await send(id)}catch(e){if(e.message=='404'){pend.delete(id);keep();continue}no=denied(e);return}};
setTimeout(flush,3e3);setInterval(flush,6e4);
// Gmail's list can lag a moment behind, so swiped emails stay out of it
window.Mail={gone,busy:()=>!!d||hold>Date.now()};
const end=(e,cancel)=>{if(!d||e.pointerId!=d.id)return;const{el,x,far,v,page}=d,w=el.offsetWidth,moved=d.m;d=null;el.classList.remove('sw');if(!moved)return;document.addEventListener('click',stop,true);setTimeout(()=>document.removeEventListener('click',stop,true),50);
 if(page){const p=$('#pages');if(!cancel&&far>60&&$('#zoom').hidden)p.scrollTo({left:(idx()-1)*p.clientWidth,behavior:'smooth'});return}
 const go=!cancel&&(-far>w*.35||(-far>30&&v<-.5));if(!go){el.style.transform='';el.style.setProperty('--p',0);return}
 hold=Date.now()+420;const id=el.dataset.m;el.style.transform='translateX(-105%)';el.style.height=el.offsetHeight+'px';el.offsetHeight;el.classList.add('out');read(id);setTimeout(()=>{const b=el.closest('.b');if(b)b._h='';el.remove();hold=0;again()},400)};
const stop=e=>{e.stopPropagation();e.preventDefault()};
document.addEventListener('pointerdown',e=>{const el=e.target.closest&&e.target.closest('[data-m]');if(!el||d||e.button||document.body.classList.contains('edit'))return;d={el,id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,lx:e.clientX,v:0,far:0,m:0}});
document.addEventListener('pointermove',e=>{if(!d||e.pointerId!=d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.m){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){d=null;return}if(Math.abs(dx)<10)return;d.m=1;d.page=dx>0;try{d.el.setPointerCapture(e.pointerId)}catch{}if(!d.page)d.el.classList.add('sw')}
 const dt=Math.max(1,e.timeStamp-d.t);d.v+=((e.clientX-d.lx)/dt-d.v)*Math.min(1,dt/40);d.lx=e.clientX;d.t=e.timeStamp;d.far=dx;if(!d.page){const x=Math.min(0,dx);d.el.style.transform=`translateX(${x}px)`;d.el.style.setProperty('--p',Math.min(1,-x/(d.el.offsetWidth*.35)))}});
document.addEventListener('pointerup',e=>end(e));document.addEventListener('pointercancel',e=>end(e,1))}
