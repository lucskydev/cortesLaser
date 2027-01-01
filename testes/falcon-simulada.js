// Falcon simulada: fila de 127 movimentos, M4, pausa, reset; registra o que queimou
window.__sim={modo:'ok',tx:[],queima:[],K:.02,semResp:false,q:0};
(()=>{const S=window.__sim;let ctl,fila=[],esp=[],pos=[0,0],tg=[0,0],s=0,f=0,laser=false,ar=false,hold=false,alarm=false,lin='',morto=false,timer=null,cur=null,port;
const E=new TextEncoder(),D=new TextDecoder(),out=t=>{if(!morto&&!S.semResp)try{ctl.enqueue(E.encode(t))}catch(e){}},boot=()=>{out("\r\n[MSG:Using cpu_map...esp32-s3]\r\n");out("Grbl 1.1f ['$' for help]\r\n")};
S.estado=()=>({laser,ar,fila:fila.length,alarm,hold,queimando:!!(cur&&cur.b)});
const passo=()=>{ if(cur||hold||alarm)return; const m=fila.shift(); if(!m){while(esp.length&&!fila.length&&!cur)esp.shift()();return} if(m.cb){m.cb();passo();return} cur=m; timer=setTimeout(()=>{pos=m.p;if(m.b)S.queima.push([...m.de,...m.p,m.s,m.f,ar]);cur=null;passo()},m.d*1000*S.K) };
const sync=cb=>{fila.push({cb});passo()}, reset=()=>{vida++;clearTimeout(timer);const mov=cur||fila.length;cur=null;fila=[];esp=[];laser=false;s=0;hold=false;if(mov){alarm=true;out('ALARM:3\r\n')}boot()};
S.tampa=a=>out('door_state='+(a?0:1)+'\r\n'); S.alarme=reset; S.cair=()=>{morto=true;ctl.error(new DOMException('The device has been lost.','NetworkError'))}; S.seco=()=>{S.semResp=true};
let nlin=0, vida=0; // vida muda a cada reset: o que esperava lugar na fila é descartado
function cmd(c){ S.tx.push(c); nlin++; if(c==='$H'){setTimeout(()=>{if(S.modo==='homeerr'){alarm=true;out('ALARM:3\r\n');boot();return}pos=[.025,0];tg=[0,0];alarm=false;out('ok\r\n')},60);return}
 if(alarm){out('error:9\r\n');return}
 if(c==='$$'){out('$20=0\r\n$30=1000.000\r\n$32='+(S.modo==='semlaser'?0:1)+'\r\n$130=381.000\r\n$131=305.000\r\nok\r\n');return} if(c==='$#'){out('[G54:-nan,0.000,0.000]\r\nok\r\n');return} if(c==='$I'){out('[VER:1.1f.20220810:]\r\n[OPT:VcHL,127,65536]\r\nok\r\n');return}
 if(S.erroEm&&S.erroEm===c){out('error:20\r\n');return}
 if(c==='M4'||c==='M5'||c==='M8'||c==='M9'||c==='M2'||c.startsWith('G4')){sync(()=>{if(c==='M4')laser=true;if(c==='M5'||c==='M2')laser=false;if(c==='M8')ar=true;if(c==='M9'||c==='M2')ar=false;out('ok\r\n')});return}
 const m=/^G([01]) ?(?:X([\d.]+))?(?:Y([\d.]+))?(?: ?S(\d+))?(?:F(\d+))?$/.exec(c);
 if(m){if(m[4])s=+m[4];if(m[5])f=+m[5];if(m[2]==null&&m[3]==null){out('ok\r\n');return}const n=[m[2]!=null?+m[2]:tg[0],m[3]!=null?+m[3]:tg[1]],v=m[1]==='1'?f/60:600,o={p:n,de:tg,d:Math.hypot(n[0]-tg[0],n[1]-tg[1])/v*1.4,b:m[1]==='1'&&laser&&s>0,s,f};tg=n;
  const por=()=>{fila.push(o);passo();if(S.perdeOk&&S.perdeOk===c){S.perdeOk=null;return}out('ok\r\n')}; const minha=vida,ten=()=>{if(minha!==vida)return;fila.length>=127?setTimeout(ten,1):por()};ten();return}
 out('ok\r\n') }
port={readable:null,writable:null,getInfo:()=>({usbVendorId:0x303a,usbProductId:0x4001}),async open(){const r=new ReadableStream({start(c){ctl=c}});Object.defineProperty(port,'readable',{configurable:true,get:()=>morto?null:r});
 port.writable=new WritableStream({write(b){if(morto)throw new DOMException('lost','NetworkError');if(b.length===1&&b[0]===0x18){S.tx.push('^X');reset();return}for(const ch of D.decode(b)){if(ch==='?'){S.q++;const e=alarm?'Alarm':hold?'Hold:0':(cur||fila.length)?'Run':'Idle';out('<'+e+'|MPos:'+pos.map(v=>v.toFixed(3))+',0.000|Bf:127,65535|FS:0,0>\r\n')}else if(ch==='!'){S.tx.push('!');hold=true;if(cur){clearTimeout(timer);fila.unshift(cur);cur=null}}else if(ch==='~'){S.tx.push('~');hold=false;passo()}else if(ch==='\n'){cmd(lin);lin=''}else lin+=ch}}});
 setTimeout(boot,50)},async close(){}};
Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>port}})})();
