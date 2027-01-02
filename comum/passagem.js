// Passa um desenho de uma etapa para outra, no mesmo navegador. Só entrega as peças: nunca inicia nada na cortadora.
// Se a etapa de destino está aberta, a janela recebe na hora; se não, o desenho fica guardado e ela o pega ao abrir.
const canal=()=>new BroadcastChannel('etapas-laser'), chave=d=>'envio-'+d, HORA=36e5;
/* item: {nome,texto,kerf}, com texto no formato .desenho. Devolve {ok,aberta} ou {ok:false,motivo}. */
export async function enviar(destino,item){ const c=canal(), id=crypto.randomUUID(); const espera=(tipo,ms)=>new Promise(ok=>{const f=e=>{const d=e.data||{};if(d.id===id&&d.tipo===tipo){c.removeEventListener('message',f);ok(d)}};c.addEventListener('message',f);setTimeout(()=>{c.removeEventListener('message',f);ok(null)},ms)});
 try{ const q=espera('aqui',500); c.postMessage({tipo:'quem',destino,id}); const r=await q;
  if(r){ if(r.ocupado)return{ok:false,motivo:r.ocupado}; const f=espera('recebido',5000); c.postMessage({tipo:'item',destino,id,para:r.de,item}); const g=await f; return g?(g.erro?{ok:false,motivo:g.erro}:{ok:true,aberta:true}):{ok:false,motivo:'A outra janela não confirmou o recebimento. Confira se as peças chegaram.'} }
  localStorage.setItem(chave(destino),JSON.stringify({...item,t:Date.now()})); return{ok:true,aberta:false} } finally{ c.close() } }
/* receber: função que recebe o item e pode recusar lançando um erro. ocupado: devolve o motivo para não receber agora, ou ''. */
export function atender(destino,receber,ocupado){ const eu=crypto.randomUUID(), c=canal(), certo=i=>i&&typeof i.nome==='string'&&typeof i.texto==='string';
 c.onmessage=e=>{ const d=e.data||{}; if(d.destino!==destino)return; if(d.tipo==='quem')c.postMessage({tipo:'aqui',id:d.id,de:eu,ocupado:ocupado()});
  else if(d.tipo==='item'&&d.para===eu){ let erro=ocupado(); if(!erro)try{if(!certo(d.item))throw Error('O envio chegou incompleto.');receber(d.item)}catch(x){console.error(x);erro=x.message} c.postMessage({tipo:'recebido',id:d.id,erro}) } };
 try{ const t=localStorage.getItem(chave(destino)); if(t){localStorage.removeItem(chave(destino));const i=JSON.parse(t);if(certo(i)&&Date.now()-i.t<HORA)receber(i)} }catch(x){console.error(x)} }
