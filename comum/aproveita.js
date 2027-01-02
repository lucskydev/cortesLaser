// Aproveitamento da chapa: bordas iguais que se encostam (linha comum) e arranjo automático.
import {caixa,uniao,cruzaCx,dentroPoli,giro} from './geometria.js';
import {tr,sobrepoe,temCorte,limites} from './pecas.js';
export const PERTO=.02; // distância máxima entre duas bordas para serem a mesma linha
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1]}return a/2};
/* Contornos de corte fechados da peça, com o material sempre à esquerda: o de fora em sentido anti-horário e o furo no outro.
   Assim, duas peças encostadas percorrem a borda comum em sentidos opostos. */
export function contornos(forma){ if(forma.cont)return forma.cont; const C=[]; forma.ents.forEach((e,i)=>{if(e.op==='corte')e.subs.forEach((s,j)=>{if(s.closed)C.push({i,j,pts:s.pts,aj:JSON.stringify(e.aj||0)})})});
 for(const c of C){ c.furo=C.reduce((n,o)=>n+(o!==c&&dentroPoli(c.pts[0],o.pts)?1:0),0)%2===1; if(area(c.pts)>0===c.furo)c.pts=[...c.pts].reverse() } return forma.cont=C }
const ligas=p=>p.map((a,i)=>{const b=p[(i+1)%p.length];return[a[0],a[1],b[0],b[1]]});
// trecho de s, em mm a partir do início, que coincide com t percorrido ao contrário
export function trecho(s,t,tol=PERTO){ const dx=s[2]-s[0],dy=s[3]-s[1],l=Math.hypot(dx,dy); if(l<1e-6)return null; const x=dx/l,y=dy/l,px=t[0]-s[0],py=t[1]-s[1],qx=t[2]-s[0],qy=t[3]-s[1]; if(Math.abs(px*y-py*x)>tol||Math.abs(qx*y-qy*x)>tol)return null;
 const a=Math.max(0,qx*x+qy*y),b=Math.min(l,px*x+py*y); return b-a>PERTO?[a,b]:null }
const mundo=p=>{const t=tr(p);return contornos(p.forma).map(c=>({...c,pts:c.pts.map(t)}))};
const borda=p=>mundo(p).flatMap(c=>ligas(c.pts).map(s=>({s,aj:c.aj})));
const desloca=(s,x,y)=>[s[0]+x,s[1]+y,s[2]+x,s[3]+y];
// índice das bordas: horizontais por altura, verticais por posição e as inclinadas à parte
const IDX=new WeakMap(), PAS=4*PERTO, indice=B=>{let r=IDX.get(B);if(!r){r={h:new Map(),v:new Map(),o:[]};for(const b of B){const s=b.s,h=Math.abs(s[1]-s[3])<1e-6,m=h?r.h:Math.abs(s[0]-s[2])<1e-6?r.v:null;if(!m){r.o.push(b);continue}const k=Math.round((h?s[1]:s[0])/PAS);if(!m.has(k))m.set(k,[]);m.get(k).push(b)}IDX.set(B,r)}return r};
// mm em comum entre as bordas A, deslocadas de x,y, e as bordas B
function soma(A,B,x=0,y=0){ const I=indice(B); let m=0; const ve=(s,aj,l)=>{for(const b of l)if(b.aj===aj){const r=trecho(s,b.s);if(r)m+=r[1]-r[0]}};
 for(const a of A){ const s=desloca(a.s,x,y),h=Math.abs(s[1]-s[3])<1e-6,M=h?I.h:Math.abs(s[0]-s[2])<1e-6?I.v:null; if(!M){ve(s,a.aj,I.o);continue} const k=Math.round((h?s[1]:s[0])/PAS); for(let d=-1;d<=1;d++){const l=M.get(k+d);if(l)ve(s,a.aj,l)} } return m }
// quantos mm de corte duas peças colocadas têm em comum
export function emComum(p,q){ if(!temCorte(p)||!temCorte(q))return 0; const a=limites(p).d,b=limites(q).d; return cruzaCx(a,b,2*PERTO)?soma(borda(p),borda(q)):0 }

/* ---------- encostar ao arrastar ---------- */
/* Devolve o pequeno deslocamento [x,y] que encosta as peças em movimento nas paradas, ou null. Vale o que deixa mais borda em comum. */
export function atrair(mov,fixas,tol){ let M=null; for(const p of mov){ if(!temCorte(p))continue; const a=limites(p).d; let P=null; for(const q of fixas){ if(!temCorte(q))continue; const b=limites(q).d; if(!cruzaCx(a,b,tol))continue; P=P||borda(p);
   const perto=(l,c)=>l.filter(({s})=>Math.max(s[0],s[2])>=c[0]-tol&&Math.min(s[0],s[2])<=c[2]+tol&&Math.max(s[1],s[3])>=c[1]-tol&&Math.min(s[1],s[3])<=c[3]+tol), A=perto(P,b),B=perto(borda(q),a), V=new Map(), pos=(x,y,v)=>{if(Math.hypot(x,y)>tol)return;const k=Math.round(x*50)+'|'+Math.round(y*50),e=V.get(k);if(e)e.v+=v;else V.set(k,{x,y,v})};
   for(const{s}of A)for(const{s:t}of B){ pos(t[2]-s[0],t[3]-s[1],1); pos(t[0]-s[2],t[1]-s[3],1); // pontas que coincidem
    const l=Math.hypot(s[2]-s[0],s[3]-s[1]),m=Math.hypot(t[2]-t[0],t[3]-t[1]); if(l<5||m<5)continue; const x=(s[2]-s[0])/l,y=(s[3]-s[1])/l; if((t[2]-t[0])/m*x+(t[3]-t[1])/m*y>-.99999)continue; const d=(t[0]-s[0])*-y+(t[1]-s[1])*x; pos(-y*d,x*d,.5) } // bordas só alinhadas
   for(const c of[...V.values()].sort((a,b)=>b.v-a.v).slice(0,14)){ const g=soma(A,B,c.x,c.y); if(g>=3&&(!M||g>M.g+.01||Math.abs(g-M.g)<=.01&&Math.hypot(c.x,c.y)<Math.hypot(M.x,M.y))&&!mov.some(u=>{const w={...u,cx:u.cx+c.x,cy:u.cy+c.y};return fixas.some(f=>sobrepoe(w,f))}))M={x:c.x,y:c.y,g} } } }
 return M&&[M.x,M.y] }

/* ---------- uma linha só ---------- */
/* C: contornos orientados, no mesmo sistema, com n (número da peça) e aj. Devolve {linhas,cobertos,mm}: as linhas que substituem os
   contornos cobertos, com comum:true nas divididas por duas peças, e o que se deixou de cortar. */
export function unirLinhas(C){ const S=C.map(c=>ligas(c.pts)),B=C.map(c=>caixa([c.pts])),cob=C.map(()=>null); let mm=0;
 for(let i=0;i<C.length;i++)for(let j=0;j<C.length;j++){ if(C[i].n===C[j].n||C[i].aj!==C[j].aj||!cruzaCx(B[i],B[j],2*PERTO))continue; S[i].forEach((s,a)=>{for(const t of S[j]){const r=trecho(s,t);if(r){(cob[i]=cob[i]||S[i].map(()=>[]))[a].push([...r,j]);if(i<j)mm+=r[1]-r[0]}}}) }
 const linhas=[],soltas=[]; C.forEach((c,i)=>{ if(!cob[i])return; const ped=[]; S[i].forEach((s,a)=>{ const l=Math.hypot(s[2]-s[0],s[3]-s[1]),P=u=>u<=PERTO?[s[0],s[1]]:u>=l-PERTO?[s[2],s[3]]:[s[0]+(s[2]-s[0])*u/l,s[1]+(s[3]-s[1])*u/l]; let u=0; for(const[x,y,j]of cob[i][a].sort((p,q)=>p[0]-q[0])){ const x2=Math.max(x,u); if(y-x2<=PERTO)continue; if(x2-u>PERTO)ped.push({p:P(u),q:P(x2),j:-1}); ped.push({p:P(x2),q:P(y),j}); u=y } if(l-u>PERTO)ped.push({p:P(u),q:P(l),j:-1}) });
   // começa em uma mudança de vizinho, para não partir uma linha ao meio
   const k=ped.findIndex((e,x)=>e.j!==ped[(x+ped.length-1)%ped.length].j), O=k>0?ped.slice(k).concat(ped.slice(0,k)):ped, G=[]; for(const e of O){const g=G[G.length-1];if(g&&g.j===e.j)g.pts.push(e.q);else G.push({j:e.j,pts:[e.p,e.q]})}
   for(const g of G){ if(g.j<0)soltas.push({pts:g.pts,i}); else if(i<g.j){const f=k<0&&G.length===1;linhas.push({pts:f?g.pts.slice(0,-1):g.pts,closed:f,comum:true,i})} } });
 // o que sobra de cada peça emenda com o da vizinha e forma o contorno de fora do conjunto
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), E=3*PERTO; while(soltas.length){ const l=soltas.shift(),pts=[...l.pts]; let fim=false; while(!fim){ if(pts.length>3&&d(pts[0],pts[pts.length-1])<E){pts.pop();fim=true;break} let k=-1; soltas.forEach((o,x)=>{if(C[o.i].aj===C[l.i].aj&&d(o.pts[0],pts[pts.length-1])<E&&(k<0||d(o.pts[0],pts[pts.length-1])<d(soltas[k].pts[0],pts[pts.length-1])))k=x}); if(k<0)break; pts.push(...soltas.splice(k,1)[0].pts.slice(1)) } linhas.push({pts,closed:fim,comum:false,i:l.i}) }
 return{linhas,cobertos:cob.map(c=>!!c),mm} }

/* ---------- arranjo automático ---------- */
// junta peças vizinhas pelas bordas mais longas que têm em comum. Cada conjunto: [{p,x,y,r}], em relação à primeira peça
function conjuntos(pecas,W,H,max){ const gira=(p,r)=>({...p,rot:(p.rot+r)%360,cx:0,cy:0}), R=[0,90,180,270], B=pecas.map(p=>R.map(r=>borda(gira(p,r)))), memo=new Map();
 // posições em que b (no giro rb) encosta bem em a (no giro ra)
 const pares=(a,ra,b,rb)=>{ const k=[pecas[a].peca.id,pecas[a].rot,ra,pecas[b].peca.id,pecas[b].rot,rb].join(); if(memo.has(k))return memo.get(k); const V=new Map(); for(const{s:t}of B[a][ra])for(const{s}of B[b][rb]){const l=Math.hypot(s[2]-s[0],s[3]-s[1]),m=Math.hypot(t[2]-t[0],t[3]-t[1]),q=(s[2]-s[0])*(t[2]-t[0])+(s[3]-s[1])*(t[3]-t[1]);if(q>-.99999*l*m)continue;for(const[x,y]of[[t[2]-s[0],t[3]-s[1]],[t[0]-s[2],t[1]-s[3]]]){const c=Math.round(x*50)*1e6+Math.round(y*50),e=V.get(c);if(e)e.v+=Math.min(l,m);else V.set(c,{x,y,v:Math.min(l,m)})}}
  const r=[]; for(const c of[...V.values()].sort((p,q)=>q.v-p.v).slice(0,10)){const g=soma(B[b][rb],B[a][ra],c.x,c.y);if(g>=15&&!sobrepoe({...gira(pecas[b],R[rb]),cx:c.x,cy:c.y},gira(pecas[a],R[ra])))r.push({x:c.x,y:c.y})} memo.set(k,r); return r };
 const resta=new Set(pecas.map((p,i)=>i)),ar=pecas.map(p=>{const b=limites(p).d;return(b[2]-b[0])*(b[3]-b[1])}),out=[]; while(resta.size){ const a=[...resta].sort((i,j)=>ar[j]-ar[i])[0]; resta.delete(a); const C=[{i:a,x:0,y:0,r:0}],cx=c=>{const b=limites({...gira(pecas[c.i],R[c.r]),cx:c.x,cy:c.y}).d;return b}; let U=cx(C[0]);
  while(C.length<max){ let M=null; const vistos=new Set(); for(const i of resta){ const id=pecas[i].peca.id+'|'+pecas[i].rot; if(vistos.has(id))continue; vistos.add(id); for(const c of C)for(let r=0;r<4;r++)for(const q of pares(c.i,c.r,i,r)){ const n={i,x:c.x+q.x,y:c.y+q.y,r},b=cx(n),u=uniao([U,b]),w=u[2]-u[0],h=u[3]-u[1]; if(!(w<=W&&h<=H||w<=H&&h<=W))continue;
      let g=0; for(const o of C)g+=soma(B[i][r],B[o.i][o.r],n.x-o.x,n.y-o.y); const sobra=(w*h-(U[2]-U[0])*(U[3]-U[1])-ar[i])/Math.max(w,h), nota=g-sobra*1.5; if(nota<=5||M&&nota<=M.nota)continue; const z={...gira(pecas[i],R[r]),cx:n.x,cy:n.y}; if(C.some(o=>sobrepoe(z,{...gira(pecas[o.i],R[o.r]),cx:o.x,cy:o.y})))continue; M={n,nota,u} } }
   if(!M)break; C.push(M.n); U=M.u; resta.delete(M.n.i) } out.push(C.map(c=>({p:pecas[c.i],x:c.x,y:c.y,r:R[c.r]}))) }
 return out }
// máscara de um conjunto em células; furos contam como cheios, pois o miolo cai. Devolve trechos [x0,x1) por linha
function mascara(l,cel,folga){ const P=l.flatMap(p=>temCorte(p)&&contornos(p.forma).length?mundo(p).filter(c=>!c.furo).map(c=>c.pts):[(b=>[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]])(limites(p).d)]); for(const p of l)if(temCorte(p)){const b=limites(p).d;for(const e of p.forma.ents)if(e.op!=='corte'||e.subs.some(s=>!s.closed)){P.push([[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]);break}}
 const b=caixa(P); const faz=f=>{ const n=Math.ceil(f/cel),w=Math.ceil((b[2]-b[0])/cel-1e-6)+2*n,h=Math.ceil((b[3]-b[1])/cel-1e-6)+2*n,g=new Uint8Array(w*h),x0=b[0]-n*cel,y0=b[1]-n*cel,disco=[]; for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)if(Math.hypot(Math.max(0,Math.abs(i)-1),Math.max(0,Math.abs(j)-1))*cel<f||!i&&!j)disco.push([i,j]);
  for(const p of P){ for(const s of ligas(p)){const k=Math.max(1,Math.ceil(Math.hypot(s[2]-s[0],s[3]-s[1])/(cel*.7)));for(let i=0;i<=k;i++){const x=Math.min(w-1-n,Math.max(n,Math.floor((s[0]+(s[2]-s[0])*i/k-x0)/cel+1e-7))),y=Math.min(h-1-n,Math.max(n,Math.floor((s[1]+(s[3]-s[1])*i/k-y0)/cel+1e-7)));for(const[u,v]of disco)if(x+u>=0&&x+u<w&&y+v>=0&&y+v<h)g[(y+v)*w+x+u]=1}}
   for(let r=0;r<h;r++){const y=y0+(r+.5)*cel,X=[];for(const s of ligas(p))if(s[1]>y!==s[3]>y)X.push(s[0]+(s[2]-s[0])*(y-s[1])/(s[3]-s[1]));X.sort((p,q)=>p-q);for(let i=0;i+1<X.length;i+=2)for(let c=Math.max(0,Math.round((X[i]-x0)/cel));c<Math.min(w,Math.round((X[i+1]-x0)/cel));c++)g[r*w+c]=1} }
  const t=[]; for(let r=0;r<h;r++)for(let c=0;c<w;c++)if(g[r*w+c]){let e=c;while(e<w&&g[r*w+e])e++;t.push([r,c,e]);c=e} return{t,n,w,h} };
 return{b,cheia:faz(0),larga:faz(folga)} }
/* Arruma pecas na área util {w,h}, sem mexer em fixas. Devolve {lugar:Map(id→{cx,cy,rot}),fora:[ids]}. percurso(p) dá os limites por
   onde a cabeça passa, que precisam caber em maquina. */
export function arrumar(pecas,{w,h,folga=2,fixas=[],comum=false,percurso=p=>limites(p).d,maquina={w,h}}){
 const G=new Map(); for(const p of pecas){const k=p.grupo?'g'+p.grupo:'p'+p.id;if(!G.has(k))G.set(k,[]);G.get(k).push(p)} const grupos=[...G.values()],soltas=grupos.filter(g=>g.length===1&&temCorte(g[0])&&contornos(g[0].forma).length).map(g=>g[0]),resto=grupos.filter(g=>!(g.length===1&&soltas.includes(g[0])));
 const cel=w*h<=13e4?.5:w*h<=1e6?1:2, NX=Math.floor((w-2*folga)/cel+1e-6), NY=Math.floor((h-2*folga)/cel+1e-6), mk=new Map();
 const tenta=(U,ordem,porColuna)=>{ const ac=new Uint8Array(NX*NY),ps=new Int32Array((NX+1)*NY),refaz=(a,b)=>{for(let y=Math.max(0,a);y<Math.min(NY,b);y++){let s=0;for(let x=0;x<NX;x++){ps[y*(NX+1)+x]=s;s+=ac[y*NX+x]}ps[y*(NX+1)+NX]=s}},pinta=(m,x,y)=>{for(const[r,a,b]of m.larga.t){const Y=y+r-m.larga.n;if(Y<0||Y>=NY)continue;ac.fill(1,Y*NX+Math.max(0,Math.min(NX,x+a-m.larga.n)),Y*NX+Math.max(0,Math.min(NX,x+b-m.larga.n)))}refaz(y-m.larga.n,y+m.larga.h)};
  for(const p of fixas){const m=mascara([p],cel,folga);pinta(m,Math.floor((m.b[0]-folga)/cel),Math.floor((m.b[1]-folga)/cel));pinta(m,Math.ceil((m.b[0]-folga)/cel),Math.ceil((m.b[1]-folga)/cel))} refaz(0,NY);
  const r={lugar:new Map(),fora:[],ux:0,uy:0}; for(const u of[...U].sort(ordem)){ let M=null; for(const g of u.giros){ const m=g.m,mw=m.cheia.w,mh=m.cheia.h,x1=NX-mw,y1=NY-mh, q=(x,y)=>{ const bx=folga+x*cel-m.b[0],by=folga+y*cel-m.b[1]; if(g.k[0]+bx<0||g.k[1]+by<0||g.k[2]+bx>maquina.w||g.k[3]+by>maquina.h)return false; for(const[l,a,b]of m.ordem){const o=(y+l)*(NX+1)+x;if(ps[o+b]-ps[o+a])return false}return true };
     const fim=(x,y)=>porColuna?(x+mw)*1e4+y+mh*.1:(y+mh)*1e4+x+mw*.1; busca:if(porColuna){for(let x=0;x<=x1;x++){if(M&&(x+mw)*1e4>M.v)break busca;for(let y=0;y<=y1;y++)if(q(x,y)){const v=fim(x,y);if(!M||v<M.v)M={v,x,y,g};break busca}}}else for(let y=0;y<=y1;y++){if(M&&(y+mh)*1e4>M.v)break busca;for(let x=0;x<=x1;x++)if(q(x,y)){const v=fim(x,y);if(!M||v<M.v)M={v,x,y,g};break busca}} }
   if(!M){r.fora.push(...u.l.map(p=>p.id));continue} const m=M.g.m,dx=folga+M.x*cel-m.b[0],dy=folga+M.y*cel-m.b[1]; pinta(m,M.x,M.y); for(const p of M.g.l)r.lugar.set(p.id,{cx:p.cx+dx,cy:p.cy+dy,rot:p.rot}); r.ux=Math.max(r.ux,(M.x+m.cheia.w)*cel); r.uy=Math.max(r.uy,(M.y+m.cheia.h)*cel) } return r };
 const giros=l=>{ const r=[]; for(const a of[0,90,180,270]){ const[c,s]=giro(a),q=l.map(p=>({...p,cx:c*p.cx-s*p.cy,cy:s*p.cx+c*p.cy,rot:(p.rot+a)%360})),k=l.length===1?l[0].peca.id+'|'+q[0].rot+'|'+!!l[0].kerf+JSON.stringify(l[0].itens):''; let m=mk.get(k); if(!k||!m){m=mascara(q,cel,folga);m.ordem=[...m.cheia.t].sort((p,o)=>(o[2]-o[1])-(p[2]-p[1]));if(k){m.ref=[q[0].cx,q[0].cy];mk.set(k,m)}} if(k&&m.ref&&(m.ref[0]!==q[0].cx||m.ref[1]!==q[0].cy)){const x=q[0].cx-m.ref[0],y=q[0].cy-m.ref[1];m={...m,b:[m.b[0]+x,m.b[1]+y,m.b[2]+x,m.b[3]+y]}} r.push({l:q,m,k:uniao(q.map(percurso))}) } return r };
 const melhor=C=>{ const U=C.map(l=>{const g=giros(l),b=g[0].m.b;return{l,giros:g,a:(b[2]-b[0])*(b[3]-b[1]),m:Math.max(b[2]-b[0],b[3]-b[1]),n:Math.min(b[2]-b[0],b[3]-b[1])}}); let M=null; for(const o of[(a,b)=>b.a-a.a,(a,b)=>b.m-a.m||b.n-a.n,(a,b)=>b.n-a.n||b.m-a.m])for(const c of[false,true]){const r=tenta(U,o,c);r.nota=r.fora.length*1e9+r.ux*r.uy;if(!M||r.nota<M.nota)M=r} return M };
 const sem=()=>melhor([...soltas.map(p=>[p]),...resto]); if(!comum||soltas.length<2)return sem();
 // tenta conjuntos grandes; se não couberem, menores; por fim, peças soltas
 let M=null; const t0=Date.now(); for(const max of[99,5,3,2]){ if(M&&Date.now()-t0>4000)break; const C=conjuntos(soltas,w-2*folga,h-2*folga,max).map(c=>c.map(({p,x,y,r})=>({...p,cx:x,cy:y,rot:(p.rot+r)%360}))),r=melhor([...C,...resto]); if(!M||r.fora.length<M.fora.length)M=r; if(!r.fora.length)return r } const s=sem(); return s.fora.length<M.fora.length?s:M }
