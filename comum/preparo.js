// Prepara as peças colocadas para o G-code: une as que foram juntadas e compensa o kerf.
import {linha,caixa,segs,tocam,Grade,dentroPoli,giro} from './geometria.js';
import {OPS} from './pecas.js';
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
   Peça com linhas de corte que se tocam (linha comum) ou abertas fica como está: um único corte serve aos dois lados. */
function compensar(ents,k){ const L=[]; ents.forEach((e,i)=>{if(e.op==='corte')e.subs.forEach((s,j)=>L.push({i,j,s}))}); if(!L.length)return{ents,ok:true}; if(L.some(l=>!l.s.closed))return{ents,ok:false};
 const g=new Grade(3); for(const l of L)for(const q of segs({subs:[l.s]})){let t=false;g.celulas(q,c=>{if(!t)for(const[o,r]of g.m.get(c)||[])if(o!==l&&tocam(q,r)){t=true;break}});if(t)return{ents,ok:false};g.por(q,[l,q])}
 const novo=new Map(); for(const l of L){ if(ents[l.i].kerf===false)continue; const n=L.reduce((q,o)=>q+(o!==l&&dentroPoli(l.s.pts[0],o.s.pts)?1:0),0),p=deslocar(l.s.pts,n%2?-k/2:k/2); if(!p)return{ents,ok:false}; novo.set(l.i+'|'+l.j,linha({ini:p[0],seg:p.slice(1),z:true})) }
 return{ok:true,ents:ents.map((e,i)=>e.op==='corte'?{...e,subs:e.subs.map((s,j)=>novo.get(i+'|'+j)||s)}:e)} }
// devolve {pecas,semKerf}: peças prontas para gerar() e os ids das que pediam compensação e não puderam receber
export function preparar(chapa,kerf=0){ const U=new Map(),r={pecas:[],semKerf:[]}; for(const p of chapa){const k=p.grupo?'g'+p.grupo:'p'+p.id;if(!U.has(k))U.set(k,[]);U.get(k).push(p)}
 for(const l of U.values()){ let p=l[0];
  if(l.length>1){ // as juntadas viram uma peça só: o furo de uma sai antes do contorno da outra
   const E=l.flatMap(q=>{const[c,s]=giro(q.rot);return q.forma.ents.map(e=>({...e,kerf:!!q.kerf,subs:e.subs.map(t=>linha({...t,z:t.closed},{a:c,b:s,c:-s,d:c,e:q.cx,f:q.cy})).filter(Boolean)}))}),b=caixa(E.flatMap(e=>e.subs.map(s=>s.pts))),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;
   p={id:l[0].id,cx:x,cy:y,rot:0,kerf:l.some(q=>q.kerf),forma:{ents:E.map(e=>({...e,subs:e.subs.map(s=>linha(s,{a:1,b:0,c:0,d:1,e:-x,f:-y})).filter(Boolean)}))}} }
  if(p.kerf&&kerf>0&&p.forma.ents.some(e=>e.op==='corte')){ const c=compensar(p.forma.ents,kerf); if(c.ok)p={...p,forma:{ents:c.ents}}; else r.semKerf.push(...l.filter(q=>q.kerf).map(q=>q.id)) }
  r.pecas.push(p) }
 return r }
// para escreverSVG(): o que vai ser executado, no lugar em que está na chapa
export const paraDesenho=pecas=>pecas.map(p=>({x:p.cx,y:p.cy,giro:p.rot,ents:p.forma.ents.filter(e=>OPS.includes(e.op))}));
