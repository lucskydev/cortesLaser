// Arquivos salvos de cada etapa, todos em JSON: .caixa (Gerar), .desenho (Desenhar) e .cortes (Cortar).
// Ler confere tudo antes de devolver: um arquivo danificado nunca chega pela metade à tela nem à máquina.
import {linha} from './geometria.js';
import {OPS,colocar} from './pecas.js';
import {FONTES} from './formas.js';
export const TIPOS={caixa:{ext:'.caixa',nome:'Caixa',etapa:'Gerar'},desenho:{ext:'.desenho',nome:'Desenho',etapa:'Desenhar'},corte:{ext:'.cortes',nome:'Trabalho de corte',etapa:'Cortar'}};
const MARCA='cortes-laser', VERSAO=1;
export const CHAPA={w:380,h:300}; // tamanho inicial; a área da máquina é conferida à parte, no G-code
// limites dos valores de trabalho: [mínimo, máximo]
export const LIM={v:[50,6000],p:[1,100],n:[1,10],intv:[.05,1],sobra:[0,10],kerf:[0,1],espessura:[.1,50],chapa:[10,3000]};

/* ---------- conferência ---------- */
const ruim=m=>{throw Error(m||'o arquivo está danificado.')}, ok=v=>v||ruim();
const N=(v,a=-1e5,b=1e5)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b?v:ruim(), I=(v,l)=>Number.isInteger(N(v,...l))?v:ruim();
const A=(v,m=2e5)=>Array.isArray(v)&&v.length<=m?v:ruim(), T=(v,m=200)=>typeof v==='string'&&v.length<=m?v:ruim(), O=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:ruim();
const ID=v=>/^[\w-]{1,40}$/.test(T(v))?v:ruim(), B=v=>typeof v==='boolean'?v:ruim(), unico=l=>new Set(l.map(x=>x.id)).size===l.length?l:ruim();
const nums=(v,n)=>n.includes(A(v).length)?v.map(x=>N(x)):ruim();

/* ---------- partes ---------- */
const gravaPecas=P=>P.map(p=>({id:p.id,nome:p.nome,x:p.x,y:p.y,giro:p.giro,...(p.kerf!==undefined?{kerf:p.kerf}:{}),...(p.grupo?{grupo:p.grupo}:{}),...(p.obj?{obj:p.obj}:{}),linhas:p.ents.map(e=>({id:e.id,op:e.op,el:e.el,regra:e.regra,...(e.cor?{cor:e.cor}:{}),subs:e.subs.map(s=>[s.z?1:0,s.ini,...s.seg])}))}));
// descrição dos objetos que a etapa Desenhar sabe refazer: texto, retângulo, elipse e polígono
const MM=[.01,1e4], leObj=o=>{ O(o); if(o.t==='texto')return{t:'texto',conteudo:T(o.conteudo,2000),fonte:Object.hasOwn(FONTES,o.fonte)?o.fonte:ruim(),tam:N(o.tam,...MM),alinha:['e','c','d'].includes(o.alinha)?o.alinha:ruim()}; const r={t:['ret','eli','pol'].includes(o.t)?o.t:ruim(),w:N(o.w,...MM),h:N(o.h,...MM)}; if(o.t==='ret')r.r=N(o.r,0,1e4); if(o.t==='pol')r.lados=I(o.lados,[3,60]); return r };
const lePecas=l=>unico(A(l,5000).map(p=>({id:ID(O(p).id),nome:T(p.nome),x:N(p.x),y:N(p.y),giro:N(p.giro,-360,360),...(p.kerf!==undefined?{kerf:B(p.kerf)}:{}),...(p.grupo!==undefined?{grupo:ID(p.grupo)}:{}),...(p.obj!==undefined?{obj:leObj(p.obj)}:{}),ents:unico(A(p.linhas).map(e=>({id:ID(O(e).id),op:OPS.includes(e.op)?e.op:ruim(),el:T(e.el,60),regra:['evenodd','nonzero'].includes(e.regra)?e.regra:ruim(),...(e.cor!==undefined?{cor:T(e.cor,60)}:{}),
  subs:A(e.subs).map(s=>{ok(A(s).length>2&&(s[0]===0||s[0]===1));return linha({z:!!s[0],ini:nums(s[1],[2]),seg:s.slice(2).map(g=>nums(g,[2,6]))})||ruim()})}))).map(e=>e.subs.length?e:ruim())}))).map(p=>p.ents.length?p:ruim());
const leAj=(o,on)=>({...(on?{on:B(O(o).on)}:{}),v:I(O(o).v,LIM.v),p:I(o.p,LIM.p),n:I(o.n,LIM.n)});
const copia=(o,k)=>Object.fromEntries(k.filter(x=>o[x]!==undefined).map(x=>[x,o[x]]));
export function lerMaterial(m){ O(m); return{nome:T(m.nome),espessura:N(m.espessura,...LIM.espessura),kerf:N(m.kerf,...LIM.kerf),grava:leAj(m.grava,1),preenche:leAj(m.preenche,1),corte:leAj(m.corte,1),intv:N(m.intv,...LIM.intv),sobra:N(m.sobra,...LIM.sobra)} }
const leItens=(o,peca)=>{ const E=new Set(peca.ents.map(e=>e.id)),r={}; for(const[k,i]of Object.entries(O(o))){ ok(E.has(k)); O(i); const n={}; if(i.op!==undefined)n.op=OPS.includes(i.op)?i.op:ruim(); for(const c of['v','p','n'])if(i[c]!==undefined)n[c]=I(i[c],LIM[c]); r[k]=n } return r };

/* ---------- cada tipo ---------- */
const GRAVA={
 caixa:d=>({campos:d.campos}),
 desenho:d=>({pecas:gravaPecas(d.pecas)}),
 // leva o desenho inteiro, para abrir na etapa Desenhar mesmo sem o arquivo .desenho
 corte:d=>({desenho:gravaPecas(d.pecas),folha:{w:d.folha.w,h:d.folha.h},material:d.material,chapa:d.chapa.map(c=>({id:c.id,peca:c.peca.id,x:c.cx,y:c.cy,giro:c.rot,kerf:c.kerf,...(c.grupo?{grupo:c.grupo}:{}),itens:Object.fromEntries(Object.entries(c.itens).map(([k,i])=>[k,copia(i,['op','v','p','n'])]))}))}) };
const LE={
 caixa:d=>{ const e=Object.entries(O(d.campos)); ok(e.length&&e.length<200); return{campos:Object.fromEntries(e.map(([k,v])=>[ID(k),typeof v==='number'?N(v):typeof v==='boolean'?v:T(v)]))} },
 desenho:d=>({pecas:lePecas(d.pecas)}),
 corte:d=>{ const pecas=lePecas(d.desenho),P=new Map(pecas.map(p=>[p.id,p])); O(d.folha);
  return{pecas,folha:{w:N(d.folha.w,...LIM.chapa),h:N(d.folha.h,...LIM.chapa)},material:lerMaterial(d.material),chapa:unico(A(d.chapa,5000).map(c=>{const p=ok(P.get(O(c).peca)),q=colocar(p,{id:ID(c.id),x:N(c.x),y:N(c.y),giro:N(c.giro,-360,360),kerf:B(c.kerf),itens:leItens(c.itens,p)});ok(q.forma.ents.length);if(c.grupo!==undefined)q.grupo=ID(c.grupo);return q}))} } };

/* ---------- uso ---------- */
/* tipo 'caixa': {campos:{nome:valor}}. 'desenho': {pecas}. 'corte': {pecas,folha:{w,h},material,chapa}, com as peças colocadas em chapa.
   O texto é conferido antes de ser entregue: não se salva um arquivo que depois não abriria. */
export function salvar(tipo,dados){ const t=JSON.stringify({tipo:MARCA,etapa:tipo,versao:VERSAO,salvo:new Date().toISOString(),...GRAVA[tipo](dados)}); abrir(t,tipo); return t }
// devolve {etapa,...dados}. Com esperado, recusa arquivo de outra etapa
export function abrir(texto,esperado){ let d; try{d=JSON.parse(texto)}catch(e){ruim('o arquivo está danificado ou não é deste programa.')}
 if(!d||d.tipo!==MARCA)ruim('o arquivo não é deste programa.'); if(d.etapa===undefined)ruim('o arquivo é de uma versão antiga e não abre nesta.'); if(!Object.hasOwn(LE,d.etapa))ruim();
 if(!Number.isInteger(d.versao)||d.versao<1)ruim(); if(d.versao>VERSAO)ruim('o arquivo foi salvo por uma versão mais nova. Atualize o programa.');
 if(esperado&&d.etapa!==esperado)ruim(`este é um arquivo da etapa ${TIPOS[d.etapa].etapa} (${TIPOS[d.etapa].ext}).`);
 return{etapa:d.etapa,...LE[d.etapa](d)} }
