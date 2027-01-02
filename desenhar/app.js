// Etapa Desenhar: formas, linhas, textos e figuras SVG, sobre peças vindas do gerador, de outro programa ou do zero.
import {caixa,uniao,segs,dPS,giro,linha} from '../comum/geometria.js';
import {lerSVG,escreverSVG} from '../comum/svg.js';
import {novoId,criarPecas,criarPeca,colocar,trocar,escalar,mundoEnts,limites,temCorte,mapa,anfitriao} from '../comum/pecas.js';
import {abrir,salvar,CHAPA,LIM} from '../comum/arquivos.js';
import {FONTES,fonte,carregarFonte,comporTexto,montarObjeto,montarLinha} from '../comum/formas.js';
import {enviar,atender} from '../comum/passagem.js';
const $=i=>document.getElementById(i), NS='http://www.w3.org/2000/svg', OPS=['preenche','grava','corte'], T=$('tela');

/* =====================  1. DESENHO  ===================== */
// pecas: objetos do desenho, no formato das peças colocadas: {id,peca,cx,cy,rot,forma}. Para mudar o conteúdo, use novo()
let pecas=[], sel=new Set(), hist=[], fut=[], avisos=[], FOLHA={...CHAPA}, F='sel';
// ids que o Cortar já conhece deste desenho: assim ele sabe o que foi apagado aqui
let noCortar=new Set();
const objeto=p=>colocar(p,{id:p.id}), novo=(o,peca)=>({...trocar(o,{peca}),cx:peca.x,cy:peca.y,rot:peca.giro}), atual=o=>({...o.peca,x:o.cx,y:o.cy,giro:o.rot}), desenho=()=>pecas.map(atual);
const foto=()=>({p:pecas.map(p=>({...p})),s:[...sel],f:FOLHA}), volta=f=>{pecas=f.p.map(p=>({...p}));sel=new Set(f.s);if(FOLHA!==f.f){FOLHA=f.f;mostraFolha()}};
function acao(f){hist.push(foto());if(hist.length>200)hist.shift();fut=[];const a=FOLHA;f();if(a!==FOLHA)mostraFolha();mudou()}
function desfazer(){if(!hist.length)return;fut.push(foto());volta(hist.pop());mudou()}
function refazer(){if(!fut.length)return;hist.push(foto());volta(fut.pop());mudou()}
const esc=()=>pecas.filter(p=>sel.has(p.id)), grupoDe=p=>p.peca.grupo;
const juntas=ids=>{const g=new Set(pecas.filter(p=>grupoDe(p)&&ids.includes(p.id)).map(grupoDe));return pecas.filter(p=>ids.includes(p.id)||g.has(grupoDe(p))).map(p=>p.id)};
const cx=l=>uniao(l.map(p=>limites(p).d)), troca=f=>{pecas=pecas.map(p=>sel.has(p.id)?f(p):p)};
const poe=l=>{pecas.push(...l);sel=new Set(l.map(p=>p.id))};

/* ---------- tamanho e giro ---------- */
// peça com outro tamanho, sempre a partir da original; o texto só muda por igual e os cantos do retângulo mantêm o raio
function esticar(p,sx,sy){ const o=p.obj; if(!o)return escalar(p,sx,sy); if(o.t==='texto')return montarObjeto({...o,tam:Math.max(.1,o.tam*sx)},p); return montarObjeto({...o,w:Math.max(.05,o.w*Math.abs(sx)),h:Math.max(.05,o.h*Math.abs(sy))},p) }
const local=p=>p.forma.loc||(p.forma.loc=caixa(p.forma.ents.flatMap(e=>e.subs.map(s=>s.pts)))), R=(g,x,y)=>{const[c,s]=giro(g);return[c*x-s*y,s*x+c*y]};
// estica o objeto o mantendo parado o ponto a, em coordenadas dele
function esticaEm(o,sx,sy,a){ const n=novo(o,esticar(atual(o),sx,sy)),[x,y]=R(o.rot,a[0]*(1-sx),a[1]*(1-sy)); n.cx=o.cx+x;n.cy=o.cy+y; return n }
function girar(g){const s=esc();if(!s.length)return;acao(()=>{const b=cx(s),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;troca(p=>{const[u,v]=R(g,p.cx-x,p.cy-y);return{...p,cx:x+u,cy:y+v,rot:((p.rot+g)%360+360)%360}})})}
function espelhar(h){ const s=esc(); if(!s.length)return; acao(()=>{const b=cx(s),mx=b[0]+b[2],my=b[1]+b[3]; troca(p=>{ const q=atual(p); let n=q; if(!q.obj||q.obj.t==='texto'){n=escalar(q,-1,1);delete n.obj} n=novo(p,n); n.rot=(((h?-p.rot:180-p.rot)%360)+360)%360; if(h)n.cx=mx-p.cx;else n.cy=my-p.cy; return n })}) }
function moverPor(dx,dy){if(sel.size)acao(()=>troca(p=>({...p,cx:p.cx+dx,cy:p.cy+dy})))}
function duplicar(){const s=esc();if(!s.length)return;acao(()=>{const G=new Map();poe(s.map(p=>{const q={...atual(p),id:novoId(),ents:p.peca.ents.map(e=>({...e,id:novoId()}))};if(q.grupo){if(!G.has(q.grupo))G.set(q.grupo,novoId());q.grupo=G.get(q.grupo)}q.x+=5;q.y-=5;return objeto(q)}))})}
function excluir(){if(sel.size)acao(()=>{pecas=pecas.filter(p=>!sel.has(p.id));sel=new Set()})}
const comGrupo=(p,g)=>{const q={...atual(p)};if(g)q.grupo=g;else delete q.grupo;return novo(p,q)};
function agrupa(){if(esc().length>1)acao(()=>{const g=novoId();troca(p=>comGrupo(p,g))})}
function desagrupa(){if(esc().some(grupoDe))acao(()=>troca(p=>comGrupo(p,null)))}
// cada linha da figura vira um objeto
function desmontar(){ const s=esc().filter(podeDesmontar); if(!s.length)return; acao(()=>{ const nv=[]; for(const p of s){ const E=mundoEnts(p); p.forma.ents.forEach((e,i)=>{const M=giro(p.rot),S=e.subs.map(t=>linha({...t,z:t.closed},{a:M[0],b:M[1],c:-M[1],d:M[0],e:p.cx,f:p.cy})).filter(Boolean);if(S.length)nv.push(objeto({...criarPeca([{...e,subs:S}],p.peca.nome),kerf:!!p.peca.kerf}))}) } const X=new Set(s.map(p=>p.id)); pecas=pecas.filter(p=>!X.has(p.id)); poe(nv) }) }
const podeDesmontar=p=>p.peca.ents.length>1;
function mudaOp(op){ let retas=0; const s=esc(); if(!s.length)return; acao(()=>troca(p=>{const q=atual(p);return novo(p,{...q,ents:q.ents.map(e=>{if(op==='preenche'&&(!e.subs.some(s=>s.pts.length>2)||fonteTraco(q))){retas++;return e}const{cor,...r}=e;return{...r,op}})})})); if(retas)$('opn').textContent=s.some(p=>fonteTraco(p.peca))?'A fonte de traço único não tem área para preencher.':'Linha reta não tem área para preencher.' }
const fonteTraco=p=>p.obj?.t==='texto'&&p.obj.fonte==='traco-unico';
// alinha com o maior da seleção; um objeto ou grupo sozinho, com a peça sobre a qual está ou com a folha
function referencia(){ const s=esc(),U=unidades(s); if(!s.length)return null; if(U.length>1){const m=U.reduce((a,b)=>{const A=cx(a),B=cx(b);return(B[2]-B[0])*(B[3]-B[1])>(A[2]-A[0])*(A[3]-A[1])?b:a});return{b:cx(m),fixo:new Set(m.map(p=>p.id)),t:'Alinha com o maior objeto da seleção.'}}
 const S=new Set(s),h=s.map(p=>anfitriao(p,pecas.filter(q=>!S.has(q)))).find(Boolean); return h?{b:limites(h).d,fixo:new Set(),t:'Alinha com a peça embaixo: '+(h.peca.nome||'peça')+'.'}:{b:[0,0,FOLHA.w,FOLHA.h],fixo:new Set(),t:'Alinha com a folha. Selecione mais de um para alinhar entre si.'} }
const unidades=s=>{const m=new Map();for(const p of s){const k=grupoDe(p)||p.id;if(!m.has(k))m.set(k,[]);m.get(k).push(p)}return[...m.values()]};
function alinha(k){ const r=referencia(); if(!r)return; acao(()=>{ for(const u of unidades(esc())){ if(u.some(p=>r.fixo.has(p.id)))continue; const b=cx(u),d={ae:[r.b[0]-b[0],0],ad:[r.b[2]-b[2],0],ach:[(r.b[0]+r.b[2]-b[0]-b[2])/2,0],ab:[0,r.b[1]-b[1]],at:[0,r.b[3]-b[3]],acv:[0,(r.b[1]+r.b[3]-b[1]-b[3])/2]}[k],S=new Set(u.map(p=>p.id)); pecas=pecas.map(p=>S.has(p.id)?{...p,cx:p.cx+d[0],cy:p.cy+d[1]}:p) } }) }

/* ---------- inserir figura ---------- */
// entra no centro da peça selecionada, ou da folha; se for maior que a peça, é reduzida para caber
async function inserir(arqs){ const alvo=esc().filter(temCorte).sort((a,b)=>{const A=limites(a).d,B=limites(b).d;return(B[2]-B[0])*(B[3]-B[1])-(A[2]-A[0])*(A[3]-A[1])})[0]; const ant=foto(); let entrou=null;
 for(const a of arqs){ const av=[]; try{ const t=await a.text(); let P; if(/\.desenho$/i.test(a.name))P=abrir(t,'desenho').pecas.map(p=>({...p,id:novoId()})); else{ const r=lerSVG(t); av.push(...r.av.filter(x=>!/texto.? ignorado/.test(x))); P=[...criarPecas(r.ents,a.name).map(p=>({...p,kerf:false})),...await textosDoSVG(r.lt,av)] }
   if(!P.length){avisos.push({arq:a.name,av:[...av,'O arquivo não tem linhas nem preenchimentos.']});continue}
   if(P.length>1){const g=novoId();P=P.map(p=>({...p,grupo:p.grupo||g}))} let l=P.map(objeto),b=cx(l); const r=alvo?limites(alvo).d:[0,0,FOLHA.w,FOLHA.h],w=b[2]-b[0],h=b[3]-b[1],k=alvo?Math.min(1,.8*(r[2]-r[0])/w,.8*(r[3]-r[1])/h):1;
   if(k<1){l=l.map(o=>{const n=esticaEm(o,k,k,[0,0]);n.cx=b[0]+(o.cx-b[0])*k;n.cy=b[1]+(o.cy-b[1])*k;return n});b=cx(l);av.push('A figura foi reduzida para '+nf(k*100,0)+'% para caber na peça.')}
   const dx=(r[0]+r[2]-b[0]-b[2])/2,dy=(r[1]+r[3]-b[1]-b[3])/2; l.forEach(o=>{o.cx+=dx;o.cy+=dy}); poe(l); entrou=l }
  catch(e){console.warn(e);av.push('Não consegui abrir: '+e.message)} avisos=avisos.filter(x=>x.arq!==a.name); if(av.length)avisos.push({arq:a.name,av}) }
 if(entrou){hist.push(ant);fut=[]} ferramenta('sel'); mudou() }
async function textosDoSVG(lt,av){ const r=[]; for(const t of lt||[]){ await carregarFonte(t.fonte); const p=montarObjeto({t:'texto',conteudo:t.conteudo,fonte:t.fonte,tam:Math.max(.1,t.tam),alinha:'e'}); if(p.ents.length)r.push({...p,x:t.x,y:t.y,giro:((t.giro%360)+360)%360,kerf:false}) } if(r.length)av.push((r.length>1?r.length+' textos tiveram a fonte trocada':'1 texto teve a fonte trocada')+' pela mais parecida daqui. Confira o tamanho e o lugar.'); return r }

/* =====================  2. TELA  ===================== */
let vista={x:-14,y:-CHAPA.h-12,w:CHAPA.w+26,h:CHAPA.h+28}, arr=null, tDica=0, LIN=null;
const nf=(v,d=1)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
function zoom(f,cx,cy){const w=Math.max(8,Math.min(9000,vista.w*f));f=w/vista.w;if(cx==null){cx=vista.x+vista.w/2;cy=vista.y+vista.h/2}vista={x:cx-(cx-vista.x)*f,y:cy-(cy-vista.y)*f,w,h:vista.h*f};aplicaVista()}
const ponto=e=>{const m=$('tela').getScreenCTM().inverse(),q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);return[q.x,-q.y]};
const pxmm=()=>1/$('tela').getScreenCTM().a;
const escH=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
function desenhoDe(f){ if(!f.svg)f.svg=OPS.map(o=>{const d=f.ents.filter(e=>e.op===o).map(e=>[e.regra,e.subs.map(s=>'M'+s.pts.map(p=>p[0].toFixed(3)+' '+p[1].toFixed(3)).join('L')+(s.closed?'Z':'')).join('')]);
  return o==='preenche'?d.map(x=>`<path class="${o}" fill-rule="${x[0]==='evenodd'?'evenodd':'nonzero'}" d="${x[1]}"/>`).join(''):d.length?`<path class="${o}" d="${d.map(x=>x[1]).join('')}"/>`:''}).join(''); return f.svg }
function aplicaVista(){T.setAttribute('viewBox',[vista.x,vista.y,vista.w,vista.h].join(' '));desenhaMarcas();desenhaRegua()}
function verTudo(){ const b=pecas.length?uniao([[0,0,FOLHA.w,FOLHA.h],cx(pecas)]):[0,0,FOLHA.w,FOLHA.h]; vista={x:b[0]-14,y:-b[3]-12,w:b[2]-b[0]+26,h:b[3]-b[1]+28}; aplicaVista() }
function desenhaFolha(){ const{w:W,h:H}=FOLHA,K='vector-effect="non-scaling-stroke"',fina=Math.max(W,H)<=1000,g=(d,c)=>`<path d="${d}" stroke="${c}" ${K}/>`; let s=`<rect width="${W}" height="${H}" fill="#fbfaf7" stroke="#7d7390" stroke-width="1.5" ${K}/>`; for(let x=10;x<W;x+=10)if(fina||!(x%50))s+=g(`M${x} 0V${H}`,x%50?'#eeebf2':'#dcd6e6'); for(let y=10;y<H;y+=10)if(fina||!(y%50))s+=g(`M0 ${y}H${W}`,y%50?'#eeebf2':'#dcd6e6'); $('mesa').innerHTML=s;
 let t='';const p=fina?50:Math.ceil(Math.max(W,H)/1000)*100;for(let x=0;x<=W;x+=p)t+=`<text x="${x}" y="8" text-anchor="middle">${x}</text>`;for(let y=p;y<=H;y+=p)t+=`<text x="-2.5" y="${-y+2}" text-anchor="end">${y}</text>`;$('rot').innerHTML=`<g font-size="6" fill="#39423e">${t}</g>` }
function mostraFolha(){$('fw').value=FOLHA.w;$('fh').value=FOLHA.h;desenhaFolha()}
const nos=new Map();
function desenhaPecas(){ const G=$('pecas'),vivos=new Set(); for(const p of pecas){ let n=nos.get(p.id); if(!n){n=document.createElementNS(NS,'g');n.setAttribute('class','pc cv');nos.set(p.id,n)} if(n._f!==p.forma){n.innerHTML=desenhoDe(p.forma);n._f=p.forma} vivos.add(p.id); const[c,s]=giro(p.rot);n.setAttribute('transform',`matrix(${c} ${s} ${-s} ${c} ${p.cx} ${p.cy})`); if(n.parentNode!==G)G.append(n) }
 for(const[i,n]of nos)if(!vivos.has(i)){n.remove();nos.delete(i)} desenhaMarcas() }
/* ---------- alças ---------- */
// quadro da seleção: um objeto usa o próprio giro; vários, um quadro reto que só muda por igual
function quadro(){ const s=esc(); if(!s.length||F!=='sel'||REG)return null; if(s.length===1){const p=s[0],b=local(p);return{b,g:p.rot,x:p.cx,y:p.cy,um:p}} return{b:cx(s),g:0,x:0,y:0,um:null} }
function alcas(Q){ const[a,b,c,d]=Q.b,k=pxmm(),L=[],so=!Q.um||Q.um.peca.obj?.t==='texto'; for(const hx of[-1,0,1])for(const hy of[-1,0,1]){ if(!hx&&!hy||so&&(!hx||!hy))continue; if(c-a<1e-3&&hx||d-b<1e-3&&hy)continue; L.push({hx,hy,l:[hx<0?a:hx?c:(a+c)/2,hy<0?b:hy?d:(b+d)/2]}) } L.push({gira:true,l:[(a+c)/2,d+26*k]}); for(const h of L){const[x,y]=R(Q.g,...h.l);h.m=[Q.x+x,Q.y+y]} return L }
function desenhaMarcas(){ let s=''; const k=pxmm(),V='vector-effect="non-scaling-stroke"'; const q=(p,c)=>{const b=local(p),P=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]].map(v=>{const[x,y]=R(p.rot,...v);return(p.cx+x)+' '+(p.cy+y)});return`<path d="M${P.join('L')}Z" fill="${c}14" stroke="${c}" stroke-width="1.5" ${V}/>`};
 for(const p of esc())s+=q(p,'#5b3f8c'); const Q=!arr||arr.t==='alca'?quadro():null; if(Q){ if(!Q.um){const b=Q.b;s+=`<rect x="${b[0]}" y="${b[1]}" width="${b[2]-b[0]}" height="${b[3]-b[1]}" fill="none" stroke="#5b3f8c" stroke-dasharray="6 4" ${V}/>`} const A=alcas(Q),g=A[A.length-1],[tx,ty]=R(Q.g,(Q.b[0]+Q.b[2])/2,Q.b[3]); s+=`<path d="M${Q.x+tx} ${Q.y+ty}L${g.m.join(' ')}" stroke="#5b3f8c" ${V}/>`; for(const h of A)s+=h.gira?`<circle class="alca" cx="${h.m[0]}" cy="${h.m[1]}" r="${6*k}"/>`:`<rect class="alca" x="${h.m[0]-4.5*k}" y="${h.m[1]-4.5*k}" width="${9*k}" height="${9*k}"/>` }
 if(arr&&arr.t==='laco'){const a=arr.a,b=arr.b;s+=`<rect x="${Math.min(a[0],b[0])}" y="${Math.min(a[1],b[1])}" width="${Math.abs(a[0]-b[0])}" height="${Math.abs(a[1]-b[1])}" fill="#5b3f8c22" stroke="#5b3f8c" stroke-dasharray="4 3" ${V}/>`}
 if(arr&&arr.t==='cria'&&arr.p)s+=`<g transform="translate(${arr.p.x} ${arr.p.y})"><path d="M${arr.p.ents[0].subs[0].pts.map(v=>v.join(' ')).join('L')}Z" fill="none" stroke="#e00000" stroke-width="1.4" ${V}/></g>`;
 if(LIN){const P=[...LIN.p,...(LIN.m?[LIN.m]:[])];s+=`<path d="M${P.map(v=>v.join(' ')).join('L')}" fill="none" stroke="#e00000" stroke-width="1.4" ${V}/>`+LIN.p.map((v,i)=>`<circle cx="${v[0]}" cy="${v[1]}" r="${(i?3:5)*k}" fill="${i?'#e00000':'#fff'}" stroke="#e00000" ${V}/>`).join('')}
 $('marcas').innerHTML=s }
function dicaF(t){$('dicaf').hidden=!t;$('dicaf').textContent=t||''}

/* ---------- ímã: grade, objetos e folha ---------- */
function linhasGuia(fora){ const X=[0,FOLHA.w/2,FOLHA.w],Y=[0,FOLHA.h/2,FOLHA.h]; for(const p of pecas)if(!fora.has(p.id)){const b=limites(p).d;X.push(b[0],(b[0]+b[2])/2,b[2]);Y.push(b[1],(b[1]+b[3])/2,b[3])} return{X,Y} }
function guias(x,y){ const v=vista; $('guias').innerHTML=(x!=null?`<line x1="${x}" x2="${x}" y1="${-v.y}" y2="${-v.y-v.h}"/>`:'')+(y!=null?`<line y1="${y}" y2="${y}" x1="${v.x}" x2="${v.x+v.w}"/>`:'') }
const maisPerto=(v,L,t)=>{let m=null;for(const l of L){const d=l-v;if(Math.abs(d)<t&&(!m||Math.abs(d)<Math.abs(m.d)))m={d,l}}return m};
// um ponto que está sendo desenhado
function ima(q,e,G,fora){ if(e.altKey){guias();return q} G=G||linhasGuia(fora||new Set()); const t=6*pxmm(),a=$('io').checked?maisPerto(q[0],G.X,t):null,b=$('io').checked?maisPerto(q[1],G.Y,t):null,g=$('ig').checked; guias(a&&a.l,b&&b.l); return[a?a.l:g?Math.round(q[0]):q[0],b?b.l:g?Math.round(q[1]):q[1]] }
// um conjunto que está sendo movido: bordas e centro
function imaMover(b,dx,dy,e,G){ if(e.altKey){guias();return[dx,dy]} const t=6*pxmm(),f=(v,L)=>v.map(x=>maisPerto(x,L,t)).filter(Boolean).sort((p,q)=>Math.abs(p.d)-Math.abs(q.d))[0],a=$('io').checked?f([b[0]+dx,(b[0]+b[2])/2+dx,b[2]+dx],G.X):null,c=$('io').checked?f([b[1]+dy,(b[1]+b[3])/2+dy,b[3]+dy],G.Y):null,g=$('ig').checked; guias(a&&a.l,c&&c.l); return[a?dx+a.d:g?Math.round(b[0]+dx)-b[0]:dx,c?dy+c.d:g?Math.round(b[1]+dy)-b[1]:dy] }

/* ---------- régua ---------- */
let REG=null, pontosR=null; // REG: {a,b,vivo,mira}
function pontosRegua(){ if(pontosR)return pontosR; const{w:fx,h:fy}=FOLHA,P=[[0,0],[fx,0],[0,fy],[fx,fy]].map(q=>[...q,'canto da folha']),S=[[0,0,fx,0],[fx,0,fx,fy],[fx,fy,0,fy],[0,fy,0,0]];
 for(const p of pecas){ for(const e of mundoEnts(p)){ for(const q of segs(e))S.push(q); for(const t of e.subs){ const v=t.pts,n=v.length; if(t.closed){const b=caixa([v]);P.push([(b[0]+b[2])/2,(b[1]+b[3])/2,'centro'])} for(let i=0;i<n;i++){ if(!t.closed&&(i===0||i===n-1)){P.push([...v[i],'ponta']);continue} const a=v[(i+n-1)%n],b=v[(i+1)%n],m=v[i],x1=m[0]-a[0],y1=m[1]-a[1],x2=b[0]-m[0],y2=b[1]-m[1]; if(Math.abs(Math.atan2(x1*y2-y1*x2,x1*x2+y1*y2))>.35)P.push([...m,'canto']) } } } const l=limites(p).d; P.push([(l[0]+l[2])/2,(l[1]+l[3])/2,'centro do objeto']) }
 return pontosR={P,S} }
function gruda(q){ const{P,S}=pontosRegua(),r=9*pxmm(); let m=null; for(const p of P){const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<r&&(!m||d<m.d))m={d,x:p[0],y:p[1],t:p[2]}} if(m)return m;
 for(const s of S){const d=dPS(q[0],q[1],s);if(d<r&&(!m||d<m.d)){const dx=s[2]-s[0],dy=s[3]-s[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((q[0]-s[0])*dx+(q[1]-s[1])*dy)/l)):0;m={d,x:s[0]+t*dx,y:s[1]+t*dy,t:'linha'}}} return m||{x:q[0],y:q[1],t:''} }
function regua(on){ REG=on?{a:null,b:null,vivo:false,mira:null}:null; $('med').setAttribute('aria-pressed',on); $('area').classList.toggle('mede',on); T.style.cursor=''; desenhaRegua(); desenhaMarcas() }
function pontoRegua(e){ const m=gruda(ponto(e)); if(e.shiftKey&&REG.a&&REG.vivo){if(Math.abs(m.x-REG.a.x)>=Math.abs(m.y-REG.a.y))m.y=REG.a.y;else m.x=REG.a.x} return m }
function desenhaRegua(){ const L=$('leitura'); L.hidden=!REG; if(!REG){$('regua').innerHTML='';return} const k=pxmm(),{a,b,mira}=REG; let s='';
 if(mira)s+=`<circle cx="${mira.x}" cy="${-mira.y}" r="${(mira.t?6:3)*k}" fill="none" stroke="#1f4f8f" stroke-width="${1.6*k}"/>`;
 if(a&&b){ const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),u=d?[-dy/d,dx/d]:[0,1],t=7*k,mx=(a.x+b.x)/2,my=(a.y+b.y)/2,tx=nf(d,2)+' mm',w=(tx.length*8+14)*k,cy=-my-16*k*(Math.abs(dx)>=Math.abs(dy)?1:0),cx=mx+(Math.abs(dx)>=Math.abs(dy)?0:w/2+8*k);
  const ln=`M${a.x} ${-a.y}L${b.x} ${-b.y}`+[a,b].map(p=>`M${p.x-u[0]*t} ${-(p.y-u[1]*t)}L${p.x+u[0]*t} ${-(p.y+u[1]*t)}`).join('');
  s+=`<path d="${ln}" stroke="#fff" stroke-width="${5*k}" fill="none"/><path d="${ln}" stroke="#1f4f8f" stroke-width="${2*k}" fill="none"/><rect x="${cx-w/2}" y="${cy-11*k}" width="${w}" height="${22*k}" rx="${4*k}" fill="#1f4f8f"/><text x="${cx}" y="${cy+5*k}" font-size="${14*k}" text-anchor="middle" fill="#fff" font-weight="600">${tx}</text>`;
  L.innerHTML=`<b>${tx}</b><br>Horizontal ${nf(Math.abs(dx),2)} · Vertical ${nf(Math.abs(dy),2)}` } else L.textContent=a?'Clique no segundo ponto.':'Clique no primeiro ponto.'+(mira&&mira.t?' Aqui: '+mira.t+'.':'');
 $('regua').innerHTML=s }

/* =====================  3. FERRAMENTAS  ===================== */
const DICAS={lin:'Clique em cada ponto. Clique no primeiro para fechar, ou Enter para terminar.',ret:'Arraste para desenhar. Shift faz um quadrado.',eli:'Arraste para desenhar. Shift faz um círculo.',pol:'Arraste para desenhar. Depois ajuste o número de lados.',txt:'Clique onde o texto começa.'};
function ferramenta(f){ if(REG&&f!=='sel')regua(false); if(LIN&&f!=='lin')LIN=null; F=f; for(const b of $('fer').children)b.setAttribute('aria-pressed',b.dataset.f===f); $('area').classList.toggle('cria',f!=='sel'); dicaF(DICAS[f]); guias(); desenhaMarcas() }
function forma(a,b,igual){ let w=b[0]-a[0],h=b[1]-a[1]; if(igual){const m=Math.max(Math.abs(w),Math.abs(h));w=Math.sign(w||1)*m;h=Math.sign(h||1)*m} const W=Math.abs(w),H=Math.abs(h); if(W<.2||H<.2)return null; const o=F==='ret'?{t:'ret',w:W,h:H,r:0}:F==='eli'?{t:'eli',w:W,h:H}:{t:'pol',w:W,h:H,lados:6}; return{...montarObjeto(o),x:a[0]+w/2,y:a[1]+h/2} }
function fimLinha(fecha){ const P=LIN&&LIN.p; LIN=null; if(P&&P.length>1)acao(()=>poe([objeto(montarLinha(P,fecha&&P.length>2))])); ferramenta('sel'); painel() }
async function criaTexto(q){ ferramenta('sel'); try{await carregarFonte('sem-serifa')}catch(e){avisa('Texto',e.message);return} acao(()=>poe([objeto({...montarObjeto({t:'texto',conteudo:'Texto',fonte:'sem-serifa',tam:10,alinha:'e'}),x:q[0],y:q[1]})])); setTimeout(()=>{$('tx').focus();$('tx').select()}) }
function avisa(a,t){avisos=avisos.filter(x=>x.arq!==a);avisos.push({arq:a,av:[t]});painel()}
const ret45=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),g=Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])/(Math.PI/4))*Math.PI/4;return[a[0]+d*Math.cos(g),a[1]+d*Math.sin(g)]};
// objeto sob o ponteiro: perto de uma linha, dentro de um corte fechado ou no quadro de um preenchimento. Vale o menor
function alvo(q){ const f=5*pxmm(); let m=null; for(const p of pecas){const b=limites(p).d;if(q[0]<b[0]-f||q[0]>b[2]+f||q[1]<b[1]-f||q[1]>b[3]+f)continue; const[x,y]=R(-p.rot,q[0]-p.cx,q[1]-p.cy),l=local(p); const den=x>=l[0]-f&&x<=l[2]+f&&y>=l[1]-f&&y<=l[3]+f; if(!den)continue; if(p.peca.obj?.t==='texto'||p.forma.ents.some(e=>e.op==='preenche')||temCorte(p)&&mapa(p).v(x,y)===2||p.forma.ents.some(e=>segs(e).some(s=>dPS(x,y,s)<f))){const a=(l[2]-l[0])*(l[3]-l[1]);if(!m||a<=m.a)m={p,a}}} return m&&m.p }

/* ---------- mouse ---------- */
T.addEventListener('pointerdown',e=>{ T.focus({preventScroll:true}); const q=ponto(e); if(e.button===1||e.button===2){arr={t:'vista',x:e.clientX,y:e.clientY,v:{...vista}};T.setPointerCapture(e.pointerId);e.preventDefault();return} if(e.button||arr)return;
 if(REG){const m=pontoRegua(e);if(!REG.a||!REG.vivo){REG.a=m;REG.b=null;REG.vivo=true}else{REG.b=m;REG.vivo=false}desenhaRegua();return}
 if(F==='lin'){ let m=LIN&&LIN.p.length&&e.shiftKey?ret45(LIN.p[LIN.p.length-1],q):ima(q,e); if(LIN&&LIN.p.length>2&&Math.hypot(q[0]-LIN.p[0][0],q[1]-LIN.p[0][1])<9*pxmm()){fimLinha(true);return} if(!LIN)LIN={p:[],m:null}; const u=LIN.p[LIN.p.length-1]; if(!u||Math.hypot(u[0]-m[0],u[1]-m[1])>.01)LIN.p.push(m); desenhaMarcas(); return }
 if(F==='txt'){criaTexto(ima(q,e));return}
 T.setPointerCapture(e.pointerId); if(F!=='sel'){arr={t:'cria',a:ima(q,e),G:linhasGuia(new Set())};return}
 const Q=quadro(); if(Q){const h=alcas(Q).find(h=>Math.hypot(h.m[0]-q[0],h.m[1]-q[1])<9*pxmm()); if(h){arr={t:'alca',h,Q,f:foto(),o:new Map(esc().map(p=>[p.id,p])),G:linhasGuia(sel),mv:false};return}}
 const p=alvo(q),soma=e.shiftKey||e.ctrlKey||e.metaKey; if(p){ const J=juntas([p.id]); if(soma){const on=sel.has(p.id);J.forEach(i=>on?sel.delete(i):sel.add(i))}else if(!sel.has(p.id))sel=new Set(J); if(sel.has(p.id)){const s=esc();arr={t:'move',a:q,b:cx(s),f:foto(),o:new Map(s.map(p=>[p.id,p])),G:linhasGuia(sel),mv:false}} }
 else{arr={t:'laco',a:q,b:q,base:soma?new Set(sel):new Set()};sel=new Set(arr.base)} desenhaMarcas();painel() });
function esticaAlca(q,e){ const{h,Q,o}=arr,um=Q.um; const c=e.altKey||Q.g%90?q:ima(q,e,arr.G); const[x,y]=R(-Q.g,c[0]-Q.x,c[1]-Q.y),b=Q.b,a=[h.hx>0?b[0]:h.hx<0?b[2]:(b[0]+b[2])/2,h.hy>0?b[1]:h.hy<0?b[3]:(b[1]+b[3])/2]; let sx=h.hx?Math.max(.1,(x-a[0])*h.hx)/(b[2]-b[0]||1):1,sy=h.hy?Math.max(.1,(y-a[1])*h.hy)/(b[3]-b[1]||1):1;
 if(!um||um.peca.obj?.t==='texto'||h.hx&&h.hy&&(e.shiftKey!==$('prop').checked))sx=sy=Math.max(sx,sy); if(um){const n=esticaEm(o.get(um.id),sx,sy,a);pecas=pecas.map(p=>p.id===um.id?n:p);return}
 pecas=pecas.map(p=>{const v=o.get(p.id);if(!v)return p;const n=novo(v,esticar(atual(v),sx,sx));n.cx=a[0]+(v.cx-a[0])*sx;n.cy=a[1]+(v.cy-a[1])*sx;return n}) }
function giraAlca(q,e){ const{Q,o}=arr,l=[...o.values()],b=Q.um?null:Q.b,c=Q.um?(()=>{const[x,y]=R(Q.g,(Q.b[0]+Q.b[2])/2,(Q.b[1]+Q.b[3])/2);return[Q.x+x,Q.y+y]})():[(b[0]+b[2])/2,(b[1]+b[3])/2]; let g=Math.atan2(q[1]-c[1],q[0]-c[0])*180/Math.PI-90-Q.g; const fim=Q.g+g; g=(e.altKey?fim:Math.round(fim/(e.shiftKey?45:5))*(e.shiftKey?45:5))-Q.g; guias(); pecas=pecas.map(p=>{const v=o.get(p.id);if(!v)return p;const[x,y]=R(g,v.cx-c[0],v.cy-c[1]);return{...v,cx:c[0]+x,cy:c[1]+y,rot:((v.rot+g)%360+360)%360}}) }
T.addEventListener('pointermove',e=>{ const q=ponto(e); if(REG&&!arr){const m=pontoRegua(e);REG.mira=m;if(REG.vivo)REG.b=m;desenhaRegua();return} if(!arr){ if(F==='lin'&&LIN){LIN.m=e.shiftKey?ret45(LIN.p[LIN.p.length-1],q):ima(q,e);desenhaMarcas()}else if(F!=='sel')ima(q,e);else{const Q=quadro(),h=Q&&alcas(Q).find(h=>Math.hypot(h.m[0]-q[0],h.m[1]-q[1])<9*pxmm());T.style.cursor=h?(h.gira?'grab':'pointer'):''} return }
 if(arr.t==='vista'){const k=pxmm();vista.x=arr.v.x-(e.clientX-arr.x)*k;vista.y=arr.v.y-(e.clientY-arr.y)*k;aplicaVista();return}
 if(arr.t==='cria'){arr.p=forma(arr.a,ima(q,e,arr.G),e.shiftKey);desenhaMarcas();if(arr.p){const b=caixa([arr.p.ents[0].subs[0].pts]);dicaF(nf(b[2]-b[0])+' × '+nf(b[3]-b[1])+' mm')}return}
 if(arr.t==='move'){ let dx=q[0]-arr.a[0],dy=q[1]-arr.a[1]; if(!arr.mv&&Math.hypot(dx,dy)<3*pxmm())return; arr.mv=true; if(e.shiftKey)Math.abs(dx)>Math.abs(dy)?dy=0:dx=0; const d=imaMover(arr.b,dx,dy,e,arr.G); if(e.shiftKey){if(!dx)d[0]=0;if(!dy)d[1]=0} pecas=pecas.map(p=>{const v=arr.o.get(p.id);return v?{...v,cx:v.cx+d[0],cy:v.cy+d[1]}:p}); desenhaPecas();painel();return }
 if(arr.t==='alca'){arr.mv=true;arr.h.gira?giraAlca(q,e):esticaAlca(q,e);desenhaPecas();painel();return}
 arr.b=q;const a=arr.a,b=[Math.min(a[0],q[0]),Math.min(a[1],q[1]),Math.max(a[0],q[0]),Math.max(a[1],q[1])];sel=new Set(arr.base);for(const p of pecas){const l=limites(p).d;if(l[0]>=b[0]&&l[1]>=b[1]&&l[2]<=b[2]&&l[3]<=b[3])sel.add(p.id)}sel=new Set(juntas([...sel]));desenhaMarcas();painel() });
function solta(cancela){ const a=arr; arr=null; guias(); if(!a)return; if(a.t==='cria'){ if(!cancela){const p=a.p||(a.p=forma(a.a,[a.a[0]+30,a.a[1]+(F==='ret'?20:30)],false));acao(()=>poe([objeto(p)]))} ferramenta('sel'); painel(); return } if((a.t==='move'||a.t==='alca')&&a.mv){if(cancela)volta(a.f);else{hist.push(a.f);fut=[]}mudou()}else{desenhaMarcas();painel()} }
T.addEventListener('pointerup',()=>solta(false));T.addEventListener('pointercancel',()=>solta(true));T.addEventListener('contextmenu',e=>e.preventDefault());
T.addEventListener('dblclick',()=>{ if(F==='lin'){fimLinha(false);return} const s=esc(); if(s.length===1&&s[0].peca.obj?.t==='texto'){$('tx').focus();$('tx').select()} });
T.addEventListener('wheel',e=>{e.preventDefault();const q=ponto(e);zoom(Math.exp(Math.max(-1,Math.min(1,e.deltaY/300))),q[0],-q[1])},{passive:false});

/* =====================  4. PAINEL  ===================== */
function painel(){ const s=esc(),n=s.length,um=n===1?s[0]:null,o=um&&um.peca.obj,b=n&&cx(s); $('tsel').textContent=n?(um?(um.peca.nome||'1 objeto'):unidades(s).length===1?'Grupo com '+n+' objetos':n+' objetos selecionados'):'Nada selecionado';
 const pv=(i,v)=>{$(i).disabled=v==null;if(document.activeElement!==$(i)||v==null)$(i).value=v==null?'':+(+v).toFixed(2)},l=um&&local(um); pv('px',n?b[0]:null);pv('py',n?b[1]:null);pv('pa',um?um.rot:null);pv('pw',n?(um?l[2]-l[0]:b[2]-b[0]):null);pv('ph',n?(um?l[3]-l[1]:b[3]-b[1]):null);
 $('prop').disabled=!n||!um||o?.t==='texto'; const enc=s.some(p=>temCorte(p)&&!p.peca.obj&&p.peca.nome!=='Linha'&&p.peca.kerf); $('tam').textContent=n?(enc?'Peça de encaixe: mudar o tamanho estraga os encaixes.':um&&um.rot%90?'Largura e altura valem antes do giro.':!um?'Vários objetos mudam de tamanho por igual.':''):pecas.length?'Clique em um objeto ou arraste em volta de vários.':'';
 $('ptx').hidden=o?.t!=='texto'; if(o?.t==='texto'){ const v=(i,x)=>{if(document.activeElement!==$(i))$(i).value=x}; v('tx',o.conteudo);v('tf',o.fonte);v('tt',+o.tam.toFixed(2));v('ta',o.alinha); const op=um.peca.ents[0]?.op,f=fonte(o.fonte)?comporTexto(o).faltam:[]; $('txn').textContent=f.length?'Sem desenho para: '+f.join(' ')+'.':o.fonte==='traco-unico'?'O laser passa uma vez em cada traço: é a mais rápida para gravar.':op==='corte'&&o.fonte==='manuscrita'?'As letras ligadas se cruzam: para cortar, prefira outra fonte.':op==='corte'&&o.fonte!=='estencil'?'Ao cortar, o miolo de letras como O e A cai. O estêncil evita isso.':'' }
 $('pfm').hidden=!(o&&(o.t==='ret'||o.t==='pol')); if(o&&o.t!=='texto'){$('fmt').textContent=o.t==='ret'?'Retângulo':'Polígono';$('lrr').hidden=o.t!=='ret';$('lll').hidden=o.t!=='pol';if(document.activeElement!==$('rr'))$('rr').value=+(o.r||0).toFixed(2);if(document.activeElement!==$('ll'))$('ll').value=o.lados||6}
 const os=new Set(s.flatMap(p=>p.peca.ents.map(e=>e.op))); for(const q of $('opb').children){q.disabled=!n;q.setAttribute('aria-pressed',os.size===1&&os.has(q.dataset.op))} $('opn').textContent=os.size>1?'Mistura operações. Mudar aqui vale para tudo; para mudar só uma parte, use Desmontar.':''; const ck=s.filter(temCorte); $('pk').disabled=!ck.length; $('pk').checked=ck.length>0&&ck.every(p=>p.peca.kerf); $('pk').indeterminate=ck.some(p=>p.peca.kerf)&&!ck.every(p=>p.peca.kerf);
 for(const i of['ae','ach','ad','at','acv','ab','g90','dup','esh','esv','exc'])$(i).disabled=!n; $('agr').disabled=unidades(s).length<2; $('des').disabled=!s.some(grupoDe); $('dmt').disabled=!s.some(podeDesmontar); const r=arr?null:referencia(); if(!arr)$('aln').textContent=r?r.t:'';
 $('desf').disabled=!hist.length;$('ref').disabled=!fut.length;$('vazio').style.display=pecas.length||LIN||F!=='sel'?'none':'';$('env').disabled=!pecas.length; for(const i of['psalvar','pcomo','pexp'])$(i).disabled=!pecas.length;
 $('avisos').innerHTML=avisos.map((a,i)=>`<div><b>${escH(a.arq)}</b><br>${a.av.map(escH).join('<br>')}<button data-ok="${i}">Entendi</button></div>`).join('')||'<span class="nota">Nenhum.</span>' }
function mudou(){pontosR=null;const V=new Set(pecas.map(p=>p.id));sel=new Set([...sel].filter(i=>V.has(i)));desenhaPecas();painel();nomeProj()}
const campo=(i,f)=>{$(i).onchange=()=>{const v=parseFloat($(i).value);if(Number.isFinite(v)&&sel.size&&Math.abs(v)<5000)f(v);else painel()};$(i).onkeydown=e=>{if(e.key==='Enter')$(i).blur()}};
campo('px',v=>moverPor(v-cx(esc())[0],0));campo('py',v=>moverPor(0,v-cx(esc())[1]));campo('pa',v=>{const p=esc()[0];girar(v-p.rot)});
// largura e altura a partir do centro
const medida=(h,v)=>{ if(!(v>=.1))return painel(); const s=esc(),um=s.length===1?s[0]:null,b=um?local(um):cx(s),a=h?b[3]-b[1]:b[2]-b[0]; if(a<1e-3)return painel(); const k=v/a,junto=!um||um.peca.obj?.t==='texto'||$('prop').checked,c=[(b[0]+b[2])/2,(b[1]+b[3])/2]; acao(()=>{ if(um)troca(p=>esticaEm(p,junto||!h?k:1,junto||h?k:1,c)); else troca(p=>{const n=novo(p,esticar(atual(p),k,k));n.cx=c[0]+(p.cx-c[0])*k;n.cy=c[1]+(p.cy-c[1])*k;return n}) }) };
campo('pw',v=>medida(false,v));campo('ph',v=>medida(true,v));
/* ---------- texto e formas ---------- */
$('tf').innerHTML=Object.entries(FONTES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
// muda a descrição do objeto selecionado; enquanto se digita, tudo conta como uma ação só no desfazer
let digita=null;
async function mudaObj(m,junto){ const p=esc()[0]; if(!p?.peca.obj)return; const obj={...p.peca.obj,...m}; if(obj.t==='texto'){try{await Promise.all([carregarFonte(obj.fonte),carregarFonte(p.peca.obj.fonte)])}catch(e){avisa('Texto',e.message);return}} const v=pecas.find(x=>x.id===p.id); if(!v)return; const n=montarObjeto({...v.peca.obj,...m},atual(v)); if(!n.ents.length){$('txn').textContent='Digite ao menos uma letra.';return} const f=()=>{pecas=pecas.map(x=>x.id===p.id?novo(x,n):x)}; if(junto&&digita===p.id){f();mudou()}else{acao(f);digita=junto?p.id:null} }
$('tx').oninput=()=>mudaObj({conteudo:$('tx').value},true); $('tx').onblur=()=>{digita=null;painel()}; $('tf').onchange=()=>mudaObj({fonte:$('tf').value}); $('ta').onchange=()=>mudaObj({alinha:$('ta').value}); campo('tt',v=>v>=.5&&v<=500?mudaObj({tam:v}):painel()); campo('rr',v=>v>=0?mudaObj({r:v}):painel()); campo('ll',v=>v>=3&&v<=60?mudaObj({lados:Math.round(v)}):painel());
/* ---------- botões ---------- */
$('fer').onclick=e=>{const b=e.target.closest('button');if(b)ferramenta(b.dataset.f)};
$('opb').onclick=e=>{const b=e.target.closest('button');if(b)mudaOp(b.dataset.op)}; $('pk').onchange=()=>{const v=$('pk').checked;acao(()=>troca(p=>temCorte(p)?novo(p,{...atual(p),kerf:v}):p))};
for(const i of['ae','ach','ad','at','acv','ab'])$(i).onclick=()=>alinha(i);
$('g90').onclick=()=>girar(90);$('dup').onclick=duplicar;$('esh').onclick=()=>espelhar(true);$('esv').onclick=()=>espelhar(false);$('agr').onclick=agrupa;$('des').onclick=desagrupa;$('dmt').onclick=desmontar;$('exc').onclick=excluir;$('desf').onclick=desfazer;$('ref').onclick=refazer;
$('zmais').onclick=()=>zoom(.8);$('zmenos').onclick=()=>zoom(1.25);$('zmesa').onclick=verTudo;$('med').onclick=()=>{ferramenta('sel');regua(!REG)};
const leFolha=()=>{const w=parseFloat($('fw').value),h=parseFloat($('fh').value),[a,b]=LIM.chapa;if(w>=a&&w<=b&&h>=a&&h<=b){if(w!==FOLHA.w||h!==FOLHA.h)acao(()=>FOLHA={w,h})}else mostraFolha()};$('fw').onchange=$('fh').onchange=leFolha;$('fp').onclick=()=>{$('fw').value=CHAPA.w;$('fh').value=CHAPA.h;leFolha()};
$('avisos').onclick=e=>{const b=e.target.closest('button');if(b){avisos.splice(+b.dataset.ok,1);painel()}};
$('ins').onclick=()=>$('arq').click();$('arq').onchange=()=>{const f=[...$('arq').files];$('arq').value='';if(f.length)inserir(f)};
let dz=0;const temArq=e=>[...e.dataTransfer.types].includes('Files');addEventListener('dragenter',e=>{if(temArq(e)){dz++;$('area').classList.add('solta')}});addEventListener('dragleave',()=>{if(--dz<=0){dz=0;$('area').classList.remove('solta')}});addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',async e=>{e.preventDefault();dz=0;$('area').classList.remove('solta');const f=[...e.dataTransfer.files];if(f.length===1&&/\.desenho$/i.test(f[0].name)&&!pecas.length)await abreArq(f[0]);else if(f.length)inserir(f)});
addEventListener('keydown',e=>{ const k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey; if($('dsalva').open)return; if(c&&(k==='o'||k==='s')){e.preventDefault();k==='o'?abreProj():salva(e.shiftKey);return} if(k==='escape'&&!$('lproj').hidden){menu(false);$('mproj').focus();return} if(/^(input|select|textarea)$/i.test(e.target.localName)&&e.target.type!=='checkbox')return;
 if(LIN){ if(k==='enter'){e.preventDefault();fimLinha(false)}else if(k==='escape'){LIN=null;ferramenta('sel');painel()}else if(k==='backspace'){e.preventDefault();LIN.p.pop();if(!LIN.p.length)LIN=null;desenhaMarcas()} return } if(k==='escape'&&arr){solta(true);return} if(arr)return; if(k==='escape'){if(REG){regua(false);return}if(F!=='sel'){ferramenta('sel');return}sel=new Set();desenhaMarcas();painel();return}
 const s=e.shiftKey?10:e.altKey?.1:1,st={arrowleft:[-s,0],arrowright:[s,0],arrowup:[0,s],arrowdown:[0,-s]}[k]; let f=null; if(st&&!c&&sel.size)f=()=>moverPor(...st);else if(c&&k==='z')f=e.shiftKey?refazer:desfazer;else if(c&&k==='y')f=refazer;else if(c&&k==='d')f=duplicar;else if(c&&k==='g')f=e.shiftKey?desagrupa:agrupa;else if(c&&k==='a')f=()=>{sel=new Set(pecas.map(p=>p.id));desenhaMarcas();painel()};else if(k==='delete'||k==='backspace')f=excluir;else if(!c&&k==='m')f=()=>{ferramenta('sel');regua(!REG)};else if(!c&&!e.altKey)f={v:()=>ferramenta('sel'),l:()=>ferramenta('lin'),r:()=>ferramenta('ret'),e:()=>ferramenta('eli'),p:()=>ferramenta('pol'),t:()=>ferramenta('txt')}[k]; if(f){e.preventDefault();f()} });

/* =====================  5. ARQUIVOS  ===================== */
let PROJ={nome:'',arq:null}, salvo='';
const marca=()=>JSON.stringify(pecas.map(p=>[p.id,p.cx,p.cy,p.rot,p.peca.grupo||'',p.peca.kerf,p.peca.obj||0,p.peca.ents.map(e=>[e.id,e.op,e.subs.length,e.subs[0].ini,e.subs[0].seg[0]])])), sujo=()=>pecas.length>0&&marca()!==salvo;
function nomeProj(){ const u=sujo(); $('nproj').textContent=PROJ.nome?PROJ.nome+(u?' (mudou)':''):''; document.title=(PROJ.nome?PROJ.nome.replace(/\.desenho$/,'')+(u?' *':'')+' · ':'')+'Desenhar' }
const base=()=>(PROJ.nome||'desenho').replace(/\.(desenho|svg)$/i,''), TIPO=[{description:'Desenho',accept:{'application/x-cortes-laser':['.desenho']}}];
function baixa(t,n,tipo){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:tipo}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function menu(a){$('lproj').hidden=!a;$('mproj').setAttribute('aria-expanded',a);if(a)$('pnovo').focus()}
async function salva(como){ if(!pecas.length)return false; menu(false); const m=marca(),n=base()+'.desenho'; try{ const t=salvar('desenho',{pecas:desenho()}); if(window.showSaveFilePicker){let h=!como&&PROJ.arq;if(!h)h=await showSaveFilePicker({suggestedName:n,types:TIPO});const w=await h.createWritable();await w.write(t);await w.close();PROJ={nome:h.name,arq:h}}else{baixa(t,n,'application/json');PROJ={nome:n,arq:null}} salvo=m;nomeProj();$('nproj').textContent=PROJ.nome+', salvo';return true }catch(e){if(e.name!=='AbortError'){console.error(e);avisa('Salvar','Não consegui salvar: '+e.message)}return false} }
function podeTrocar(){ if(!sujo())return Promise.resolve(true); const D=$('dsalva'); return new Promise(ok=>{const fim=v=>{D.oncancel=null;D.close();ok(v)};D.oncancel=e=>{e.preventDefault();fim(false)};$('dscan').onclick=()=>fim(false);$('dsnao').onclick=()=>fim(true);$('dssim').onclick=async()=>{D.close();ok(await salva())};D.showModal()}) }
function comeca(P,nome,arq){ if(REG)regua(false);ferramenta('sel');pecas=P.map(objeto);sel=new Set();hist=[];fut=[];avisos=[];PROJ={nome,arq};noCortar=new Set();verTudo();mudou();salvo=marca();nomeProj() }
async function abreArq(f,h){ try{ if(/\.svg$/i.test(f.name)){comeca([],'',null);await inserir([f]);return} comeca(abrir(await f.text(),'desenho').pecas,f.name,h||null) }catch(e){console.warn(e);avisa(f.name,'Não consegui abrir: '+e.message)} }
async function abreProj(){ menu(false); if(!await podeTrocar())return; if(!window.showOpenFilePicker){$('arqp').click();return} try{const[h]=await showOpenFilePicker({types:[{description:'Desenho ou SVG',accept:{'application/x-cortes-laser':['.desenho'],'image/svg+xml':['.svg']}}]});await abreArq(await h.getFile(),h.name.endsWith('.desenho')?h:null)}catch(e){if(e.name!=='AbortError')avisa('Abrir',e.message)} }
$('mproj').onclick=()=>menu($('lproj').hidden);$('pnovo').onclick=async()=>{menu(false);if(await podeTrocar()){comeca([],'',null);salvo=''}};$('pabrir').onclick=abreProj;$('arqp').onchange=()=>{const f=$('arqp').files[0];$('arqp').value='';if(f)abreArq(f)};$('psalvar').onclick=()=>salva(false);$('pcomo').onclick=()=>salva(true);
$('pexp').onclick=()=>{menu(false);try{baixa(escreverSVG(desenho()),base()+'.svg','image/svg+xml')}catch(e){avisa('Exportar',e.message)}};
addEventListener('pointerdown',e=>{if(!$('lproj').hidden&&!e.target.closest('.menu'))menu(false)}); addEventListener('beforeunload',e=>{if(sujo())e.preventDefault()});

/* =====================  6. OUTRAS ETAPAS  ===================== */
const diz=(t,er)=>{$('envm').textContent=t;$('envm').className=er?'er':'';clearTimeout(tDica);if(!er)tDica=setTimeout(()=>$('envm').textContent='',9000)};
$('env').onclick=async()=>{ const P=desenho(),item={nome:base(),texto:salvar('desenho',{pecas:P}),tinha:[...noCortar]}; $('env').disabled=true; diz('Enviando…'); let r; try{r=await enviar('cortar',item)}catch(e){console.error(e);r={ok:false,motivo:'Não consegui enviar. Salve o desenho e abra no Cortar.'}} $('env').disabled=!pecas.length; if(!r.ok)return diz(r.motivo,1); noCortar=new Set(P.map(p=>p.id)); if(r.aberta)return diz('Enviado para a janela do Cortar.'); diz(window.open('../cortar/','_blank')?'Enviado para o Cortar.':'O navegador bloqueou a janela. Abra o Cortar: o desenho já estará lá.') };
// do gerador, as peças se somam ao desenho; do Cortar, o desenho volta inteiro para ser corrigido
function receber(i){ const P=abrir(i.texto,'desenho').pecas; if(!P.length)throw Error('O desenho está vazio.'); if(REG)regua(false); ferramenta('sel');
 if(i.modo==='abrir'){ if(sujo())throw Error('O Desenhar tem mudanças não salvas. Salve ou comece um desenho novo lá e envie de novo.'); comeca(P,i.nome.replace(/\.(cortes|svg)$/i,''),null); noCortar=new Set(P.map(p=>p.id)); diz('Desenho recebido do Cortar. Ao enviar de volta, cada peça continua no lugar.'); return }
 const l=P.map(p=>objeto({...p,kerf:p.kerf??!!i.kerf})),b=cx(l),a=pecas.length?cx(pecas):null,dx=(a?a[2]+10:5)-b[0],dy=(a?a[1]:5)-b[1]; l.forEach(o=>{o.cx+=dx;o.cy+=dy}); acao(()=>poe(l)); if(!PROJ.nome)PROJ.nome=i.nome; verTudo(); nomeProj(); diz('Peças recebidas.') }

mostraFolha();verTudo();mudou();
atender('desenhar',receber,()=>$('dsalva').open?'O Desenhar está esperando uma resposta sua. Responda lá e envie de novo.':'');
for(const f of Object.keys(FONTES))carregarFonte(f).then(painel).catch(e=>console.warn(e));
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('../sw.js').then(r=>{const a=()=>{if(r.waiting&&navigator.serviceWorker.controller)$('nova').hidden=false};a();r.addEventListener('updatefound',()=>{const w=r.installing;w&&w.addEventListener('statechange',a)})}).catch(()=>{});
