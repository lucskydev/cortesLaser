// Testes de material da etapa Cortar: grades de potência e velocidade e pares de encaixe para o kerf.
import {linha} from './geometria.js';
import {criarPeca,colocar} from './pecas.js';
import {deslocar} from './preparo.js';
import {LIM} from './arquivos.js';
const L=(pts,z=false)=>linha({ini:pts[0],seg:pts.slice(1),z}), ret=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
// letras de um traço só, com 4 mm de altura: [avanço, traços]
const F={0:[3,'00 20 24 04 00'],1:[2.4,'.2,3.2 14 10'],2:[3,'04 24 22 02 00 20'],3:[3,'04 24 20 00|02 22'],4:[3,'04 02 22|24 20'],5:[3,'24 04 02 22 20 00'],6:[3,'24 04 00 20 22 02'],7:[3,'04 24 .8,0'],8:[3,'00 20 24 04 00|02 22'],9:[3,'22 02 04 24 20 00'],
 ',':[1.5,'.6,.5 .2,-.6'],'%':[3,'00 24|04 .7,4 .7,3.3 0,3.3 04|1.3,.7 2,.7 20 1.3,0 1.3,.7'],'/':[2.5,'00 1.6,4'],m:[3.4,'00 0,2.5 2.4,2.5 2.4,0|1.2,2.5 10'],i:[1,'00 0,2.5|0,3.3 0,3.9'],n:[2.6,'00 0,2.5 1.6,2.5 1.6,0']};
const largura=t=>[...t].reduce((a,c)=>a+F[c][0],0)-1;
// lado: 0 começa em x, .5 centraliza, 1 termina em x
export function texto(t,x,y,lado=.5,e=1){ x-=largura(t)*lado*e; const r=[]; for(const c of t){ for(const s of F[c][1].split('|'))r.push(L(s.split(' ').map(q=>{const[a,b]=q.includes(',')?q.split(',').map(Number):[+q[0],+q[1]];return[x+a*e,y+b*e]}))); x+=F[c][0]*e } return r }
export const TESTES={corte:{nome:'Teste de corte',op:'corte'},kerf:{nome:'Teste de kerf'},grava:{nome:'Teste de gravação',op:'grava'},preenche:{nome:'Teste de preenchimento',op:'preenche'}};
export const KERFS=[0,.05,.1,.15,.2,.25,.3];
const entre=(v,[a,b])=>Math.max(a,Math.min(b,v));
// faixa inicial em volta do ajuste atual do material
export function faixaInicial(tipo,mat){ const a=mat[tipo]; if(tipo==='corte'){const p=entre(a.p+5,[21,100]);return{v0:entre(Math.round(a.v*.75/10)*10,LIM.v),v1:entre(Math.round(a.v*1.25/10)*10,LIM.v),nv:5,p0:p-20,p1:p,np:5,n:a.n}}
 return{v0:entre(Math.round(a.v*.5/100)*100,LIM.v),v1:entre(Math.round(a.v*1.5/100)*100,LIM.v),nv:5,p0:20,p1:100,np:5,n:a.n} }
export const QTD=[2,8];
export function confereFaixa(f){ const I=(v,l)=>Number.isInteger(v)&&v>=l[0]&&v<=l[1]; for(const k of['v0','v1'])if(!I(f[k],LIM.v))return{campo:k,m:`Velocidade: número inteiro de ${LIM.v[0]} a ${LIM.v[1]}.`}; for(const k of['p0','p1'])if(!I(f[k],LIM.p))return{campo:k,m:`Potência: número inteiro de ${LIM.p[0]} a ${LIM.p[1]}.`};
 for(const k of['nv','np'])if(!I(f[k],QTD))return{campo:k,m:`Quantidade: de ${QTD[0]} a ${QTD[1]}.`}; if(!I(f.n,LIM.n))return{campo:'n',m:`Vezes: de ${LIM.n[0]} a ${LIM.n[1]}.`}; if(f.v0>=f.v1)return{campo:'v1',m:'A maior velocidade deve ser maior que a menor.'}; if(f.p0>=f.p1)return{campo:'p1',m:'A maior potência deve ser maior que a menor.'}; return null }
const passos=(a,b,n)=>[...new Set(Array.from({length:n},(_,i)=>Math.round(a+(b-a)*i/(n-1))))];
/* Devolve {pecas,cel}: peças já colocadas e as opções que a pessoa pode escolher. Nas grades, velocidade nas colunas e potência
   nas linhas: cel tem {id,v,p,n}. No kerf, cel tem {id,k}, e id é a peça de encaixe. */
export function grade(tipo,f){ const er=confereFaixa(f); if(er)throw Error(er.m); const V=passos(f.v0,f.v1,f.nv),P=passos(f.p0,f.p1,f.np),C=14,x0=14,y0=7,pecas=[],cel=[],T=[...texto('%',5,y0+P.length*C-.5),...texto('mm/min',x0+(V.length*C-4)/2,-5,.5,.8)];
 V.forEach((v,i)=>T.push(...texto(String(v),x0+i*C+5,.8,.5,.8))); P.forEach((p,j)=>T.push(...texto(String(p),x0-3,y0+j*C+3,1)));
 pecas.push(colocar(criarPeca([{op:'grava',subs:T}],'Valores')));
 P.forEach((p,j)=>V.forEach((v,i)=>{ const x=x0+i*C,y=y0+j*C,subs=tipo==='corte'?[L(ret(x,y,10,10),true)]:tipo==='preenche'?[L(ret(x+1,y+1,8,8),true)]:[1.5,5,8.5].map(d=>L([[x,y+d],[x+10,y+d]])), q=criarPeca([{op:tipo,subs}],v+' mm/min, '+p+'%'),c=colocar(q,{itens:{[q.ents[0].id]:{v,p,n:f.n}}}); pecas.push(c); cel.push({id:c.id,v,p,n:f.n}) }));
 return{pecas,cel} }
export function paresKerf(esp){ if(!(esp>=1&&esp<=20))throw Error('O teste de kerf serve para espessuras de 1 a 20 mm.'); const pecas=[],cel=[],W=KERFS.length*20+4,H=14+esp,B=Math.max(6,esp+2),faixa=[],nums=[];
 KERFS.forEach((k,i)=>{ const x=12+i*20,t=k.toFixed(2).replace('.',','); faixa.push(L(k?deslocar(ret(x-5,9,10,esp),-k/2):ret(x-5,9,10,esp),true)); nums.push(...texto(t,x,2.5));
  const y=H+4,p=[[x-8,y],[x+8,y],[x+8,y+12],[x+5,y+12],[x+5,y+12+B],[x-5,y+12+B],[x-5,y+12],[x-8,y+12]],c=colocar(criarPeca([{op:'corte',subs:[L(k?deslocar(p,k/2):p,true)]},{op:'grava',subs:texto(t,x,y+4)}],'Kerf '+t)); pecas.push(c); cel.push({id:c.id,k}) });
 pecas.unshift(colocar(criarPeca([{op:'corte',subs:[L(ret(0,0,W,H),true)]},...faixa.map(s=>({op:'corte',subs:[s]})),{op:'grava',subs:nums}],'Régua de kerf'))); return{pecas,cel} }
