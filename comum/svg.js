// Leitura e escrita de SVG. Precisa do navegador, que calcula cores, estilos e transformações.
import {lerPath,linha,chave} from './geometria.js';
import {novoId} from './pecas.js';
const NS='http://www.w3.org/2000/svg';
function mm(v){ const m=/^\s*([-+\d.eE]+)\s*(mm|cm|in|pt|pc|px|q)?\s*$/i.exec(v||''); if(!m)return null;
 const n=parseFloat(m[1]); return n>0?{v:n*({mm:1,cm:10,in:25.4,pt:25.4/72,pc:25.4/6,q:.25}[(m[2]||'px').toLowerCase()]||25.4/96)}:null }
function formaPath(e){ const n=e.localName,v=k=>e[k].baseVal.value;
 if(n==='path')return e.getAttribute('d')||'';
 if(n==='line')return`M${v('x1')} ${v('y1')}L${v('x2')} ${v('y2')}`;
 if(n==='polyline'||n==='polygon'){const p=[...e.points].map(q=>q.x+' '+q.y);return p.length?'M'+p.join('L')+(n==='polygon'?'Z':''):''}
 if(n==='circle'||n==='ellipse'){const x=v('cx'),y=v('cy'),a=n==='circle'?v('r'):v('rx'),b=n==='circle'?a:v('ry');return a&&b?`M${x+a} ${y}A${a} ${b} 0 0 1 ${x-a} ${y}A${a} ${b} 0 0 1 ${x+a} ${y}Z`:''}
 if(n==='rect'){const x=v('x'),y=v('y'),w=v('width'),h=v('height');if(!w||!h)return'';const c=getComputedStyle(e),pr=(s,t)=>s==='auto'?null:s.endsWith('%')?parseFloat(s)/100*t:parseFloat(s);let a=pr(c.rx,w),b=pr(c.ry,h);if(a==null)a=b;if(b==null)b=a;a=Math.min(a||0,w/2);b=Math.min(b||0,h/2);
  return a&&b?`M${x+a} ${y}H${x+w-a}A${a} ${b} 0 0 1 ${x+w} ${y+b}V${y+h-b}A${a} ${b} 0 0 1 ${x+w-a} ${y+h}H${x+a}A${a} ${b} 0 0 1 ${x} ${y+h-b}V${y+b}A${a} ${b} 0 0 1 ${x+a} ${y}Z`:`M${x} ${y}H${x+w}V${y+h}H${x}Z`}
 return'' }
function cor(s,op){ if(!s||s==='none'||+op===0)return null; if(/^url/.test(s))return{nome:'degradê ou textura'};
 const m=/rgba?\(([^)]+)\)/.exec(s); if(!m)return{nome:s}; const p=m[1].split(/[\s,/]+/).map(Number); if(p.length>3&&p[3]===0)return null;
 const[r,g,b]=p; return{nome:'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),k:r>=215&&g<=40&&b<=40?'vermelho':b>=215&&r<=40&&g<=40?'azul':r<=40&&g<=40&&b<=40?'preto':''} }

// devolve {ents,av,textos,lt}: linhas em mm, avisos para a pessoa, quantos textos não convertidos ficaram de fora e a descrição deles, para a etapa Desenhar
export function lerSVG(txt){
 const doc=new DOMParser().parseFromString(txt,'image/svg+xml'), raiz=doc.documentElement;
 if(doc.querySelector('parsererror')||raiz.localName!=='svg')throw Error('não é um SVG válido.');
 const av=[], fora=new Map(); let ocultos=0,texto=0,trac=0,dupl=0,recorte=0,pretoDuplo=0,nel=0; const lote=novoId(),textos=[];
 // limpeza: nada do arquivo pode executar código nem buscar algo na internet
 doc.querySelectorAll('script,foreignObject,animate,animateTransform,animateMotion,set,metadata').forEach(e=>{if(e.localName==='foreignObject'&&e.textContent.trim())texto++;e.remove()});
 const im=[...doc.querySelectorAll('image')].filter(e=>!e.closest('defs')); doc.querySelectorAll('image').forEach(e=>e.remove()); if(im.length)av.push(im.length+(im.length>1?' imagens ignoradas':' imagem ignorada')+': só linhas e preenchimentos são executados.');
 doc.querySelectorAll('*').forEach(e=>{for(const a of[...e.attributes])if(/^on/i.test(a.name))e.removeAttribute(a.name)});
 doc.querySelectorAll('style').forEach(s=>s.textContent=s.textContent.replace(/@import[^;]*;?/gi,''));
 // clones (<use>) viram cópias comuns
 for(let v=0;v<8;v++){ const us=[...doc.querySelectorAll('use')].filter(u=>!u.closest('defs,symbol,clipPath,mask,pattern,marker')); if(!us.length)break;
  for(const u of us){ const id=(u.getAttribute('href')||u.getAttributeNS('http://www.w3.org/1999/xlink','href')||'').slice(1), a=id&&doc.getElementById(id), g=doc.createElementNS(NS,'g');
   if(a&&!a.contains(u)){ for(const t of u.attributes)if(!/href$|^(x|y|width|height|id|transform)$/.test(t.name))g.setAttribute(t.name,t.value);
    g.setAttribute('transform',(u.getAttribute('transform')||'')+` translate(${parseFloat(u.getAttribute('x'))||0},${parseFloat(u.getAttribute('y'))||0})`);
    let c=a.cloneNode(true); if(c.localName==='symbol'){const q=doc.createElementNS(NS,'g');q.append(...c.childNodes);c=q;if(a.hasAttribute('viewBox'))av.push('Um símbolo foi importado sem ajuste de escala. Confira o tamanho.')} c.removeAttribute('id'); g.append(c) }
   u.replaceWith(g) } }
 // tamanho real
 const vb=(raiz.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number), temVB=vb.length===4&&vb[2]>0&&vb[3]>0&&vb.every(Number.isFinite), W=mm(raiz.getAttribute('width')),H=mm(raiz.getAttribute('height')); let ex=25.4/96,ey=ex;
 if(temVB){ if(W)ex=W.v/vb[2]; if(H)ey=H.v/vb[3]; if(W&&!H)ey=ex; if(H&&!W)ex=ey; if(!/^\s*none/.test(raiz.getAttribute('preserveAspectRatio')||''))ex=ey=Math.min(ex,ey) }
 if(temVB?!W&&!H:!/[a-z]/i.test((raiz.getAttribute('width')||'').replace(/px/i,'')))av.push('O arquivo não informa o tamanho em milímetros. Confira as medidas da peça.');
 if(temVB){raiz.setAttribute('width',vb[2]);raiz.setAttribute('height',vb[3])}else{raiz.setAttribute('width',1000);raiz.setAttribute('height',1000)} raiz.removeAttribute('preserveAspectRatio'); raiz.style.cssText='';
 const cx=document.createElement('div'), sh=cx.attachShadow({mode:'closed'}); cx.style.cssText='position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none'; document.body.append(cx); const ents=[];
 try{ const R=document.importNode(raiz,true); sh.append(R); const inv=R.getScreenCTM().inverse();
  for(const e of R.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text')){
   if(e.closest('defs,symbol,clipPath,mask,pattern,marker'))continue;
   const c=getComputedStyle(e); let vis=c.visibility==='visible'; for(let p=e;p&&p!==R.parentNode&&vis;p=p.parentElement){const q=p===e?c:getComputedStyle(p);if(q.display==='none'||+q.opacity===0)vis=false}
   if(!vis){ocultos++;continue}
   if(e.localName==='text'){ if(!e.textContent.trim())continue; texto++; try{ const S=e.getScreenCTM(),m=inv.multiply(S),partes=[...e.querySelectorAll('tspan')].filter(t=>(t.hasAttribute('x')||t.hasAttribute('y')||t.hasAttribute('dy'))&&!t.querySelector('tspan')&&t.textContent.trim()); for(const t of partes.length?partes:[e]){ const c=getComputedStyle(t),q=t.getStartPositionOfChar(0),f=c.fontFamily.toLowerCase(),esc=Math.hypot(m.b*ey,m.d*ey)&&Math.hypot(m.c*ex,m.d*ey);
    textos.push({conteudo:t.textContent.replace(/\s+/g,' ').trim(),x:(m.a*q.x+m.c*q.y+m.e)*ex,y:-(m.b*q.x+m.d*q.y+m.f)*ey,tam:parseFloat(c.fontSize)*esc*.71,giro:-Math.atan2(m.b*ey,m.a*ex)*180/Math.PI,fonte:/stencil/.test(f)?'estencil':/script|cursive|hand|pacifico|brush/.test(f)?'manuscrita':/sans|arial|helvetica|roboto|ubuntu|verdana/.test(f)?'sem-serifa':/serif|times|georgia|roman|garamond/.test(f)?'com-serifa':'sem-serifa'}) } }catch(x){console.warn(x)} continue }
   const st=parseFloat(c.strokeWidth)===0?null:cor(c.stroke,c.strokeOpacity), fl=e.localName==='line'?null:cor(c.fill,c.fillOpacity); if(!st&&!fl)continue;
   const S=e.getScreenCTM(); if(!S)continue; const m=inv.multiply(S), M={a:m.a*ex,c:m.c*ex,e:m.e*ex,b:-m.b*ey,d:-m.d*ey,f:-m.f*ey};
   const subs=lerPath(formaPath(e)).map(s=>linha(s,M)).filter(Boolean); if(!subs.length)continue; const el=lote+'-'+nel++;
   for(let p=e;p&&p!==R;p=p.parentElement){const q=getComputedStyle(p);if((q.clipPath&&q.clipPath!=='none')||(q.maskImage&&q.maskImage!=='none')||p.hasAttribute('mask')){recorte++;break}}
   let gr=null; for(let p=e.parentElement;p&&p!==R;p=p.parentElement)if(p.localName==='g'&&p.getAttribute('inkscape:groupmode')!=='layer'&&p.getAttributeNS('http://www.inkscape.org/namespaces/inkscape','groupmode')!=='layer')gr=p;
   // preto por dentro preenche; azul grava a linha; vermelho e todo o resto cortam. cor registra o corte que não estava em vermelho
   const risco=(q,sf)=>{const op=q.k==='azul'?'grava':'corte',cr=op==='corte'&&q.k!=='vermelho'?q.k||q.nome:'';if(cr)fora.set(cr,(fora.get(cr)||0)+1);for(const s of subs)ents.push({op,subs:[s],gr,el:el+sf,regra:c.fillRule,...(cr?{cor:cr}:{})})};
   if(st&&c.strokeDasharray!=='none')trac++;
   if(fl&&fl.k==='preto'){ const f=subs.filter(s=>s.pts.length>2); if(f.length)ents.push({op:'preenche',subs:f,regra:c.fillRule,gr,el}); if(st&&st.k==='preto'&&f.length)pretoDuplo++; else if(st)risco(st,'t') }
   else if(st&&(st.k==='vermelho'||st.k==='azul'||!fl))risco(st,'t'); else risco(fl.k||!st?fl:st,'t') }
 } finally{ cx.remove() }
 // linhas exatamente repetidas seriam cortadas duas vezes
 const vistos=new Set(), lim=[...ents].sort((a,b)=>!!a.cor-!!b.cor).filter(e=>{ if(e.op==='preenche')return true; const k=e.op+chave(e.subs[0]); if(vistos.has(k)){dupl++;return false} vistos.add(k); return true }), fica=new Set(lim);
 if(fora.size)av.push('Entraram como corte, sem estar em vermelho: '+[...fora].map(([k,n])=>k+' ('+n+')').join(', ')+'. Confira antes de executar.');
 if(pretoDuplo)av.push('O contorno preto em volta de preenchimento preto foi ignorado.');
 if(texto)av.push((texto>1?texto+' textos ignorados':'1 texto ignorado')+'. No Inkscape, selecione e use Caminho → Objeto para caminho.');
 if(trac)av.push('Há linha tracejada. Ela será feita como linha contínua.');
 if(recorte)av.push('Há recorte ou máscara no desenho. O programa usa a forma inteira, sem o recorte.');
 if(dupl)av.push(dupl+(dupl>1?' linhas repetidas removidas':' linha repetida removida')+', para não passar duas vezes no mesmo lugar.');
 if(ocultos)av.push(ocultos+(ocultos>1?' objetos ocultos ignorados.':' objeto oculto ignorado.'));
 return{ents:ents.filter(e=>fica.has(e)),av,textos:texto,lt:textos} }

/* ---------- escrita ---------- */
/* Cada peça vira um objeto só, com os furos no mesmo caminho: no Inkscape ela se move inteira, sem grupos.
   Só há grupo quando a peça mistura operações, que precisam de cores diferentes. */
export const CORES={corte:'#ff0000',grava:'#0000ff',preenche:'#000000'};
const n3=v=>String(+v.toFixed(4)+0);
export function escreverSVG(pecas,{folga=2}={}){ const giros=pecas.map(p=>{const a=p.giro*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return{a:c,b:s,c:-s,d:c,e:p.x,f:p.y}}), P=pecas.map((p,i)=>p.ents.map(e=>({...e,subs:e.subs.map(s=>linha(s,giros[i])).filter(Boolean)})));
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const p of P)for(const e of p)for(const s of e.subs)for(const q of s.pts){x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1])} if(x0>x1)throw Error('não há nada para salvar.');
 x0-=folga;y1+=folga; const W=n3(x1+folga-x0),H=n3(y1-y0+folga), T=q=>{const r=[];for(let i=0;i<q.length;i+=2)r.push(n3(q[i]-x0)+' '+n3(y1-q[i+1]));return r.join(' ')};
 const d=s=>'M'+T(s.ini)+s.seg.map(g=>(g.length===2?'L':'C')+T(g)).join('')+(s.z||s.closed?'Z':'');
 const corpo=P.map(ents=>{ const r=[]; for(const op of['preenche','grava','corte']){ const l=ents.filter(e=>e.op===op); if(!l.length)continue;
   if(op==='preenche')for(const e of l)r.push(`<path fill="${CORES[op]}" fill-rule="${e.regra}" stroke="none" d="${e.subs.map(d).join('')}"/>`); else r.push(`<path fill="none" stroke="${CORES[op]}" stroke-width="0.1" d="${l.flatMap(e=>e.subs).map(d).join('')}"/>`) }
  return r.length>1?'<g>'+r.join('')+'</g>':r.join('') }).join('\n');
 return`<svg xmlns="${NS}" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n${corpo}\n</svg>\n` }
