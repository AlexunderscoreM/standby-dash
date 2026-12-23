'use strict';
/* Weather dome: real buildings around a point (OpenStreetMap, no key) under a glass dome, lit by the real sun and filled with the current weather.
   Plain WebGL 1, no library, for older iPads. One canvas and context, moved to whichever tile asks last.
   Dome.mount(el)  Dome.set({lat,lon,radius,code,cloud,rain,wind,windDir,hour})  Dome.sun(date,lat,lon)  Dome.build(osm,lat,lon,R)
   The stars, Moon and planets, and the look-around view from the middle of the dome, come from sky.js. */
const Dome=(()=>{
const RAD=Math.PI/180,sin=Math.sin,cos=Math.cos,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mixn=(a,b,t)=>a+(b-a)*t,mix3=(a,b,t)=>a.map((v,i)=>mixn(v,b[i],t)),step=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const hash=n=>{const x=sin(n*127.1)*43758.5453;return x-Math.floor(x)};
// sun direction: x east, y up, z south
function sun(date,lat,lon){const d=date/864e5-10957.5,g=(357.529+.98560028*d)*RAD,q=280.459+.98564736*d,l=(q+1.915*sin(g)+.02*sin(2*g))*RAD,e=23.439*RAD;
 const ra=Math.atan2(cos(e)*sin(l),cos(l)),dec=Math.asin(sin(e)*sin(l)),H=((18.697374558+24.06570982441908*d)*15+lon)*RAD-ra,p=lat*RAD;
 const alt=Math.asin(sin(p)*sin(dec)+cos(p)*cos(dec)*cos(H)),az=Math.atan2(-sin(H),Math.tan(dec)*cos(p)-sin(p)*cos(H));
 return{alt:alt/RAD,az:(az/RAD+360)%360,dir:[cos(alt)*sin(az),sin(alt),-cos(alt)*cos(az)]}}

/* ---- map data -> triangles ---- */
const area=p=>{let a=0;for(let i=0,n=p.length;i<n;i++){const q=p[(i+1)%n];a+=p[i][0]*q[1]-q[0]*p[i][1]}return a/2};
function ears(p){const n=p.length,V=[...Array(n).keys()],out=[],s=area(p)<0?-1:1;let guard=n*n;
 const cr=(a,b,c)=>s*((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
 while(V.length>3&&guard-->0){let cut=false;for(let i=0;i<V.length;i++){const a=V[(i+V.length-1)%V.length],b=V[i],c=V[(i+1)%V.length];
   if(cr(p[a],p[b],p[c])<=0)continue;if(V.some(k=>k!=a&&k!=b&&k!=c&&cr(p[a],p[b],p[k])>=0&&cr(p[b],p[c],p[k])>=0&&cr(p[c],p[a],p[k])>=0))continue;
   out.push(a,b,c);V.splice(i,1);cut=true;break}
  if(!cut)break}
 if(V.length>=3)for(let i=1;i<V.length-1;i++)out.push(V[0],V[i],V[i+1]);return out}
const EDGE=.93; // the model stays inside this fraction of the dome
// slice an outline at the glass (a 40-sided circle)
function clip(p){for(let i=0;i<40&&p.length;i++){const a=(i+.5)*9*RAD,nx=cos(a),nz=sin(a),d=q=>EDGE*.995-q[0]*nx-q[1]*nz,o=[];
  for(let j=0;j<p.length;j++){const A=p[j],B=p[(j+1)%p.length],da=d(A),db=d(B);if(da>=0)o.push(A);if((da<0)!=(db<0)){const t=da/(da-db);o.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}}p=o}return p}
function build(osm,lat,lon,R){const kx=111320*cos(lat*RAD)/R,kz=111132/R,xy=g=>g.filter(Boolean).map(q=>[(q.lon-lon)*kx,(lat-q.lat)*kz]);
 const open=p=>{const a=p[0],b=p[p.length-1];if(p.length>1&&Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)p.pop();return p};
 const G=[],B=[],put=(A,x,y,z,n,c,k,u,v)=>A.push(x,y,z,n[0],n[1],n[2],c[0],c[1],c[2],k,u,v),UP=[0,1,0];
 const flat=(p,c,y)=>ears(p).forEach(i=>put(G,p[i][0],y,p[i][1],UP,c,0,0,0));
 const W={motorway:14,trunk:13,primary:12,secondary:10,tertiary:9,residential:7,unclassified:7,living_street:6,service:3.5,pedestrian:5,footway:1.6,path:1.4,cycleway:2};
 const raw=[],trees=[];
 for(const e of osm.elements||[]){const t=e.tags||{};
  if(e.type=='node'){if(t.natural=='tree'){const q=xy([e])[0];if(Math.hypot(q[0],q[1])<EDGE)trees.push(q)}continue}
  if(t.building&&t.building!='no'){const rings=e.type=='relation'?joinRings((e.members||[]).filter(m=>m.role!='inner'&&m.geometry).map(m=>m.geometry)):[e.geometry||[]];
   for(const g of rings){let p=open(xy(g));if(p.length<3)continue;const far=p=>Math.max(...p.map(q=>Math.hypot(q[0],q[1])));let r=far(p);if(r>EDGE){p=clip(p);if(p.length<3||Math.abs(area(p))*R*R<12)continue;r=Math.min(EDGE,far(p))}
    const lv=parseFloat(t['building:levels']),m=parseFloat(t.height),ar=Math.abs(area(p))*R*R,id=hash((e.id||1)%99991);
    const h=m>0?m:lv>0?lv*3.3+1:ar<30?3:/garage|shed|roof|carport|hut/.test(t.building)?3:ar<260?6+id*2.5:7+id*5;raw.push({p,r,h,id})}continue}
  const p=xy(e.geometry||[]);if(p.length<2)continue;
  if(t.highway){const w=(W[t.highway]||0)/R/2;if(!w||t.area=='yes')continue;const c=w*R<1.3?[.36,.35,.34]:[.23,.23,.25],y=w*R<1.3?.0018:.0024;
   for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const nx=-(b[1]-a[1])/l*w,nz=(b[0]-a[0])/l*w,ex=(b[0]-a[0])/l*w*.6,ez=(b[1]-a[1])/l*w*.6;
    const q=[[a[0]-ex+nx,a[1]-ez+nz],[a[0]-ex-nx,a[1]-ez-nz],[b[0]+ex-nx,b[1]+ez-nz],[b[0]+ex+nx,b[1]+ez+nz]];[0,1,2,0,2,3].forEach(k=>put(G,q[k][0],y,q[k][1],UP,c,0,0,0))}continue}
  if(p.length>400)continue;open(p);if(p.length<3)continue;
  if(t.natural=='water')flat(p,[.2,.33,.42],.0014);else if(t.leisure||t.landuse||t.natural)flat(p,[.3,.4,.26],.0008)}
 // tall districts are squeezed so towers fit under the glass; low ones are raised a little so they read
 let v=1.35/R;for(const b of raw)v=Math.min(v,Math.max(.4/R,Math.sqrt(.9*.9-b.r*b.r*.8)/b.h));
 const TONE=[[.74,.71,.66],[.66,.64,.62],[.78,.76,.73],[.62,.56,.51],[.7,.62,.55]];
 raw.sort((a,b)=>b.h-a.h);raw.length=Math.min(raw.length,1600);
 for(const b of raw){const p=b.p,h=Math.min(b.h*v,Math.sqrt(Math.max(.01,.92*.92-b.r*b.r))),c=TONE[Math.floor(b.id*5)].map(x=>x*(.92+.12*hash(b.id*77))),s=area(p)<0?-1:1;
  ears(p).forEach(i=>put(B,p[i][0],h,p[i][1],UP,c.map(x=>x*.92),1,0,0));let u=b.id*500;
  for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(!l)continue;const n=[s*(q[1]-a[1])/l,0,-s*(q[0]-a[0])/l],u2=u+l*R,H=b.h;
   put(B,a[0],0,a[1],n,c,2,u,0);put(B,q[0],0,q[1],n,c,2,u2,0);put(B,q[0],h,q[1],n,c,2,u2,H);put(B,a[0],0,a[1],n,c,2,u,0);put(B,q[0],h,q[1],n,c,2,u2,H);put(B,a[0],h,a[1],n,c,2,u,H);u=u2+3}}
 trees.slice(0,500).forEach((q,i)=>{const r=(2.4+hash(i)*1.6)/R,h=(6+hash(i+9)*4)*v,g=[.25+hash(i+3)*.07,.36,.2];for(let k=0;k<6;k++){const a=k*60*RAD,b=a+60*RAD,m=a+30*RAD,n=[cos(m)*.8,.6,sin(m)*.8];
  put(B,q[0]+cos(a)*r,h*.45,q[1]+sin(a)*r,n,g,1,0,0);put(B,q[0]+cos(b)*r,h*.45,q[1]+sin(b)*r,n,g,1,0,0);put(B,q[0],h,q[1],n,g,1,0,0);
  put(B,q[0]+cos(a)*r,h*.45,q[1]+sin(a)*r,n,g,1,0,0);put(B,q[0]+cos(b)*r,h*.45,q[1]+sin(b)*r,n,g,1,0,0);put(B,q[0],h*.1,q[1],n,g,1,0,0)}});
 return{ground:new Float32Array(G),solid:new Float32Array(B),count:raw.length}}
// multi-part outlines come as separate lines: chain them end to end
function joinRings(L){L=L.map(l=>l.filter(Boolean)).filter(l=>l.length>1);const same=(a,b)=>Math.abs(a.lat-b.lat)<1e-7&&Math.abs(a.lon-b.lon)<1e-7,out=[];
 while(L.length){let c=L.shift().slice(),go=true;while(go&&!same(c[0],c[c.length-1])){go=false;for(let i=0;i<L.length;i++){const e=c[c.length-1],l=L[i];
   if(same(l[0],e)||same(l[l.length-1],e)){c=c.concat((same(l[0],e)?l:l.slice().reverse()).slice(1));L.splice(i,1);go=true;break}}}out.push(c)}return out}

/* ---- shaders ---- */
const HEAD='precision highp float;uniform float red;vec4 fin(vec3 c,float a){c=mix(c,vec3(.95,.2,.13)*dot(c,vec3(.3,.55,.15))*1.25,red);return vec4(c*a,a);}\n';
const PROG={
 solid:[`attribute vec3 p,n,c;attribute vec3 k;uniform mat4 M;uniform vec3 sh;uniform float flat_;varying vec3 P,N,C,K;void main(){P=p;N=n;C=c;K=k;vec3 q=p;if(flat_>.5){q=vec3(p.x+sh.x*p.y,.003,p.z+sh.z*p.y);P=q;}gl_Position=M*vec4(q,1.);}`,
  `uniform vec3 sd,sc,amb,sky,eye;uniform float flat_,dark,lit,snow,wet,fog;varying vec3 P,N,C,K;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){float r=length(P.xz);if(r>.965)discard;if(flat_>.5){gl_FragColor=fin(vec3(.02,.025,.05),dark);return;}
  vec3 b=mix(C,vec3(.9,.92,.96),snow*step(.5,N.y)*(K.x<.5?.8:.95));if(K.x<.5)b*=1.-snow*.3;b*=1.-wet*.35*step(N.y*-1.,-.5);
  vec3 col=b*(amb*(.62+.38*N.y)+sc*max(dot(N,sd),0.));
  if(K.x>1.5){vec2 g=vec2(K.y/4.2,K.z/3.6),i=floor(g),f=fract(g);float w=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*step(1.,g.y+.5);float on=step(1.-lit,h(i));
   col=mix(col,col*.72,w*(1.-on)*.8);col+=w*on*vec3(1.,.72,.38)*(.55+.4*h(i+3.));col*=.82+.18*smoothstep(0.,.1,P.y);}
  col=mix(col,sky,fog*smoothstep(2.6,4.3,distance(P,eye))*.98);gl_FragColor=fin(col,1.);}`],
 shell:[`attribute vec3 p;uniform mat4 M;varying vec3 P;void main(){P=p;gl_Position=M*vec4(p,1.);}`,
  `uniform vec3 eye,top,hor,sd,glow;uniform float mode,cloud,flash,gold;varying vec3 P;
  void main(){vec3 n=normalize(P),v=normalize(eye-P);
  if(mode<.5){float y=clamp(n.y,0.,1.);vec3 c=mix(hor,top,pow(y,.55+gold*.55));float s=max(dot(n,sd),0.);c+=glow*(pow(s,6.)*.35+pow(s,60.)*.5*(1.-cloud)+smoothstep(.9975,.9985,s)*(1.-cloud*.95)*1.2);
   c+=flash*vec3(.5,.55,.7);
   float e=1.-abs(dot(n,v));gl_FragColor=fin(c,mix(1.,.55,e*e*e));}
  else{float f=pow(1.-abs(dot(n,v)),3.5);float sp=pow(max(dot(reflect(-v,n),normalize(vec3(-.5,.75,.45))),0.),90.);vec3 c=mix(vec3(.75,.85,1.),hor+.35,.4);gl_FragColor=fin(c,clamp(f*.55+sp*.35,0.,.8));}}`],
 base:[`attribute vec3 p;uniform mat4 M;varying vec3 P;void main(){P=p;gl_Position=M*vec4(p,1.);}`,
  `uniform vec3 sd,sc,amb,sky,eye;uniform float snow,wet,fog;varying vec3 P;void main(){float r=length(P.xz);vec3 c;
  if(P.y<-.0005){float a=dot(normalize(P.xz),vec2(-.6,.8));c=vec3(.075)+.07*smoothstep(.2,1.,a)+.12*smoothstep(-.012,0.,P.y);}
  else if(r>.965){c=vec3(.13);}
  else{c=mix(vec3(.44,.43,.4),vec3(.6,.62,.67),snow*.9)*(1.-wet*.35)*(amb+sc*max(sd.y,0.));c=mix(c,sky,fog*smoothstep(2.6,4.3,distance(P,eye))*.98);}
  gl_FragColor=fin(c,1.);}`],
 puff:[`attribute vec4 p;attribute vec2 s;uniform mat4 M;uniform float px,t;uniform vec2 w;varying float A,Y;void main(){vec3 q=p.xyz;float L=1.7;q.x=mod(q.x+w.x*t+L*.5,L)-L*.5;q.z=mod(q.z+w.y*t+L*.5,L)-L*.5;q+=vec3(s.x,0.,s.y)*.12;
   float r=length(q.xz);q.y=min(q.y,sqrt(max(.0,.86-r*r)));A=smoothstep(.88,.62,r);Y=p.y;gl_Position=M*vec4(q,1.);gl_PointSize=px*p.w/gl_Position.w;}`,
  `uniform vec3 cl,cs;uniform float op;varying float A,Y;void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.;if(r>1.)discard;float a=(1.-r)*(1.-r)*A*op;gl_FragColor=fin(mix(cl,cs,gl_PointCoord.y),a);}`],
 fall:[`attribute vec4 p;uniform mat4 M;uniform float t,sp,len,px,sway;uniform vec2 w;varying float A;void main(){float y=1.-mod(p.y+t*sp*(.8+.4*p.x*p.x),1.);vec3 q=vec3(p.x+sin(t*1.3+p.y*40.)*sway,y+p.w*len,p.z+cos(t*1.1+p.x*40.)*sway);q.xz+=w*(1.-q.y)*.25;
   A=step(dot(q,q),.86)*step(.004,q.y);gl_Position=M*vec4(q,1.);gl_PointSize=px*(.7+.6*fract(p.x*17.))/gl_Position.w;}`,
  `uniform vec3 cl;uniform float op,round_;varying float A;void main(){if(A<.99)discard;float a=op;if(round_>.5){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;a*=1.-r*r;}gl_FragColor=fin(cl,a);}`]};

let cv,gl,pr={},bufs={},host,W={code:0,cloud:0,rain:0,wind:5,windDir:270,hour:12},model,key,yaw=.6,drag=0,last=0,t0=performance.now(),status='',onstatus,dead;
function mat(asp,el){ // perspective * camera orbiting the dome
 const f=1/Math.tan(17*RAD),dist=Math.max(3.12,3.62/asp),e=[sin(yaw)*cos(el)*dist,sin(el)*dist+.4,cos(yaw)*cos(el)*dist],c=[0,.235,0];
 const z=nrm([e[0]-c[0],e[1]-c[1],e[2]-c[2]]),x=nrm([z[2],0,-z[0]]),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-d(x,e),-d(y,e),-d(z,e),1],n=.5,F=20,P=[f/asp,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0],o=[];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=P[k*4+j]*V[i*4+k];o.push(s)}return{M:new Float32Array(o),eye:e}}
const nrm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
function init(){cv=document.createElement('canvas');cv.className='globecv';gl=cv.getContext('webgl',{alpha:true,antialias:true,stencil:true,premultipliedAlpha:true});if(!gl){dead=1;return}
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pr={}});cv.addEventListener('webglcontextrestored',setup);setup()}
const SKY=()=>typeof Sky=='undefined'?null:Sky;
function setup(){if(SKY())Object.assign(PROG,Sky.prog);for(const k in PROG){const p=gl.createProgram();PROG[k].forEach((s,i)=>{const o=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);gl.shaderSource(o,(i?HEAD:'precision highp float;\n')+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error('3D: '+k+' '+gl.getShaderInfoLog(o));gl.attachShader(p,o)});
  gl.linkProgram(p);const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=[gl.getUniformLocation(p,a.name),a.type]}
  pr[k]={p,u,a:(...N)=>N.map(x=>gl.getAttribLocation(p,x))}}
 const D=[],S=72,Hh=18;for(let j=0;j<Hh;j++)for(let i=0;i<S;i++){const q=(a,b)=>{const t=b/Hh*90*RAD,o=a/S*360*RAD;return[cos(t)*cos(o),sin(t),cos(t)*sin(o)]};D.push(...q(i,j),...q(i,j+1),...q(i+1,j+1),...q(i,j),...q(i+1,j+1),...q(i+1,j))}
 const Bz=[],r=1.02,b=-.075;for(let i=0;i<S;i++){const a=i/S*360*RAD,c=(i+1)/S*360*RAD,A=[cos(a)*r,sin(a)*r],C=[cos(c)*r,sin(c)*r];
  for(const [r0,r1] of [[0,.965],[.965,1]]){const q=(e,m)=>[e[0]*m,0,e[1]*m];Bz.push(...q(A,r0),...q(A,r1),...q(C,r1),...q(A,r0),...q(C,r1),...q(C,r0))}
  Bz.push(A[0],-.0006,A[1],A[0],b,A[1],C[0],b,C[1],A[0],-.0006,A[1],C[0],b,C[1],C[0],-.0006,C[1])}
 const Pf=[];for(let c=0;c<44;c++){const x=hash(c+1)*1.7-.85,z=hash(c+51)*1.7-.85,y=.56+hash(c+101)*.2;for(let i=0;i<9;i++)Pf.push(x,y+(hash(c*9+i)-.35)*.05,z,.13+.12*hash(c*7+i),hash(c*13+i)*2-1,hash(c*17+i+5)*2-1)}
 const Fl=[];for(let i=0;i<2600;i++){const x=hash(i*1.7+1)*1.9-.95,y=hash(i*2.3+7),z=hash(i*3.1+13)*1.9-.95;Fl.push(x,y,z,0,x,y,z,1)}
 bufs={};up('dome',D);up('base',Bz);up('puff',Pf);up('fall',Fl);if(model){up('ground',model.ground);up('solid',model.solid)}if(SKY())Sky.buffers(up)}
function up(k,a){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a instanceof Float32Array?a:new Float32Array(a),gl.STATIC_DRAW);if(bufs[k])gl.deleteBuffer(bufs[k].b);bufs[k]={b,n:a.length}}
function use(k,U){const p=pr[k];gl.useProgram(p.p);for(const n in U){const u=p.u[n];if(!u)continue;const v=U[n];u[1]==gl.FLOAT_MAT4?gl.uniformMatrix4fv(u[0],false,v):u[1]==gl.FLOAT_MAT3?gl.uniformMatrix3fv(u[0],false,v):u[1]==gl.FLOAT_VEC3?gl.uniform3fv(u[0],v):u[1]==gl.FLOAT_VEC2?gl.uniform2fv(u[0],v):gl.uniform1f(u[0],v)}return p}
function draw(p,k,layout,stride,mode,from,count,st){gl.bindBuffer(gl.ARRAY_BUFFER,bufs[k].b);for(let i=0;i<8;i++)gl.disableVertexAttribArray(i);let o=0;for(const [n,s] of layout){const l=gl.getAttribLocation(p.p,n);if(l>=0){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,(st||stride)*4,o*4)}o+=s}gl.drawArrays(mode,from||0,count||bufs[k].n/(st||stride))}

/* ---- one frame: turn weather + sun into light ---- */
function look(now,W){const s=W.lat==null?{alt:40,dir:nrm([.5,.7,.4])}:sun(now,W.lat,W.lon),c=W.code,cl=clamp((W.cloud||0)/100,0,1),storm=c>=95,fogc=c==45||c==48,snow=(c>=71&&c<=77)||c==85||c==86,rain=(c>=51&&c<=67)||(c>=80&&c<=82)||storm;
 const cover=Math.max(cl,rain||snow?.85:0,storm||fogc?1:0),day=step(-7,8,s.alt),gold=step(-9,0,s.alt)*(1-step(4,20,s.alt)),grey=fogc?.96:cover*cover;
 let top=mix3([.012,.018,.045],[.16,.36,.66],day),hor=mix3([.03,.04,.085],[.6,.74,.86],day);hor=mix3(hor,[1,.55,.27],gold*.92*(1-grey*.7));top=mix3(top,[.24,.22,.42],gold*.5);
 const g=mixn(.05,storm?.3:.6,day);top=mix3(top,[g*.8,g*.86,g*.95],grey*.85);hor=mix3(hor,[g*1.05,g*1.08,g*1.12],grey*.8);
 const upsun=s.alt>-1,sd=upsun?nrm([s.dir[0],Math.max(s.dir[1],.09),s.dir[2]]):nrm([-.45,.75,.35]);
 let sc=upsun?mix3([1.05,.5,.22],[1.05,.98,.86],step(0,22,s.alt)).map(x=>x*step(-1,6,s.alt)*(1-grey*.88)):[.16,.19,.3].map(x=>x*(1-grey*.6));
 const amb=mix3([.2,.225,.33],[.5,.55,.63],day).map((x,i)=>x*mixn(1,[1.08,1.02,.95][i],gold)*(storm?.7:1)),h=W.hour==null?21:W.hour;
 const lit=(1-step(-4,6,s.alt)*(1-grey*.18))*(h>=23||h<5?.14:h<6||h>=22?.28:.46);
 return{s,gold,sd,sc,amb,top,hor,cover,storm,snow,rain,fogc,grey,day,lit,dark:upsun?.5*step(1,9,s.alt)*(1-grey*.9):.18*(1-grey),night:1-day}}
function frame(){if(!gl||!pr.solid||!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const dpr=Math.min(devicePixelRatio||1,2),cw=Math.round(w*dpr),ch=Math.round(h*dpr);if(cv.width!=cw||cv.height!=ch){cv.width=cw;cv.height=ch}
 const t=(performance.now()-t0)/1e3,sk=SKY()&&Sky.frame(w,h,W.lat,W.lon),k=look(sk?sk.t:Dome.now?Dome.now():Date.now(),sk?{lat:W.lat,lon:W.lon,hour:21}:W),{M,eye}=sk?{M:sk.M,eye:[0,0,0]}:mat(w/h,24*RAD),red=document.body.classList.contains('night')?1:0,wr=(W.windDir+180)*RAD,wv=[sin(wr),-cos(wr)],ws=clamp((W.wind||0)/30,0,1.2);
 const flash=k.storm&&hash(Math.floor(t*7))>.965&&!still?1:0,fog=k.fogc?.97:k.rain||k.snow?.3:.12;
 const U={M,eye,red,sd:k.sd,sc:k.sc,amb:k.amb.map(x=>x+flash*.6),sky:k.hor,top:k.top,hor:k.hor,snow:k.snow||W.snowDepth>.02?1:0,wet:k.rain?1:0,fog,lit:k.lit,flat_:0,dark:k.dark,sh:[-k.sd[0]/k.sd[1],0,-k.sd[2]/k.sd[1]].map(x=>clamp(x,-4,4)),
  mode:0,gold:k.gold*(1-k.grey),cloud:k.cover,flash,glow:k.s.alt>-8?mix3([1,.45,.18],[1,.93,.8],step(0,18,k.s.alt)).map(x=>x*step(-8,2,k.s.alt)*(1-k.grey*.8)):[0,0,0]};
 const bg=sk?k.hor:[0,0,0],bl=(bg[0]*.3+bg[1]*.55+bg[2]*.15)*1.25,bc=red?[.95*bl,.2*bl,.13*bl]:bg;gl.viewport(0,0,cw,ch);gl.clearColor(...bc,sk?1:0);gl.clearStencil(0);gl.depthMask(true);gl.clear(16384|256|1024);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);
 const tri=gl.TRIANGLES,P3=[['p',3]],S12=[['p',3],['n',3],['c',3],['k',3]];
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);let p=use('shell',U);draw(p,'dome',P3,3,tri);gl.disable(gl.CULL_FACE);
 if(SKY())Sky.draw({gl,use,draw,M,eye,w,h,dpr,red,cover:k.cover,inn:!!sk});if(sk){U.M=sk.G;U.eye=[0,.05,0];U.fog=.6}
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);draw(use('base',U),'base',P3,3,tri);
 if(bufs.solid){if(bufs.ground.n)draw(use('solid',U),'ground',S12,12,tri);if(sk)return;
  if(k.dark>.02&&bufs.solid.n){gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.depthMask(false);draw(use('solid',{...U,flat_:1}),'solid',S12,12,tri);gl.disable(gl.STENCIL_TEST);gl.depthMask(true)}
  if(bufs.solid.n)draw(use('solid',U),'solid',S12,12,tri)}
 if(sk)return;gl.depthMask(false);
 const nC=Math.round(k.cover*44);if(nC>0&&!k.fogc){const br=mixn(.12,k.storm?.42:mixn(.98,.7,k.grey),k.day),c1=[br,br*1.01,br*1.04].map((x,i)=>x+[.12,.03,-.04][i]*(1-step(4,20,k.s.alt))*k.day);
  draw(use('puff',{...U,t:still?0:t,px:ch*3.27/2,w:wv.map(x=>x*(.004+ws*.03)),cl:c1,cs:c1.map(x=>x*.62),op:.5}),'puff',[['p',4],['s',2]],6,gl.POINTS,0,Math.max(4,nC)*9)}
 if(k.rain||k.snow){const mm=W.rain||0,n=Math.round(clamp(k.storm?1800:500+mm*500,400,2400)),F={...U,t:still?0:t,w:wv.map(x=>x*ws)};
  if(k.snow)draw(use('fall',{...F,sp:.09,len:0,sway:.02,px:ch*.028,cl:mix3([.45,.48,.56],[1,1,1],k.day),op:.9,round_:1}),'fall',[['p',4]],4,gl.POINTS,0,n,8);
  else draw(use('fall',{...F,sp:1.15,len:.045,sway:0,px:1,cl:mix3([.4,.46,.58],[.86,.91,.98],k.day),op:.42,round_:0}),'fall',[['p',4]],4,gl.LINES,0,n*2)}
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);draw(use('shell',{...U,mode:1}),'dome',P3,3,tri);gl.disable(gl.CULL_FACE);gl.depthMask(true)}
const mq=window.matchMedia?matchMedia('(prefers-reduced-motion:reduce)'):{};let still=mq.matches;
// 20 frames a second, and nothing at all while the tile is off screen, hidden or being edited
function loop(n){requestAnimationFrame(loop);if(!host||!cv||!cv.isConnected||document.hidden||n-last<(SKY()&&W.lat!=null?Sky.wait():48))return;const r=host.getBoundingClientRect();if(r.right<=0||r.left>=innerWidth||r.bottom<=0||r.top>=innerHeight||document.body.classList.contains('edit')&&last)return;
 if(!drag&&!still&&!(SKY()&&Sky.hold))yaw+=Math.min(.2,(n-last)/1e3)*.05;last=n;try{frame()}catch(e){host=null;say(e.message)}}

/* ---- map download: once per place, then kept on this device ---- */
const say=s=>{status=s;if(onstatus)onstatus(s)};
async function fetchMap(lat,lon,R){const a=`(around:${R},${lat.toFixed(5)},${lon.toFixed(5)})`,q=`[out:json][timeout:25];(way["building"]${a};relation["building"]${a};way["highway"]${a};way["natural"="water"]${a};way["leisure"~"^(park|garden|pitch|playground)$"]${a};way["landuse"~"^(grass|forest|cemetery|recreation_ground)$"]${a};way["natural"~"^(wood|scrub|grassland)$"]${a};node["natural"="tree"]${a};);out geom;`;
 let er;for(const u of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'])try{const r=await fetch(u,{method:'POST',body:new URLSearchParams({data:q})});if(!r.ok)throw Error(r.status);return await r.json()}catch(e){er=e}throw er}
let retry=0;
async function place(){const R=clamp(+W.radius||300,120,800),k=[W.lat.toFixed(4),W.lon.toFixed(4),R].join();if(k==key)return;if(Date.now()<retry&&key==='')return;key=k;let osm=null;
 try{const c=JSON.parse(localStorage.dome||'null');if(c&&c.k==k)osm=c.osm}catch{}
 try{if(!osm){say('Building your neighbourhood…');osm=slim(await fetchMap(W.lat,W.lon,R));if(key!=k)return;try{localStorage.dome=JSON.stringify({k,osm})}catch{}}
  model=build(osm,W.lat,W.lon,R);if(gl){up('ground',model.ground);up('solid',model.solid)}say(model.count?'':'No buildings are mapped here yet')}
 catch(e){if(key==k)key='';retry=Date.now()+12e4;say('Map didn’t load, trying again soon')}}
// keep only what build() reads, with ~10 cm precision, so it fits in storage
const slim=o=>{const g=a=>a&&a.map(q=>q&&{lat:+q.lat.toFixed(6),lon:+q.lon.toFixed(6)}),T=['building','building:levels','height','highway','area','natural','leisure','landuse'];
 return{elements:(o.elements||[]).map(e=>{const t={};T.forEach(k=>{if(e.tags&&e.tags[k])t[k]=e.tags[k]});return e.type=='node'?{type:'node',lat:e.lat,lon:e.lon,tags:t}:{type:e.type,id:e.id,tags:t,geometry:g(e.geometry),members:e.members&&e.members.filter(m=>m.geometry).map(m=>({role:m.role,geometry:g(m.geometry)}))}})}};
let started;
// is a point on the glass hidden behind a building, as seen from outside?
function hides(q){if(!model)return false;const{eye:o}=mat(host.clientWidth/host.clientHeight,24*RAD),d=q.map((x,i)=>x-o[i]),A=model.solid;for(let i=0;i<A.length;i+=36){const ax=A[i],ay=A[i+1],az=A[i+2],ux=A[i+12]-ax,uy=A[i+13]-ay,uz=A[i+14]-az,vx=A[i+24]-ax,vy=A[i+25]-ay,vz=A[i+26]-az,px=d[1]*vz-d[2]*vy,py=d[2]*vx-d[0]*vz,pz=d[0]*vy-d[1]*vx,e=ux*px+uy*py+uz*pz;
  if(Math.abs(e)<1e-12)continue;const tx=o[0]-ax,ty=o[1]-ay,tz=o[2]-az,u=(tx*px+ty*py+tz*pz)/e;if(u<0||u>1)continue;const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,v=(d[0]*qx+d[1]*qy+d[2]*qz)/e;if(v<0||u+v>1)continue;const t=(vx*qx+vy*qy+vz*qz)/e;if(t>0&&t<1)return true}return false}
return{sun,build,joinRings,hides,get cloud(){return Math.round(W.cloud||0)},
 mount(el,cb){if(!cv&&!dead)try{init()}catch(e){dead=e.message}if(dead)return cb&&cb('3D isn’t available in this browser');host=el;onstatus=cb;if(cv.parentNode!=el)el.appendChild(cv);if(SKY())Sky.mount(el);if(cb)cb(status);last=0;if(!started){started=1;requestAnimationFrame(loop)}},
 set(w){Object.assign(W,w);if(W.lat!=null)place()},
 turn(d){drag=1;yaw-=d*.006},release(){drag=0},get info(){return{count:model&&model.count,status,yaw}},set yaw(v){yaw=v}}
})();
