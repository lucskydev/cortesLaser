// Peças: um desenho é uma lista de peças; a chapa tem peças colocadas, que apontam para as do desenho.
import {linha,caixa,uniao,cruzaCx,segs,cruza,tocam,Grade,Mapa,UF,giro} from './geometria.js';
export const OPS=['grava','preenche','corte'];
export const novoId=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('');

/* ---------- desenho ---------- */
// junta o que se toca e o que está dentro de um contorno de corte; devolve as peças
export function agrupar(ents,soltas=true){ const n=ents.length,uf=new UF(n),cx=ents.map(e=>caixa(e.subs.map(s=>s.pts))),sg=ents.map(segs),g=new Grade(3);
 for(let i=0;i<n;i++)for(const s of sg[i]){ g.celulas(s,k=>{for(const[j,t]of g.m.get(k)||[])if(uf.f(i)!==uf.f(j)&&tocam(s,t))uf.u(i,j)}); g.por(s,[i,s]) }
 if(soltas){ const el=new Map(); ents.forEach((e,i)=>{if(e.el&&e.op!=='corte'){if(el.has(e.el))uf.u(i,el.get(e.el));else el.set(e.el,i)}}) }
 const gp=()=>{const m=new Map();for(let i=0;i<n;i++){const r=uf.f(i);if(!m.has(r))m.set(r,[]);m.get(r).push(i)}return[...m.values()].map(l=>({l,cx:uniao(l.map(i=>cx[i])),corte:l.some(i=>ents[i].op==='corte')}))};
 let G=gp();
 for(const A of G){ if(!A.corte)continue; const B=G.filter(b=>b!==A&&uf.f(b.l[0])!==uf.f(A.l[0])&&b.cx[0]>=A.cx[0]-.1&&b.cx[1]>=A.cx[1]-.1&&b.cx[2]<=A.cx[2]+.1&&b.cx[3]<=A.cx[3]+.1); if(!B.length)continue;
  const m=new Mapa(A.l.filter(i=>ents[i].op==='corte').flatMap(i=>sg[i]));
  for(const b of B){const ps=b.l.flatMap(i=>ents[i].subs.flatMap(s=>s.pts)),p=Math.max(1,Math.floor(ps.length/60));let ok=true;for(let i=0;i<ps.length&&ok;i+=p)ok=m.v(...ps[i])>=1;if(ok)uf.u(b.l[0],A.l[0])} }
 if(soltas){ G=gp().filter(a=>!a.corte); // gravações sem corte em volta: juntas se agrupadas no Inkscape ou a até 5 mm
  const gr=new Map(); for(const a of G)for(const i of a.l)if(ents[i].gr){if(gr.has(ents[i].gr))uf.u(i,gr.get(ents[i].gr));else gr.set(ents[i].gr,i)}
  for(let i=0;i<G.length;i++)for(let j=0;j<i;j++)if(cruzaCx(G[i].cx,G[j].cx,5))uf.u(G[i].l[0],G[j].l[0]) }
 return gp().map(a=>a.l.map(i=>ents[i])) }

/* Peça do desenho: {id,nome,x,y,giro,ents}. As linhas ficam em coordenadas da própria peça, e a origem não muda quando
   ela é editada: por isso a peça corrigida volta ao mesmo lugar da chapa.
   ents: {id,op,el,regra,cor?,subs}. el é o objeto de origem no SVG; cor só existe quando a operação não veio da cor padrão. */
export function criarPecas(ents,nome=''){ return agrupar(ents).map(l=>criarPeca(l,nome)) }
export function criarPeca(l,nome=''){ const b=caixa(l.flatMap(e=>e.subs.map(s=>s.pts))),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2,M={a:1,b:0,c:0,d:1,e:-x,f:-y};
 return{id:novoId(),nome,x,y,giro:0,ents:l.map(e=>({id:novoId(),op:e.op,el:String(e.el??''),regra:e.regra==='evenodd'?'evenodd':'nonzero',...(e.cor?{cor:e.cor}:{}),subs:e.subs.map(s=>linha(s,M)).filter(Boolean)})).filter(e=>e.subs.length)} }
// muda o tamanho a partir das curvas; a origem e os identificadores continuam os mesmos
export const escalar=(p,sx,sy)=>({...p,ents:p.ents.map(e=>({...e,subs:e.subs.map(s=>linha(s,{a:sx,b:0,c:0,d:sy,e:0,f:0})).filter(Boolean)})).filter(e=>e.subs.length)});

/* ---------- peças colocadas ---------- */
/* itens: escolhas feitas na etapa Cortar para linhas desta cópia, {idDaLinha:{op?,v?,p?,n?}}: operação, velocidade, potência e vezes.
   Os objetos são tratados como imutáveis: para mudar peca ou itens, use trocar(), que refaz a forma. */
export function colocar(peca,{id=novoId(),x=peca.x,y=peca.y,giro:g=peca.giro,itens={},kerf=false}={}){ return{id,peca,cx:x,cy:y,rot:g,itens,kerf,forma:montar(peca,itens)} }
export const trocar=(p,m)=>{const q={...p,...m};q.forma=montar(q.peca,q.itens);return q};
// aplica as escolhas; linhas do mesmo objeto que viram preenchimento são preenchidas juntas, para o miolo de um "O" continuar vazio
function montar(peca,itens){ const ents=[],fill=new Map();
 for(const e of peca.ents){ const{op=e.op,...aj}=itens[e.id]||{}, n={...e,op,ids:[e.id]}; if(Object.keys(aj).length)n.aj=aj;
  if(op!=='preenche'){ents.push(n);continue}
  n.subs=e.subs.filter(s=>s.pts.length>2).map(s=>({...s,closed:true})); if(!n.subs.length)continue;
  const k=e.el?e.el+JSON.stringify([aj.v,aj.p,aj.n]):e.id, a=fill.get(k); if(a){a.subs=a.subs.concat(n.subs);a.ids.push(e.id)}else{fill.set(k,n);ents.push(n)} }
 return{ents} }
export function tr(p){const[c,s]=giro(p.rot);return q=>[p.cx+c*q[0]-s*q[1],p.cy+s*q[0]+c*q[1]]}
export const mundoEnts=p=>{const t=tr(p);return p.forma.ents.map(e=>({...e,subs:e.subs.map(s=>({closed:s.closed,pts:s.pts.map(t)}))}))};
// d: limites do desenho; m: percurso da cabeça, que no preenchimento passa da borda pela sobra lateral
export function limites(p,sobra=0){ const f=p.forma; f.lims=f.lims||{}; const k=p.rot+'|'+sobra; let r=f.lims[k]; if(!r){ const t=tr({cx:0,cy:0,rot:p.rot}); let a=[1e9,1e9,-1e9,-1e9],m=a;
  for(const e of f.ents){const b=caixa(e.subs.map(s=>s.pts.map(t)));a=uniao([a,b]);m=uniao([m,e.op==='preenche'?[b[0]-sobra,b[1],b[2]+sobra,b[3]]:b])} r=f.lims[k]={a,m} }
 const d=b=>[b[0]+p.cx,b[1]+p.cy,b[2]+p.cx,b[3]+p.cy]; return{d:d(r.a),m:d(r.m)} }
export const temCorte=p=>p.forma.tc??(p.forma.tc=p.forma.ents.some(e=>e.op==='corte'));
export const mapa=p=>p.forma.mapa||(p.forma.mapa=new Mapa(p.forma.ents.filter(e=>e.op==='corte').flatMap(segs)));
// a linha faz parte do contorno externo da peça?
export function naBorda(p,t){ const m=mapa(p); return segs({subs:[t]}).some(g=>[.25,.5,.75].some(u=>{const a=g[0]+(g[2]-g[0])*u,b=g[1]+(g[3]-g[1])*u;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(m.v(a+i*m.r,b+j*m.r)===0)return true;return false})) }
export function sobrepoe(A,B){ if(!temCorte(A)||!temCorte(B))return false; const la=limites(A).d,lb=limites(B).d; if(!cruzaCx(la,lb,-.05))return false;
 const ta=tr(A),tb=tr(B),inv=p=>{const[c,s]=giro(p.rot);return q=>{const x=q[0]-p.cx,y=q[1]-p.cy;return[c*x+s*y,-s*x+c*y]}},ia=inv(A),ib=inv(B),ma=mapa(A),mb=mapa(B);
 const em=(m,t,i,o)=>{for(const r of m.rep)if(o.dentro(...i(t(r))))return true;const ps=Math.max(1,Math.floor(m.ss.length/3000));for(let k=0;k<m.ss.length;k+=ps){const s=m.ss[k];if(o.dentro(...i(t([s[0],s[1]])))||o.dentro(...i(t([(s[0]+s[2])/2,(s[1]+s[3])/2]))))return true}return false};
 if(em(ma,ta,ib,mb)||em(mb,tb,ia,ma))return true;
 const z=[Math.max(la[0],lb[0]),Math.max(la[1],lb[1]),Math.min(la[2],lb[2]),Math.min(la[3],lb[3])],W=(m,t)=>m.ss.map(s=>[...t([s[0],s[1]]),...t([s[2],s[3]])]).filter(s=>Math.min(s[0],s[2])<=z[2]&&Math.max(s[0],s[2])>=z[0]&&Math.min(s[1],s[3])<=z[3]&&Math.max(s[1],s[3])>=z[1]);
 const g=new Grade(3);for(const s of W(ma,ta))g.por(s,s);for(const s of W(mb,tb)){let r=false;g.celulas(s,k=>{if(!r)for(const t of g.m.get(k)||[])if(cruza(s,t,.05)){r=true;break}});if(r)return true}
 return false }

/* ---------- volta do desenho ---------- */
/* Troca as peças da chapa pelas do desenho corrigido, sem tirar nada do lugar. A escolha feita para uma linha continua se a linha
   não mudou. Devolve {chapa,mudaram,sumiram,novas}: ids das colocadas que mudaram e das retiradas, e peças ainda fora da chapa. */
const mesma=(a,b)=>a.op===b.op&&a.regra===b.regra&&JSON.stringify(a.subs.map(s=>[s.ini,s.seg,s.z]))===JSON.stringify(b.subs.map(s=>[s.ini,s.seg,s.z]));
export function atualizar(chapa,antes,depois){ const N=new Map(depois.map(p=>[p.id,p])),V=new Set(antes.map(p=>p.id)),r={chapa:[],mudaram:[],sumiram:[],novas:depois.filter(p=>!V.has(p.id))};
 for(const c of chapa){ const n=N.get(c.peca.id); if(!n){r.sumiram.push(c.id);continue}
  const E=new Map(c.peca.ents.map(e=>[e.id,e])), igual=n.ents.length===c.peca.ents.length&&n.ents.every(e=>E.has(e.id)&&mesma(E.get(e.id),e)); if(!igual)r.mudaram.push(c.id);
  const itens={}; for(const e of n.ents)if(c.itens[e.id]&&E.has(e.id)&&mesma(E.get(e.id),e))itens[e.id]=c.itens[e.id]; r.chapa.push(trocar(c,{peca:n,itens})) }
 return r }
