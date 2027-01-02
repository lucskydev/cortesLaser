// G-code da Falcon A1. gerar() escreve; ler() relê o texto do zero e recusa tudo o que não for esperado.
// Só pode ser enviado à máquina um texto aprovado por ler().
import {caixa,segs,UF,dentroPoli} from './geometria.js';
import {mundoEnts,temCorte,naBorda} from './pecas.js';
export const MESA={w:381,h:305}; const MX=MESA.w,MY=MESA.h;
// valores do usuário para MDF de 3 mm; entre linhas e sobra iguais aos do Falcon Design Space
export const MDF3={nome:'MDF 3 mm',espessura:3,kerf:.05,grava:{on:true,v:4000,p:60,n:1},preenche:{on:true,v:4000,p:60,n:1},corte:{on:true,v:400,p:95,n:1},intv:.13,sobra:1.667};
export const num=v=>String(+v.toFixed(3)+0), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), FECHA=.3; // o Falcon avança 0,3 mm além do fechamento
// linhas de varredura de um conjunto de preenchimentos: [{y,v:[[x0,x1],...]}]
export function varrer(ents,passo){ const b=caixa(ents.flatMap(e=>e.subs.map(s=>s.pts))),y0=b[1],n=Math.ceil((b[3]-y0-1e-6)/passo),L=Array.from({length:n},()=>[]);
 for(const e of ents){ const X=new Map();
  for(const s of segs(e)){ if(s[1]===s[3])continue; const up=s[3]>s[1],a=up?s[1]:s[3],z=up?s[3]:s[1]; for(let i=Math.max(0,Math.ceil((a-y0)/passo-1e-4));i<n;i++){const y=y0+i*passo+1e-6;if(y<a)continue;if(y>=z)break;if(!X.has(i))X.set(i,[]);X.get(i).push([s[0]+(s[2]-s[0])*(y-s[1])/(s[3]-s[1]),up?1:-1])} }
  for(const[i,c]of X){ c.sort((p,q)=>p[0]-q[0]); let w=0,ini=0; for(const[x,d]of c){const ant=w;w=e.regra==='evenodd'?w^1:w+d;if(!ant&&w)ini=x;else if(ant&&!w)L[i].push([ini,x])} } }
 const r=[]; L.forEach((l,i)=>{ l.sort((p,q)=>p[0]-q[0]); const v=[]; for(const t of l){const u=v[v.length-1];if(u&&t[0]<=u[1]+.01)u[1]=Math.max(u[1],t[1]);else v.push([...t])} const k=v.filter(t=>t[1]-t[0]>=.02); if(k.length)r.push({y:y0+i*passo,v:k}) }); return r }
// pecas: peças colocadas; aj: ajustes do material, no formato de MDF3. Devolve o texto, ou null se não há nada a fazer
export function gerar(pecas,aj){ const o=[], P=[0,0]; let S=null,F=null,pos=P,mn=[1e9,1e9],mx=[-1e9,-1e9];
 const v=(x,y)=>{mn=[Math.min(mn[0],x),Math.min(mn[1],y)];mx=[Math.max(mx[0],x),Math.max(mx[1],y)]};
 const g0=q=>{if(dist(q,pos)<.005)return;o.push('G0X'+num(q[0])+'Y'+num(q[1]));pos=q;v(...q)};
 const g1=(q,s,f)=>{const X=num(q[0])!==num(pos[0]),Y=num(q[1])!==num(pos[1]);if(!X&&!Y)return;o.push('G1'+(X?'X'+num(q[0]):'')+(Y?'Y'+num(q[1]):'')+(s!==S?'S'+s:'')+(f!==F?'F'+f:''));S=s;F=f;pos=q;v(...q)};
 const tit={grava:'Gravacao',preenche:'Preenchimento',corte:'Corte'};
 // percorre uma linha, aberta ou fechada, com todas as passadas
 const linhaG=(c,a)=>{ const s=Math.round(a.p*10),p=c.pts; g0(p[0]);
  if(c.closed){ for(let n=0;n<a.n;n++){for(let i=1;i<p.length;i++)g1(p[i],s,a.v);g1(p[0],s,a.v)} let r=FECHA;for(let i=1;i<=p.length&&r>1e-6;i++){const A=p[i-1],B=p[i%p.length],d=dist(A,B);if(d<=r){g1(B,s,a.v);r-=d}else{g1([A[0]+(B[0]-A[0])*r/d,A[1]+(B[1]-A[1])*r/d],s,a.v);r=0}} }
  else for(let n=0;n<a.n;n++){const q=n%2?[...p].reverse():p;for(let i=1;i<q.length;i++)g1(q[i],s,a.v)} };
 // próxima linha mais perto da cabeça; a fechada pode começar em qualquer canto, a aberta em qualquer ponta
 const perto=l=>{ let m=null; for(const c of l){ const p=c.pts,st=c.closed?Math.max(1,Math.floor(p.length/40)):Math.max(1,p.length-1); for(let i=0;i<p.length;i+=st){const d=dist(p[i],pos);if(!m||d<m.d-1e-9)m={c,i,d}} }
  l.splice(l.indexOf(m.c),1); const p=m.c.pts; return{closed:m.c.closed,pts:m.c.closed?p.slice(m.i).concat(p.slice(0,m.i)):m.i?[...p].reverse():p} };
 const W=pecas.map(p=>({p,e:mundoEnts(p)})), de=(x,op)=>x.e.filter(e=>e.op===op), todos=op=>W.flatMap(x=>de(x,op)), de0=e=>({...aj[e.op],...e.aj});
 // linhas com ajuste próprio (testes) vão da combinação mais fraca para a mais forte; sem ajuste próprio, há um grupo só
 const forca=a=>a.p*a.n/a.v, ck=a=>a.v+'|'+a.p+'|'+a.n, lotes=(l,f)=>{const m=new Map();for(const e of l){const a=f(e),k=ck(a);if(!m.has(k))m.set(k,{a,l:[]});m.get(k).l.push(e)}return[...m.values()].sort((x,y)=>forca(x.a)-forca(y.a))};
 const abre=(op,a,ar)=>{o.push('; '+tit[op]+' @ '+a.v+' mm/min, '+a.p+'% power'+(a.n>1?', '+a.n+'x':''),...(ar?[ar]:[]))};
 if(aj.grava.on)lotes(todos('grava'),de0).forEach(({a,l},i)=>{ abre('grava',a,i?'':'M9'); l=l.flatMap(e=>e.subs); while(l.length)linhaG(perto(l),a) });
 if(aj.preenche.on)lotes(todos('preenche'),de0).forEach(({a,l:E},i0)=>{ const s=Math.round(a.p*10),so=aj.sobra; abre('preenche',a,i0?'':'M9');
   // desenhos na mesma altura e próximos são varridos juntos, para poupar idas e voltas
   const cx=E.map(e=>caixa(e.subs.map(t=>t.pts))),uf=new UF(E.length); for(let i=0;i<E.length;i++)for(let j=0;j<i;j++)if(cx[i][0]<cx[j][2]+10&&cx[j][0]<cx[i][2]+10&&cx[i][1]<cx[j][3]&&cx[j][1]<cx[i][3])uf.u(i,j);
   const g=new Map();E.forEach((e,i)=>{const k=uf.f(i);if(!g.has(k))g.set(k,[]);g.get(k).push(e)}); let R=[...g.values()].map(l=>({l,b:caixa(l.flatMap(e=>e.subs.map(t=>t.pts)))}));
   while(R.length){ let k=0;R.forEach((x,i)=>{if(dist([x.b[0],x.b[1]],pos)<dist([R[k].b[0],R[k].b[1]],pos))k=i}); const L=varrer(R.splice(k,1)[0].l,aj.intv);
    for(let n=0;n<a.n;n++){ let dir=1,ant=null; for(const w of L){ const t=dir>0?w.v:w.v.map(q=>[q[1],q[0]]).reverse(), ini=[t[0][0]-dir*so,w.y];
      if(ant===null||w.y-ant>2)g0(ini);else g1(ini,0,a.v); ant=w.y;
      t.forEach((q,i)=>{ if(i&&Math.abs(q[0]-t[i-1][1])>2*so+8){g1([t[i-1][1]+dir*so,w.y],0,a.v);g0([q[0]-dir*so,w.y])} g1([q[0],w.y],0,a.v);g1([q[1],w.y],s,a.v) });
      g1([t[t.length-1][1]+dir*so,w.y],0,a.v); dir=-dir } } } });
 if(aj.corte.on){ let C=W.filter(x=>temCorte(x.p)).map(x=>({...x,f:Math.max(...de(x,'corte').map(e=>forca(de0(e))))})), ult='', ar='M8'; const corta=(c,a)=>{if(ck(a)!==ult){abre('corte',a,ar);ult=ck(a);ar=''}linhaG(c,a)};
   while(C.length){ const mf=Math.min(...C.map(x=>x.f)); let k=-1; C.forEach((x,i)=>{if(x.f===mf&&(k<0||dist([x.p.cx,x.p.cy],pos)<dist([C[k].p.cx,C[k].p.cy],pos)))k=i}); const x=C.splice(k,1)[0],L=c=>c.flatMap(e=>e.subs.map(t=>({t,a:de0(e),cm:e.comum}))),loc=L(x.p.forma.ents.filter(e=>e.op==='corte')),mun=L(de(x,'corte'));
    // primeiro o que está por dentro, depois as linhas divididas por duas peças; por último as linhas que soltam a peça da chapa, mesmo que tenham ajuste mais fraco
    const fx=loc.map(({t,a,cm},i)=>({c:mun[i].t,a,b:cm?5e5:cm===false||naBorda(x.p,t)?1e6:0,n:loc.reduce((q,{t:z},j)=>q+(j!==i&&z.closed&&dentroPoli(t.pts[0],z.pts)?1:0),0)})),gr=new Map();
    for(const q of fx){const k=q.b-q.n;if(!gr.has(k))gr.set(k,[]);gr.get(k).push(q)} for(const k of[...gr.keys()].sort((a,b)=>a-b))for(const{a,l}of lotes(gr.get(k),q=>q.a)){const r=l.map(q=>q.c);while(r.length)corta(perto(r),a)} } }
 if(!o.length)return null;
 return['$H','','; Cortes a laser','; GRBL device profile, absolute coords',`; Bounds: X${num(mn[0])} Y${num(mn[1])} to X${num(mx[0])} Y${num(mx[1])}`,'G00 G17 G40 G21 G54','G90','M4',...o,'M9','G1 S0','M5','; return to starting pos','G0 X0Y0','M2',''].join('\n') }

// lê o texto do G-code do zero, sem confiar no gerador: confere os limites e monta os movimentos
export function ler(g){ const mv=[],fixas=new Set(['$H','G00 G17 G40 G21 G54','G90','M4','M5','M8','M9','M2','G1 S0']); let x=0,y=0,s=0,f=0,op='',laser=false,ar=false,n=0; const T=g.split('\n');
 const erro=(i,m)=>{throw Error('Linha '+(i+1)+' do G-code: '+m)};
 T.forEach((l,i)=>{ l=l.trim(); if(!l)return; if(l[0]===';'){const m=/^; (Gravacao|Preenchimento|Corte) @/.exec(l);if(m)op={Gravacao:'grava',Preenchimento:'preenche',Corte:'corte'}[m[1]];return} n++;
  if(fixas.has(l)){if(l==='M4')laser=true;if(l==='M5')laser=false;if(l==='M8')ar=true;if(l==='M9')ar=false;if(l==='G1 S0')s=0;return}
  const m=/^G([01]) ?(?:X(-?\d+(?:\.\d+)?))?(?:Y(-?\d+(?:\.\d+)?))?(?:S(\d+))?(?:F(\d+))?$/.exec(l); if(!m||(m[2]==null&&m[3]==null))erro(i,'comando inesperado "'+l+'".');
  const a=m[2]==null?x:+m[2],b=m[3]==null?y:+m[3]; if(m[4]!=null)s=+m[4]; if(m[5]!=null)f=+m[5];
  if(a<0||b<0||a>MX+.001||b>MY+.001)erro(i,'posição fora da mesa ('+a+', '+b+').'); if(s>1000)erro(i,'potência acima de 100%.'); if(m[1]==='1'&&(f<50||f>6000))erro(i,'velocidade fora do permitido.');
  const q=m[1]==='1'&&laser&&s>0; if(q&&op==='corte'&&!ar)erro(i,'corte sem o sopro de ar.'); mv.push({x0:x,y0:y,x1:a,y1:b,g:+m[1],s:q?s:0,f,op,i}); x=a;y=b });
 if(laser||T.map(l=>l.trim()).filter(Boolean).pop()!=='M2')throw Error('O G-code não termina desligando o laser.'); tempos(mv); return{mv,n} }
// tempo de cada movimento com a aceleração da A1 (1000 mm/s²); 1,4 é o atraso medido na máquina em 01/01/2027, com o laser apagado e no corte
export function tempos(mv){ const A=1000,JD=.01,n=mv.length,vm=mv.map(m=>m.g?m.f/60:600),L=mv.map(m=>Math.hypot(m.x1-m.x0,m.y1-m.y0)),e=new Float64Array(n+1);
 for(let i=1;i<n;i++){ if(!L[i]||!L[i-1])continue; const a=mv[i-1],b=mv[i],c=-((a.x1-a.x0)*(b.x1-b.x0)+(a.y1-a.y0)*(b.y1-b.y0))/L[i]/L[i-1]; let v=Math.min(vm[i],vm[i-1]); if(c>.999999)v=0;else if(c>-.999999){const s=Math.sqrt((1-c)/2);v=Math.min(v,Math.sqrt(A*JD*s/(1-s)))} e[i]=v }
 for(let i=n-1;i>=0;i--)e[i]=Math.min(e[i],Math.sqrt(e[i+1]**2+2*A*L[i])); for(let i=0;i<n;i++)e[i+1]=Math.min(e[i+1],Math.sqrt(e[i]**2+2*A*L[i]));
 let t=0; mv.forEach((m,i)=>{ const a=e[i],b=e[i+1],l=L[i]; let d=0; if(l){const p=Math.min(vm[i],Math.sqrt((2*A*l+a*a+b*b)/2)),r=(p*p-a*a+p*p-b*b)/2/A;d=(2*p-a-b)/A+Math.max(0,l-r)/p} m.t0=t;t+=d*1.4;m.t1=t }) }
