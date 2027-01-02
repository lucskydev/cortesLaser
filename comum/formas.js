// Objetos editáveis da etapa Desenhar: retângulo, elipse, polígono, linha e texto. Cada um vira uma peça do desenho, com a descrição em obj.
import {lerPath,linha} from './geometria.js';
import {novoId} from './pecas.js';
export const FONTES={'sem-serifa':'Sem serifa','com-serifa':'Com serifa',manuscrita:'Manuscrita',estencil:'Estêncil','traco-unico':'Traço único'};
const F={}, CARGA={};
export const fonte=n=>F[n];
export const carregarFonte=n=>F[n]?Promise.resolve(F[n]):CARGA[n]||(CARGA[n]=(async()=>{const r=await fetch(new URL('fontes/'+n+'.json',import.meta.url));if(!r.ok)throw Error('não consegui carregar a fonte');const f=await r.json();f.c=new Map();return F[n]=f})().catch(e=>{delete CARGA[n];throw e}));
/* Texto → linhas em mm. tam é a altura das maiúsculas. A origem é a linha de base da primeira linha, no lado do alinhamento (e, c ou d).
   Devolve {subs,faltam}: faltam são os caracteres que a fonte não tem. */
export function comporTexto({conteudo,fonte:n,tam,alinha='e'}){ const f=F[n]; if(!f)throw Error('a fonte ainda não foi carregada'); const k=tam/f.cap,subs=[],faltam=new Set(); let y=0;
 for(const l of conteudo.split('\n')){ const C=[...l],P=[]; let x=0; C.forEach((c,i)=>{const g=f.g[c];if(!g){faltam.add(c);return}P.push([g,c,x]);x+=g[0]+(f.k[c+C[i+1]]||0)}); const d=alinha==='c'?x/2:alinha==='d'?x:0;
  for(const[g,c,px]of P){ if(!f.c.has(c))f.c.set(c,lerPath(g[1])); for(const s of f.c.get(c)){const r=linha(s,{a:k,b:0,c:0,d:k,e:(px-d)*k,f:y});if(r)subs.push(r)} } y-=f.linha*k } return{subs,faltam:[...faltam]} }
const K=.5522847498, fecha=(ini,seg)=>linha({ini,seg,z:true});
export function retangulo(w,h,r=0){ const a=w/2,b=h/2; r=Math.max(0,Math.min(r,a,b)); if(r<.01)return fecha([-a,-b],[[a,-b],[a,b],[-a,b]]); const c=r*(1-K); return fecha([-a+r,-b],[[a-r,-b],[a-c,-b,a,-b+c,a,-b+r],[a,b-r],[a,b-c,a-c,b,a-r,b],[-a+r,b],[-a+c,b,-a,b-c,-a,b-r],[-a,-b+r],[-a,-b+c,-a+c,-b,-a+r,-b]]) }
export function elipse(w,h){ const a=w/2,b=h/2,u=a*K,v=b*K; return fecha([a,0],[[a,v,u,b,0,b],[-u,b,-a,v,-a,0],[-a,-v,-u,-b,0,-b],[u,-b,a,-v,a,0]]) }
// polígono regular esticado para ocupar w × h
export function poligono(lados,w,h){ const p=Array.from({length:lados},(_,i)=>{const t=Math.PI/2+2*Math.PI*i/lados+(lados%2?0:Math.PI/lados);return[Math.cos(t),Math.sin(t)]}),X=p.map(q=>q[0]),Y=p.map(q=>q[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),q=p.map(([x,y])=>[((x-x0)/(x1-x0)-.5)*w,((y-y0)/(y1-y0)-.5)*h]); return fecha(q[0],q.slice(1)) }
const NOME={ret:'Retângulo',eli:'Elipse',pol:'Polígono',lin:'Linha'};
// monta a peça a partir da descrição, mantendo identificadores, lugar e operação da anterior
export function montarObjeto(obj,ant={},op){ op=op||ant.ents?.[0]?.op||(obj.t==='texto'?'preenche':'corte'); let subs; if(obj.t==='texto'){subs=comporTexto(obj).subs;const tr=F[obj.fonte].traco;if(tr&&op==='preenche')op='grava';else if(!tr&&ant.obj&&F[ant.obj.fonte]?.traco&&op==='grava')op='preenche'} else subs=[obj.t==='ret'?retangulo(obj.w,obj.h,obj.r):obj.t==='eli'?elipse(obj.w,obj.h):poligono(obj.lados,obj.w,obj.h)];
 return{id:ant.id||novoId(),nome:obj.t==='texto'?obj.conteudo.replace(/\s+/g,' ').trim().slice(0,40):NOME[obj.t],x:ant.x??0,y:ant.y??0,giro:ant.giro??0,kerf:ant.kerf??true,...(ant.grupo?{grupo:ant.grupo}:{}),obj,ents:subs.length?[{id:ant.ents?.[0]?.id||novoId(),op,el:ant.ents?.[0]?.el||'f'+novoId(),regra:'nonzero',subs}]:[]} }
// linha por pontos; fecha quando pedido
export function montarLinha(pts,fechada){ let a=1e9,b=1e9,c=-1e9,d=-1e9; for(const[x,y]of pts){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)} const x=(a+c)/2,y=(b+d)/2,q=pts.map(p=>[p[0]-x,p[1]-y]); return{id:novoId(),nome:NOME.lin,x,y,giro:0,kerf:true,ents:[{id:novoId(),op:'corte',el:'f'+novoId(),regra:'nonzero',subs:[linha({ini:q[0],seg:q.slice(1),z:fechada})]}]} }
