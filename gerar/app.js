// Etapa Gerar: calcula a caixa, mostra em 2D e 3D e entrega as peças separadas, na medida exata.
import {T,build,buildClosed,ihBuild,ihPlace,ihDiv,buildRamp,ihRampPlace,abBuild,abPlace,pecasDaCaixa} from './caixas.js';
import {escreverSVG} from '../comum/svg.js';
import {novoId} from '../comum/pecas.js';
import {abrir,salvar} from '../comum/arquivos.js';
import {enviar} from '../comum/passagem.js';
const $=id=>document.getElementById(id);
let cur='',pecas=[],pu='int',pt='hg',pl=true;

/* ---------- visualização 3D ---------- */
let view='2d',lastB=null,last3=null;
function mk3(){
 const el=$('cv');if(el._r)return el._r;if(typeof THREE=='undefined')return null;
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));el.appendChild(renderer.domElement);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(35,1,1,6000);camera.up.set(0,0,1);
 scene.add(new THREE.AmbientLight(0xffffff,0.7));const l1=new THREE.DirectionalLight(0xffffff,0.8);l1.position.set(1,1.5,2);scene.add(l1);
 const l2=new THREE.DirectionalLight(0xffffff,0.35);l2.position.set(-1,-1,0.6);scene.add(l2);
 const grp=new THREE.Group();scene.add(grp);
 const r=el._r={renderer,scene,camera,grp,az:1.0,el:0.55,dist:400,tgt:new THREE.Vector3()};
 r.draw=()=>{const t=r.tgt,ce=Math.cos(r.el);camera.position.set(t.x+r.dist*ce*Math.cos(r.az),t.y+r.dist*ce*Math.sin(r.az),t.z+r.dist*Math.sin(r.el));camera.lookAt(t);renderer.render(scene,camera)};
 const cv=renderer.domElement,P=new Map();cv.style.cssText='display:block;width:100%;touch-action:none;cursor:grab';
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY])});
 cv.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const q=[e.clientX,e.clientY];
  if(P.size==1){r.az-=(q[0]-p[0])*0.008;r.el=Math.max(-1.5,Math.min(1.5,r.el+(q[1]-p[1])*0.008))}
  else if(P.size==2){const o=[...P.entries()].find(([k])=>k!=e.pointerId)[1],d0=Math.hypot(p[0]-o[0],p[1]-o[1]),d1=Math.hypot(q[0]-o[0],q[1]-o[1]);r.dist=Math.max(30,r.dist*d0/Math.max(d1,1))}
  P.set(e.pointerId,q);r.draw()});
 const up=e=>P.delete(e.pointerId);cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{e.preventDefault();r.dist=Math.max(30,r.dist*(e.deltaY>0?1.1:0.9));r.draw()},{passive:false});
 return r}

const dedupe=a=>{const r=[];for(const p of a){const q=r[r.length-1];if(!q||Math.abs(q[0]-p[0])>1e-6||Math.abs(q[1]-p[1])>1e-6)r.push(p)}const f=r[0],l=r[r.length-1];if(r.length>1&&Math.abs(f[0]-l[0])<1e-6&&Math.abs(f[1]-l[1])<1e-6)r.pop();return r};

function mesh3(r,s,O,e1,e2,e3,par,off){
 const V=(a)=>a.map(p=>new THREE.Vector2(p[0],p[1])),sh=new THREE.Shape(V(dedupe(s.pts)));
 s.holes.forEach(h=>sh.holes.push(new THREE.Path(V(dedupe(h)))));
 const g=new THREE.ExtrudeGeometry(sh,{depth:T,bevelEnabled:false}),m=new THREE.Matrix4().makeBasis(new THREE.Vector3(...e1),new THREE.Vector3(...e2),new THREE.Vector3(...e3));
 m.setPosition(O[0]-off[0],O[1]-off[1],O[2]-off[2]);g.applyMatrix4(m);
 par.add(new THREE.Mesh(g,r.mat),new THREE.LineSegments(new THREE.EdgesGeometry(g,35),r.lm))}

function build3ih(lb){
 const r=mk3(),{B,P}=lb;
 r.mat=r.mat||new THREE.MeshStandardMaterial({color:0xd9b27c,roughness:0.9,metalness:0,side:THREE.DoubleSide});r.lm=r.lm||new THREE.LineBasicMaterial({color:0x5a3a1a});
 for(const c of[...r.grp.children]){r.grp.remove(c);c.geometry&&c.geometry.dispose()}
 const PL=ihPlace(B,P.Li,P.Pi,P.Ai,P.Hl),lid=new THREE.Group(),pv=PL.pivot;
 lid.position.set(...pv);lid.rotation.x=(+$('lo').value||0)*Math.PI/180;r.grp.add(lid);
 PL.parts.forEach(q=>mesh3(r,q,q.O,q.e1,q.e2,q.e3,q.g=='l'?lid:r.grp,q.g=='l'?pv:[0,0,0]));
 if(last3!=='ih'){last3='ih';r.dist=2.4*Math.max(P.Li+12,P.Pi+12,PL.Zt);r.tgt.set(0,0,PL.Zt/2)}}

function build3rp(lb){
 const r=mk3(),{B,P}=lb;
 r.mat=r.mat||new THREE.MeshStandardMaterial({color:0xd9b27c,roughness:0.9,metalness:0,side:THREE.DoubleSide});r.lm=r.lm||new THREE.LineBasicMaterial({color:0x5a3a1a});
 for(const c of[...r.grp.children]){r.grp.remove(c);c.geometry&&c.geometry.dispose()}
 ihRampPlace(B).forEach(q=>mesh3(r,q,q.O,q.e1,q.e2,q.e3,r.grp,[0,0,0]));
 if(last3!=='rp'){last3='rp';r.dist=2.4*Math.max(P.Li+12,P.Pi+12,P.Ai);r.tgt.set(0,0,P.Ai/2)}}

function build3(lb){
 if(lb.ab)return build3ab(lb);
 if(lb.rp)return build3rp(lb);
 if(lb.ih)return build3ih(lb);
 const r=mk3(),{B,cl,P}=lb,S=B.S,a=B.a,b=B.b,X=[1,0,0],Y=[0,1,0],Z=[0,0,1],nX=[-1,0,0],nY=[0,-1,0],z0=[0,0,0];
 r.mat=r.mat||new THREE.MeshStandardMaterial({color:0xd9b27c,roughness:0.9,metalness:0,side:THREE.DoubleSide});r.lm=r.lm||new THREE.LineBasicMaterial({color:0x5a3a1a});
 for(const c of[...r.grp.children]){r.grp.remove(c);c.geometry&&c.geometry.dispose()}
 const add=(s,O,e1,e2,e3,par,off)=>mesh3(r,s,O,e1,e2,e3,par||r.grp,off||z0);
 let H,base;
 if(cl){H=B.H;base=B.lid?4:3;
  add(S[0],[0,0,-T],X,Y,Z);if(B.lid)add(S[3],[0,0,H],X,Y,Z);
  add(S[1],[a,0,0],Y,Z,X);add(S[1],[-a,0,0],nY,Z,nX);
  add(S[2],[0,b,0],nX,Z,Y);add(S[2],[0,-b,0],X,Z,nY)}
 else{H=B.Hb;base=11;const hx=B.hx,Hl=B.Hl,Hr=B.Hr,piv=[0,-(b-5),H-8],lid=new THREE.Group();
  add(S[0],[0,0,-T],X,Y,Z);add(S[1],[a,0,0],Y,Z,X);add(S[2],[-a,0,0],nY,Z,nX);
  add(S[3],[0,b,0],nX,Z,Y);add(S[3],[0,-b,0],X,Z,nY);
  add(S[9],[hx,piv[1],piv[2]],Y,Z,X);add(S[9],[-hx,piv[1],piv[2]],nY,Z,nX);
  add(S[10],[a+T,piv[1]+T/2,piv[2]],X,Z,nY);add(S[10],[-(a+T),piv[1]+T/2,piv[2]],X,Z,nY);
  lid.position.set(...piv);lid.rotation.x=(+$('lo').value||0)*Math.PI/180;r.grp.add(lid);
  add(S[4],[0,0,H+Hl],X,Y,Z,lid,piv);add(S[5],[hx,0,H],Y,Z,X,lid,piv);add(S[6],[-hx,0,H],nY,Z,nX,lid,piv);
  add(S[7],[0,b,H],nX,Z,Y,lid,piv);add(S[8],[0,-b,H+Hl-Hr],X,Z,nY,lid,piv)}
 const D=B.D||{},ys=D.ys||[],xs=D.xs||[];
 S.slice(base).forEach(s=>{if(s.n=='Divisória horizontal')ys.forEach(y=>add(s,[0,y+T/2,0],X,Z,nY));else if(s.n=='Divisória vertical')xs.forEach(x=>add(s,[x-T/2,0,0],Y,Z,X))});
 const hh=cl?P.Ai:P.Ai,key=cl+'';
 if(last3!==key){last3=key;r.dist=2.4*Math.max(P.Li+12,P.Pi+6,hh+6);r.tgt.set(0,0,hh/2)}}

function build3ab(lb){
 const r=mk3(),{B,P}=lb;
 r.mat=r.mat||new THREE.MeshStandardMaterial({color:0xd9b27c,roughness:0.9,metalness:0,side:THREE.DoubleSide});r.lm=r.lm||new THREE.LineBasicMaterial({color:0x5a3a1a});
 for(const c of[...r.grp.children]){r.grp.remove(c);c.geometry&&c.geometry.dispose()}
 abPlace(B).forEach(q=>mesh3(r,q,q.O,q.e1,q.e2,q.e3,r.grp,[0,0,0]));
 const H=B.h+9;if(last3!=='ab'){last3='ab';r.dist=2.4*Math.max(B.x+12,B.y+12,H);r.tgt.set(0,0,H/2)}}

function show3d(){
 $('cvm').style.display='none';$('cv').style.display='';
 const r=mk3(),el=$('cv');
 if(!r){el.textContent='Não foi possível carregar a visualização 3D (biblioteca indisponível).';return}
 const w=el.clientWidth||600,h=Math.max(320,Math.round(w*0.72));r.renderer.setSize(w,h);r.camera.aspect=w/h;r.camera.updateProjectionMatrix();
 $('lop').style.display=(lastB.cl||lastB.rp||lastB.ab)?'none':'';build3(lastB);r.draw()}

function setView(v){view=v;$('pv').style.display=v=='2d'?'':'none';$('zb').style.display=v=='2d'?'':'none';$('cv').style.display=v=='3d'?'':'none';if(v=='2d')$('cvm').style.display='none';
 $('v2').className=v=='2d'?'':'o';$('v3').className=v=='3d'?'':'o';if(v=='2d')$('lop').style.display='none';if(v=='3d'&&lastB)show3d()}

/* ---------- medidas ---------- */
const VR={ang:[['ang','Caixa angular']],bs:[['lat','Dobradiça lateral'],['tr','Dobradiça traseira']],cf:[['cub','Formato cubo'],['cun','Formato cunha']]};
function syncVr(){const t=$('tp').value,vr=$('vr');if(vr._t!==t){vr.innerHTML=VR[t].map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');vr._t=t}}
function curType(){const t=$('tp').value,v=$('vr').value;return t=='ang'?'ab':t=='bs'?(v=='tr'?'ih':'hg'):(v=='cun'?'rp':'cl')}
const ready=ok=>{for(const i of['dl','cp','env','edi','sv'])$(i).disabled=!ok;$('pv').classList.toggle('old',!ok);if(!ok){$('cp').textContent='Copiar SVG';pecas=[]}};
function run(){
 ready(false);
 syncVr();const un=$('un').value,tp=curType(),ex=un=='ext',cl=tp=='cl',ih=tp=='ih',rp=tp=='rp',ab=tp=='ab';
 const ln=$('lid').value!='no'||(tp!='cl'&&tp!='rp'&&tp!='ab'),lk=ab?(ln?$('abt').value:'none'):ln,off=(t,u,l)=>u=='ext'?(t=='ab'?{Li:6,Pi:6,Ai:l=='lid'?12:l=='hole'?9:6,Hl:0}:t=='cl'?{Li:6,Pi:6,Ai:l?6:3,Hl:0}:t=='rp'?{Li:6,Pi:6,Ai:l?6:3,Hl:l?6:3}:t=='ih'?{Li:6,Pi:6,Ai:3,Hl:3}:{Li:12,Pi:6,Ai:6,Hl:3}):{Li:0,Pi:0,Ai:0,Hl:0};
 if(un!==pu||tp!==pt||lk!==pl){const o=off(pt,pu,pl),n=off(tp,un,lk);['Li','Pi','Ai','Hl'].forEach(k=>$(k).value=+$(k).value-o[k]+n[k]);if(tp!==pt){const d={Li:100,Pi:150,Ai:30,Hl:10};['Li','Pi','Ai','Hl'].forEach(k=>$(k).value=d[k]+n[k]);if(ih){$('pm').value=1.3;$('sm').value=1}if(ab)$('nw').value=5}pu=un;pt=tp;pl=lk}
 $('lHl').style.display=(cl||ab)?'none':'';['lNh','lNv','lHd'].forEach(k=>$(k).style.display=ab?'none':'');$('lW').style.display='';$('lVr').style.display=tp=='ab'?'none':'';$('lNw').style.display=ab?'':'none';$('lAbt').style.display=ab&&ln?'':'none';['lPm','lSm'].forEach(k=>$(k).style.display=ih?'':'none');
 const o=off(tp,un,lk),v=k=>+$(k).value,e=ex?'externa':'interna';
 const names=ab?(ex?['Largura externa','Profundidade externa','Altura externa']:['Largura interna','Profundidade interna','Altura interna']):rp?(ex?['Largura externa','Profundidade externa','Altura externa do fundo (máxima)','Altura externa da frente (mínima)']:['Largura interna','Profundidade interna','Altura interna do fundo (máxima)','Altura interna da frente (mínima)']):ih?(ex?['Largura externa','Profundidade externa','Altura externa da base (com fundo)','Altura externa da tampa (com topo)']:['Largura interna','Profundidade interna','Altura interna da base','Altura interna da tampa']):cl?['Largura '+e,'Profundidade '+e,'Altura '+e]:ex?['Largura externa (com as orelhas)','Profundidade externa','Altura externa total','Altura externa da tampa']:['Largura interna','Profundidade interna','Altura interna total (tampa fechada)','Altura interna da tampa'];
 const P={Li:v('Li')-o.Li,Pi:v('Pi')-o.Pi,Ai:v('Ai')-o.Ai,Hl:cl?0:v('Hl')-o.Hl,w:v('w'),nh:ab?0:Math.max(0,v('nh')|0),nv:ab?0:Math.max(0,v('nv')|0),nw:Math.max(1,Math.round(v('nw')||1)),hd:v('hd')||0,lid:ln,dTop:(cl||rp)&&ln&&$('dt').value=='yes'};
 const mi=ab?{Li:20,Pi:20,Ai:12,Hl:0}:cl?{Li:12,Pi:12,Ai:12,Hl:0}:rp?{Li:12,Pi:20,Ai:Math.max(12,P.Hl||0),Hl:10}:ih?{Li:30,Pi:40,Ai:Math.ceil(((v('pm')||1.2)+(v('sm')||0.6))*T)+8,Hl:Math.ceil(((v('pm')||1.2)+(v('sm')||0.6))*T+0.3)+1}:{Li:20,Pi:60,Ai:Math.max(5,P.Hl||0)+16,Hl:5},m={};
 ['Li','Pi','Ai','Hl'].forEach(k=>m[k]=mi[k]+o[k]);
 const ks=(cl||ab)?['Li','Pi','Ai']:['Li','Pi','Ai','Hl'],er=[];
 ks.forEach((k,i)=>{$('t'+k).textContent=`${names[i]} (mín. ${m[k]} mm)`;$(k).min=m[k];if(!(v(k)>=m[k]))er.push(`${names[i]}: mínimo ${m[k]} mm`)});
 $('tw').textContent='Largura alvo dos dentes (mín. 5 mm)';
 if(!(P.w>=5))er.push('Dentes: mínimo 5 mm');
 if(ih){if(!(v('pm')>=1.2))er.push('Raio do pino: mínimo 1,2 × espessura');if(!(v('sm')>=0.6))er.push('Anel da dobradiça: mínimo 0,6 × espessura')}
 const Hc=(cl||ih||rp)?P.Ai:P.Ai-P.Hl;$('thd').textContent=`Altura das divisórias (mín. 12, máx. ${Hc>0?Hc:'-'} mm; vazio = máx.)`;$('lLid').style.display=(cl||rp||ab)?'':'none';$('lDt').style.display=(cl||rp)&&ln?'':'none';$('hd').disabled=!!P.dTop;if(P.dTop){P.hd=0;$('thd').textContent='Altura das divisórias (altura total, fixa na tampa)'}
 if(P.nh+P.nv>0){const cmp=(len,n)=>(len-n*T)/(n+1);
  if(P.hd>Hc)er.push(`Altura das divisórias: máximo ${Hc} mm`);
  if((P.hd||Hc)<12)er.push('Altura das divisórias: mínimo 12 mm');
  if(cmp(P.Pi,P.nh)<10)er.push('Divisórias horizontais demais para a profundidade (compartimento mín. 10 mm)');
  if(cmp(P.Li,P.nv)<10)er.push('Divisórias verticais demais para a largura (compartimento mín. 10 mm)')}
 if(ab&&!(v('nw')>=1&&v('nw')<=20))er.push('Número de paredes: de 1 a 20');
 if(er.length){$('warn').textContent=er.join(' · ');return}
 let info,nt='';
 if(cl){const B=buildClosed(P);lastB={B,cl:true,P};
  info=`Externo: ${P.Li+6}×${P.Pi+6}×${P.Ai+(P.lid?6:3)} mm${P.lid?'':' (sem tampa)'}<br>Dentes: ${B.nL} (prof.), ${B.nS} (larg.), ${B.nE} (alt.)`}
 else if(ab){const top=ln?$('abt').value:'none',B=abBuild(P.Li,P.Pi,P.Ai+(top=='lid'?T:0),P.nw,top,P.w);// +T: a tampa inferior ocupa 3 mm da altura
  if(B.lx<8||B.side<8){$('warn').textContent='Paredes estreitas demais para esse número de paredes: diminua o número de paredes ou aumente as medidas.';return}
  lastB={B,cl:false,ab:true,P};
  const eL=+(B.x+(B.n%2?6:6/Math.cos(B.ang/2*Math.PI/180))).toFixed(1),eC=B.y+6;
  info=`Externo: ${B.sw?eC:eL}×${B.sw?eL:eC}×${B.h+6+(ln?3:0)} mm · ${2*B.n+2} paredes: ${2*B.n} de ${B.side.toFixed(1)} mm e 2 de ${B.lx.toFixed(1)} mm`}
 else if(rp){const B=buildRamp(P),gr=(B.th*180/Math.PI).toFixed(0);
  if(P.lid&&(B.dv>P.Hl-5||B.dv>B.Ls/B.nLs-1.5||(P.nv&&B.dv>P.Hl/B.nEf-1.5))){$('warn').textContent=`Inclinação de ${gr}° alta demais para encaixar a tampa na frente: aumente a profundidade ou a altura da frente, ou diminua a altura do fundo.`;return}
  if(P.lid&&B.th>Math.PI/4)nt=`Inclinação de ${gr}°: acima de 45° a junta da frente fica com vão aparente e as pontas da tampa pedem lixa.`;
  lastB={B,cl:false,rp:true,P};
  const ex6=P.lid?6:3;info=`Externo: ${P.Li+6}×${P.Pi+6}×${P.Ai+ex6} mm (altura ${P.Hl+ex6} mm na frente → ${P.Ai+ex6} mm no fundo)<br>Inclinação: ${(B.th*180/Math.PI).toFixed(1)}° · face inclinada ${B.Ls.toFixed(1)} mm`}
 else if(ih){const B=ihBuild(P.Li,P.Pi,P.Ai,P.Hl,3,v('pm'),v('sm'),P.w);lastB={B,cl:false,ih:true,P};
  ihDiv(B,P);
  info=`Externo: ${P.Li+6}×${P.Pi+6}×${P.Ai+P.Hl+6} mm (a dobradiça sai ${B.hy.toFixed(1)} mm atrás)<br>Base ${P.Ai+3} mm · tampa ${P.Hl+3} mm · 10 peças`}
 else{const B=build(P);lastB={B,cl:false,P};
  info=`Base: ${B.ext[0]}×${B.ext[1]} mm · com orelhas: ${B.lidW}×${B.ext[1]} mm · altura total ${B.ext[2]} mm<br>Lateral da base ${B.Hw} mm · tampa ${B.Hlid} mm<br>Dentes: ${B.nL} (prof.), ${B.nS} (larg.)`}
 const L=pecasDaCaixa(lastB),g=L.reduce((a,b)=>b.w*b.h>a.w*a.h?b:a),n=x=>+x.toFixed(1),cabe=(w,h)=>w<=381&&h<=305||h<=381&&w<=305,grandes=L.filter(q=>!cabe(q.w,q.h)).length;
 pecas=L.map(q=>q.p); cur=escreverSVG(pecas); ready(true); $('pv').innerHTML=cur.replaceAll('stroke-width="0.1"','stroke-width="1.6" vector-effect="non-scaling-stroke"');
 $('info').innerHTML=info+`<br>${L.length} peças · a maior tem ${n(g.w)}×${n(g.h)} mm`;
 $('warn').textContent=[nt,grandes?`${grandes>1?grandes+' peças são maiores':'1 peça é maior'} que a área da Falcon A1 (381×305 mm).`:''].filter(Boolean).join(' · ');
 if(view=='3d')show3d();
}
const CAMPOS=['tp','vr','un','lid','Li','Pi','Ai','Hl','nw','pm','sm','abt','nh','nv','hd','dt','w'];
CAMPOS.forEach(i=>$(i).addEventListener('input',()=>{diz('');calcula()}));
// um erro de cálculo aparece na tela, em vez de deixar a caixa anterior valendo
function calcula(){ try{run()}catch(e){console.error(e);ready(false);$('warn').textContent='Não consegui montar esta caixa: '+e.message+'.'} }

/* ---------- arquivos ---------- */
const VN={lat:'dobradica-lateral',tr:'dobradica-traseira',cub:'cubo',cun:'cunha'};
const nome=()=>`caixa-${$('tp').value=='ang'?'angular':VN[$('vr').value]}-${$('Li').value}x${$('Pi').value}x${$('Ai').value}`;
function baixa(t,n,tipo){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:tipo}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const diz=(t,er)=>{$('envm').textContent=t;$('envm').className=er?'w':'i'};
$('dl').onclick=()=>baixa(cur,nome()+'.svg','image/svg+xml');
$('cp').onclick=async()=>{try{await navigator.clipboard.writeText(cur);$('cp').textContent='Copiado!'}catch(e){$('cp').textContent='Cópia indisponível'}};
$('sv').onclick=async()=>{ const t=salvar('caixa',{campos:Object.fromEntries(CAMPOS.map(i=>[i,$(i).value]))}),n=nome()+'.caixa';
 try{ if(window.showSaveFilePicker){const h=await showSaveFilePicker({suggestedName:n,types:[{description:'Caixa',accept:{'application/x-cortes-laser':['.caixa']}}]}),w=await h.createWritable();await w.write(t);await w.close();diz(h.name+' salvo.')}else baixa(t,n,'application/json') }catch(e){if(e.name!=='AbortError')diz('Não consegui salvar: '+e.message,1)} };
$('ab').onclick=()=>$('arq').click();
$('arq').onchange=async()=>{const f=$('arq').files[0];$('arq').value='';if(f)abreCaixa(f)};
async function abreCaixa(f){ try{ aplica(abrir(await f.text(),'caixa').campos); diz(f.name+' aberto.') }catch(e){console.warn(e);diz('Não consegui abrir "'+f.name+'": '+e.message,1)} }
// confere todos os campos antes de mudar qualquer um; pu, pt e pl evitam que run() converta medidas que já vêm certas
function aplica(c){ const er=()=>{throw Error('o arquivo está danificado.')}; for(const i of CAMPOS){ const v=c[i],e=$(i); if(typeof v!=='string')er(); if(e.localName==='select'){ const o=i==='vr'?(VR[c.tp]||er()).map(x=>x[0]):[...e.options].map(x=>x.value); if(!o.includes(v))er() } else if(!(v===''&&i==='hd')&&!/^-?\d+(\.\d+)?$/.test(v))er() }
 $('tp').value=c.tp; syncVr(); for(const i of CAMPOS)$(i).value=c[i]; const tp=curType(),ln=c.lid!='no'||(tp!='cl'&&tp!='rp'&&tp!='ab'); pu=c.un; pt=tp; pl=tp=='ab'?(ln?c.abt:'none'):ln; calcula() }
addEventListener('dragover',e=>e.preventDefault()); addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)abreCaixa(f)});

/* ---------- enviar para as outras etapas ---------- */
// identificadores novos a cada envio: mandar duas vezes são duas caixas, e não a correção da primeira
async function manda(destino,Nome,b){ const item={nome:nome(),texto:salvar('desenho',{pecas:pecas.map(p=>({...p,id:novoId()}))}),kerf:true}; b.disabled=true; diz('Enviando…'); let r; try{r=await enviar(destino,item)}catch(e){console.error(e);r={ok:false,motivo:'Não consegui enviar. Use Baixar SVG e importe no Cortar, com o kerf ligado.'}} b.disabled=!pecas.length;
 if(!r.ok)return diz(r.motivo,1); if(r.aberta)return diz(`Enviado. As peças estão no ${Nome}, que já está aberto em outra janela, com o kerf ligado.`);
 diz(window.open(`../${destino}/`,'_blank')?`Enviado. As peças aparecem no ${Nome}, com o kerf ligado.`:`O navegador bloqueou a janela. Abra o ${Nome}: as peças já estarão lá.`) }
$('env').onclick=()=>manda('cortar','Cortar',$('env'));$('edi').onclick=()=>manda('desenhar','Desenhar',$('edi'));

/* ---------- tela ---------- */
const zoom=()=>{const z=$('zs').value;$('zv').textContent=z+'%';const sv=$('pv').firstElementChild;if(sv)sv.style.width=z+'%'};
$('zs').oninput=zoom;$('v2').onclick=()=>setView('2d');$('v3').onclick=()=>setView('3d');$('lo').oninput=()=>{if(view=='3d'&&lastB)show3d()};addEventListener('resize',()=>{if(view=='3d'&&lastB)show3d()});
new MutationObserver(zoom).observe($('pv'),{childList:true});
$('zm').onclick=()=>{$('zs').value=Math.max(10,+$('zs').value-10);zoom()};
$('zp').onclick=()=>{$('zs').value=Math.min(200,+$('zs').value+10);zoom()};
(function(){const b=document.getElementById('th'),R=document.documentElement;
 const dark=()=>R.getAttribute('data-theme')=='dark'||(!R.getAttribute('data-theme')&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
 const lab=()=>{b.textContent=dark()?'☀️ Modo claro':'🌙 Modo escuro'};
 b.onclick=()=>{const t=dark()?'light':'dark';R.setAttribute('data-theme',t);try{localStorage.setItem('tema',t)}catch(e){}lab()};lab()})();
calcula();
if('serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
