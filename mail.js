'use strict';
/* Swipe an email left to mark it as read: it leaves the list here and shows as read in Gmail (it stays in the inbox). Undo for 6 seconds.
   Needs Google's "gmail.modify" permission; someone signed in before it was added gets asked to sign in once more. Loads after app.js. */
{const gone=new Set(),jobs={},T=$('#mt');let d=null,hold=0,tt=0;
const B='https://gmail.googleapis.com/gmail/v1/users/me/messages/';
// one change at a time per email, so a quick Undo can't overtake the swipe
const label=(id,o)=>jobs[id]=(jobs[id]||Promise.resolve()).catch(()=>{}).then(()=>{if(!tok||tok.e<Date.now())throw Error('signin');return J(B+encodeURIComponent(id)+'/modify',{method:'POST',headers:{Authorization:'Bearer '+tok.t,'Content-Type':'application/json'},body:JSON.stringify(o)})});
const again=()=>document.querySelectorAll('.b[data-t=mail]').forEach(load);
const say=(t,b,f)=>{T.innerHTML='<span></span><button></button>';T.firstChild.textContent=t;T.lastChild.textContent=b;T.lastChild.onclick=()=>{T.hidden=true;f()};T.hidden=false;clearTimeout(tt);tt=setTimeout(()=>T.hidden=true,6e3)};
const failed=e=>/^(401|403|signin)$/.test(e.message)?say('Google needs one more sign-in to mark mail as read','Sign in',signIn):say('Couldn’t reach Gmail, nothing changed','OK',()=>{});
const read=id=>{gone.add(id);label(id,{removeLabelIds:['UNREAD']}).then(()=>setTimeout(()=>gone.delete(id),6e4),e=>{gone.delete(id);failed(e);again()});
 say('Marked as read','Undo',()=>label(id,{addLabelIds:['UNREAD']}).then(()=>{gone.delete(id);again()},e=>{failed(e)}))};
// Gmail's list can lag a moment behind, so swiped emails stay out of it
window.Mail={gone,busy:()=>!!d||hold>Date.now()};
const end=(e,cancel)=>{if(!d||e.pointerId!=d.id)return;const{el,x,far,v,page}=d,w=el.offsetWidth,moved=d.m;d=null;el.classList.remove('sw');if(!moved)return;document.addEventListener('click',stop,true);setTimeout(()=>document.removeEventListener('click',stop,true),50);
 if(page){const p=$('#pages');if(!cancel&&far>60&&$('#zoom').hidden)p.scrollTo({left:(idx()-1)*p.clientWidth,behavior:'smooth'});return}
 const go=!cancel&&(-far>w*.35||(-far>30&&v<-.5));if(!go){el.style.transform='';el.style.setProperty('--p',0);return}
 hold=Date.now()+420;const id=el.dataset.m;el.style.transform='translateX(-105%)';el.style.height=el.offsetHeight+'px';el.offsetHeight;el.classList.add('out');read(id);setTimeout(()=>{const b=el.closest('.b');if(b)b._h='';el.remove();hold=0;again()},400)};
const stop=e=>{e.stopPropagation();e.preventDefault()};
document.addEventListener('pointerdown',e=>{const el=e.target.closest&&e.target.closest('.ml');if(!el||d||e.button||document.body.classList.contains('edit'))return;d={el,id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,lx:e.clientX,v:0,far:0,m:0}});
document.addEventListener('pointermove',e=>{if(!d||e.pointerId!=d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.m){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){d=null;return}if(Math.abs(dx)<10)return;d.m=1;d.page=dx>0;try{d.el.setPointerCapture(e.pointerId)}catch{}if(!d.page)d.el.classList.add('sw')}
 const dt=Math.max(1,e.timeStamp-d.t);d.v+=((e.clientX-d.lx)/dt-d.v)*Math.min(1,dt/40);d.lx=e.clientX;d.t=e.timeStamp;d.far=dx;if(!d.page){const x=Math.min(0,dx);d.el.style.transform=`translateX(${x}px)`;d.el.style.setProperty('--p',Math.min(1,-x/(d.el.offsetWidth*.35)))}});
document.addEventListener('pointerup',e=>end(e));document.addEventListener('pointercancel',e=>end(e,1))}
