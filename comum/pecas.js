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
const mesma=(a,b)=>a.op===b.op&&a.regra===b.regra&&JSON.stringify(a.subs.map(s=>[s.ini,s.seg,s.z]))===JSON.stringify(b.subs.map(s=>[s.ini,s.seg,s.z]));
const areaCx=p=>{const b=limites(p).d;return(b[2]-b[0])*(b[3]-b[1])};
/* A peça de corte sobre a qual o objeto está: a menor que contém a maior parte dele. Duas peças só encostadas não contam. */
export function anfitriao(o,todos){ const b=limites(o).d,A=areaCx(o); let M=null,pts=null; for(const h of todos){ if(h===o||!temCorte(h))continue; const a=areaCx(h); if(a<=A+1e-6||M&&a>=M.a)continue; const c=limites(h).d; if(!cruzaCx(b,c))continue; if(!pts){const P=mundoEnts(o).flatMap(e=>e.subs.flatMap(s=>s.pts)),k=Math.max(1,Math.floor(P.length/80));pts=P.filter((_,i)=>i%k===0);pts.push([(b[0]+b[2])/2,(b[1]+b[3])/2])}
  const[u,v]=giro(h.rot),m=mapa(h),n=pts.filter(([x,y])=>{x-=h.cx;y-=h.cy;return m.v(u*x+v*y,-v*x+u*y)===2}).length; if(n>pts.length/2)M={a,h} } return M&&M.h }
// objetos que devem andar juntos na chapa: a peça com o que está sobre ela, e os agrupados. Devolve listas de ids
export function conjuntos(pecas){ const P=pecas.map(p=>colocar(p,{id:p.id})),uf=new UF(P.length),N=new Map(P.map((p,i)=>[p,i])),G=new Map(); P.forEach((p,i)=>{const h=anfitriao(p,P);if(h)uf.u(i,N.get(h));const g=p.peca.grupo;if(g){if(G.has(g))uf.u(i,G.get(g));else G.set(g,i)}}); const r=new Map(); P.forEach((p,i)=>{const k=uf.f(i);if(!r.has(k))r.set(k,[]);r.get(k).push(p.id)}); return[...r.values()] }
// coloca um desenho novo na chapa, no lugar em que foi desenhado, com os conjuntos já juntados
export function colocarDesenho(pecas,kerf){ const r=pecas.map(p=>colocar(p,{kerf:!!(p.kerf??kerf)})); for(const l of conjuntos(pecas))if(l.length>1){const g=novoId(),S=new Set(l);for(const c of r)if(S.has(c.peca.id))c.grupo=g} return r }
/* Troca as peças da chapa pelas do desenho corrigido. Cada cópia fica onde está, pois a referência é a maior peça de corte de cada
   conjunto; o que mudou de lugar em relação a ela acompanha. A escolha feita para uma linha continua se a linha não mudou.
   conhecidas: ids que o desenho tinha na última troca; as que sumiram dele saem da chapa, e as que a pessoa tirou da chapa não voltam.
   Devolve {chapa,mudaram,sumiram,novas}. */
export function atualizar(chapa,depois,conhecidas=new Set()){ const N=new Map(depois.map(p=>[p.id,p])),na=new Set(chapa.map(c=>c.peca.id)),r={chapa:[],mudaram:[],sumiram:[],novas:[]};
 const nova=p=>!na.has(p.id)&&!conhecidas.has(p.id), D=depois.map(p=>colocar(p,{id:p.id})),I=new Map(D.map(d=>[d.id,d])), I2=new Map(); for(const c of chapa){const k=c.grupo?'g'+c.grupo:'p'+c.id;if(!I2.has(k))I2.set(k,[]);I2.get(k).push(c)}
 // de quem cada objeto novo depende: sobe de anfitrião em anfitrião até achar algo que já está na chapa; agrupados valem como um
 const dono=d=>{ const visto=new Set(); let f=[d]; while(f.length){const o=f.shift();if(visto.has(o.id))continue;visto.add(o.id);if(o!==d&&na.has(o.id))return o.id;const h=anfitriao(o,D);if(h)f.push(h);if(o.peca.grupo)f.push(...D.filter(x=>x.peca.grupo===o.peca.grupo))} return null };
 const deles=new Map(); for(const d of D)if(nova(d.peca)){const k=dono(d);if(k){if(!deles.has(k))deles.set(k,[]);deles.get(k).push(d.peca)}else r.novas.push(d.peca)}
 const R=(g,x,y)=>{const[c,s]=giro(g);return[c*x-s*y,s*x+c*y]}, rel=(a,p)=>{const[x,y]=R(-a.giro,p.x-a.x,p.y-a.y);return{x,y,g:(p.giro-a.giro+720)%360}};
 for(const l of I2.values()){ const V=[]; for(const c of l){if(N.has(c.peca.id))V.push(c);else if(conhecidas.has(c.peca.id))r.sumiram.push(c.id);else r.chapa.push(c)} if(!V.length)continue;
  const ref=V.reduce((a,b)=>(temCorte(b)?1e9:0)+areaCx(b)>(temCorte(a)?1e9:0)+areaCx(a)?b:a), nr=N.get(ref.peca.id), poe=p=>{const q=rel(nr,p),[x,y]=R(ref.rot,q.x,q.y);return{cx:ref.cx+x,cy:ref.cy+y,rot:(ref.rot+q.g)%360}}; let g=ref.grupo;
  const feitas=V.map(c=>{ const n=N.get(c.peca.id),E=new Map(c.peca.ents.map(e=>[e.id,e])),igual=n.ents.length===c.peca.ents.length&&n.ents.every(e=>E.has(e.id)&&mesma(E.get(e.id),e)),itens={}; for(const e of n.ents)if(c.itens[e.id]&&E.has(e.id)&&mesma(E.get(e.id),e))itens[e.id]=c.itens[e.id];
   const a=rel(ref.peca,c.peca),b=rel(nr,n),andou=c!==ref&&(Math.hypot(a.x-b.x,a.y-b.y)>1e-4||Math.abs(a.g-b.g)>1e-6); if(!igual||andou)r.mudaram.push(c.id); return trocar(c,{peca:n,itens,...(andou?poe(n):{})}) });
  const ns=[...new Set(V.map(c=>c.peca.id))].flatMap(i=>deles.get(i)||[]).map(p=>{const q=poe(p);return colocar(p,{x:q.cx,y:q.cy,giro:q.rot,kerf:!!p.kerf})}); if(ns.length){g=g||novoId();r.mudaram.push(...ns.map(c=>c.id));feitas.push(...ns);feitas.forEach(c=>c.grupo=g)} r.chapa.push(...feitas) }
 return r }
