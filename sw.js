// Guarda os programas no computador para funcionarem sem internet.
// A versão nova é baixada inteira e só entra quando todas as janelas forem fechadas.
const VERSAO='1044e2c161c0'; // atualizada por ./versao.sh antes de cada envio
const NOME='cortes-laser-'+VERSAO;
const ARQUIVOS=['./','laser/','caixas/','gerar/','gerar/app.js','gerar/caixas.js','gerar/app.webmanifest','comum/passagem.js','cortar/','cortar/app.js','cortar/app.webmanifest','comum/geometria.js','comum/svg.js','comum/pecas.js','comum/gcode.js','comum/preparo.js','comum/testes.js','comum/aproveita.js','comum/arquivos.js','laser/app.webmanifest','caixas/app.webmanifest','vendor/three.min.js','icones/laser.svg','icones/caixas.svg','icones/laser-192.png','icones/laser-512.png','icones/caixas-192.png','icones/caixas-512.png','icones/gerar.svg','icones/gerar-192.png','icones/gerar-512.png','icones/cortar.svg','icones/cortar-192.png','icones/cortar-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NOME).then(c=>c.addAll(ARQUIVOS.map(a=>new Request(a,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('cortes-laser-')&&n!==NOME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const alvo=u.origin+u.pathname.replace(/index\.html$/,''); e.respondWith(caches.open(NOME).then(c=>c.match(alvo)).then(r=>r||fetch(e.request))) });
