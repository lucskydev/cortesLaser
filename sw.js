// Guarda os programas no computador para funcionarem sem internet.
// A versão nova é baixada inteira e só entra quando todas as janelas forem fechadas.
const VERSAO='1d97c65cd7e9'; // atualizada por ./versao.sh antes de cada envio
const NOME='cortes-laser-'+VERSAO;
const ARQUIVOS=['./','laser/','caixas/','laser/app.webmanifest','caixas/app.webmanifest','vendor/three.min.js','icones/laser.svg','icones/caixas.svg','icones/laser-192.png','icones/laser-512.png','icones/caixas-192.png','icones/caixas-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NOME).then(c=>c.addAll(ARQUIVOS.map(a=>new Request(a,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('cortes-laser-')&&n!==NOME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const alvo=u.origin+u.pathname.replace(/index\.html$/,''); e.respondWith(caches.open(NOME).then(c=>c.match(alvo)).then(r=>r||fetch(e.request))) });
