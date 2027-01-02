// Geometria das caixas em MDF de 3 mm, na medida exata: o kerf é aplicado na etapa Cortar.
// A dobradiça traseira e a caixa angular são adaptações do boxes.py (GPLv3).
import {criarPeca} from '../comum/pecas.js';
import {linha} from '../comum/geometria.js';
export const T=3;
const odd=(L,w)=>Math.max(3,2*Math.round((L/w-1)/2)+1);
// aresta com dentes: F=true começa projetando (o=normal externa)
function fe(p,q,n,F,o){const r=[];for(let i=0;i<n;i++){const k=((i%2==0)==F)?T:0;
 for(const u of[i/n,(i+1)/n])r.push([p[0]+(q[0]-p[0])*u+o[0]*k,p[1]+(q[1]-p[1])*u+o[1]*k]);}return r}
const circ=(cx,cy,r,a0=0,a1=360,n=40)=>{const r_=[];for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*Math.PI/180;r_.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return r_};
const rect=(cx,cy,w,h)=>[[cx-w/2,cy-h/2],[cx+w/2,cy-h/2],[cx+w/2,cy+h/2],[cx-w/2,cy+h/2]];
const mir=s=>({...s,pts:s.pts.map(p=>[-p[0],p[1]]),holes:s.holes.map(h=>h.map(p=>[-p[0],p[1]]))});
const posn=(len,n)=>{const c=(len-n*T)/(n+1);return Array.from({length:n},(_,k)=>-len/2+(k+1)*c+(k+0.5)*T)};
function tabsAlong(L,w,avoid){const n=odd(L,w),s=L/n,r=[];for(let i=1;i<n;i+=2){const t0=-L/2+i*s,t1=t0+s;if(!avoid.some(c=>t1>c-T/2-1&&t0<c+T/2+1))r.push([t0,t1])}return r}
// divisórias: encaixam por dentes em rasgos (laterais e fundo) e se cruzam por meio-corte
function mkDiv(P,a,b,Hc){
 const{Li,Pi,w}=P,nh=P.nh||0,nv=P.nv||0,hd=P.dTop?Hc:Math.min(P.hd||Hc,Hc),pieces=[],pH=[],lwH=[],swH=[],tH=[],o={pieces,plateHoles:pH,lwHoles:lwH,swHoles:swH,topHoles:tH};
 if(!(nh+nv)||hd<12)return o;
 const ys=posn(Pi,nh),xs=posn(Li,nv),nE=odd(hd,w),sE=hd/nE,et=[],dt=!!P.dTop;o.ys=ys;o.xs=xs;
 for(let i=1;i<nE;i+=2)et.push([i*sE,(i+1)*sE]);
 const topEdge=(tabs,notches)=>{const ev=[...tabs.map(t=>({t:1,a:t[0],b:t[1]})),...notches.map(c=>({t:0,a:c-T/2,b:c+T/2}))].sort((p,q)=>q.b-p.b),r=[];
  ev.forEach(e=>{if(e.t)r.push([e.b,hd],[e.b,hd+T],[e.a,hd+T],[e.a,hd]);else r.push([e.b,hd],[e.b,hd/2],[e.a,hd/2],[e.a,hd])});return r};
 if(nh){const nB=odd(Li,w),tb=tabsAlong(Li,w,[]),tt=dt?tabsAlong(Li,w,xs):[];
  pieces.push({n:'Divisória horizontal',c:nh,pts:[...fe([-a,0],[a,0],nB,false,[0,-1]),...fe([a,0],[a,hd],nE,false,[1,0]),...topEdge(tt,xs),...fe([-a,hd],[-a,0],nE,false,[-1,0])],holes:[]});
  ys.forEach(y=>{tb.forEach(([t0,t1])=>pH.push(rect((t0+t1)/2,y,t1-t0,T)));tt.forEach(([t0,t1])=>tH.push(rect((t0+t1)/2,y,t1-t0,T)));et.forEach(([v0,v1])=>lwH.push(rect(y,(v0+v1)/2,T,v1-v0)))})}
 if(nv){const nB=odd(Pi,w),tbv=tabsAlong(Pi,w,ys),ttv=dt?tabsAlong(Pi,w,[]):[],ev=[];
  tbv.forEach(t=>ev.push({t:1,a:t[0],b:t[1]}));ys.forEach(c=>ev.push({t:0,a:c-T/2,b:c+T/2}));ev.sort((p,q)=>p.a-q.a);
  const bot=[[-b,0]];ev.forEach(e=>{if(e.t)bot.push([e.a,0],[e.a,-T],[e.b,-T],[e.b,0]);else bot.push([e.a,0],[e.a,hd/2],[e.b,hd/2],[e.b,0])});bot.push([b,0]);
  pieces.push({n:'Divisória vertical',c:nv,pts:[...bot,...fe([b,0],[b,hd],nE,false,[1,0]),...topEdge(ttv,[]),...fe([-b,hd],[-b,0],nE,false,[-1,0])],holes:[]});
  xs.forEach(x=>{tbv.forEach(([t0,t1])=>pH.push(rect(x,(t0+t1)/2,T,t1-t0)));ttv.forEach(([t0,t1])=>tH.push(rect(x,(t0+t1)/2,T,t1-t0)));et.forEach(([v0,v1])=>swH.push(rect(x,(v0+v1)/2,T,v1-v0)))})}
 return o}

/* ---------- dobradiça lateral ---------- */
export function build(P){
 const{Li,Pi,Ai,Hl,w}=P,a=Li/2,b=Pi/2,hx=a+T,R=b+T,Hlid=Hl+T,Hw=Ai+2*T-Hlid,Hb=Hw-T;
 const nL=odd(Pi,w),nS=odd(Li,w),nE=odd(Hb,w),nW=odd(Li+2*T,w);
 const S=[],D=mkDiv(P,a,b,Hb);
 S.push({n:'Fundo',c:1,pts:[...fe([-a,-b],[a,-b],nS,false,[0,-1]),...fe([a,-b],[a,b],nL,false,[1,0]),...fe([a,b],[-a,b],nS,false,[0,1]),...fe([-a,b],[-a,-b],nL,false,[-1,0])],holes:[]});
 const lw={n:'Lateral longa da base',c:1,pts:[[-b-T,-T],...fe([-b,0],[b,0],nL,true,[0,-1]),[b+T,-T],[b+T,0],...fe([b,0],[b,Hb],nE,false,[1,0]),...fe([-b,Hb],[-b,0],nE,false,[-1,0]),[-b-T,0]],holes:[rect(-(b-5),Hb-8,3,5)]};
 lw.holes.push(...D.lwHoles);S.push(lw,{...mir(lw)});
 S.push({n:'Lateral curta da base',c:2,pts:[...fe([-a,0],[a,0],nS,true,[0,-1]),[a,0],...fe([a,0],[a,Hb],nE,true,[1,0]),[a,Hb],[-a,Hb],...fe([-a,Hb],[-a,0],nE,true,[-1,0]),[-a,0]],holes:[]});
 S.push({n:'Tampa (topo)',c:1,pts:[...fe([-hx,-b],[hx,-b],nW,true,[0,-1]),...fe([hx,-b],[hx,b],nL,false,[1,0]),...fe([hx,b],[-hx,b],nW,false,[0,1]),...fe([-hx,b],[-hx,-b],nL,false,[-1,0])],holes:[]});
 const top=fe([b,Hl],[-b,Hl],nL,true,[0,1]);top[0][0]=R;top[top.length-1][0]=-R;
 const cx=-R+8,tx=cx+8*Math.SQRT1_2,ty=-8-8*Math.SQRT1_2;
 const ls={n:'Lateral da tampa (orelha)',c:1,pts:[[R,0],...top,[-R,-8],...circ(cx,-8,8,180,315,24),[tx-ty,0]],holes:[circ(cx,-8,5.18,0,360,36)]};
 S.push(ls,mir(ls));
 const fr=(r,F)=>[[-hx,0],[hx,0],[hx,r],...fe([hx,r],[-hx,r],nW,F,[0,1]),[-hx,r]];
 S.push({n:'Frente da tampa',c:1,pts:fr(Hl,true),holes:[]},{n:'Fundo da tampa (traseira)',c:1,pts:fr(Hl-3.148,false),holes:[]});
 S.push({n:'Disco do pino',c:2,pts:circ(0,0,5,0,360,36).slice(0,-1),holes:[rect(0,0,3,5)]});
 S.push({n:'Presilha do pino',c:2,pts:rect(0,0,6,5),holes:[]});
 S[0].holes=D.plateHoles;S[3].holes=D.swHoles;S.push(...D.pieces);return{D,S,nL,nS,nE,Hb,Hw,Hlid,ext:[Li+2*T,Pi+2*T,Ai+2*T],lidW:Li+4*T,a,b,hx,Hl,Hr:Hl-3.148,T};
}

/* ---------- caixa fechada ---------- */
export function buildClosed(P){
 const{Li,Pi,Ai,w}=P,lid=P.lid!==false,a=Li/2,b=Pi/2,H=Ai,nL=odd(Pi,w),nS=odd(Li,w),nE=odd(H,w),D=mkDiv(P,a,b,H);
 const pl=h=>({c:1,pts:[...fe([-a,-b],[a,-b],nS,false,[0,-1]),...fe([a,-b],[a,b],nL,false,[1,0]),...fe([a,b],[-a,b],nS,false,[0,1]),...fe([-a,b],[-a,-b],nL,false,[-1,0])],holes:h});
 const lw={c:2,pts:[[-b-T,-T],...fe([-b,0],[b,0],nL,true,[0,-1]),[b+T,-T],[b+T,0],...fe([b,0],[b,H],nE,false,[1,0]),...(lid?[[b+T,H],[b+T,H+T],...fe([b,H],[-b,H],nL,true,[0,1]),[-b-T,H+T],[-b-T,H]]:[]),...fe([-b,H],[-b,0],nE,false,[-1,0]),[-b-T,0]],holes:D.lwHoles};
 const sw={c:2,pts:[...fe([-a,0],[a,0],nS,true,[0,-1]),[a,0],...fe([a,0],[a,H],nE,true,[1,0]),[a,H],...(lid?fe([a,H],[-a,H],nS,true,[0,1]):[]),[-a,H],...fe([-a,H],[-a,0],nE,true,[-1,0]),[-a,0]],holes:D.swHoles};
 return{S:[pl(D.plateHoles),lw,sw,...(lid?[pl(D.topHoles)]:[]),...D.pieces],a,b,H,nL,nS,nE,lid,D,nD:D.pieces.length}}

/* ---------- dobradiça traseira: adaptação da IntegratedHingeBox do boxes.py (burn=0) ---------- */
export function ihBuild(x,y,h,hl,t,pm,sm,fw){
 t=t||3;pm=pm||1.2;sm=sm||0.6;
 const FS={space:fw||2*t,finger:fw||2*t,sur:2.0};
 const p=pm*t,s=sm*t,pl=0.1*t,pinh=Math.sqrt((0.9*p)**2-t*t);
 class Tur{constructor(){this.x=0;this.y=0;this.a=0;this.path=[[0,0]];this.holes=[]}
  edge(l){if(!l)return;this.x+=l*Math.cos(this.a);this.y+=l*Math.sin(this.a);this.path.push([this.x,this.y])}
  corner(d,r=0){if(Array.isArray(d)){[d,r]=d}
   if(!r){this.a+=d*Math.PI/180;return}
   const n=Math.max(1,Math.ceil(Math.abs(d)/6)),sg=d>0?1:-1,nx=-Math.sin(this.a)*sg,ny=Math.cos(this.a)*sg;
   const cx=this.x+r*nx,cy=this.y+r*ny,step=d*Math.PI/180/n;let px=this.x-cx,py=this.y-cy;
   for(let i=0;i<n;i++){const c=Math.cos(step),sn=Math.sin(step),qx=px*c-py*sn,qy=px*sn+py*c;px=qx;py=qy;this.x=cx+px;this.y=cy+py;this.path.push([this.x,this.y])}
   this.a+=d*Math.PI/180}
  poly(...args){args.forEach((g,i)=>{if(i%2){Array.isArray(g)?this.corner(g[0],g[1]):this.corner(g)}else this.edge(g)})}
  w(px,py){const c=Math.cos(this.a),sn=Math.sin(this.a);return[this.x+px*c-py*sn,this.y+px*sn+py*c]}
  hole(px,py,r){const [cx,cy]=this.w(px,py),pts=[];for(let i=0;i<48;i++){const a=i*2*Math.PI/48;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}this.holes.push(pts)}
  rhole(px,py,dx,dy){this.holes.push([[px-dx/2,py-dy/2],[px+dx/2,py-dy/2],[px+dx/2,py+dy/2],[px-dx/2,py+dy/2]].map(q=>this.w(q[0],q[1])))}
  step(o){if(o>1e-5){this.corner(-90);this.edge(o);this.corner(90)}else if(o<-1e-5){this.corner(90);this.edge(-o);this.corner(-90)}}}
 const calc=L=>{const sp=FS.space,f=FS.finger;let n=Math.floor((L-(FS.sur-1)*sp)/(sp+f));if(n===0&&L>f+t)n=1;let lo=L-n*(sp+f)+sp;if(n<=0){n=0;lo=L}return[n,lo]};
 const E={};
 const finger=pos=>({sw:pos?0:t,ew:pos?0:t,m:pos?t:0,call(T,L){let[n,lo]=calc(L),f=FS.finger;if(n===0&&lo>0.75*t){n=1;f=lo=lo/2}
  T.edge(lo/2);for(let i=0;i<n;i++){if(i)T.edge(FS.space);pos?T.poly(0,-90,t,90,f,90,t,-90):T.poly(0,90,t,-90,f,-90,t,90)}T.edge(lo/2)}});
 E.e={sw:0,ew:0,m:0,call(T,L){T.edge(L)}};E.f=finger(true);E.F=finger(false);
 const hinge=rev=>({sw:rev?p+s:0,ew:rev?0:p+s,m:rev?0:p+s,call(T,l){
  if(rev){T.hole(l+t,0,p);T.rhole(l+0.5*t,-0.5*pinh,t,pinh)}else{T.hole(-t,-s-p,p);T.rhole(-0.5*t,-s-p-0.5*pinh,t,pinh)}
  const fin=l+t-p-s,po=[0,-180,t,[270,p+s],0,-90,fin];rev?T.poly(...po.slice().reverse()):T.poly(...po)}});
 E.o=hinge(false);E.O=hinge(true);
 const top=rev=>({sw:rev?pl+p+s:0,ew:rev?0:pl+p+s,m:rev?0:pl+p+s,call(T,l){
  const fin=l+t-p-s-pl,po=[0,-180,t,-180,0,[-90,p+s+pl],0,90,fin];rev?T.poly(...po.slice().reverse()):T.poly(...po)}});
 E.p=top(false);E.P=top(true);
 E.q={sw:0,ew:0,m:pl+p+s,call(T,l){const po=[0,-90,pl+s+p-pinh,-90,t,90,pinh,90];T.poly(...po);T.poly(...([l+2*t].concat(po.slice().reverse())))}};
 E.Q={sw:p+s,ew:p+s,m:0,call(T,L){T.edge(L)}};
 const comp=(types,lens)=>{const ty=types.map(c=>E[c]);return{sw:ty[0].sw,ew:ty[ty.length-1].ew,m:Math.max(...ty.map(e=>e.m+e.sw))-ty[0].sw,call(T,L){let last=ty[0].sw;ty.forEach((e,i)=>{T.step(e.sw-last);e.call(T,lens[i]);last=e.ew})}}};
 const sp=e=>e.sw+e.m;
 function wall(wx,wy,spec,ign=[]){
  const ed=(Array.isArray(spec)?spec:spec.split('')).map(c=>typeof c=='string'?E[c]:c),EE=[...ed,...ed],T=new Tur();
  if(!ign.includes(7))T.x=sp(EE[7]);T.y=EE[0].m;T.path=[[T.x,T.y]];
  [wx,wy,wx,wy].forEach((l,i)=>{let e1=EE[i],e2=EE[i+1];
   if(ign.includes(2*i-1)||ign.includes(2*i-1+8))l+=EE[(i-1+8)%8].ew;
   if(ign.includes(2*i)){l+=EE[i+1].sw;e2=E.e}
   if(ign.includes(2*i+1))e1=E.e;
   EE[i].call(T,l);T.edge(e2.sw);T.corner(90);T.edge(e1.ew)});
  return{pts:T.path,holes:T.holes}}
 const hy=E.O.sw,hy2=E.P.sw;
 if(hl-hy2<0)throw new Error('Tampa baixa demais para a dobradiça');if(h-hy<0)throw new Error('Caixa baixa demais para a dobradiça');
 const e1=comp(['F','e'],[h-hy,hy]),e2=comp(['e','F'],[hy,h-hy]);
 return{hy,hy2,t,p,s,pinh,pieces:[
  wall(y,h-hy,'FfOf',[2]),wall(y,hl-hy2,'pfFf',[1]),wall(y,h-hy,'Ffof',[5]),wall(y,hl-hy2,'PfFf',[6]),
  wall(x,h,'FFeF'),wall(x,h,['F',e1,'e',e2]),wall(x,hl,'FFeF'),wall(x,hl-hy2,'FFqF'),wall(y,x,'ffff'),wall(y,x,'ffff')]}}
// posição 3D das peças (X largura, Y profundidade, com a frente em +Y, Z altura)
export function ihPlace(B,x,y,h,hl){
 const t=B.t,D=y/2+t,Zb=h+t,Zt=h+hl+2*t,X=[1,0,0],Y=[0,1,0],Z=[0,0,1],nX=[-1,0,0],nY=[0,-1,0],nZ=[0,0,-1],P=B.pieces,parts=[];
 const bc=h=>{const xs=h.map(q=>q[0]),ys=h.map(q=>q[1]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]};
 const add=(i,O,e1,e2,e3,g,holes)=>parts.push({n:i,pts:P[i].pts,holes:holes||P[i].holes,O,e1,e2,e3,g});
 add(8,[-t-x/2,-t-y/2,t],Y,X,nZ,'b');add(9,[-t-x/2,-t-y/2,Zt],Y,X,nZ,'l');
 add(4,[-x/2-t,y/2+t,0],X,Z,nY,'b');add(5,[-x/2-t,-y/2,0],X,Z,nY,'b');
 add(6,[-x/2-t,y/2,Zt],X,nZ,Y,'l');add(7,[-x/2-t,-y/2-t,Zt],X,nZ,Y,'l');
 const side=(i,li,O,e1,e2,e3)=>{const circle=P[i].holes[0],rect=P[i].holes[1],[cu,cv]=bc(circle);
  add(i,O,e1,e2,e3,'b',P[i].holes.filter((q,k)=>k!=1));add(li,[O[0],O[1],Zb],e1,e2,e3,'l');
  parts.push({n:'d',pts:circle.map(q=>[q[0]-cu,q[1]-cv]),holes:[rect.map(q=>[q[0]-cu,q[1]-cv])],O:[O[0]+cu*e1[0]+cv*e2[0],O[1]+cu*e1[1]+cv*e2[1],O[2]+cu*e1[2]+cv*e2[2]],e1,e2,e3,g:'l'})};
 side(0,1,[x/2,-D,0],Y,Z,X);side(2,3,[-x/2,D,0],nY,Z,nX);
 (B.divs||[]).forEach(s=>{for(let k=0;k<s.c;k++){if(s.n=='Divisória horizontal'){const y0=B.D.ys[k];parts.push({n:'dh',pts:s.pts,holes:s.holes,O:[0,y0+t/2,t],e1:X,e2:Z,e3:nY,g:'b'})}else{const x0=B.D.xs[k];parts.push({n:'dv',pts:s.pts,holes:s.holes,O:[x0-t/2,0,t],e1:Y,e2:Z,e3:X,g:'b'})}}});
 return{parts,pivot:[0,-D,Zb],Zb,Zt}}
export function ihDiv(B,P){
 const t=B.t,x=P.Li,y=P.Pi,a=x/2,b=y/2,D=b+t;
 const Dv=mkDiv({Li:x,Pi:y,w:P.w,nh:P.nh,nv:P.nv,hd:P.hd,dTop:false},a,b,P.Ai);
 B.D=Dv;B.divs=Dv.pieces;
 Dv.plateHoles.forEach(h=>B.pieces[8].holes.push(h.map(q=>[q[1]+t+b,q[0]+t+a])));
 Dv.lwHoles.forEach(h=>{B.pieces[0].holes.push(h.map(q=>[q[0]+D,q[1]+t]));B.pieces[2].holes.push(h.map(q=>[D-q[0],q[1]+t]))});
 Dv.swHoles.forEach(h=>{const m=h.map(q=>[q[0]+a+t,q[1]+t]);B.pieces[4].holes.push(m);B.pieces[5].holes.push(m)});
 return B}

/* ---------- cunha: fundo plano e tampa inclinada; a altura sobe da frente (h0) ao fundo (H) ---------- */
function mkDivR(P,a,b,prof,H,lid){
 const{Li,Pi,w}=P,nh=P.nh||0,nv=P.nv||0,dt=!!(P.dTop&&lid),cap=dt?H:(P.hd||H),pieces=[],pH=[],lwH=[],swHf=[],swHb=[],tH=[],o={pieces,plateHoles:pH,lwHoles:lwH,swHoles:swHf,swHf,swHb,topHoles:tH};
 if(!(nh+nv))return o;
 const h0=prof(-b),dh=prof(b)-h0,Ls=Math.hypot(Pi,dh),th=Math.atan2(dh,Pi),sn=Math.sin(th),cs=Math.cos(th),on=[-sn,cs];
 const ys=posn(Pi,nh),xs=posn(Li,nv),zt=y=>Math.min(cap,prof(y)),zh=y=>zt(y-T/2),sAt=y=>(y+b)/cs-Ls/2;o.ys=ys;o.xs=xs;
 const tabsOf=hd=>{const nE=odd(hd,w),sE=hd/nE,et=[];for(let i=1;i<nE;i+=2)et.push([i*sE,(i+1)*sE]);return{nE,et}};
 if(nh){const nB=odd(Li,w),tb=tabsAlong(Li,w,[]),tt=dt?tabsAlong(Li,w,xs):[];
  ys.forEach(y=>{const hd=zh(y),{nE,et}=tabsOf(hd),Th=prof(y)-hd+T/cs,ev=[...tt.map(t=>({t:1,a:t[0],b:t[1]})),...xs.map(c=>({t:0,a:c-T/2,b:c+T/2}))].sort((p,q)=>q.b-p.b),top=[];
   ev.forEach(e=>{if(e.t)top.push([e.b,hd],[e.b,hd+Th],[e.a,hd+Th],[e.a,hd]);else top.push([e.b,hd],[e.b,hd/2],[e.a,hd/2],[e.a,hd])});
   pieces.push({n:'Divisória horizontal',c:1,y,pts:[...fe([-a,0],[a,0],nB,false,[0,-1]),...fe([a,0],[a,hd],nE,false,[1,0]),...top,...fe([-a,hd],[-a,0],nE,false,[-1,0])],holes:[]});
   tb.forEach(([t0,t1])=>pH.push(rect((t0+t1)/2,y,t1-t0,T)));
   tt.forEach(([t0,t1])=>tH.push(rect((t0+t1)/2,sAt(y)+T*Math.tan(th)/2,t1-t0,T/cs+T*Math.tan(th))));
   et.forEach(([v0,v1])=>lwH.push(rect(y,(v0+v1)/2,T,v1-v0)))})}
 if(nv){const tbv=tabsAlong(Pi,w,ys),zb=zt(b),zf=zt(-b),eb=tabsOf(zb),ef=tabsOf(zf),ev=[];
  tbv.forEach(t=>ev.push({t:1,a:t[0],b:t[1]}));ys.forEach(c=>ev.push({t:0,a:c-T/2,b:c+T/2,d:zh(c)/2}));ev.sort((p,q)=>p.a-q.a);
  const bot=[[-b,0]];ev.forEach(e=>{if(e.t)bot.push([e.a,0],[e.a,-T],[e.b,-T],[e.b,0]);else bot.push([e.a,0],[e.a,e.d],[e.b,e.d],[e.b,0])});bot.push([b,0]);
  const top=[],ttv=dt?tabsAlong(Ls,w,[]):[],pos=s=>[-b+(s+Ls/2)*cs,h0+(s+Ls/2)*sn];
  if(dt)[...ttv].sort((p,q)=>q[1]-p[1]).forEach(([t0,t1])=>{const p1=pos(t1),p0=pos(t0);top.push(p1,[p1[0]+T*on[0],p1[1]+T*on[1]],[p0[0]+T*on[0],p0[1]+T*on[1]],p0)});
  else if(cap<prof(b)&&cap>h0&&dh>0)top.push([-b+(cap-h0)*Pi/dh,cap]);
  pieces.push({n:'Divisória vertical',c:nv,pts:[...bot,...fe([b,0],[b,zb],eb.nE,false,[1,0]),...top,...fe([-b,zf],[-b,0],ef.nE,false,[-1,0])],holes:[]});
  xs.forEach(x=>{tbv.forEach(([t0,t1])=>pH.push(rect(x,(t0+t1)/2,T,t1-t0)));ttv.forEach(([t0,t1])=>tH.push(rect(x,(t0+t1)/2,T,t1-t0)));
   eb.et.forEach(([v0,v1])=>swHb.push(rect(x,(v0+v1)/2,T,v1-v0)));ef.et.forEach(([v0,v1])=>swHf.push(rect(x,(v0+v1)/2,T,v1-v0)))})}
 return o}
export function buildRamp(P){
 const{Li,Pi,Ai,Hl,w}=P,h0=Hl,H=Ai,lid=P.lid!==false,a=Li/2,b=Pi/2,dh=H-h0,Ls=Math.hypot(Pi,dh),th=Math.atan2(dh,Pi),sn=Math.sin(th),cs=Math.cos(th);
 const nL=odd(Pi,w),nS=odd(Li,w),nLs=odd(Ls,w),nEf=odd(h0,w),nEb=odd(H,w),dv=lid?T*Math.tan(th):0,prof=y=>h0+dh*(y+b)/Pi,D=mkDivR(P,a,b,prof,H,lid),o=[-sn,cs];
 const bp={pts:[...fe([-a,-b],[a,-b],nS,false,[0,-1]),...fe([a,-b],[a,b],nL,false,[1,0]),...fe([a,b],[-a,b],nS,false,[0,1]),...fe([-a,b],[-a,-b],nL,false,[-1,0])],holes:D.plateHoles};
 const hs=Ls/2,rp=lid?{pts:[...fe([-a,-hs],[a,-hs],nS,false,[0,-1]).map(p=>p[1]>-hs-1e-6?[p[0],-hs+dv]:p),...fe([a,-hs],[a,hs],nLs,false,[1,0]).slice(1),...fe([a,hs],[-a,hs],nS,false,[0,1]),...fe([-a,hs],[-a,-hs],nLs,false,[-1,0]).slice(0,-1)],holes:D.topHoles}:null;
 const lw={pts:[[-b-T,-T],...fe([-b,0],[b,0],nL,true,[0,-1]),[b+T,-T],[b+T,0],...fe([b,0],[b,H],nEb,false,[1,0]),
  ...(lid?[[b+T,H],[b+T+T*o[0],H+T*o[1]],...fe([b,H],[-b,h0],nLs,true,o),[-b-T+T*o[0],h0+T*o[1]],[-b-T,h0]]:[]),...fe([-b,h0],[-b,0],nEf,false,[-1,0]),[-b-T,0]],holes:D.lwHoles};
 // dv: folga para a face inclinada, que avança T·tan(ângulo) sobre a parede da frente
 const sw=(hh,nE,hl,dz=0)=>({pts:[...fe([-a,0],[a,0],nS,true,[0,-1]),[a,0],...fe([a,0],[a,hh],nE,true,[1,0]),[a,hh],...(lid?fe([a,hh],[-a,hh],nS,true,[0,1]).map(p=>p[1]<hh+1e-6?[p[0],hh-dz]:p):[]),[-a,hh],...fe([-a,hh],[-a,0],nE,true,[-1,0]),[-a,0]],holes:hl});
 return{bp,lw,dv,nEf,fw:sw(h0,nEf,D.swHf,dv),bw:sw(H,nEb,D.swHb),rp,divs:D.pieces,D,a,b,H,h0,Ls,th,lid,prof,nL,nS,nLs}}
export function ihRampPlace(B){
 const{a,b,H,h0,th,rp,lid}=B,t=T,X=[1,0,0],Y=[0,1,0],Z=[0,0,1],nX=[-1,0,0],nY=[0,-1,0],P=[],mz=(h0+H)/2,sn=Math.sin(th),cs=Math.cos(th);
 const add=(s,O,e1,e2,e3)=>P.push({pts:s.pts,holes:s.holes,O,e1,e2,e3,g:'b'});
 const mirr=s=>({pts:s.pts.map(p=>[-p[0],p[1]]),holes:s.holes.map(h=>h.map(p=>[-p[0],p[1]]))});
 add(B.bp,[0,0,-t],X,Y,Z);
 add(B.lw,[a,0,0],Y,Z,X);add(mirr(B.lw),[-a,0,0],nY,Z,nX);
 add(B.fw,[0,-b,0],X,Z,nY);add(B.bw,[0,b,0],nX,Z,Y);
 if(lid)add(rp,[0,0,mz],X,[0,cs,sn],[0,-sn,cs]);
 B.divs.forEach(s=>{if(s.n=='Divisória horizontal')add(s,[0,s.y+t/2,0],X,Z,nY);else B.D.xs.forEach(x=>add(s,[x-t/2,0,0],Y,Z,X))});
 return P}

/* ---------- angular: adaptação da AngledBox do boxes.py (burn=0). Topo: 'none', 'lid' ou 'hole' ---------- */
export function abBuild(x,y,h,n,top,fw){
 const t=3,sw=x<y;if(sw){const q=x;x=y;y=q}n=Math.max(1,Math.round(n));
 const FS={space:fw||2*t,finger:fw||2*t,sur:2.0},ang=360/(2*(n+1)),RD=Math.PI/180;
 class Tur{constructor(){this.x=0;this.y=0;this.a=0;this.path=[[0,0]];this.holes=[]}
  edge(l){if(!l)return;this.x+=l*Math.cos(this.a);this.y+=l*Math.sin(this.a);this.path.push([this.x,this.y])}
  corner(d){this.a+=d*RD}
  w(px,py){const c=Math.cos(this.a),sn=Math.sin(this.a);return[this.x+px*c-py*sn,this.y+px*sn+py*c]}
  rhole(px,py,dx,dy){this.holes.push([[px-dx/2,py-dy/2],[px+dx/2,py-dy/2],[px+dx/2,py+dy/2],[px-dx/2,py+dy/2]].map(q=>this.w(q[0],q[1])))}
  poly(...args){args.forEach((g,i)=>{if(i%2)this.corner(g);else this.edge(g)})}}
 const calc=L=>{const sp=FS.space,f=FS.finger;let k=Math.floor((L-(FS.sur-1)*sp)/(sp+f));if(k===0&&L>f+t)k=1;let lo=L-k*(sp+f)+sp;if(k<=0){k=0;lo=L}return[k,lo]};
 const fl=a=>{if(a>=90||a<=-90)return[t,0];if(a<0)return[Math.sin(-a*RD)*t,0];const aa=a/2,f=t*Math.tan(aa*RD),b=90-2*aa;return[f,-Math.sin(b*RD)*f]};
 const finger=(pos,a)=>{const[l1,l2]=fl(a),hh=l1-l2;return{sw:pos?l2:l1,ew:pos?l2:l1,m:pos?l1-l2:0,call(T,L){let[k,lo]=calc(L),f=FS.finger;if(k===0&&lo>0.75*t){k=1;f=lo=lo/2}
  T.edge(lo/2);for(let i=0;i<k;i++){if(i)T.edge(FS.space);pos?T.poly(0,-90,hh,90,f,90,hh,-90):T.poly(0,90,hh,-90,f,-90,hh,90)}T.edge(lo/2)}}};
 const E={e:{sw:0,ew:0,m:0,call(T,L){T.edge(L)}},E:{sw:t,ew:t,m:0,call(T,L){T.edge(L)}},f:finger(true,90),F:finger(false,90),g:finger(true,ang),G:finger(false,ang)};
 E.h={sw:t+t,ew:t+t,m:0,call(T,L){let[k,lo]=calc(L),f=FS.finger;if(k===0&&lo>0.75*t){k=1;f=lo=lo/2}
  for(let i=0;i<k;i++){const pos=lo/2+i*(FS.space+f);T.rhole(pos+0.5*f,t+t/2,f,t)}T.edge(L)}};
 const sp=e=>e.sw+e.m;
 const rpoly=(corners,hh)=>{const side=2*Math.tan(Math.PI/corners)*hh,r=Math.sqrt((side/2)**2+hh*hh);return{r,hp:hh,side}};
 function floor(ec,hole){
  const P=rpoly(2*n+2,y/2),side=P.side,lx=n%2?x-2*P.hp+side:x-2*P.r+side,e=E[ec],tx=x+2*sp(e);
  const T=new Tur();T.x=(tx-lx)/2;T.y=e.m;T.path=[[T.x,T.y]];
  const holes=[];
  if(hole){const H=rpoly(2*n+2,y/2-t),dx=side-H.side,hlx=lx-dx,S=new Tur();S.x=T.x+dx/2;S.y=T.y+t+sp(e);S.path=[[S.x,S.y]];
   [hlx,...Array(n).fill(H.side),hlx,...Array(n).fill(H.side)].forEach(l=>{S.edge(l);S.corner(ang)});holes.push(S.path)}
  [lx,...Array(n).fill(side),lx,...Array(n).fill(side)].forEach(l=>{e.call(T,l);T.edge(e.sw*Math.tan(ang/2*RD));T.corner(ang);T.edge(e.ew*Math.tan(ang/2*RD))});
  return{pts:T.path,holes}}
 function wall(wx,wy,spec){
  const ed=spec.split('').map(c=>E[c]),EE=[...ed,...ed],T=new Tur();
  T.x=sp(EE[7]);T.y=EE[0].m;T.path=[[T.x,T.y]];
  [wx,wy,wx,wy].forEach((l,i)=>{const e1=EE[i],e2=EE[i+1];e1.call(T,l);T.edge(e2.sw);T.corner(90);T.edge(e1.ew)});
  return{pts:T.path,holes:T.holes}}
 const P=rpoly(2*n+2,y/2),side=P.side,lx=n%2?x-2*P.hp+side:x-2*P.r+side,b='h',fing=top=='hole';
 const pieces=[{n:'Fundo',...floor('f')}];
 if(top=='lid'){pieces.push({n:'Tampa inferior',...floor('e')},{n:'Tampa superior',...floor('E')})}
 else if(top=='hole')pieces.push({n:'Aro e tampa',...floor('F',true)});
 const walls=[];
 for(let k=0;k<2*n+2;k++){const L=(k==0||k==n+1)?lx:side,c=k%2?'g':'G';walls.push({n:'Parede '+(k+1),L,...wall(L,h,b+c+(fing?'f':'e')+c)})}
 const lens=[lx,...Array(n).fill(side),lx,...Array(n).fill(side)],x0=fl(ang)[0];
 return{sw,x,y,h,n,top,lx,side,ang,t,P,lens,x0,pieces:[...pieces,...walls],nFloor:pieces.length,walls}}
export function abPlace(B){
 const t=B.t,RD=Math.PI/180,Z=[0,0,1],X=[1,0,0],Y=[0,1,0],parts=[],V=[[0,0]];
 B.lens.forEach((L,i)=>{const a=i*B.ang*RD,p=V[V.length-1];V.push([p[0]+L*Math.cos(a),p[1]+L*Math.sin(a)])});V.pop();
 const cx=(Math.min(...V.map(p=>p[0]))+Math.max(...V.map(p=>p[0])))/2,cy=(Math.min(...V.map(p=>p[1]))+Math.max(...V.map(p=>p[1])))/2;
 const zt=B.h+2*t;
 const flo=(q,z)=>{const xs=q.pts.map(p=>p[0]),ys=q.pts.map(p=>p[1]),c=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
  parts.push({n:q.n,pts:q.pts,holes:q.holes,O:[-c[0],-c[1],z],e1:X,e2:Y,e3:Z,g:'b'});return c};
 const P=B.pieces;flo(P[0],t);
 if(B.top=='lid'){flo(P[1],zt-t);flo(P[2],zt)}
 else if(B.top=='hole'){const c=flo(P[1],zt);parts.push({n:'tampa',pts:P[1].holes[0],holes:[],O:[-c[0],-c[1],zt],e1:X,e2:Y,e3:Z,g:'b'})}
 B.walls.forEach((w,k)=>{const a=k*B.ang*RD,d=[Math.cos(a),Math.sin(a)],nn=[d[1],-d[0]],p=[V[k][0]-cx,V[k][1]-cy];
  parts.push({n:w.n,pts:w.pts,holes:w.holes,O:[p[0]-B.x0*d[0],p[1]-B.x0*d[1],0],e1:[d[0],d[1],0],e2:Z,e3:[nn[0],nn[1],0],g:'b'})});
 if(B.sw){const q=v=>[-v[1],v[0],v[2]];parts.forEach(p=>{p.O=q(p.O);p.e1=q(p.e1);p.e2=q(p.e2);p.e3=q(p.e3)})}// largura < profundidade: gira 90°
 return parts}
const near=a=>{const r=a.filter((p,i)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>1e-3),f=r[0],l=r[r.length-1];if(r.length>1&&Math.hypot(f[0]-l[0],f[1]-l[1])<1e-3)r.pop();return r};
function clean(a){let p=near(a),ok=false;while(!ok&&p.length>3){ok=true;for(let i=0;i<p.length;i++){const A=p[(i+p.length-1)%p.length],B=p[i],C=p[(i+1)%p.length],ux=B[0]-A[0],uy=B[1]-A[1],vx=C[0]-B[0],vy=C[1]-B[1];
  if(Math.abs(ux*vy-uy*vx)<1e-7*Math.hypot(ux,uy)*Math.hypot(vx,vy)+1e-12){p.splice(i,1);p=near(p);ok=false;break}}}return p}

/* ---------- peças para cortar ---------- */
// lb: {B,cl|ih|rp|ab}, a caixa calculada. Devolve [{n,pts,holes}], uma entrada por peça
export function lista(lb){ const{B}=lb,r=[],poe=(s,n=s.n,c=s.c||1)=>{for(let k=0;k<c;k++)r.push({n,pts:clean(s.pts),holes:s.holes})}, divs=l=>(l||[]).forEach(s=>poe(s));
 if(lb.ab)B.pieces.forEach(s=>poe(s));
 else if(lb.ih){const N=['Lateral da base','Lateral da tampa','Lateral da base','Lateral da tampa','Frente da base','Traseira da base','Frente da tampa','Traseira da tampa','Fundo','Tampa (topo)'];B.pieces.forEach((s,i)=>poe(s,N[i]));divs(B.divs)}
 else if(lb.rp){poe(B.bp,'Fundo');poe(B.lw,'Lateral inclinada',2);poe(B.fw,'Frente');poe(B.bw,'Traseira');if(B.lid)poe(B.rp,'Tampa inclinada');divs(B.divs)}
 else if(lb.cl)B.S.forEach((s,i)=>poe(s,s.n||['Fundo','Lateral longa','Lateral curta','Tampa'][i]));
 else B.S.forEach(s=>poe(s));
 return r }
// peças do desenho, lado a lado em linhas, das mais altas para as mais baixas
export function pecasDaCaixa(lb,largura=370,folga=2){ const P=lista(lb).map(s=>criarPeca([s.pts,...s.holes].map(p=>({op:'corte',subs:[linha({ini:p[0],seg:p.slice(1),z:true})]})),s.n)).map(p=>{let a=0,b=0;for(const e of p.ents)for(const s of e.subs)for(const q of s.pts){a=Math.max(a,Math.abs(q[0]));b=Math.max(b,Math.abs(q[1]))}return{p,w:2*a,h:2*b}});
 P.sort((a,b)=>b.h-a.h||b.w-a.w); let x=0,y=0,alt=0; for(const q of P){ if(x&&x+q.w>largura){x=0;y-=alt+folga;alt=0} q.p.x=x+q.w/2;q.p.y=y-q.h/2;x+=q.w+folga;alt=Math.max(alt,q.h) } return P }
