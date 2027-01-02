// Prepara as peças colocadas para o G-code: une as que foram juntadas e compensa o kerf.
import {linha,caixa,uniao,cruzaCx,segs,tocam,Grade,UF,dentroPoli,giro} from './geometria.js';
import {OPS,tr,limites} from './pecas.js';
import {PERTO,contornos,emComum,unirLinhas} from './aproveita.js';
// tira pontos repetidos e os que estão no meio de uma reta, que atrapalham a compensação
function limpar(a){ let p=[...a]; const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]); for(let ok=false;!ok&&p.length>3;){ok=true;for(let i=0;i<p.length&&p.length>3;i++){const n=p.length,A=p[(i+n-1)%n],B=p[i],C=p[(i+1)%n],u=d(A,B),v=d(B,C);
  if(u<1e-3||Math.abs((B[0]-A[0])*(C[1]-B[1])-(B[1]-A[1])*(C[0]-B[0]))<1e-7*u*v&&(B[0]-A[0])*(C[0]-B[0])+(B[1]-A[1])*(C[1]-B[1])>0){p.splice(i,1);ok=false;i--}}} return p }
export const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1]}return a/2};
// desloca um contorno fechado: d positivo cresce, negativo encolhe. Devolve null se ele sumiria
export function deslocar(pts,d){ const p=limpar(pts),n=p.length,A=area(p); if(n<3||!A)return null; const s=A>0?1:-1;
 const nr=i=>{const u=p[i%n],v=p[(i+1)%n],l=Math.hypot(v[0]-u[0],v[1]-u[1]);return[s*(v[1]-u[1])/l,-s*(v[0]-u[0])/l]};
 const r=p.map((q,i)=>{const a=nr(i+n-1),b=nr(i),k=d/Math.max(.2,1+a[0]*b[0]+a[1]*b[1]);return[q[0]+(a[0]+b[0])*k,q[1]+(a[1]+b[1])*k]}), B=area(r);
 if(B*A<=0)return null; if(d<0){const b=caixa([p]),c=caixa([r]);if(c[2]-c[0]>b[2]-b[0]||c[3]-c[1]>b[3]-b[1]||Math.min(b[2]-b[0],b[3]-b[1])<=-2*d)return null} return r }
/* Contorno cresce e furo encolhe metade do kerf. Furo é o que está dentro de um número ímpar de contornos.
   volta: contornos divididos com outra peça, que não mudam mas contam para saber o que é furo.
   Peça com linhas de corte que se tocam (linha comum) ou abertas fica como está: um único corte serve aos dois lados. */
function compensar(ents,k,volta=[]){ const L=[]; ents.forEach((e,i)=>{if(e.op==='corte')e.subs.forEach((s,j)=>L.push({i,j,s}))}); if(!L.length)return{ents,ok:true}; if(L.some(l=>!l.s.closed))return{ents,ok:false};
 const g=new Grade(3); for(const l of L)for(const q of segs({subs:[l.s]})){let t=false;g.celulas(q,c=>{if(!t)for(const[o,r]of g.m.get(c)||[])if(o!==l&&tocam(q,r)){t=true;break}});if(t)return{ents,ok:false};g.por(q,[l,q])}
 const novo=new Map(); for(const l of L){ if(ents[l.i].kerf===false)continue; const n=L.reduce((q,o)=>q+(o!==l&&dentroPoli(l.s.pts[0],o.s.pts)?1:0),0)+volta.reduce((q,c)=>q+(dentroPoli(l.s.pts[0],c)?1:0),0),p=deslocar(l.s.pts,n%2?-k/2:k/2); if(!p)return{ents,ok:false}; novo.set(l.i+'|'+l.j,linha({ini:p[0],seg:p.slice(1),z:true})) }
 return{ok:true,ents:ents.map((e,i)=>e.op==='corte'?{...e,subs:e.subs.map((s,j)=>novo.get(i+'|'+j)||s)}:e)} }
/* Devolve {pecas,semKerf,unidas,mm}: peças prontas para gerar(), os ids das que pediam compensação e não puderam receber, os das que
   dividem linha com outra e quantos mm deixam de ser cortados por isso. */
export function preparar(chapa,kerf=0){ const r={pecas:[],semKerf:[],unidas:[],mm:0},n=chapa.length,uf=new UF(n),G=new Map(),L=chapa.map(p=>limites(p).d),cm=new Set();
 chapa.forEach((p,i)=>{if(p.grupo){if(G.has(p.grupo))uf.u(i,G.get(p.grupo));else G.set(p.grupo,i)}});
 for(let i=0;i<n;i++)for(let j=0;j<i;j++)if(cruzaCx(L[i],L[j],2*PERTO)&&emComum(chapa[i],chapa[j])>.5){uf.u(i,j);cm.add(i).add(j)}
 const U=new Map(); chapa.forEach((p,i)=>{const k=uf.f(i);if(!U.has(k))U.set(k,[]);U.get(k).push(i)});
 for(const I of U.values()){ const l=I.map(i=>chapa[i]); let p=l[0],ok=false;
  if(l.length>1){ // viram uma peça só: o furo de uma sai antes do contorno da outra
   const b=uniao(I.map(i=>L[i])),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2,E=[],C=[]; l.forEach((q,n)=>{ const[c,s]=giro(q.rot),t=tr(q),de=E.length; for(const e of q.forma.ents)E.push({...e,kerf:!!q.kerf,subs:e.subs.map(z=>linha({...z,z:z.closed},{a:c,b:s,c:-s,d:c,e:q.cx-x,f:q.cy-y})).filter(Boolean)}); for(const k of contornos(q.forma))C.push({...k,n,i:k.i+de,pts:k.pts.map(t).map(v=>[v[0]-x,v[1]-y])}) });
   let ents=E; if(I.some(i=>cm.has(i))){ const u=unirLinhas(C),fora=new Set(C.filter((c,k)=>u.cobertos[k]).map(c=>c.i+'|'+c.j)); r.mm+=u.mm; r.unidas.push(...I.filter(i=>cm.has(i)).map(i=>chapa[i].id));
    ents=E.map((e,i)=>({...e,subs:e.subs.filter((s,j)=>!fora.has(i+'|'+j))})).filter(e=>e.subs.length);
    // o contorno dividido fica na medida do desenho; furos e peças soltas do conjunto ainda são compensados
    if(l.some(q=>q.kerf)&&kerf>0){const c=compensar(ents,kerf,C.filter((c,k)=>u.cobertos[k]).map(c=>c.pts));ents=c.ents;if(!c.ok)r.semKerf.push(...l.filter(q=>q.kerf).map(q=>q.id))} ok=true;
    for(const q of u.linhas){const o=E[C[q.i].i],s=linha({ini:q.pts[0],seg:q.pts.slice(1),z:q.closed});if(s)ents.push({op:'corte',el:'',regra:o.regra,ids:[],comum:q.comum,...(o.aj?{aj:o.aj}:{}),subs:[s]})} }
   p={id:l[0].id,cx:x,cy:y,rot:0,kerf:l.some(q=>q.kerf),forma:{ents}} }
  if(!ok&&p.kerf&&kerf>0&&p.forma.ents.some(e=>e.op==='corte')){ const c=compensar(p.forma.ents,kerf); if(c.ok)p={...p,forma:{ents:c.ents}}; else r.semKerf.push(...l.filter(q=>q.kerf).map(q=>q.id)) }
  r.pecas.push(p) }
 return r }
// para escreverSVG(): o que vai ser executado, no lugar em que está na chapa
export const paraDesenho=pecas=>pecas.map(p=>({x:p.cx,y:p.cy,giro:p.rot,ents:p.forma.ents.filter(e=>OPS.includes(e.op))}));
