// Geometria comum às três etapas. Não depende do navegador: tudo em milímetros, com Y para cima.
export const TOL=0.02, TOQUE=0.05; // erro máximo das curvas e distância para considerar que duas linhas se tocam

/* ---------- caminhos ---------- */
// caminho SVG -> lista de subcaminhos com segmentos L e C absolutos
export function lerPath(d){
 const A={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0}, out=[]; let sub=null,x=0,y=0,sx=0,sy=0,pcx=0,pcy=0,pq='';
 // separa em comandos; no arco, as duas opções podem vir coladas ("01")
 const cm=[...d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)];
 const nums=(s,arco)=>{const r=[];let i=0;const num=/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
  for(;;){while(i<s.length&&/[\s,]/.test(s[i]))i++; if(i>=s.length)break;
   if(arco&&(r.length%7===3||r.length%7===4)){if(s[i]!=='0'&&s[i]!=='1')return r;r.push(+s[i++]);continue}
   num.lastIndex=i;const k=num.exec(s);if(!k)break;r.push(+k[0]);i=num.lastIndex} return r};
 const novo=()=>{if(!sub){sub={ini:[x,y],seg:[],closed:false};out.push(sub)}};
 const L=(a,b)=>{novo();sub.seg.push([a,b]);x=a;y=b}, C=(a,b,c,e,f,g)=>{novo();sub.seg.push([a,b,c,e,f,g]);x=f;y=g};
 for(const k of cm){ let c=k[1],r=c===c.toLowerCase(),U=c.toUpperCase(),n=nums(k[2],U==='A'),q=A[U];
  if(U==='Z'){if(sub){sub.closed=true;sub=null}x=sx;y=sy;pq='Z';continue}
  for(let i=0;i+q<=n.length;i+=q){ const a=n.slice(i,i+q),ox=r?x:0,oy=r?y:0;
   if(U==='M'&&i===0){x=a[0]+ox;y=a[1]+oy;sx=x;sy=y;sub=null}
   else if(U==='M'||U==='L')L(a[0]+ox,a[1]+oy);
   else if(U==='H')L(a[0]+ox,y); else if(U==='V')L(x,a[0]+oy);
   else if(U==='C'){pcx=a[2]+ox;pcy=a[3]+oy;C(a[0]+ox,a[1]+oy,pcx,pcy,a[4]+ox,a[5]+oy)}
   else if(U==='S'){const u=pq==='C'||pq==='S'?[2*x-pcx,2*y-pcy]:[x,y];pcx=a[0]+ox;pcy=a[1]+oy;C(u[0],u[1],pcx,pcy,a[2]+ox,a[3]+oy)}
   else if(U==='Q'||U==='T'){let ex,ey;if(U==='Q'){pcx=a[0]+ox;pcy=a[1]+oy;ex=a[2]+ox;ey=a[3]+oy}else{if(pq==='Q'||pq==='T'){pcx=2*x-pcx;pcy=2*y-pcy}else{pcx=x;pcy=y}ex=a[0]+ox;ey=a[1]+oy}
    C(x+2/3*(pcx-x),y+2/3*(pcy-y),ex+2/3*(pcx-ex),ey+2/3*(pcy-ey),ex,ey)}
   else if(U==='A')arco(x,y,a[0],a[1],a[2],a[3],a[4],a[5]+ox,a[6]+oy,L,C);
   pq=U } }
 return out }
export function arco(x1,y1,rx,ry,fi,gr,sw,x2,y2,L,C){
 rx=Math.abs(rx);ry=Math.abs(ry); if(x1===x2&&y1===y2)return; if(!rx||!ry)return L(x2,y2);
 const p=fi*Math.PI/180,c=Math.cos(p),s=Math.sin(p),dx=(x1-x2)/2,dy=(y1-y2)/2,u=c*dx+s*dy,v=-s*dx+c*dy,l=u*u/rx/rx+v*v/ry/ry;
 if(l>1){rx*=Math.sqrt(l);ry*=Math.sqrt(l)}
 const k=(gr===sw?-1:1)*Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*v*v-ry*ry*u*u)/(rx*rx*v*v+ry*ry*u*u))),cu=k*rx*v/ry,cv=-k*ry*u/rx;
 const cx=c*cu-s*cv+(x1+x2)/2,cy=s*cu+c*cv+(y1+y2)/2; let a=Math.atan2((v-cv)/ry,(u-cu)/rx),b=Math.atan2((-v-cv)/ry,(-u-cu)/rx),d=b-a;
 if(sw&&d<0)d+=2*Math.PI; if(!sw&&d>0)d-=2*Math.PI;
 const n=Math.ceil(Math.abs(d)/(Math.PI/4)),e=d/n,t=4/3*Math.tan(e/4),P=(q,w)=>[cx+c*rx*q-s*ry*w,cy+s*rx*q+c*ry*w];
 for(let i=0;i<n;i++){const A=a+i*e,B=A+e,ca=Math.cos(A),sa=Math.sin(A),cb=Math.cos(B),sb=Math.sin(B),f=i===n-1?[x2,y2]:P(cb,sb);C(...P(ca-t*sa,sa+t*ca),...P(cb+t*sb,sb-t*cb),...f)} }
// aplica a matriz e transforma curvas em trechos retos
export function achatar(subs,M){ const T=(x,y)=>[M.a*x+M.c*y+M.e,M.b*x+M.d*y+M.f], r=[];
 for(const s of subs){ let p=T(...s.ini); const pts=[p];
  for(const g of s.seg){ if(g.length===2){p=T(...g);pts.push(p);continue}
   const a=p,b=T(g[0],g[1]),c=T(g[2],g[3]),e=T(g[4],g[5]),q=Math.max(Math.hypot(a[0]-2*b[0]+c[0],a[1]-2*b[1]+c[1]),Math.hypot(b[0]-2*c[0]+e[0],b[1]-2*c[1]+e[1])),n=Math.min(500,Math.max(1,Math.ceil(Math.sqrt(.75*q/TOL))));
   for(let i=1;i<=n;i++){const t=i/n,u=1-t;pts.push([u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*e[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*e[1]])} p=e }
  const l=[pts[0]]; for(const q of pts)if(Math.hypot(q[0]-l[l.length-1][0],q[1]-l[l.length-1][1])>1e-4)l.push(q);
  let f=s.closed; const A=l[0],Z=l[l.length-1]; if(l.length>2&&Math.hypot(A[0]-Z[0],A[1]-Z[1])<.01){l.pop();f=true}
  if(l.length>1)r.push({pts:l,closed:f&&l.length>2}) }
 return r }
/* Linha: {ini,seg,z} é a curva original, em mm, e é o que se salva. pts e closed são os trechos retos, sempre
   recalculados a partir dela: redimensionar não acumula erro, e salvar e abrir dá exatamente o mesmo percurso. */
const r6=v=>Math.round(v*1e6)/1e6+0, ID={a:1,b:0,c:0,d:1,e:0,f:0};
export function linha(s,M=ID){ const T=q=>{const r=[];for(let i=0;i<q.length;i+=2)r.push(r6(M.a*q[i]+M.c*q[i+1]+M.e),r6(M.b*q[i]+M.d*q[i+1]+M.f));return r};
 const c={ini:T(s.ini),seg:s.seg.map(T),closed:!!(s.z??s.closed)}, p=achatar([c],ID)[0]; return p?{ini:c.ini,seg:c.seg,z:c.closed,pts:p.pts,closed:p.closed}:null }
export function chave(s){ let p=s.pts.map(q=>Math.round(q[0]*100)+','+Math.round(q[1]*100)); const jt=a=>a.join(' ');
 if(!s.closed){const a=jt(p),b=jt([...p].reverse());return'a'+(a<b?a:b)}
 let mn=0;for(let i=1;i<p.length;i++)if(p[i]<p[mn])mn=i; const r=p.slice(mn).concat(p.slice(0,mn)), v=[r[0]].concat(r.slice(1).reverse()),a=jt(r),b=jt(v);return'f'+(a<b?a:b) }

/* ---------- medidas e vizinhança ---------- */
export function caixa(ps){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of ps)for(const q of p){if(q[0]<a)a=q[0];if(q[0]>c)c=q[0];if(q[1]<b)b=q[1];if(q[1]>d)d=q[1]}return[a,b,c,d]}
export const uniao=l=>l.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[1e9,1e9,-1e9,-1e9]);
export const cruzaCx=(a,b,f=0)=>a[0]<b[2]+f&&b[0]<a[2]+f&&a[1]<b[3]+f&&b[1]<a[3]+f;
export function segs(e){const r=[];for(const s of e.subs){const p=s.pts;for(let i=1;i<p.length;i++)r.push([p[i-1][0],p[i-1][1],p[i][0],p[i][1]]);if(s.closed)r.push([p[p.length-1][0],p[p.length-1][1],p[0][0],p[0][1]])}return r}
export function dPS(x,y,s){const dx=s[2]-s[0],dy=s[3]-s[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/l)):0;return Math.hypot(x-s[0]-t*dx,y-s[1]-t*dy)}
export const lado=(s,x,y)=>((s[2]-s[0])*(y-s[1])-(s[3]-s[1])*(x-s[0]))/(Math.hypot(s[2]-s[0],s[3]-s[1])||1);
export function cruza(a,b,f){const p=lado(a,b[0],b[1]),q=lado(a,b[2],b[3]);if(!(p>f&&q<-f||p<-f&&q>f))return false;const u=lado(b,a[0],a[1]),v=lado(b,a[2],a[3]);return u>f&&v<-f||u<-f&&v>f}
export const tocam=(a,b)=>cruza(a,b,0)||dPS(a[0],a[1],b)<TOQUE||dPS(a[2],a[3],b)<TOQUE||dPS(b[0],b[1],a)<TOQUE||dPS(b[2],b[3],a)<TOQUE;
export class Grade{ constructor(c){this.c=c;this.m=new Map()}
 celulas(s,f,eps=TOQUE){const c=this.c,x0=Math.min(s[0],s[2])-eps,x1=Math.max(s[0],s[2])+eps,i0=Math.floor(x0/c),i1=Math.floor(x1/c),dx=s[2]-s[0];
  for(let i=i0;i<=i1;i++){let a=Math.min(s[1],s[3]),b=Math.max(s[1],s[3]);if(Math.abs(dx)>1e-9&&i1>i0){const t=v=>s[1]+(s[3]-s[1])*Math.max(0,Math.min(1,(v-s[0])/dx)),p=t(i*c-eps),q=t((i+1)*c+eps);a=Math.min(p,q);b=Math.max(p,q)}
   for(let j=Math.floor((a-eps)/c),e=Math.floor((b+eps)/c);j<=e;j++)f(i*73856093^j*19349663)}}
 por(s,d){this.celulas(s,k=>{let l=this.m.get(k);if(!l)this.m.set(k,l=[]);l.push(d)})} }
// mapa de "dentro / parede / fora" das linhas de corte; funciona também com linhas soltas que fecham uma área
export class Mapa{ constructor(ss){ const b=caixa(ss.map(s=>[[s[0],s[1]],[s[2],s[3]]])), r=this.r=Math.max(.25,Math.min(2,Math.max(b[2]-b[0],b[3]-b[1])/500)); this.ss=ss;
  this.x=b[0]-2*r;this.y=b[1]-2*r;const w=this.w=Math.ceil((b[2]-b[0])/r)+5,h=this.h=Math.ceil((b[3]-b[1])/r)+5,d=this.d=new Uint8Array(w*h).fill(2);
  for(const s of ss){const n=Math.ceil(Math.hypot(s[2]-s[0],s[3]-s[1])/(r/3))+1;for(let i=0;i<=n;i++)d[this.i(s[0]+(s[2]-s[0])*i/n,s[1]+(s[3]-s[1])*i/n)]=1}
  const pl=[0];d[0]=0;while(pl.length){const k=pl.pop(),c=k%w;if(c>0&&d[k-1]===2){d[k-1]=0;pl.push(k-1)}if(c<w-1&&d[k+1]===2){d[k+1]=0;pl.push(k+1)}if(k>=w&&d[k-w]===2){d[k-w]=0;pl.push(k-w)}if(k+w<d.length&&d[k+w]===2){d[k+w]=0;pl.push(k+w)}}
  this.rep=[];const q=[];for(let k=w;k<d.length-w;k++)if(d[k]===2&&d[k-1]===2&&d[k+1]===2&&d[k-w]===2&&d[k+w]===2)q.push(k);const ps=Math.max(1,Math.floor(q.length/60));for(let i=0;i<q.length;i+=ps)this.rep.push(this.c(q[i]%w,q[i]/w|0)) }
 i(x,y){const a=Math.floor((x-this.x)/this.r),b=Math.floor((y-this.y)/this.r);return a<0||b<0||a>=this.w||b>=this.h?-1:b*this.w+a}
 c(a,b){return[this.x+(a+.5)*this.r,this.y+(b+.5)*this.r]}
 v(x,y){const k=this.i(x,y);return k<0?0:this.d[k]}
 dentro(x,y){ const v=this.v(x,y),r=this.r; if(v===0)return false; if(v===2&&[-r,0,r].every(i=>[-r,0,r].every(j=>this.v(x+i,y+j)===2)))return true; // perto da borda, mede de verdade
  if(this.ss.some(s=>dPS(x,y,s)<.1))return false;
  const a=Math.floor((x-this.x)/this.r),b=Math.floor((y-this.y)/this.r);
  for(let n=1;n<4;n++)for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){if(Math.max(Math.abs(i),Math.abs(j))!==n)continue;const p=this.c(a+i,b+j),w=this.v(...p);if(w===1)continue;const t=[x,y,p[0],p[1]];if(!this.ss.some(s=>tocam(t,s)))return w===2}
  return false } }
export class UF{constructor(n){this.p=Array.from({length:n},(_,i)=>i)}f(i){while(this.p[i]!==i)i=this.p[i]=this.p[this.p[i]];return i}u(a,b){this.p[this.f(a)]=this.f(b)}}
export function dentroPoli(q,p){let d=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>q[1])!==(p[j][1]>q[1])&&q[0]<(p[j][0]-p[i][0])*(q[1]-p[i][1])/(p[j][1]-p[i][1])+p[i][0])d=!d;return d}
export const giro=a=>{a=((a%360)+360)%360;const k=Math.round(a/90);return Math.abs(a-k*90)<1e-9?[[1,0],[0,1],[-1,0],[0,-1]][k%4]:[Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180)]};
