// Etapa Cortar: escolhe as operações, organiza na chapa, simula, contorna e executa na Falcon A1.
import {caixa,uniao,cruzaCx,segs,dPS,UF,giro,dentroPoli} from '../comum/geometria.js';
import {lerSVG,escreverSVG} from '../comum/svg.js';
import {OPS as ORDEM,novoId,criarPecas,colocar,colocarDesenho,atualizar,trocar,tr,mundoEnts,limites,temCorte,mapa,naBorda,sobrepoe} from '../comum/pecas.js';
import {MESA,MDF3,num,gerar,ler} from '../comum/gcode.js';
import {preparar,paraDesenho} from '../comum/preparo.js';
import {atrair,arrumar} from '../comum/aproveita.js';
import {abrir,salvar,lerMaterial,CHAPA,LIM} from '../comum/arquivos.js';
import {atender,enviar as mandar} from '../comum/passagem.js';
import {TESTES,faixaInicial,confereFaixa,grade,paresKerf} from '../comum/testes.js';
const $=i=>document.getElementById(i), NS='http://www.w3.org/2000/svg', MX=MESA.w, MY=MESA.h, OPS=['preenche','grava','corte']; // ordem do desenho na tela
const CORES={grava:'#0033e6',preenche:'#1b1b1b',corte:'#e00000'}, NOMES={grava:'Gravação',preenche:'Preenchimento',corte:'Corte'}, copia=o=>JSON.parse(JSON.stringify(o));
let AJ=copia(MDF3), FOLHA={...CHAPA};

/* =====================  1. PEÇAS  ===================== */
// pecas: peças colocadas na chapa. sel: ids das selecionadas. lsel: linhas selecionadas, como "peça/linha"
let TESTE=null, pecas=[], sel=new Set(), lsel=new Set(), modoL=false, hist=[], fut=[], avisosArq=[];
const UX=()=>Math.min(MX,FOLHA.w), UY=()=>Math.min(MY,FOLHA.h);
// com a compensação, o corte passa um pouco do desenho
const lm=p=>{const k=p.kerf&&temCorte(p)?AJ.kerf/2:0,m=limites(p,AJ.sobra).m;return[m[0]-k,m[1]-k,m[2]+k,m[3]+k]};
const fora=(b,w,h)=>b[0]<-1e-3||b[1]<-1e-3||b[2]>w+1e-3||b[3]>h+1e-3, foraDaMesa=p=>fora(lm(p),MX,MY), foraDaFolha=p=>fora(limites(p).d,FOLHA.w,FOLHA.h);
// peças juntadas andam como uma só
const juntas=ids=>{if(TESTE)return pecas.map(p=>p.id);const g=new Set(pecas.filter(p=>p.grupo&&ids.includes(p.id)).map(p=>p.grupo));return pecas.filter(p=>ids.includes(p.id)||g.has(p.grupo)).map(p=>p.id)}, unidades=l=>new Set(l.map(p=>p.grupo||p.id)).size;
/* ---------- lugar livre ---------- */
function lugar(w,h,oc){ const xs=[5,...oc.map(b=>b[2]+2)],ys=[5,...oc.map(b=>b[3]+2)]; if(w>UX()-10)xs.push(Math.max(0,(UX()-w)/2)); if(h>UY()-10)ys.push(Math.max(0,(UY()-h)/2)); let m=null;
 for(const y of ys)for(const x of xs)if(x+w<=UX()&&y+h<=UY()&&!oc.some(b=>cruzaCx([x,y,x+w,y+h],b,1.99))&&(!m||y<m[1]-1e-6||Math.abs(y-m[1])<1e-6&&x<m[0]))m=[x,y]; return m }
const moveP=(p,x,y)=>{p.cx+=x;p.cy+=y};
function posicionar(nv){ const oc=pecas.map(p=>lm(p)),b=uniao(nv.map(p=>lm(p))),w=b[2]-b[0],h=b[3]-b[1]; let l=lugar(w,h,oc);
 if(!l&&!oc.length)l=[w>UX()?0:Math.max(0,Math.min(5,(UX()-w)/2)),h>UY()?0:Math.max(0,Math.min(5,(UY()-h)/2))];
 if(l){nv.forEach(p=>moveP(p,l[0]-b[0],l[1]-b[1]));return''}
 let f=0,yl=Math.max(0,...oc.filter(b=>b[2]>Math.max(MX,FOLHA.w)).map(b=>b[3]+2)); for(const p of[...nv].sort((a,c)=>{const A=lm(a),C=lm(c);return(C[2]-C[0])*(C[3]-C[1])-(A[2]-A[0])*(A[3]-A[1])})){ const q=lm(p),W=q[2]-q[0],H=q[3]-q[1]; let t=lugar(W,H,oc);
  if(!t){t=[Math.max(MX,FOLHA.w)+15,yl];yl+=H+2;f++} moveP(p,t[0]-q[0],t[1]-q[1]);oc.push(lm(p)) }
 return f?f+(f>1?' peças não couberam':' peça não coube')+' na chapa e '+(f>1?'ficaram':'ficou')+' ao lado, à direita.':'As peças foram reorganizadas para caber na chapa.' }


async function importar(arqs){ if(fase==='ocupada')return; if(TESTE){alertaSim('Saia do teste antes de importar um arquivo.');return} if(SIM)sair(); const pj=[...arqs].find(a=>/\.cortes$/i.test(a.name)); if(pj){if(await podeTrocar())await abrirArqProj(pj);return} const ant=foto(); let novo=false; const nsel=new Set();
 for(const a of arqs){ const av=[]; try{ const t=await a.text(); let P; if(/\.desenho$/i.test(a.name)){const D=abrir(t,'desenho').pecas;if(D.length){entraDesenho(D,{nome:a.name});continue}P=D}else{const r=lerSVG(t);av.push(...r.av.filter(x=>!/sem estar em vermelho/.test(x)));P=criarPecas(r.ents,a.name.slice(0,200))}
   if(!P.length)av.push('Nada para executar: o arquivo não tem linhas nem preenchimentos.'); else{ const nv=P.map(p=>colocar(p)),m=posicionar(nv); if(m)av.push(m); pecas.push(...nv); nv.forEach(p=>nsel.add(p.id)); novo=true } }
  catch(e){ console.warn(e); av.push('Não consegui abrir: '+e.message) }
  avisosArq=avisosArq.filter(x=>x.arq!==a.name); if(av.length)avisosArq.push({arq:a.name,av}) }
 if(novo){hist.push(ant);fut=[];sel=nsel;lsel=new Set()} mudou() }

// peças vindas de outra etapa: entram na chapa, e mais nada
const semReceber=()=>fase==='ocupada'||fase==='abrindo'?'A cortadora está trabalhando. Espere terminar e envie de novo.':TESTE?'O Cortar está com um teste de material aberto. Saia do teste e envie de novo.':$('conf').open||$('dsalva').open?'O Cortar está esperando uma resposta sua. Responda lá e envie de novo.':'';
function receber(i){ const P=abrir(i.texto,'desenho').pecas; if(!P.length)throw Error('O desenho está vazio.'); if(SIM)sair(); if(REG)regua(false); trocaModo(false); entraDesenho(P,i) }
// desenho novo entra em um lugar livre; se as peças já estão na chapa, são corrigidas onde estão
function entraDesenho(P,{nome,kerf=false,tinha=[]}){ const tem=new Set(pecas.map(p=>p.peca.id)),volta=P.some(p=>tem.has(p.id)),av=[]; let nv=[],r=null; acao(()=>{ let N=P; if(volta){r=atualizar(pecas,P,new Set(tinha));pecas=r.chapa;N=r.novas} nv=N.length?colocarDesenho(N,kerf):[]; nv.forEach(p=>p.origem=nome); if(nv.length){const m=posicionar(nv);if(m)av.push(m)} pecas.push(...nv); sel=new Set([...(r?r.mudaram:[]),...nv.map(p=>p.id)]) });
 if(r){ const s=(n,a,b)=>n?n+' '+(n>1?b:a):'',t=[s(r.mudaram.length,'peça corrigida no lugar','peças corrigidas no lugar'),s(nv.length,'nova','novas'),s(r.sumiram.length,'retirada','retiradas')].filter(Boolean); av.unshift('Desenho atualizado: '+(t.join(', ')||'nada mudou')+'.') } avisosArq=avisosArq.filter(x=>x.arq!==nome); if(av.length){avisosArq.push({arq:nome,av});painel()} }
// manda o que está na chapa para o Desenhar. O lugar na chapa passa a ser o lugar no desenho, para a pessoa ver tudo como está aqui
async function editarDesenho(){ if(!livreProj()||!pecas.length)return; menuProj(false); const M=new Map(); for(const c of pecas)if(!M.has(c.peca.id)){const{grupo,...q}=c.peca;M.set(c.peca.id,{...q,x:c.cx,y:c.cy,giro:c.rot,kerf:!!c.kerf,...(grupo?{grupo}:{})})}
 const poeB=l=>{for(const p of l){const n=M.get(p.peca.id);if(n&&n.ents===p.peca.ents)p.peca=n}}; poeB(pecas);[...hist,...fut].forEach(f=>poeB(f.p)); const nome=PROJ.nome||nomeBase(); let r; try{r=await mandar('desenhar',{nome,texto:salvar('desenho',{pecas:[...M.values()]}),modo:'abrir'})}catch(e){console.error(e);r={ok:false,motivo:'Não consegui enviar para o Desenhar.'}}
 const t=!r.ok?r.motivo:r.aberta?'O desenho está na janela do Desenhar. Ao enviar de volta, cada peça continua no lugar.':window.open('../desenhar/','_blank')?'':'O navegador bloqueou a janela. Abra o Desenhar: o desenho já estará lá.'; avisosArq=avisosArq.filter(x=>x.arq!=='Desenhar'); if(t)avisosArq.push({arq:'Desenhar',av:[t]}); mudou() }

/* ---------- aproveitamento ---------- */
// arruma as selecionadas em volta das outras; sem seleção, ou com todas, arruma tudo
const quaisArrumar=()=>{const s=esc();return s.length&&s.length<pecas.length?s:pecas};
function arruma(){ if(TESTE||SIM||!pecas.length||fase==='ocupada')return; const f=parseFloat($('folga').value); if(!(f>=.5&&f<=20)){$('arn').textContent='Folga: de 0,5 a 20 mm.';return} $('arr').disabled=true; $('arn').textContent='Arrumando…';
 setTimeout(()=>{ try{ if(fase==='ocupada'||SIM||TESTE)return; const Q=quaisArrumar(),S=new Set(Q),r=arrumar(Q,{w:UX(),h:UY(),folga:f,comum:$('lc').checked,fixas:pecas.filter(p=>!S.has(p)),percurso:lm,maquina:{w:MX,h:MY}}); if(!r.lugar.size){$('arn').textContent='Nenhuma peça cabe na chapa.';return}
   acao(()=>{ for(const p of Q){const l=r.lugar.get(p.id);if(l)Object.assign(p,l)} if(r.fora.length){const F=new Set(r.fora),G=new Map();let y=0;for(const p of Q)if(F.has(p.id)){const k=p.grupo||p.id;if(!G.has(k))G.set(k,[]);G.get(k).push(p)} for(const l of G.values()){const b=uniao(l.map(lm));l.forEach(p=>moveP(p,Math.max(MX,FOLHA.w)+15-b[0],y-b[1]));y+=b[3]-b[1]+f}} });
   const D=Q.filter(p=>r.lugar.has(p.id)),b=uniao(D.map(p=>limites(p).d)),n=r.fora.length; $('arn').textContent=`${D.length} ${D.length>1?'peças':'peça'} em ${nf(b[2]-b[0],0)} × ${nf(b[3]-b[1],0)} mm.`+(problemas.mm>1?` A linha comum poupa ${nf(problemas.mm,0)} mm de corte.`:'')+(n?` ${n>1?n+' não couberam e ficaram':'1 não coube e ficou'} à direita da chapa.`:'') }
  catch(e){console.error(e);$('arn').textContent='Não consegui arrumar: '+e.message} finally{$('arr').disabled=false;painel()} },30) }

/* ---------- operações ---------- */
// [peça colocada, linha com a operação atual] do que está selecionado
function alvosOp(){ const r=[]; for(const p of pecas){ if(!modoL&&!sel.has(p.id))continue; for(const e of p.peca.ents)if(!modoL||lsel.has(p.id+'/'+e.id))r.push([p,{e,op:(p.itens[e.id]||{}).op||e.op}]) } return r }
// linhas que viraram corte sem estar em vermelho e que ninguém confirmou ainda
const semCor=()=>pecas.flatMap(p=>p.peca.ents.filter(e=>e.cor&&e.op==='corte'&&!(p.itens[e.id]||{}).op).map(e=>p.id+'/'+e.id));
function mudaOp(op){ const A=alvosOp(),M=new Map(); let retas=0; for(const[p,{e}]of A){ if(op==='preenche'&&!e.subs.some(s=>s.pts.length>2)){retas++;continue} if(!M.has(p))M.set(p,{...p.itens}); const it=M.get(p),n={...it[e.id]}; if(op===e.op&&!e.cor)delete n.op;else n.op=op; if(Object.keys(n).length)it[e.id]=n;else delete it[e.id] }
 if(M.size)acao(()=>{pecas=pecas.map(p=>M.has(p)?trocar(p,{itens:M.get(p)}):p)}); if(retas)$('opn').textContent=(retas>1?retas+' linhas retas continuam':'Uma linha reta continua')+' como estava'+(retas>1?'m':'')+': não têm área para preencher.' }
function trocaModo(l){ if(REG)regua(false); modoL=l; $('mpec').setAttribute('aria-pressed',!l); $('mlin').setAttribute('aria-pressed',l); $('area').classList.toggle('linhas',l); if(l)lsel=new Set(); desenhaMarcas(); painel() }

/* ---------- trabalho: salvar e reabrir ---------- */
let PROJ={nome:'',arq:null}, salvo='';
const marca=()=>JSON.stringify([pecas.map(p=>[p.id,p.peca.id,p.cx,p.cy,p.rot,p.kerf,p.grupo||'',p.itens]),AJ,FOLHA]), sujo=()=>TESTE?TESTE.antes.sujo:pecas.length>0&&marca()!==salvo;
const projetoTexto=()=>salvar('corte',{pecas:[...new Map(pecas.map(p=>[p.peca.id,p.peca])).values()],folha:FOLHA,material:AJ,chapa:pecas});
function nomeProj(){ const u=sujo(); $('nproj').textContent=PROJ.nome?PROJ.nome+(u?' (mudou)':''):''; document.title=(PROJ.nome?PROJ.nome.replace(/\.cortes$/,'')+(u?' *':'')+' · ':'')+'Cortar'; $('psalvar').disabled=$('pcomo').disabled=$('pexp').disabled=$('pdes').disabled=!pecas.length }
const TIPO=[{description:'Trabalho de corte',accept:{'application/x-cortes-laser':['.cortes']}}], livreProj=()=>fase!=='ocupada'&&!SIM&&!TESTE;
const nomeBase=()=>(pecas[0].origem||pecas[0].peca.nome||'trabalho').replace(/\.(svg|desenho)$/i,'');
function erroProj(t){ alertaSim(t) }
async function salvarProj(como){ if(!livreProj()||!pecas.length)return false; menuProj(false); const m=marca(),sug=PROJ.nome||nomeBase()+'.cortes';
 try{ const txt=projetoTexto(); if(window.showSaveFilePicker){ let h=!como&&PROJ.arq; if(!h)h=await showSaveFilePicker({suggestedName:sug,types:TIPO}); const w=await h.createWritable(); await w.write(txt); await w.close(); PROJ={nome:h.name,arq:h} } else{baixa(txt,sug);PROJ={nome:sug,arq:null}} salvo=m; nomeProj(); $('nproj').textContent=PROJ.nome+', salvo'; return true }
 catch(e){ if(e.name!=='AbortError'){console.error(e);erroProj('Não consegui salvar: '+e.message)} return false } }
// pergunta antes de perder mudanças; devolve true se pode continuar
function podeTrocar(){ if(!sujo())return Promise.resolve(true); const D=$('dsalva'); return new Promise(ok=>{ const fim=v=>{D.oncancel=null;D.close();ok(v)}; D.oncancel=e=>{e.preventDefault();fim(false)}; $('dscan').onclick=()=>fim(false); $('dsnao').onclick=()=>fim(true); $('dssim').onclick=async()=>{D.close();ok(await salvarProj())}; D.showModal() }) }
function aplicaProj(d,nome,arq){ if(REG)regua(false); pecas=d.chapa;sel=new Set();lsel=new Set();hist=[];fut=[];avisosArq=[];AJ=d.material;FOLHA=d.folha;conferido='';achaMat();mostraAj();mostraFolha();verMesa(); PROJ={nome,arq}; mudou(); salvo=marca(); nomeProj() }
async function abrirArqProj(f,h){ let d; try{d=abrir(await f.text(),'corte')}catch(e){console.warn(e);erroProj('Não consegui abrir "'+f.name+'": '+e.message);return} if(livreProj())aplicaProj(d,f.name,h||null) }
async function abrirProj(){ if(!livreProj())return; menuProj(false); if(!await podeTrocar())return; if(!window.showOpenFilePicker){$('arqp').click();return} try{const[h]=await showOpenFilePicker({types:TIPO});await abrirArqProj(await h.getFile(),h)}catch(e){if(e.name!=='AbortError')erroProj('Não consegui abrir: '+e.message)} }
async function novoProj(){ if(!livreProj())return; menuProj(false); if(!await podeTrocar())return; pecas=[];sel=new Set();lsel=new Set();hist=[];fut=[];avisosArq=[];FOLHA={...CHAPA};PROJ={nome:'',arq:null};salvo='';conferido='';mostraFolha();verMesa();mudou() }
function exportar(){ if(!livreProj()||!pecas.length)return; menuProj(false); try{baixa(escreverSVG(paraDesenho(preparar(pecas,AJ.kerf).pecas)),(PROJ.nome?PROJ.nome.replace(/\.[^.]*$/,''):nomeBase())+'-para-corte.svg','image/svg+xml')}catch(e){erroProj('Não consegui exportar: '+e.message)} }
function menuProj(a){ $('lproj').hidden=!a; $('mproj').setAttribute('aria-expanded',a); if(a)$('pnovo').focus() }

/* =====================  2. AÇÕES  ===================== */
const foto=()=>({p:pecas.map(p=>({...p})),s:[...sel],f:FOLHA});
function volta(f){pecas=f.p.map(p=>({...p}));sel=new Set(f.s.filter(i=>pecas.some(p=>p.id===i)));if(FOLHA!==f.f){FOLHA=f.f;mostraFolha()}}
function acao(f){hist.push(foto());if(hist.length>200)hist.shift();fut=[];const a=FOLHA;f();if(a!==FOLHA)mostraFolha();mudou()}
const esc=()=>pecas.filter(p=>sel.has(p.id));
function desfazer(){if(!hist.length)return;fut.push(foto());volta(hist.pop());mudou()}
function refazer(){if(!fut.length)return;hist.push(foto());volta(fut.pop());mudou()}
function girar(g){const s=esc();if(!s.length)return;acao(()=>{const b=uniao(s.map(p=>limites(p).d)),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2,[c,n]=giro(g);for(const p of s){const dx=p.cx-x,dy=p.cy-y;p.cx=x+c*dx-n*dy;p.cy=y+n*dx+c*dy;p.rot=(p.rot+g+360)%360}})}
function duplicar(){const s=esc();if(!s.length)return;acao(()=>{const b=uniao(s.map(lm)),l=lugar(b[2]-b[0],b[3]-b[1],pecas.map(lm)),dx=l?l[0]-b[0]:5,dy=l?l[1]-b[1]:5,G=new Map();const c=s.map(p=>{const n={...p,id:novoId(),cx:p.cx+dx,cy:p.cy+dy};if(p.grupo){if(!G.has(p.grupo))G.set(p.grupo,novoId());n.grupo=G.get(p.grupo)}return n});pecas.push(...c);sel=new Set(c.map(p=>p.id))})}
function excluir(){if(!sel.size)return;acao(()=>{pecas=pecas.filter(p=>!sel.has(p.id));sel.clear()})}
function juntar(){const s=esc();if(unidades(s)<2)return;acao(()=>{const g=novoId();s.forEach(p=>p.grupo=g)})}
function separar(){const s=esc().filter(p=>p.grupo);if(s.length)acao(()=>s.forEach(p=>delete p.grupo))}
function mover(dx,dy){if(sel.size)acao(()=>esc().forEach(p=>moveP(p,dx,dy)))}

/* =====================  3. TELA  ===================== */
const T=$('tela');
let SIM=null, vista={x:-20,y:-MY-20,w:MX+40,h:MY+40}, arr=null, tDica=0, problemas={fora:[],sob:[],borda:[],folha:[],kerf:[],unidas:[],mm:0};
const nf=(v,d=1)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
function aplicaVista(){$('tela').setAttribute('viewBox',[vista.x,vista.y,vista.w,vista.h].join(' '));if(SIM)redesenha();else if(T){desenhaMarcas();desenhaRegua()}}
function verMesa(){const W=Math.max(MX,FOLHA.w),H=Math.max(MY,FOLHA.h);vista={x:-14,y:-H-12,w:W+26,h:H+28};aplicaVista()}
function zoom(f,cx,cy){const w=Math.max(8,Math.min(9000,vista.w*f));f=w/vista.w;if(cx==null){cx=vista.x+vista.w/2;cy=vista.y+vista.h/2}vista={x:cx-(cx-vista.x)*f,y:cy-(cy-vista.y)*f,w,h:vista.h*f};aplicaVista()}
const ponto=e=>{const m=$('tela').getScreenCTM().inverse(),q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);return[q.x,-q.y]};
const pxmm=()=>1/$('tela').getScreenCTM().a;
function desenhaMesa(){ const W=Math.max(MX,FOLHA.w),H=Math.max(MY,FOLHA.h),K='vector-effect="non-scaling-stroke"',g=(d,c)=>`<path d="${d}" stroke="${c}" ${K}/>`; let s=`<rect width="${MX}" height="${MY}" fill="#dde2df" stroke="#39423e" stroke-width="1.5" ${K}/><rect width="${FOLHA.w}" height="${FOLHA.h}" fill="#f4efe4" stroke="#a98d5a" stroke-width="1.5" ${K}/>`;
 const fina=Math.max(W,H)<=1000; for(let x=10;x<FOLHA.w;x+=10)if(fina||!(x%50))s+=g(`M${x} 0V${FOLHA.h}`,x%50?'#e7dfcf':'#d3c8b2'); for(let y=10;y<FOLHA.h;y+=10)if(fina||!(y%50))s+=g(`M0 ${y}H${FOLHA.w}`,y%50?'#e7dfcf':'#d3c8b2');
 if(FOLHA.w>MX||FOLHA.h>MY)s+=`<path d="M0 ${MY}H${MX}V0" fill="none" stroke="#c62828" stroke-width="1.5" stroke-dasharray="8 5" ${K}/>`; $('mesa').innerHTML=s;
 let t='';const p=fina?50:Math.ceil(Math.max(W,H)/1000)*100;for(let x=0;x<=W;x+=p)t+=`<text x="${x}" y="8" text-anchor="middle">${x}</text>`;for(let y=p;y<=H;y+=p)t+=`<text x="-2.5" y="${-y+2}" text-anchor="end">${y}</text>`;$('rot').innerHTML=`<g font-size="6" fill="#39423e">${t}</g>`}
function desenhoDe(f){ if(!f.svg)f.svg=OPS.map(o=>{const d=f.ents.filter(e=>e.op===o).map(e=>[e.regra,e.subs.map(s=>'M'+s.pts.map(p=>p[0].toFixed(3)+' '+p[1].toFixed(3)).join('L')+(s.closed?'Z':'')).join('')]);
  return o==='preenche'?d.map(x=>`<path class="${o}" fill-rule="${x[0]==='evenodd'?'evenodd':'nonzero'}" d="${x[1]}"/>`).join(''):d.length?`<path class="${o}" d="${d.map(x=>x[1]).join('')}"/>`:''}).join(''); return f.svg }
// linhas selecionadas, por cima do desenho
function desenhaLinhas(){ let s=''; if(!modoL)return s; for(const p of pecas){ const l=p.forma.ents.filter(e=>e.ids.some(i=>lsel.has(p.id+'/'+i))); if(!l.length)continue; const[c,k]=giro(p.rot),d=l.map(e=>e.subs.map(s=>'M'+s.pts.map(q=>q[0].toFixed(3)+' '+q[1].toFixed(3)).join('L')+(s.closed?'Z':'')).join('')).join(''); s+=`<g transform="matrix(${c} ${k} ${-k} ${c} ${p.cx} ${p.cy})" fill="none" stroke-linejoin="round"><path d="${d}" stroke="#00b894" stroke-opacity=".55" stroke-width="8" vector-effect="non-scaling-stroke"/></g>` } return s }
const nos=new Map();
function desenhaPecas(){ const G=$('pecas'),vivos=new Set(); for(const p of pecas){ let n=nos.get(p.id); if(!n){n=document.createElementNS(NS,'g');n.setAttribute('class','pc cv');nos.set(p.id,n);G.append(n)} if(n._f!==p.forma){n.innerHTML=desenhoDe(p.forma);n._f=p.forma} vivos.add(p.id); const[c,s]=giro(p.rot);n.setAttribute('transform',`matrix(${c} ${s} ${-s} ${c} ${p.cx} ${p.cy})`) }
 for(const[i,n]of nos)if(!vivos.has(i)){n.remove();nos.delete(i)} desenhaMarcas() }
function desenhaMarcas(){ let s=''; const R=(b,c,t,e=0)=>`<rect x="${b[0]-e}" y="${b[1]-e}" width="${b[2]-b[0]+2*e}" height="${b[3]-b[1]+2*e}" fill="${c}22" stroke="${c}" stroke-width="2" ${t} vector-effect="non-scaling-stroke"/>`;
 const sob=new Set([...problemas.sob.flat(),...problemas.borda,...problemas.folha]); for(const p of pecas){const b=limites(p,AJ.sobra);if(foraDaMesa(p))s+=R(b.m,'#c62828','stroke-dasharray="7 4"',.8);else if(sob.has(p.id))s+=R(b.d,'#c77700','stroke-dasharray="7 4"',.8);if(!modoL&&(TESTE?TESTE.esc===p.id:sel.has(p.id)))s+=R(b.d,'#008f7a','',.9)}
 if(arr&&arr.t==='laco'){const a=arr.a,b=arr.b;s+=R([Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])],'#008f7a','stroke-dasharray="4 3"')} s+=desenhaLinhas(); $('marcas').innerHTML=s }
// gravação que começa sobre uma peça e termina fora dela
function passaDaBorda(F){ const l=limites(F).d, P=pecas.filter(p=>p!==F&&temCorte(p)&&cruzaCx(l,limites(p,AJ.sobra).d)); if(!P.length)return false; const C=P.map(p=>[p,mapa(p),giro(p.rot)]),S=mundoEnts(F).flatMap(segs),tot=S.reduce((a,s)=>a+Math.hypot(s[2]-s[0],s[3]-s[1]),0),passo=Math.max(.5,tot/3000); let d=0,f=0;
 for(const s of S){const n=Math.max(1,Math.ceil(Math.hypot(s[2]-s[0],s[3]-s[1])/passo));for(let i=0;i<n;i++){const x=s[0]+(s[2]-s[0])*i/n,y=s[1]+(s[3]-s[1])*i/n;if(C.some(([p,m,[c,k]])=>m.v(c*(x-p.cx)+k*(y-p.cy),-k*(x-p.cx)+c*(y-p.cy))>0))d++;else f++;if(d&&f)return true}} return false }
function verifica(){ pontosR=null; problemas={fora:pecas.filter(foraDaMesa).map(p=>p.id),sob:[],borda:pecas.filter(p=>!temCorte(p)&&passaDaBorda(p)).map(p=>p.id),folha:pecas.filter(p=>!foraDaMesa(p)&&foraDaFolha(p)).map(p=>p.id),...(({semKerf,unidas,mm})=>({kerf:semKerf,unidas,mm}))(preparar(pecas,AJ.kerf))}; for(let i=0;i<pecas.length;i++)for(let j=0;j<i;j++)if(!(pecas[i].grupo&&pecas[i].grupo===pecas[j].grupo)&&sobrepoe(pecas[j],pecas[i]))problemas.sob.push([pecas[j].id,pecas[i].id]) }
const escH=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
function dica(t){clearTimeout(tDica);$('tam').textContent=t;tDica=setTimeout(painel,3500)}
function painel(){ const s=esc(),n=s.length,b=n&&uniao(s.map(p=>limites(p,AJ.sobra).d)); $('ppeca').hidden=modoL||!!SIM||!!TESTE; $('pop').hidden=!!SIM||!!TESTE; telaTeste(); $('tsel').textContent=n?(n===1?'1 peça selecionada':n+' peças selecionadas'):'Nenhuma peça selecionada';
 const pv=(i,v)=>{$(i).disabled=v==null;if(document.activeElement!==$(i)||v==null)$(i).value=v==null?'':+v.toFixed(2)}; pv('px',n?b[0]:null);pv('py',n?b[1]:null);pv('pa',n===1?s[0].rot:null);
 $('tam').textContent=n?`Tamanho: ${nf(b[2]-b[0])} × ${nf(b[3]-b[1])} mm${n===1?' · '+s[0].peca.nome:''}`:pecas.length?'Clique em uma peça ou arraste em volta de várias.':'';
 ['g90','dup','exc'].forEach(i=>$(i).disabled=!n);$('jun').disabled=$('cen').disabled=n<2||unidades(s)<2;$('sep').disabled=!s.some(p=>p.grupo); const ck=s.filter(temCorte); $('pk').disabled=!ck.length; $('pk').checked=ck.length>0&&ck.every(p=>p.kerf); $('pk').indeterminate=ck.some(p=>p.kerf)&&!ck.every(p=>p.kerf); $('pkv').textContent='('+nf(AJ.kerf,2)+' mm)'; $('pkn').textContent=ck.length&&!ck.some(p=>p.kerf)?'Deixe desligado se o SVG já foi compensado, como o do gerador de caixas atual.':'';
 $('arr').disabled=!pecas.length||!!TESTE; $('arr').textContent=n&&n<pecas.length?(n>1?`Arrumar as ${n} selecionadas`:'Arrumar a selecionada'):'Arrumar na chapa'; if(pecas.length<2)$('arn').textContent='';
 $('desf').disabled=!hist.length;$('ref').disabled=!fut.length;$('vazio').hidden=!!pecas.length;$('vazio').style.display=pecas.length?'none':'';
 const A=alvosOp(),os=new Set(A.map(([p,e])=>e.op)); $('opt').textContent=modoL?(lsel.size?(lsel.size>1?lsel.size+' linhas selecionadas':'1 linha selecionada'):'Nenhuma linha selecionada'):'Operação'; for(const q of $('opb').children){q.disabled=!A.length;q.setAttribute('aria-pressed',os.size===1&&os.has(q.dataset.op))}
 $('opn').textContent=!pecas.length?'':modoL?(lsel.size?'':'Clique em uma linha ou arraste em volta de várias. Shift soma.'):n?(os.size>1?'Mistura operações. Mudar aqui vale para a peça inteira; para mudar só uma linha, use Linhas.':'Vale para a peça inteira.'):'Selecione uma peça, ou use Linhas para mudar só uma parte.';
 const c={preenche:0,grava:0,corte:0},k={...c};for(const p of pecas){const f=p.forma;f.tot=f.tot||f.ents.map(e=>[e.op,e.op==='preenche'?1:segs(e).reduce((a,q)=>a+Math.hypot(q[2]-q[0],q[3]-q[1]),0)]);for(const[o,v]of f.tot){c[o]+=v;k[o]++}}
 const ln=(o,r,nome,v)=>`<tr><td><span class="cor" style="background:${r}"></span>${nome}</td><td>${v}</td></tr>`,m=v=>v>=1000?nf(v/1000,2)+' m':nf(v,0)+' mm';
 $('ops').innerHTML=ln('',"#1b1b1b",'Preenchimento',k.preenche?k.preenche+(k.preenche>1?' áreas':' área'):'nenhum')+ln('','#0033e6','Gravação',k.grava?m(c.grava):'nenhuma')+ln('','#e00000','Corte',k.corte?m(c.corte-problemas.mm):'nenhum')+(problemas.mm>1?`<tr><td>Linha comum</td><td>−${m(problemas.mm)}</td></tr>`:'');
 let h='';const B=(l,t)=>`<button data-sel="${l.join(',')}">${t}</button>`,F=problemas.fora,S=problemas.sob;
 if(F.length)h+=`<div class="er">${F.length>1?F.length+' peças saem':'1 peça sai'} da mesa de ${MX} × ${MY} mm.${F.some(i=>{const b=limites(pecas.find(p=>p.id===i)).d;return b[0]>=0&&b[1]>=0&&b[2]<=MX&&b[3]<=MY})?' O preenchimento precisa de '+nf(AJ.sobra,2)+' mm livres de cada lado.':''}${B(F,'Selecionar')}</div>`;
 if(problemas.folha.length)h+=`<div>${problemas.folha.length>1?problemas.folha.length+' peças saem':'1 peça sai'} da chapa de ${nf(FOLHA.w,0)} × ${nf(FOLHA.h,0)} mm.${B(problemas.folha,'Selecionar')}</div>`;
 const sc=semCor(); if(sc.length)h+=`<div>${sc.length>1?sc.length+' linhas vão':'1 linha vai'} ser cortada${sc.length>1?'s':''} sem estar em vermelho no desenho. Confira e clique em Cortar para confirmar, ou troque a operação.<button data-lin="${sc.join(',')}">Selecionar</button></div>`;
 if(problemas.kerf.length)h+=`<div>${problemas.kerf.length>1?problemas.kerf.length+' peças ficaram':'1 peça ficou'} sem compensar o kerf: as linhas de corte se tocam ou estão abertas.${B(problemas.kerf,'Selecionar')}</div>`;
 const uk=problemas.unidas.filter(i=>pecas.find(p=>p.id===i).kerf); if(uk.length)h+=`<div>${uk.length} peças dividem linha de corte: o contorno delas fica sem kerf, e o encaixe sai um pouco mais folgado.${B(uk,'Selecionar')}</div>`;
 if(S.length)h+=`<div>${S.length>1?'Há peças sobrepostas.':'2 peças estão sobrepostas.'}${B([...new Set(S.flat())],'Selecionar')}</div>`;
 if(problemas.borda.length)h+=`<div>${problemas.borda.length>1?'Há gravações que passam':'Uma gravação passa'} da borda da peça.${B(problemas.borda,'Selecionar')}</div>`;
 avisosArq.forEach((a,i)=>h+=`<div><b>${escH(a.arq)}</b><br>${a.av.map(escH).join('<br>')}<button data-ok="${i}">Entendi</button></div>`);
 $('avisos').innerHTML=h||(pecas.length?'<div class="ok">Tudo dentro da chapa, sem sobreposição.</div>':'<span class="nota">Nenhum.</span>') }
function mudou(){lsel=new Set([...lsel].filter(k=>{const[a,b]=k.split('/'),p=pecas.find(p=>p.id===a);return p&&p.peca.ents.some(e=>e.id===b)}));verifica();desenhaPecas();painel();telaM();nomeProj()}

/* ---------- régua ---------- */
let REG=null, pontosR=null; // REG: {a,b,vivo,mira}
function pontosRegua(){ if(pontosR)return pontosR; const P=[[0,0,'canto da mesa'],[MX,0,'canto da mesa'],[0,MY,'canto da mesa'],[MX,MY,'canto da mesa']],S=[[0,0,MX,0],[MX,0,MX,MY],[MX,MY,0,MY],[0,MY,0,0]]; const{w:fx,h:fy}=FOLHA; P.push([fx,0,'canto da chapa'],[0,fy,'canto da chapa'],[fx,fy,'canto da chapa']); S.push([fx,0,fx,fy],[fx,fy,0,fy]);
 for(const p of pecas){ for(const e of mundoEnts(p)){ for(const q of segs(e))S.push(q); for(const t of e.subs){ const v=t.pts,n=v.length; if(t.closed){const b=caixa([v]);P.push([(b[0]+b[2])/2,(b[1]+b[3])/2,'centro'])} for(let i=0;i<n;i++){ if(!t.closed&&(i===0||i===n-1)){P.push([...v[i],'ponta']);continue} const a=v[(i+n-1)%n],b=v[(i+1)%n],m=v[i],x1=m[0]-a[0],y1=m[1]-a[1],x2=b[0]-m[0],y2=b[1]-m[1]; if(Math.abs(Math.atan2(x1*y2-y1*x2,x1*x2+y1*y2))>.35)P.push([...m,'canto']) } } } const l=limites(p).d; P.push([(l[0]+l[2])/2,(l[1]+l[3])/2,'centro da peça']) }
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

/* ---------- mouse ---------- */
function alvo(q){ const f=3*pxmm(); let m=null; for(const p of pecas){const b=limites(p).d;if(q[0]<b[0]-f||q[0]>b[2]+f||q[1]<b[1]-f||q[1]>b[3]+f)continue; const[c,s]=giro(p.rot),x=q[0]-p.cx,y=q[1]-p.cy,l=[c*x+s*y,-s*x+c*y];
  let pr=temCorte(p)?mapa(p).v(...l)>0||p.forma.ents.some(e=>segs(e).some(t=>dPS(l[0],l[1],t)<f)):true; const a=(b[2]-b[0])*(b[3]-b[1]);if(pr&&(!m||a<=m.a))m={p,a}} return m&&m.p }
// linha sob o ponteiro; se não houver, a menor área preenchida
function alvoLinha(q){ const f=6*pxmm(); let m=null,a=null; for(const p of pecas){const b=limites(p).d;if(q[0]<b[0]-f||q[0]>b[2]+f||q[1]<b[1]-f||q[1]>b[3]+f)continue; for(const e of mundoEnts(p)){ for(const s of segs(e)){const d=dPS(q[0],q[1],s);if(d<f&&(!m||d<m.d))m={d,p,e}} if(e.op==='preenche'&&e.subs.reduce((v,s)=>v^dentroPoli(q,s.pts),0)){const c=caixa(e.subs.map(s=>s.pts)),t=(c[2]-c[0])*(c[3]-c[1]);if(!a||t<a.t)a={t,p,e}} } } m=m||a; return m&&m.e.ids.map(i=>m.p.id+'/'+i) }
T.addEventListener('pointerdown',e=>{ T.focus({preventScroll:true}); const q=ponto(e);
 if(e.button===1||e.button===2||SIM){arr={t:'vista',x:e.clientX,y:e.clientY,v:{...vista}};T.setPointerCapture(e.pointerId);e.preventDefault();return} if(e.button)return;
 if(REG){ const m=pontoRegua(e); T.setPointerCapture(e.pointerId); if(REG.vivo){REG.b=m;REG.vivo=false}else{REG={a:m,b:null,vivo:true,mira:m};arr={t:'regua',x:e.clientX,y:e.clientY}} desenhaRegua(); return }
 if(modoL){ const k=alvoLinha(q),soma=e.shiftKey||e.ctrlKey||e.metaKey; T.setPointerCapture(e.pointerId); if(k){const on=k.every(i=>lsel.has(i));if(!soma)lsel=new Set(k);else k.forEach(i=>on?lsel.delete(i):lsel.add(i))}else{arr={t:'laco',a:q,b:q,base:soma?new Set(lsel):new Set()};lsel=new Set(arr.base)} desenhaMarcas();painel();return }
 const p=alvo(q),soma=e.shiftKey||e.ctrlKey||e.metaKey; T.setPointerCapture(e.pointerId);
 if(p){ const J=juntas([p.id]); if(soma){const on=sel.has(p.id);J.forEach(i=>on?sel.delete(i):sel.add(i))}else if(!sel.has(p.id))sel=new Set(J); if(sel.has(p.id))arr={t:'peca',a:q,f:foto(),o:esc().map(x=>[x,x.cx,x.cy]),mv:false} }
 else{ arr={t:'laco',a:q,b:q,base:soma?new Set(sel):new Set()};sel=new Set(arr.base) } desenhaMarcas();painel() });
T.addEventListener('pointermove',e=>{ if(REG&&!(arr&&arr.t==='vista')){const m=pontoRegua(e);REG.mira=m;if(REG.vivo)REG.b=m;desenhaRegua();return}
 if(!arr)return;
 if(arr.t==='vista'){const k=pxmm();vista.x=arr.v.x-(e.clientX-arr.x)*k;vista.y=arr.v.y-(e.clientY-arr.y)*k;aplicaVista();return}
 const q=ponto(e); if(arr.t==='peca'){let dx=q[0]-arr.a[0],dy=q[1]-arr.a[1];if(!arr.mv&&Math.hypot(dx,dy)<3*pxmm())return;arr.mv=true;if(e.shiftKey)Math.abs(dx)>Math.abs(dy)?dy=0:dx=0;for(const[p,x,y]of arr.o){p.cx=x+dx;p.cy=y+dy} if($('enc').checked&&!e.altKey&&!TESTE){const M=arr.o.map(o=>o[0]);if(M.length<=12){const S=new Set(M),a=atrair(M,pecas.filter(p=>!S.has(p)),Math.max(.8,Math.min(4,7*pxmm())));if(a&&(!e.shiftKey||!(dx?a[1]:a[0])))for(const p of M)moveP(p,...a)}}problemas.sob=problemas.borda=[];desenhaPecas();painel()}
 else{arr.b=q;const a=arr.a,b=[Math.min(a[0],q[0]),Math.min(a[1],q[1]),Math.max(a[0],q[0]),Math.max(a[1],q[1])];const den=l=>l[0]>=b[0]&&l[1]>=b[1]&&l[2]<=b[2]&&l[3]<=b[3]; if(modoL){lsel=new Set(arr.base);for(const p of pecas)for(const e of mundoEnts(p))if(den(caixa(e.subs.map(s=>s.pts))))e.ids.forEach(i=>lsel.add(p.id+'/'+i))}else{sel=new Set(arr.base);for(const p of pecas)if(den(limites(p).d))sel.add(p.id);sel=new Set(juntas([...sel]))}desenhaMarcas();painel()} });
function solta(c,e){ const a=arr;arr=null;if(!a)return; if(a.t==='regua'){if(!c&&REG&&e&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>6){REG.b=pontoRegua(e);REG.vivo=false}desenhaRegua();return} if(a.t==='peca'&&a.mv){if(c)volta(a.f);else{hist.push(a.f);fut=[]}mudou()}else{ if(TESTE&&a.t==='peca'&&!c)escolhe(a.a); desenhaMarcas() } }
T.addEventListener('pointerup',e=>solta(false,e));T.addEventListener('pointercancel',()=>solta(true));T.addEventListener('contextmenu',e=>e.preventDefault());
T.addEventListener('wheel',e=>{e.preventDefault();const q=ponto(e);zoom(Math.exp(Math.max(-1,Math.min(1,e.deltaY/300))),q[0],-q[1])},{passive:false});

/* ---------- teclado e botões ---------- */
addEventListener('keydown',e=>{ const k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey; if(c&&(k==='o'||k==='s')){e.preventDefault();if($('conf').open||$('dsalva').open)return;if(k==='o')abrirProj();else salvarProj(e.shiftKey);return} if(k==='escape'&&!$('lproj').hidden){menuProj(false);$('mproj').focus();return} if(SIM){if(k==='escape')sair();else if(k===' '&&e.target.localName!=='button'){e.preventDefault();tocar()}return} if(fase!=='off'&&fase!=='pronta'||$('conf').open||$('dsalva').open||/^(input|select)$/i.test(e.target.localName)&&e.target.type!=='checkbox')return;
 if(REG&&k==='escape'){e.preventDefault();arr=null;regua(false);return} if(k==='escape'&&arr){solta(true);return} if(arr)return; if(k==='m'&&!c){regua(!REG);return} if(TESTE&&!(k.startsWith('arrow')||(k==='r'&&!c)||(c&&(k==='z'||k==='y'))))return; if(TESTE)sel=new Set(pecas.map(p=>p.id)); if(k==='l'&&!c){trocaModo(!modoL);return} if(modoL&&!(c&&(k==='z'||k==='y'))){ if(k==='escape'){lsel.clear();desenhaMarcas();painel()} else if(c&&k==='a'){e.preventDefault();lsel=new Set(pecas.flatMap(p=>p.peca.ents.map(x=>p.id+'/'+x.id)));desenhaMarcas();painel()} return }
 const s=e.shiftKey?10:e.altKey?.1:1,st={arrowleft:[-s,0],arrowright:[s,0],arrowup:[0,s],arrowdown:[0,-s]}[k];
 let f=null; if(st&&!c&&sel.size)f=()=>mover(...st);else if(c&&k==='z')f=e.shiftKey?refazer:desfazer;else if(c&&k==='y')f=refazer;else if(c&&k==='d')f=duplicar;else if(c&&k==='a')f=()=>{sel=new Set(pecas.map(p=>p.id));desenhaMarcas();painel()};else if(!c&&k==='r')f=()=>girar(90);else if(k==='delete'||k==='backspace')f=excluir;else if(k==='escape')f=()=>{sel.clear();desenhaMarcas();painel()};
 if(f){e.preventDefault();f()} });
const campo=(i,f)=>$(i).onchange=()=>{const v=parseFloat($(i).value);if(Number.isFinite(v)&&sel.size&&Math.abs(v)<5000)f(v);else painel()};
const lim=()=>uniao(esc().map(p=>limites(p).d));
campo('px',v=>mover(v-lim()[0],0));campo('py',v=>mover(0,v-lim()[1]));campo('pa',v=>{const p=esc()[0];acao(()=>{p.rot=((v%360)+360)%360})});
['px','py','pa'].forEach(i=>$(i).onkeydown=e=>{if(e.key==='Enter')$(i).blur()});
$('abrir').onclick=()=>$('arq').click();$('arq').onchange=()=>{const f=[...$('arq').files];$('arq').value='';importar(f)};
$('desf').onclick=desfazer;$('ref').onclick=refazer;$('g90').onclick=()=>girar(90);$('dup').onclick=duplicar;$('exc').onclick=excluir;$('jun').onclick=juntar;$('sep').onclick=separar;
$('mpec').onclick=()=>trocaModo(false);$('mlin').onclick=()=>trocaModo(true);$('opb').onclick=e=>{const b=e.target.closest('button');if(b)mudaOp(b.dataset.op)};
$('arr').onclick=arruma;$('pk').onchange=()=>{const v=$('pk').checked;acao(()=>esc().filter(temCorte).forEach(p=>p.kerf=v))};
const leFolha=()=>{const w=parseFloat($('fw').value),h=parseFloat($('fh').value),[a,b]=LIM.chapa;if(w>=a&&w<=b&&h>=a&&h<=b){if(w!==FOLHA.w||h!==FOLHA.h)acao(()=>FOLHA={w,h})}else{mostraFolha();$('fn').textContent=`Use de ${a} a ${b} mm.`}};$('fw').onchange=$('fh').onchange=leFolha;$('fp').onclick=()=>{$('fw').value=CHAPA.w;$('fh').value=CHAPA.h;leFolha()};['fw','fh'].forEach(i=>$(i).onkeydown=e=>{if(e.key==='Enter')$(i).blur()});
// alinha a figura (ou as figuras, em conjunto) com a maior peça da seleção, de preferência uma com corte
$('cen').onclick=()=>{const s=esc();if(s.length<2)return;const a=p=>{const b=limites(p).d;return(b[2]-b[0])*(b[3]-b[1])+(temCorte(p)?1e9:0)},R=s.reduce((m,p)=>a(p)>a(m)?p:m),b=limites(R).d,f=s.filter(p=>p!==R&&!(R.grupo&&p.grupo===R.grupo)),g=uniao(f.map(p=>limites(p).d));acao(()=>f.forEach(p=>moveP(p,(b[0]+b[2]-g[0]-g[2])/2,(b[1]+b[3]-g[1]-g[3])/2)))};
$('mproj').onclick=()=>menuProj($('lproj').hidden);$('pnovo').onclick=novoProj;$('pabrir').onclick=abrirProj;$('psalvar').onclick=()=>salvarProj(false);$('pcomo').onclick=()=>salvarProj(true);$('pexp').onclick=exportar;$('pdes').onclick=editarDesenho;$('arqp').onchange=()=>{const f=$('arqp').files[0];$('arqp').value='';if(f)abrirArqProj(f)};
addEventListener('pointerdown',e=>{if(!$('lproj').hidden&&!e.target.closest('.menu'))menuProj(false)});
$('med').onclick=()=>{regua(!REG);T.focus({preventScroll:true})};
$('zmais').onclick=()=>zoom(.8);$('zmenos').onclick=()=>zoom(1.25);$('zmesa').onclick=verMesa;
$('avisos').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ok)avisosArq.splice(+b.dataset.ok,1);else if(b.dataset.lin){trocaModo(true);lsel=new Set(b.dataset.lin.split(','));setTimeout(()=>$('pop').scrollIntoView({block:'nearest'}))}else{trocaModo(false);sel=new Set(juntas(b.dataset.sel.split(',')))}desenhaMarcas();painel()};
let dz=0;const tipoArq=e=>[...e.dataTransfer.types].includes('Files');
addEventListener('dragenter',e=>{if(tipoArq(e)){dz++;$('area').classList.add('solta')}});addEventListener('dragleave',()=>{if(--dz<=0){dz=0;$('area').classList.remove('solta')}});addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();dz=0;$('area').classList.remove('solta');const f=[...e.dataTransfer.files];if(f.length)importar(f)});
addEventListener('beforeunload',e=>{if(sujo()||fase==='ocupada')e.preventDefault()});


function mostraFolha(){ $('fw').value=FOLHA.w; $('fh').value=FOLHA.h; $('fn').textContent=FOLHA.w>MX||FOLHA.h>MY?`Maior que a área da Falcon (${MX} × ${MY} mm, tracejado vermelho). O que ficar fora dela não é executado.`:''; desenhaMesa() }

/* =====================  4. SIMULAÇÃO  ===================== */
const hms=t=>{t=Math.round(t);const h=t/3600|0,m=(t%3600)/60|0,s=t%60,d=v=>String(v).padStart(2,'0');return h?h+':'+d(m)+':'+d(s):m+':'+d(s)};
function simular(){ if(!pecas.length||TESTE&&TESTE.ruim)return; if(!ajOk){$('ajn').textContent='Corrija os valores marcados antes de simular.';return}
 if(problemas.fora.length){sel=new Set(problemas.fora);desenhaMarcas();painel();alertaSim('Há peças fora da mesa. Traga todas para dentro antes de simular.');return}
 let g,d; try{ g=gerar(preparar(pecas,AJ.kerf).pecas,AJ); if(!g){alertaSim('Nenhuma operação está marcada em "Fazer".');return} d=ler(g) }catch(e){console.error(e);alertaSim('Não gerei o trabalho. '+e.message);return}
 abreSim(g,d,false) }
function abreSim(g,d,real){ const T=d.mv[d.mv.length-1].t1; SIM={g,mv:d.mv,n:d.n,T,t:0,i:0,on:false,real}; sel.clear(); arr=null; $('pecas').style.display='none'; modo(true);
 const por={},viag={q:0,t:0}; for(const m of d.mv){const l=Math.hypot(m.x1-m.x0,m.y1-m.y0);if(m.s){const p=por[m.op]=por[m.op]||{d:0,t:0};p.d+=l;p.t+=m.t1-m.t0}else{viag.q+=l;viag.t+=m.t1-m.t0}}
 const tr=(c,n,v)=>`<tr><td><span class="cor" style="background:${c}"></span>${n}</td><td>${v}</td></tr>`,mt=v=>v>=1000?nf(v/1000,1)+' m':nf(v,0)+' mm';
 $('res').innerHTML=['grava','preenche','corte'].filter(o=>por[o]).map(o=>tr(CORES[o],NOMES[o],mt(por[o].d)+' · '+hms(por[o].t))).join('')+tr('#9aa39f','Laser apagado',mt(viag.q)+' · '+hms(viag.t))+`<tr><td><b>Tempo estimado</b></td><td><b>${hms(T)}</b></td></tr>`;
 $('resn').textContent=d.n.toLocaleString('pt-BR')+' comandos, todos dentro da mesa. O tempo não conta a ida inicial ao canto.'; redesenha(); irPara(0); telaM() }
function alertaSim(t){ $('avisos').insertAdjacentHTML('afterbegin',`<div class="er">${escH(t)}</div>`); $('pav').scrollIntoView({block:'nearest'}) }
function modo(s){ if(s&&REG)regua(false); $('area').classList.toggle('sim',s); ['camadas','tocador','psim','volt'].forEach(i=>$(i).hidden=!s); ['edita','med','sim','exec','ppeca','pop','pops','pfo','paj','pav','pat','pts','ptest'].forEach(i=>$(i).hidden=s); $('mpec').parentElement.hidden=s; $('abrir').hidden=s; $('pecas').style.display=s?'none':''; $('marcas').style.display=s?'none':'' }
function sair(){ if(!SIM||SIM.real&&fase==='ocupada')return; SIM.on=false; SIM=null; $('corrida').hidden=true; modo(false); mudou(); telaM() }
function prep(c){ const a=$('camadas'),k=devicePixelRatio||1,w=Math.round(a.clientWidth*k),h=Math.round(a.clientHeight*k); if(c.width!==w||c.height!==h){c.width=w;c.height=h} const x=c.getContext('2d'); x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,w,h);
 const m=$('tela').getScreenCTM(),b=$('tela').getBoundingClientRect(); x.setTransform(m.a*k,0,0,-m.a*k,(m.e-b.left)*k,(m.f-b.top)*k); x.px=1/m.a; return x }
function traco(x,a,b,frac){ // desenha os movimentos a..b; frac corta o último
 let u=null,cam=null; const fim=()=>{if(cam)x.stroke()}; for(let i=a;i<=b;i++){ const m=SIM.mv[i],k=m.s?m.op:'v'; if(k==='v'&&m.g){fim();cam=null;u=null;continue} if(k!==u){fim();x.beginPath();u=k;cam=true;x.strokeStyle=k==='v'?'#6b7a7466':CORES[k];x.lineWidth=(k==='v'?.7:k==='preenche'?Math.max(1,AJ.intv/x.px):1.7)*x.px;x.moveTo(m.x0,m.y0)}
  const f=i===b?frac:1; x.lineTo(m.x0+(m.x1-m.x0)*f,m.y0+(m.y1-m.y0)*f) } fim() }
function redesenha(){ const x=prep($('cv0')); x.globalAlpha=.16; traco(x,0,SIM.mv.length-1,1); x.globalAlpha=1; SIM.c=prep($('cv1')); SIM.f=0; pinta() }
function pinta(){ const S=SIM,mv=S.mv; let i=S.i; if(mv[i].t0>S.t)i=0; while(i<mv.length-1&&mv[i].t1<=S.t)i++; S.i=i; const m=mv[i],f=m.t1>m.t0?Math.max(0,Math.min(1,(S.t-m.t0)/(m.t1-m.t0))):1;
 if(i<S.f||S.volta){S.c=prep($('cv1'));S.f=0;S.volta=false} if(i>S.f){traco(S.c,S.f,i-1,1);S.f=i}
 const x=prep($('cv2')); traco(x,i,i,f); const a=m.x0+(m.x1-m.x0)*f,b=m.y0+(m.y1-m.y0)*f,r=7*x.px; x.strokeStyle='#ffffff';x.lineWidth=4*x.px;x.beginPath();x.arc(a,b,r,0,7);x.stroke(); x.strokeStyle=m.s?'#c62828':'#1f6f5c';x.lineWidth=2*x.px;x.beginPath();x.arc(a,b,r,0,7);x.moveTo(a-1.7*r,b);x.lineTo(a+1.7*r,b);x.moveTo(a,b-1.7*r);x.lineTo(a,b+1.7*r);x.stroke();
 $('tempo').value=S.T?S.t/S.T*1000:0; $('prog').value=S.T?S.t/S.T:0; $('relogio2').textContent=hms(S.t)+' / '+hms(S.T); $('relogio').textContent=hms(S.t)+' / '+hms(S.T); const fim=S.t>=S.T;
 $('agora').textContent=fim?'Fim: a cabeça voltou ao canto.':m.s?`${NOMES[m.op]} a ${m.f} mm/min, potência ${nf(m.s/10,0)}%`:'Movendo com o laser apagado'; $('play').textContent=S.on?'Pausar':fim?'Repetir':'Iniciar' }
function irPara(t){ if(t<SIM.t)SIM.volta=true; SIM.t=Math.max(0,Math.min(SIM.T,t)); pinta() }
function tocar(){ const S=SIM; if(!S||S.real)return; S.on=!S.on; if(S.on&&S.t>=S.T)irPara(0); let u=null; const q=a=>{ if(SIM!==S||!S.on)return; if(u!==null){const t=S.t+Math.min(.2,(a-u)/1000)*+$('ritmo').value;if(t>=S.T)S.on=false;irPara(t)} u=a; if(S.on)requestAnimationFrame(q) }; requestAnimationFrame(q); pinta() }
$('sim').onclick=simular;$('volt').onclick=sair;$('play').onclick=tocar;$('tempo').oninput=()=>irPara($('tempo').value/1000*SIM.T);
function baixa(t,n,tipo='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:tipo}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('salvar').onclick=()=>baixa(SIM.g,'trabalho.gcode');
new ResizeObserver(()=>{if(SIM)redesenha()}).observe($('area'));


/* =====================  5. MATERIAL  ===================== */
// AJ é a cópia em uso, que pode ter mudanças; MATS é a lista guardada neste navegador; MI é o material escolhido, ou -1 se não está na lista
let ajOk=true, MATS=[copia(MDF3)], MI=0; const FX={v:[...LIM.v,1],p:[...LIM.p,1],n:[...LIM.n,1],intv:LIM.intv,sobra:LIM.sobra,kerf:LIM.kerf,espessura:LIM.espessura}, SOLTAS=['intv','sobra','kerf','espessura'];
$('aj').tBodies[0].innerHTML=['grava','preenche','corte'].map(o=>`<tr><td><label><input type="checkbox" data-o="${o}" data-k="on"><span class="cor" style="background:${CORES[o]};margin:0"></span>${{grava:'Gravar',preenche:'Preencher',corte:'Cortar'}[o]}</label></td>${['v','p','n'].map(k=>`<td><input type="number" data-o="${o}" data-k="${k}" min="${FX[k][0]}" max="${FX[k][1]}" aria-label="${{grava:'Gravação',preenche:'Preenchimento',corte:'Corte'}[o]}: ${{v:'velocidade',p:'potência',n:'passadas'}[k]}"></td>`).join('')}</tr>`).join('');
const camposAj=()=>[...$('aj').querySelectorAll('input'),...SOLTAS.map($)], semOn=m=>{m=copia(m);for(const o of ORDEM)m[o].on=true;return JSON.stringify(lerMaterial(m))}, matMudou=()=>MI<0||semOn(AJ)!==semOn(MATS[MI]);
function guardaMats(){ try{localStorage.setItem('materiais-cortar',JSON.stringify({lista:MATS,atual:MI}))}catch(e){console.warn(e)} }
function achaMat(){ MI=MATS.findIndex(m=>m.nome===AJ.nome) }
function telaMat(){ const m=ajOk&&matMudou(); $('ms').innerHTML=MATS.map((x,i)=>`<option value="${i}">${escH(x.nome)}</option>`).join('')+(MI<0?`<option value="-1">${escH(AJ.nome)} (só neste trabalho)</option>`:''); $('ms').value=MI; $('mx').disabled=MI<0||MATS.length<2; $('mg').hidden=!m; $('mv').hidden=MI<0||!matMudou()&&ajOk; if(ajOk&&!$('ajn').dataset.fixo)$('ajn').textContent=m?(MI<0?'Este material veio com o trabalho e não está na sua lista.':'Mudanças valem só neste trabalho até você guardar.'):'' }
function mostraAj(){ camposAj().forEach(c=>{const{o,k}=c.dataset;if(k==='on')c.checked=AJ[o].on;else c.value=+(o?AJ[o][k]:AJ[c.id]).toFixed(3);c.classList.remove('ruim')}); $('mnome').value=AJ.nome; $('mnome').classList.remove('ruim'); ajOk=true; $('ajn').textContent=''; telaMat() }
function leAj(){ ajOk=true; for(const c of camposAj()){ const{o,k}=c.dataset; if(k==='on'){AJ[o].on=c.checked;continue} const r=FX[k||c.id],v=parseFloat(c.value),ok=Number.isFinite(v)&&v>=r[0]&&v<=r[1]&&(!r[2]||Number.isInteger(v)); c.classList.toggle('ruim',!ok); if(!ok){ajOk=false;$('ajn').textContent=`Use ${k&&r[2]?'um número inteiro ':''}de ${nf(r[0],r[2]?0:2)} a ${nf(r[1],0)}.`}else if(o)AJ[o][k]=v;else AJ[c.id]=v }
 const n=$('mnome').value.trim(),d=!n?'Dê um nome ao material.':MATS.some((m,i)=>i!==MI&&m.nome===n)?'Já existe um material com esse nome.':''; $('mnome').classList.toggle('ruim',!!d); if(d){ajOk=false;$('ajn').textContent=d}else AJ.nome=n; telaMat(); if(TESTE&&TESTE.tipo==='kerf'&&ajOk)fazTeste();else mudou() }
camposAj().concat($('mnome')).forEach(c=>{c.onchange=leAj;if(c.type!=='checkbox')c.onkeydown=e=>{if(e.key==='Enter')c.blur()}});
const fazer=()=>ORDEM.map(o=>AJ[o].on), usaMat=m=>{const f=fazer();AJ=copia(m);ORDEM.forEach((o,i)=>AJ[o].on=f[i]);mostraAj();if(TESTE)fazTeste();else mudou()};
$('ms').onchange=()=>{const i=+$('ms').value;if(i<0)return;if(ajOk&&matMudou()&&!confirm(`Trocar de material e perder as mudanças em "${AJ.nome}"?`)){telaMat();return}MI=i;guardaMats();usaMat(MATS[i])};
$('mn').onclick=()=>{let n='Novo material',i=2;while(MATS.some(m=>m.nome===n))n='Novo material '+i++;const m=copia(AJ);m.nome=n;ORDEM.forEach(o=>m[o].on=true);MATS.push(m);MI=MATS.length-1;guardaMats();usaMat(m);$('mnome').focus();$('mnome').select()};
$('mx').onclick=()=>{if(MI<0||MATS.length<2||!confirm(`Apagar o material "${MATS[MI].nome}" da lista?`))return;MATS.splice(MI,1);MI=0;guardaMats();usaMat(MATS[0])};
$('mg').onclick=()=>{if(!ajOk)return;const m=copia(AJ);ORDEM.forEach(o=>m[o].on=true);if(MI<0){MATS.push(m);MI=MATS.length-1}else MATS[MI]=m;guardaMats();mostraAj();mudou()};
$('mv').onclick=()=>usaMat(MATS[MI]);
function carregaMats(){ try{ const g=JSON.parse(localStorage.getItem('materiais-cortar')); if(g&&Array.isArray(g.lista)){const l=g.lista.flatMap(m=>{try{return[lerMaterial(m)]}catch(e){console.warn('Material ignorado',m);return[]}});if(l.length){MATS=l;MI=l[g.atual]?g.atual:0}}
  else{ const a=JSON.parse(localStorage.getItem('ajustes-mdf3')); if(a)MATS=[lerMaterial({...copia(MDF3),...a})] } }catch(e){console.warn(e)} // na primeira vez, aproveita os ajustes de MDF do gerenciador atual
 AJ=copia(MATS[MI]); ORDEM.forEach(o=>AJ[o].on=true); mostraAj() }

/* ---------- testes de material ---------- */
// TESTE guarda o trabalho aberto em antes e o devolve na saída; f: faixa da grade; cel: opções; esc: peça escolhida
const INFO={corte:'Cada quadrado usa uma velocidade e uma potência. Depois de executar, clique no mais rápido que soltou limpo.',kerf:'Encaixe cada peça no rasgo de mesmo número. Depois, clique na que ficou justa, sem forçar e sem folga. Usa o corte atual do material.',grava:'Cada grupo de traços usa uma velocidade e uma potência. Depois de executar, clique no mais nítido.',preenche:'Cada quadrado usa uma velocidade e uma potência. Depois de executar, clique no tom que você quer.'};
const CF=['v0','v1','nv','p0','p1','np','n'], chaveT=()=>AJ.nome+'/'+TESTE.tipo, faixas=()=>{try{return JSON.parse(localStorage.getItem('testes-cortar'))||{}}catch(e){return{}}};
function abreTeste(tipo){ if(!livreProj())return; if(!ajOk){$('ajn').textContent='Corrija os valores marcados antes de testar.';return} if(REG)regua(false); if(modoL)trocaModo(false);
 const on=fazer(); TESTE={tipo,cel:[],esc:null,f:null,antes:{sujo:sujo(),pecas,sel,hist,fut,avisosArq,FOLHA,on}}; ORDEM.forEach(o=>AJ[o].on=true); pecas=[];sel=new Set();lsel=new Set();hist=[];fut=[];avisosArq=[];FOLHA={...FOLHA};conferido=''; mostraAj(); mostraFolha(); verMesa(); fazTeste(); document.querySelector('aside').scrollTop=0 }
// monta as peças de novo, no mesmo canto em que estavam
function fazTeste(){ const A=TESTE,b=pecas.length?uniao(pecas.map(p=>limites(p).d)):null; A.esc=null; A.ruim=false; $('terr').textContent=''; CF.forEach(k=>$('t'+k).classList.remove('ruim')); let r;
 try{ if(A.tipo==='kerf')r=paresKerf(AJ.espessura); else{ if(!A.f||A.mat!==AJ.nome){const g=faixas()[chaveT()];A.f=g&&!confereFaixa(g)?g:faixaInicial(A.tipo,AJ);A.mat=AJ.nome;CF.forEach(k=>$('t'+k).value=A.f[k])} r=grade(A.tipo,A.f) } }
 catch(e){ $('terr').textContent=e.message; pecas=[];A.cel=[];mudou();return }
 pecas=r.pecas; A.cel=r.cel; const c=uniao(pecas.map(p=>limites(p).d)),x=b?b[0]:5,y=b?b[1]:5; pecas.forEach(p=>moveP(p,x-c[0],y-c[1])); sel=new Set(pecas.map(p=>p.id)); hist=[];fut=[]; mudou() }
function saiTeste(){ if(!TESTE||fase==='ocupada')return; if(SIM)sair(); if(REG)regua(false); const a=TESTE.antes; TESTE=null; ({pecas,sel,hist,fut,avisosArq,FOLHA}=a); ORDEM.forEach((o,i)=>AJ[o].on=a.on[i]); conferido=''; mostraAj(); mostraFolha(); verMesa(); mudou() }
function escolhe(q){ const A=TESTE,p=alvo(q); if(!p)return; let c=A.cel.find(c=>c.id===p.id); if(!c&&A.tipo==='kerf'&&temCorte(p)){const d=c=>{const z=pecas.find(p=>p.id===c.id);return Math.hypot(z.cx-q[0],z.cy-q[1])};c=A.cel.reduce((a,b)=>d(b)<d(a)?b:a)} A.esc=c?c.id:null; painel() }
function telaTeste(){ const A=TESTE,s=!!SIM; $('ptest').hidden=!A||s; $('pts').hidden=!!A||s; $('abrir').hidden=!!A||s; $('mproj').parentElement.hidden=!!A; $('mpec').parentElement.hidden=!!A||s; if(!A)return;
 $('tnome').textContent=TESTES[A.tipo].nome; $('tinfo').textContent=INFO[A.tipo]; $('tgrade').hidden=A.tipo==='kerf'; const c=A.cel.find(c=>c.id===A.esc); $('tusa').disabled=!c; $('tusa').textContent='Guardar em '+AJ.nome; $('tesc').textContent=c?(c.k!==undefined?'Escolhido: kerf '+nf(c.k,2)+' mm':`Escolhido: ${nf(c.v,0)} mm/min, ${c.p}%${c.n>1?', '+c.n+' vezes':''}`):A.feito||''; if(c)A.feito='' }
function usaTeste(){ const A=TESTE,c=A&&A.cel.find(c=>c.id===A.esc); if(!c)return; const poe=m=>{if(c.k!==undefined)m.kerf=c.k;else Object.assign(m[A.tipo],{v:c.v,p:c.p,n:c.n})}; poe(AJ); if(MI>=0){poe(MATS[MI]);guardaMats()} A.esc=null;
 A.feito=(c.k!==undefined?'Kerf '+nf(c.k,2)+' mm':`${nf(c.v,0)} mm/min a ${c.p}%`)+(MI>=0?' guardado em '+AJ.nome+'.':' em uso neste trabalho.')+(A.tipo==='corte'?' Agora faça o teste de kerf: ele muda com o corte.':''); mostraAj(); mudou() }
$('tbs').onclick=e=>{const b=e.target.closest('button');if(b)abreTeste(b.dataset.t)}; $('tsai').onclick=saiTeste; $('tusa').onclick=usaTeste;
CF.forEach(k=>{const c=$('t'+k);c.onkeydown=e=>{if(e.key==='Enter')c.blur()};c.onchange=()=>{ const f=Object.fromEntries(CF.map(k=>[k,parseFloat($('t'+k).value)])),er=confereFaixa(f); CF.forEach(k=>$('t'+k).classList.remove('ruim')); if(er){$('t'+er.campo).classList.add('ruim');$('terr').textContent=er.m;TESTE.ruim=true;telaM();return}
  TESTE.ruim=false; TESTE.f=f; try{localStorage.setItem('testes-cortar',JSON.stringify({...faixas(),[chaveT()]:f}))}catch(e){} fazTeste() }});

/* =====================  6. CORTADORA  ===================== */
const ESCRITA=250;               // ms entre atualizações da tela durante o trabalho: a prioridade é alimentar a máquina
const FILA=127;                  // movimentos que a placa guarda: [OPT:VcHL,127,65536]
const espera=ms=>new Promise(r=>setTimeout(r,ms)), enc=new TextEncoder(), agoraMs=()=>performance.now();
let tampa=null;                  // a placa avisa: door_state=0 aberta, 1 fechada; null = ainda não avisou
let porta=null, escritor=null, leitor=null, fase='off';   // off | abrindo | pronta | ocupada
let homed=false, pend=null, stEsp=null, parando=false, pausado=false, falha=null, tFalha=-1e9, cfg={}, off54=null, registro=[], prog=null, TR=null, conferido='';
const arranjo=()=>JSON.stringify(pecas.map(p=>[p.id,+p.cx.toFixed(3),+p.cy.toFixed(3),p.rot]));

function reg(t,m){ const d=new Date(),l=d.toLocaleTimeString('pt-BR')+'.'+String(d.getMilliseconds()).padStart(3,'0')+' '+t+' '+m; registro.push(l); if(!tLog)tLog=setTimeout(mostraLog,500) }
let tLog=0; function mostraLog(){ tLog=0; if(!$('log').parentElement.open)return; $('log').textContent=registro.slice(-200).join('\n'); $('log').scrollTop=1e9 }
function diz(m,tipo=''){ $('mmsg').textContent=m||''; $('mmsg').className='nota '+tipo; $('mmsg').hidden=!m }

/* ---------- envio ---------- */
// fora de um trabalho só passam estes; dentro dele, só as linhas do texto aprovado por ler()
const SOLTOS=new Set(['$I','$$','$#','$H','M5','G4 P0.01']);
async function bruto(b){ if(!escritor)throw Error('Sem conexão.'); await escritor.write(b) }
function enviar(c,limite=5000,aoVencer){
 if(!SOLTOS.has(c)&&!(prog&&prog.has(c)))return Promise.reject(Error('Comando recusado pela proteção do programa: '+c));
 if(falha)return Promise.reject(falha); if(pend)return Promise.reject(Error('Já existe um comando em andamento.')); if(parando)return Promise.reject(Error('Interrompido.'));
 return new Promise((ok,er)=>{ let t=null; const P=pend={c,limite,
   arma(ms){clearTimeout(t);t=setTimeout(async()=>{ if(pend!==P||pausado)return; if(aoVencer){try{if(await aoVencer()&&pend===P){P.arma(limite);return}}catch(e){if(pend===P)P.er(e);return}} if(pend===P)P.er(Error('A cortadora não respondeu a "'+c+'".')) },ms)},
   congela(){clearTimeout(t)}, ok(){clearTimeout(t);pend=null;ok()}, er(e){clearTimeout(t);pend=null;er(e)} };
  P.arma(limite); reg('>>',c); bruto(enc.encode(c+'\n')).catch(e=>pend===P&&P.er(e)) }) }
function pedirStatus(limite=2500){ if(falha)return Promise.reject(falha); return new Promise((ok,er)=>{ const t=setTimeout(()=>{stEsp=null;er(Error('A cortadora não respondeu ao pedido de posição.'))},limite);
  stEsp={ok:s=>{clearTimeout(t);stEsp=null;ok(s)},er:e=>{clearTimeout(t);stEsp=null;er(e)}}; reg('>>','?'); bruto(enc.encode('?')).catch(e=>stEsp&&stEsp.er(e)) }) }

/* ---------- respostas ---------- */
function falhar(m){ if(agoraMs()-tFalha<3000){reg('!!',m);return} const e=Error(m); tFalha=agoraMs(); homed=false; if(fase==='ocupada'||fase==='abrindo')falha=e; if(pend)pend.er(e); if(stEsp)stEsp.er(e); reg('!!',m); if(fase!=='ocupada'&&fase!=='abrindo')diz(m,'er'); telaM() }
function linhaRx(l){ l=l.replace(/\x1b\[[0-9;]*m/g,'').trim(); if(!l)return; reg('<<',l); let m;
 if(m=/^[<\[](Idle|Run|Hold|Jog|Alarm|Door|Check|Home|Sleep)[^|]*\|(.*)[>\]]$/.exec(l)){const p=/MPos:([^,|]+),([^,|]+)/.exec(m[2]);if(stEsp)stEsp.ok({est:m[1],x:p?parseFloat(p[1]):NaN,y:p?parseFloat(p[2]):NaN});return}
 if(l==='ok'){if(pend)pend.ok();return}
 if(m=/^door_state=([01])$/.exec(l)){tampa=+m[1];if(!tampa)abriuTampa();else if(pausado)diz('Tampa fechada. Clique em Continuar quando estiver tudo certo.');telaM();return}
 if(m=/^error:\s*(\d+)/i.exec(l)){if(pend)pend.er(Error('A cortadora recusou "'+pend.c+'" (error:'+m[1]+').'));return}
 if(m=/^ALARM:\s*(\d+)/i.exec(l)){if(!parando&&fase!=='abrindo')falhar('ALARM:'+m[1]+'. A cortadora parou e perdeu a posição.');return}
 if(/^Grbl \d|Using cpu_map|^rst:0x/i.test(l)){if(!parando&&fase!=='abrindo')falhar('A placa da cortadora reiniciou sozinha e perdeu a posição.');return}
 if(m=/^\$(\d+)=([-\d.]+)/.exec(l)){cfg[m[1]]=+m[2];return} if(m=/^\[G54:([^,]+),([^,]+)/.exec(l))off54=[m[1],m[2]] }
async function lerPorta(p){ const d=new TextDecoder(); let b='';
 try{ while(p===porta&&p.readable){ leitor=p.readable.getReader(); try{ for(;;){const{value,done}=await leitor.read();if(done)break;b+=d.decode(value,{stream:true});const q=b.split(/\r\n|\n|\r/);b=q.pop();if(/^<[^<>]*>$/.test(b)){q.push(b);b=''}q.forEach(linhaRx)} }
   catch(e){reg('!!','Leitura: '+e.message);if(!p.readable)break} finally{leitor.releaseLock()} } } finally{ if(p===porta)caiu() } }
function caiu(){ const p=porta,laser=!!TR; if(!p)return; porta=null; try{escritor&&escritor.releaseLock()}catch(e){} escritor=null;
 tFalha=-1e9; falhar(laser?'A conexão USB caiu. A CORTADORA PODE CONTINUAR o que já recebeu: aperte o botão de emergência dela agora.':'A conexão USB caiu. Confira o cabo e conecte de novo.'); if(!laser)diz('A conexão USB caiu. Confira o cabo e conecte de novo.','er'); if(!TR)fase='off'; p.close().catch(()=>{}); telaM() }

// com a tampa aberta nada começa; se ela abrir no meio do trabalho, o laser para na hora
function abriuTampa(){ if(!TR||!TR.ini||parando)return; if(SIM&&SIM.real){const m=()=>diz('A tampa abriu e o trabalho foi pausado. Feche a tampa para continuar.','er');if(pausado)m();else pausar().then(m)}else{porTampa=true;parar()} }
let porTampa=false;

/* ---------- conectar e ir ao canto ---------- */
async function conectar(){ if(fase==='pronta'){await fechar();diz('');return} diz(''); let p;
 try{ p=await navigator.serial.requestPort({filters:[{usbVendorId:0x303a}]}) }catch(e){ if(e.name!=='NotFoundError')diz(e.message,'er'); return }
 fase='abrindo'; homed=false; tampa=null; cfg={}; off54=null; parando=pausado=false; falha=null; tFalha=-1e9; telaM();
 try{ await p.open({baudRate:115200,bufferSize:65536}) }catch(e){ fase='off'; reg('!!',e.name+': '+e.message); diz(e.name==='NetworkError'?'Não consegui abrir a porta. Feche o Gerenciador de cortes antigo, o Rayforge ou outro programa ligado à cortadora.':e.name==='InvalidStateError'?'A porta já está em uso nesta página. Recarregue a página.':e.message,'er'); telaM(); return }
 porta=p; escritor=p.writable.getWriter(); lerPorta(p);
 try{ await espera(2000); let s=null; for(let n=0;n<3&&!s;n++){try{s=await pedirStatus()}catch(e){if(!porta)throw e;if(n===2)throw Error('A porta abriu, mas a cortadora não respondeu. Desligue e ligue a cortadora e conecte de novo.')}}
  await enviar('$I'); await enviar('$$'); await enviar('$#');
  if(Math.abs((cfg[130]||0)-MX)>1||Math.abs((cfg[131]||0)-MY)>1)throw Error('O tamanho da mesa informado ('+cfg[130]+' × '+cfg[131]+') não é o da Falcon A1. Não vou usar esta máquina.');
  if(cfg[32]!==1)throw Error('O modo laser da cortadora está desligado ($32). Sem ele, o laser pode ficar ligado parado. Não vou usar a máquina assim.');
  if(cfg[30]!==1000)throw Error('A escala de potência da cortadora ($30='+cfg[30]+') não é a esperada.');
  const o=(off54||[]).map(parseFloat); if(o.some(v=>Number.isFinite(v)&&Math.abs(v)>.01))throw Error('A cortadora tem uma origem deslocada em G54 ('+off54.join(', ')+').');
  fase='pronta'; diz('Conectada. Agora leve a cabeça ao canto.') }catch(e){ reg('!!',e.message); await fechar(); diz(e.message,'er') } falha=null; telaM() }
async function fechar(){ const p=porta; porta=null; fase='off'; homed=false; if(p){ try{await leitor.cancel()}catch(e){} try{escritor.releaseLock()}catch(e){} escritor=null; await espera(50); try{await p.close()}catch(e){} reg('--','Conexão encerrada.') } telaM() }
// executa uma ação na máquina com a tela travada; trata falha e parada num lugar só
async function ocupar(f){ if(fase!=='pronta')return false; diz(''); fase='ocupada'; parando=pausado=false; falha=null; tFalha=-1e9; telaM(); let bom=false;
 try{ await f(); if(falha)throw falha; bom=true }
 catch(e){ if(falha&&!parando)e=falha; homed=false; reg('!!',e.message); const pedida=parando; if(!pedida&&porta&&!/^ALARM|reiniciou/.test(e.message))await reiniciar();
  diz(pedida?(porTampa?'Parado porque a tampa abriu. Feche e leve a cabeça ao canto.':'Parado por você. Leve a cabeça ao canto antes de continuar.'):e.message+(/não respondeu/.test(e.message)?' Se ela ainda estiver se movendo, aperte o botão de emergência.':'')+(porta?' Leve a cabeça ao canto antes de continuar.':''),'er') }
 porTampa=false; falha=null; prog=null; fase=porta?'pronta':'off'; if(parando){await espera(700);parando=false} pausado=false; telaM(); return bom }
async function canto(){ homed=false; await enviar('$H',60000); await espera(200); const s=await pedirStatus(); if(s.est!=='Idle'||!(Math.abs(s.x)<=1&&Math.abs(s.y)<=1))throw Error('A ida ao canto terminou em lugar errado: '+s.x+', '+s.y+' ('+s.est+').'); homed=true }
const irCanto=()=>ocupar(async()=>{await canto();await enviar('M5');diz('Cabeça no canto. Faça o contorno para conferir a posição.','ok')});
async function reiniciar(){ parando=true; try{ reg('>>','! (pausa)'); await bruto(enc.encode('!')); await espera(120); reg('>>','Ctrl-X (reset)'); await bruto(new Uint8Array([0x18])) }catch(e){ reg('!!',e.message); diz('Não consegui mandar parar. Aperte o botão de emergência da cortadora.','er') } }
async function parar(){ if(!porta||fase==='abrindo'||parando)return; const oc=fase==='ocupada'; homed=false; await reiniciar(); if(oc){const e=Error('Parada pedida por você.');if(pend)pend.er(e);if(stEsp)stEsp.er(e)}else{await espera(700);parando=false;diz('Parado. Leve a cabeça ao canto antes de continuar.','er')} telaM() }

/* ---------- transmissão de um G-code ---------- */
async function transmitir(g){ const d=ler(g), L=g.split('\n').map(l=>l.trim()), em=new Map(d.mv.map((m,i)=>[m.i,i])); // conferido de novo, na hora de enviar
 if(!L.includes('$H')&&!homed)throw Error('Leve a cabeça ao canto antes.'); prog=new Set(L.filter(l=>l&&l[0]!==';')); const S=TR={mv:d.mv,ult:-1,min:0,max:0,ini:0,susp:0,ba:0,bt:0,seca:0,lat:0,nl:0,tr:0}; S.hora=()=>S.bt+(agoraMs()-S.ba-S.susp-(S.pa?agoraMs()-S.pa:0))/1000; const acerta=t=>{S.bt=t;S.ba=agoraMs()-S.susp};
 const vigia=async()=>{ let parada=0; for(let n=0;n<2;n++){ const s=await pedirStatus(4000); if(s.est==='Hold'||s.est==='Door'){pausado=true;S.pa=S.pa||agoraMs();diz(s.est==='Door'?'A cortadora diz que a tampa está aberta. Feche e clique em Continuar.':'A cortadora está em pausa. Clique em Continuar.','er');telaM();return true} if(s.est==='Idle')parada++; else if(s.est==='Alarm')throw Error('A cortadora entrou em alarme.'); else return true; await espera(1500) } return parada<2 };
 try{ for(let i=0;i<L.length;i++){ const l=L[i]; if(!l||l[0]===';')continue; if(l==='$H'){await canto();S.ini=agoraMs();acerta(0);telaM();continue} if(!S.ini){S.ini=agoraMs();acerta(0);telaM()}
   const k=em.get(i), de=Math.max(0,S.ult-FILA); let t=0; if(k==null&&S.ult>=0)t=S.mv[S.ult].t1-S.mv[de].t0; else for(let j=de;j<=S.ult;j++)t=Math.max(t,S.mv[j].t1-S.mv[j].t0);
   if(k!=null&&S.ult>=0&&S.solto&&S.hora()>S.mv[S.ult].t1+.05){S.seca++;acerta(S.mv[k].t0)}
   const t0=agoraMs(),p0=S.susp; await enviar(l,t*1600+15000,vigia); const dt=agoraMs()-t0-(S.susp-p0);
   if(k!=null){ if(!S.solto){acerta(S.mv[k].t0);S.tr=0} S.solto=true; if(dt>60&&k>=FILA)acerta(S.mv[k-FILA].t0); if(S.tr++<100){S.lat+=dt;S.nl++} S.ult=k;S.max=S.mv[k].t1;S.min=S.mv[Math.max(0,k-FILA)].t0}else if(/^M|^G4/.test(l)&&S.ult>=0){S.min=S.max;acerta(S.max);S.solto=false} }
  S.real=(agoraMs()-S.ini-S.susp)/1000; const s=await pedirStatus(); if(s.est!=='Idle'||!(Math.abs(s.x)<=.5&&Math.abs(s.y)<=.5))throw Error('O trabalho terminou em lugar errado: '+s.x+', '+s.y+' ('+s.est+').');
  reg('--',`Tempo: estimado ${Math.round(S.mv[S.mv.length-1].t1)} s, real ${Math.round(S.real)} s. Resposta da placa: ${(S.lat/Math.max(1,S.nl)).toFixed(1)} ms; a fila esvaziou ${S.seca} ${S.seca===1?'vez':'vezes'}.`); return S }finally{ TR=null; prog=null } }

/* ---------- contorno de conferência ---------- */
function gContorno(){ const s=$('cluz').checked?10:0, F=3000, o=[]; let u=-1; const p=q=>{const X=num(q[0]),Y=num(q[1]);return'X'+X+'Y'+Y};
 const volta=l=>{o.push('G0'+p(l[0]));for(let i=1;i<l.length;i++){o.push('G1'+p(l[i])+(u!==s||i===1?'S'+s+'F'+F:''));u=s}}, ret=b=>volta([[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]],[b[0],b[1]]].map(q=>[Math.max(0,q[0]),Math.max(0,q[1])]));
 if($('cforma').value==='ret')ret(uniao(pecas.map(q=>limites(q).d))); else for(const q of pecas){ const F=q.forma.ents,c=mundoEnts(q).flatMap((e,i)=>e.op==='corte'?e.subs.filter((t,j)=>naBorda(q,F[i].subs[j])):[]); if(c.length)for(const t of c)volta(t.closed?[...t.pts,t.pts[0]]:t.pts); else ret(limites(q).d) }
 const g=['G00 G17 G40 G21 G54','G90','M4',...o,'G1 S0','M5','G0 X0Y0','M2',''].join('\n'); if(ler(g).mv.some(m=>m.s>10))throw Error('potência acima do contorno.'); return g }
function podeMover(){ if(!$('mseg').checked){diz('Marque a confirmação de segurança antes de mover.','er');return false} if(tampa===0){diz('Feche a tampa antes.','er');return false} return true }
function temFora(){ if(!pecas.length){diz(TESTE?'Corrija os valores do teste antes.':'Importe um SVG antes.','er');return true} if(problemas.fora.length){diz('Há peças fora da mesa.','er');return true} return false }
async function contornar(){ if(!podeMover()||temFora()||!homed)return; let g; try{g=gContorno()}catch(e){diz('Não fiz o contorno. '+e.message,'er');return} const a=arranjo();
 if(await ocupar(()=>transmitir(g))){conferido=a;diz('Contorno feito. Se precisar, ajuste com as setas e repita.','ok')} }

/* ---------- executar ---------- */
function pedirExecucao(){ if(TESTE&&TESTE.ruim){diz('Corrija os valores do teste antes.','er');return} if(!podeMover()||temFora()||fase!=='pronta')return; if(!ajOk){$('ajn').textContent='Corrija os valores marcados antes.';return}
 let g,d; try{ g=gerar(preparar(pecas,AJ.kerf).pecas,AJ); if(!g){diz('Nada para executar. Marque uma operação em "Fazer".','er');return} d=ler(g) }catch(e){diz('Não gerei o trabalho. '+e.message,'er');return}
 const ops=['grava','preenche','corte'].filter(o=>d.mv.some(m=>m.s&&m.op===o));
 const faixa=(o,k,d)=>{const l=d_(o).map(m=>m[k]/d),a=Math.min(...l),b=Math.max(...l);return a===b?nf(a,0):nf(a,0)+' a '+nf(b,0)}, M={}, d_=o=>M[o]||(M[o]=[...new Map(d.mv.filter(m=>m.s&&m.op===o).map(m=>[m.f+'|'+m.s,m])).values()]);
 $('ctab').innerHTML='<tr><th>Operação</th><th>mm/min</th><th>Potência</th><th>Vezes</th></tr>'+ops.map(o=>`<tr><td><span class="cor" style="background:${CORES[o]}"></span>${NOMES[o]}</td><td>${faixa(o,'f',1)}</td><td>${faixa(o,'s',10)}%</td><td>${TESTE&&TESTE.f&&TESTE.tipo===o?TESTE.f.n:AJ[o].n}</td></tr>`).join('');
 const av=[]; if(conferido!==arranjo())av.push('O contorno desta posição ainda não foi conferido.'); if(problemas.sob.length)av.push('Há peças sobrepostas.'); if(problemas.borda.length)av.push('Há gravação que passa da borda da peça.'); if(problemas.folha.length)av.push('Há peças fora da chapa.'); if(problemas.kerf.length)av.push('Há peças sem compensação de kerf.'); const sc=semCor().length; if(sc&&AJ.corte.on)av.push((sc>1?sc+' linhas serão cortadas':'1 linha será cortada')+' sem estar em vermelho no desenho.');
 $('cav').innerHTML=av.map(a=>`<div>${escH(a)}</div>`).join(''); $('ctempo').textContent=(TESTE?TESTES[TESTE.tipo].nome+', ':'')+AJ.nome+'. Tempo estimado: '+hms(d.mv[d.mv.length-1].t1)+', mais a ida ao canto.'; $('cok').checked=false; $('cvai').disabled=true; $('conf').g=g; $('conf').showModal() }
async function executar(g){ if(tampa===0){diz('Feche a tampa antes.','er');return} let d; try{d=ler(g)}catch(e){diz(e.message,'er');return} if(fase!=='pronta')return; abreSim(g,d,true); let trava=null; const pede=async()=>{try{if(document.visibilityState==='visible')trava=await navigator.wakeLock.request('screen')}catch(e){}}; pede(); document.addEventListener('visibilitychange',pede);
 const S=SIM; let R=null; const q=()=>{ if(SIM!==S||S.fim)return; if(TR&&TR.ini&&!document.hidden)irPara(Math.max(TR.min,Math.min(TR.max,TR.hora()))); setTimeout(q,ESCRITA) }; q();
 const bom=await ocupar(async()=>{R=await transmitir(g)}); S.fim=true; document.removeEventListener('visibilitychange',pede); try{trava&&trava.release()}catch(e){}
 if(bom){irPara(S.T);diz(`Trabalho concluído em ${hms(R.real)} (estimado ${hms(S.T)}).${R.seca>3?' A comunicação ficou lenta em alguns pontos: salve o registro e me envie.':''} Espere a fumaça sair antes de abrir a tampa.`,'ok')} telaM() }
async function pausar(){ if(!TR||parando)return; if(pausado&&tampa===0){diz('Feche a tampa antes de continuar.','er');return} if(!pausado){ pausado=true; TR.pa=agoraMs(); if(pend)pend.congela(); reg('>>','! (pausa)'); await bruto(enc.encode('!')).catch(()=>{}); diz('Em pausa. O laser deve estar apagado; se não estiver, aperte PARAR. Confira se não há brasa no MDF.'); const t=TR; setTimeout(async()=>{if(!pausado||TR!==t||stEsp)return;try{const s=await pedirStatus();if(pausado&&s.est==='Run')diz('A cortadora NÃO pausou. Aperte PARAR.','er')}catch(e){if(pausado)diz('Não consegui confirmar a pausa. Aperte PARAR.','er')}},500) }
 else{ pausado=false; if(TR.pa){TR.susp+=agoraMs()-TR.pa;TR.pa=0} reg('>>','~ (continuar)'); await bruto(enc.encode('~')).catch(()=>{}); if(pend)pend.arma(pend.limite); diz('') } telaM() }

function telaM(){ const oc=fase==='ocupada',pr=fase==='pronta',ex=!!(SIM&&SIM.real);
 $('mest').textContent={off:'Desconectada',abrindo:'Conectando…',pronta:homed?'Pronta':'Falta ir ao canto',ocupada:pausado?'Em pausa':'Trabalhando…'}[fase]; $('mest').className='sit'+(pr&&homed?' ok':'');
 $('bcon').textContent=pr?'Desconectar':'Conectar'; $('bcon').disabled=!(fase==='off'||pr)||!navigator.serial; $('bcanto').disabled=!pr; $('bcont').disabled=!pr||!homed||!pecas.length; $('cforma').disabled=$('cluz').disabled=$('mseg').disabled=oc;
 $('exec').disabled=!pr||!homed||!pecas.length||!!(TESTE&&TESTE.ruim); $('exec').title=pr?(homed?'':'Leve a cabeça ao canto antes'):'Conecte a cortadora antes'; $('parar').hidden=!porta; $('parar').disabled=fase==='abrindo';
 for(const i of['area','ptest','pts','ppeca','pop','pops','pfo','paj','edita','mpec','mlin'])$(i).inert=oc&&!ex; $('abrir').disabled=oc; $('sim').disabled=oc||!pecas.length||!!(TESTE&&TESTE.ruim); $('med').disabled=oc; if(oc&&REG)regua(false);
 if(SIM){ $('volt').hidden=ex&&oc; $('tocador').hidden=ex; $('corrida').hidden=!ex; $('bpausa').disabled=!TR||!TR.ini; $('bpausa').textContent=pausado?'Continuar':'Pausar'; $('psalva').hidden=ex; $('simtit').textContent=ex?(oc?'Executando':'Trabalho encerrado'):'Simulação' } }
$('bcon').onclick=conectar;$('bcanto').onclick=()=>{if(podeMover())irCanto()};$('bcont').onclick=contornar;$('exec').onclick=pedirExecucao;$('parar').onclick=parar;$('bpausa').onclick=pausar;
$('cok').onchange=()=>$('cvai').disabled=!$('cok').checked;$('cnao').onclick=()=>$('conf').close();$('cvai').onclick=()=>{$('conf').close();executar($('conf').g)};
document.querySelector('#plog details').ontoggle=mostraLog;
$('slog').onclick=()=>baixa('Cortar, registro\n'+new Date().toLocaleString('pt-BR')+'\n'+navigator.userAgent+'\n\n'+registro.join('\n')+'\n','registro-falcon.txt');
addEventListener('keydown',e=>{if(e.key==='Escape'&&fase==='ocupada'){e.preventDefault();e.stopImmediatePropagation();parar()}},true);
addEventListener('pagehide',()=>{if(fase==='ocupada'&&escritor)escritor.write(new Uint8Array([0x18])).catch(()=>{})});
if(!navigator.serial)diz('Este navegador não dá acesso à porta USB. Use o Google Chrome.','er');


mostraFolha();carregaMats();verMesa();mudou();
atender('cortar',receber,semReceber);
// funciona sem internet; uma versão nova só entra quando todas as janelas forem fechadas, nunca durante um trabalho
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('../sw.js').then(r=>{const a=()=>{if(r.waiting&&navigator.serviceWorker.controller)$('nova').hidden=false};a();r.addEventListener('updatefound',()=>{const w=r.installing;w&&w.addEventListener('statechange',a)})}).catch(()=>{});
