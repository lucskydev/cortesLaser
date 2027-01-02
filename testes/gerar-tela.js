// Testa a tela da etapa Gerar e o envio para o Cortar. Precisa do Playwright e do servidor local:
// python3 -m http.server & node testes/gerar-tela.js
const{chromium}=require('playwright'),fs=require('fs'),U=(process.env.ENDERECO||'http://localhost:8000')+'/';
(async()=>{const b=await chromium.launch(),cx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true});let n=0,f=0;const er=[],ok=(v,m,x)=>{n++;if(!v){f++;console.log('FALHOU',m,x===undefined?'':JSON.stringify(x))}};
const abre=async u=>{const p=await cx.newPage();p.on('pageerror',e=>er.push(e.message));p.on('console',m=>{if(m.type()==='error')er.push(m.text())});await p.goto(U+u);return p};
await cx.addInitScript({path:__dirname+'/falcon-simulada.js'});await cx.addInitScript(()=>{delete window.showSaveFilePicker;delete window.showOpenFilePicker});
const p=await abre('gerar/'),tx=(q,i)=>q.innerText('#'+i),foto=(q,i)=>process.env.FOTOS&&q.screenshot({path:`${process.env.FOTOS}/${i}.png`}),baixar=async i=>{const[d]=await Promise.all([p.waitForEvent('download'),p.click('#'+i)]);return[d.suggestedFilename(),fs.readFileSync(await d.path(),'utf8')]};
ok(!await p.isVisible('#sw')&&!(await p.$('#kf'))&&!(await p.$('#mode')),'sem chapa, kerf e modos');ok(/\d+ peças/.test(await tx(p,'info')),'contou peças',await tx(p,'info'));await foto(p,'g1');
for(const[t,v]of[['bs','lat'],['bs','tr'],['cf','cub'],['cf','cun'],['ang','']]){await p.selectOption('#tp',t);if(v)await p.selectOption('#vr',v);await p.click('#v3');ok(await p.isVisible('#cv canvas'),'3D '+t+v);if(v==='tr')await foto(p,'g2');await p.click('#v2')}
// medidas, arquivo .caixa e conversão
await p.selectOption('#tp','cf');await p.selectOption('#vr','cun');await p.fill('#Li','120');await p.fill('#nh','2');await p.selectOption('#un','ext');const li=await p.inputValue('#Li');ok(li==='126','converteu para externa',li);
const[sn,sv]=await baixar('dl'),[cn,cv]=await baixar('sv');ok(/^caixa-cunha-.*\.svg$/.test(sn)&&!/<g>/.test(sv),'svg sem grupos');ok(/\.caixa$/.test(cn),'nome .caixa',cn);
await p.selectOption('#tp','ang');await p.setInputFiles('#arq',{name:cn,mimeType:'application/json',buffer:Buffer.from(cv)});await p.waitForFunction(()=>/aberto/.test(envm.textContent));ok(await p.inputValue('#Li')===li&&await p.inputValue('#nh')==='2'&&await p.inputValue('#vr')==='cun','medidas voltaram');ok((await baixar('dl'))[1]===sv,'mesma caixa');
for(const[t,r]of[['{',/danificado/],['{"tipo":"cortes-laser","versao":1}',/versão antiga/],[cv.replace('"tp":"cf"','"tp":"zz"'),/danificado/],[cv.replace('"Li":"126"','"Li":"<b>"'),/danificado/]]){await p.setInputFiles('#arq',{name:'r.caixa',mimeType:'application/json',buffer:Buffer.from(t)});await p.waitForFunction(()=>/Não consegui/.test(envm.textContent));ok(r.test(await tx(p,'envm')),'recusa '+r,await tx(p,'envm'));ok(await p.inputValue('#Li')===li,'não mudou nada');await p.fill('#w',await p.inputValue('#w'))}
await p.fill('#Li','5');ok(await p.isDisabled('#env')&&await p.isDisabled('#dl')&&/mínimo/.test(await tx(p,'warn')),'medida inválida trava');
await p.fill('#Li','700');ok(/maior/.test(await tx(p,'warn'))&&!await p.isDisabled('#env'),'avisa peça grande',await tx(p,'warn'));
// envio com o Cortar fechado: abre a janela e as peças já estão lá
await p.selectOption('#tp','bs');await p.selectOption('#vr','lat');await p.selectOption('#un','int');const qtd=+/(\d+) peças/.exec(await tx(p,'info'))[1];
const[c]=await Promise.all([cx.waitForEvent('page'),p.click('#env')]);c.on('pageerror',e=>er.push('cortar: '+e.message));await c.waitForFunction(()=>document.querySelectorAll('.pc').length>0,null,{timeout:9000});const nc=()=>c.evaluate(()=>document.querySelectorAll('.pc').length);
ok(await nc()===qtd,'chegaram todas',[await nc(),qtd]);ok(await c.isChecked('#pk'),'kerf ligado');ok(/Tudo dentro/.test(await tx(c,'avisos')),'sem avisos',await tx(c,'avisos'));await foto(c,'g3');
const larg=await c.evaluate(()=>tam.textContent);await c.keyboard.press('Control+a');
// de novo, com ele aberto
await p.click('#env');await p.waitForFunction(()=>/já está aberto/.test(envm.textContent),null,{timeout:9000});ok(await nc()===2*qtd,'somou na mesma janela',await nc());ok(cx.pages().length===2||cx.pages().length===3,'não abriu outra janela',cx.pages().length);
await c.locator('#desf').click();ok(await nc()===qtd,'desfazer tira o envio');
// não atrapalha teste, confirmação nem trabalho em andamento
await c.evaluate(()=>{dts.open=true});await c.click('[data-t=corte]');await p.click('#env');await p.waitForFunction(()=>/teste de material/.test(envm.textContent));await c.click('#tsai');ok(await nc()===qtd,'teste não foi alterado');
await c.check('#mseg');await c.click('#bcon');await c.waitForFunction(()=>/Falta ir/.test(mest.textContent),null,{timeout:9000});await c.click('#bcanto');await c.waitForFunction(()=>mest.textContent==='Pronta');
await c.click('#exec');await p.click('#env');await p.waitForFunction(()=>/esperando uma resposta/.test(envm.textContent));await c.evaluate(()=>{__sim.K=.02});await c.check('#cok');await c.click('#cvai');await c.waitForFunction(()=>__sim.queima.length>3,null,{timeout:20000});
await p.click('#env');await p.waitForFunction(()=>/está trabalhando/.test(envm.textContent));await c.click('#parar');await c.waitForFunction(()=>mest.textContent!=='Trabalhando…');await c.click('#volt');ok(await nc()===qtd,'trabalho não foi alterado');
// envio velho ou estragado não entra
await c.evaluate(()=>{window.onbeforeunload=null});c.on('dialog',d=>d.accept());await p.evaluate(()=>localStorage.setItem('envio-cortar',JSON.stringify({nome:'x',texto:'{}',t:Date.now()-4e6})));await c.reload();ok(await nc()===0&&await p.evaluate(()=>localStorage.getItem('envio-cortar')===null),'envio vencido é descartado');
console.log(`${n} verificações, ${f} falhas`);console.log('erros da página:',er);if(f||er.length)process.exitCode=1;await b.close()})().catch(e=>{console.log('QUEBROU',(e.stack.match(/tela\.js:\d+:\d+/)||[])[0],e.message.slice(0,400));process.exit(1)})
