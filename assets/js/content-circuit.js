(function(){
'use strict';
// Keep the supplied circuito.html geometry, characters, packet timing and component flashes.
const section=document.getElementById('highlights');
if(!section||!window.DiceSectionContour)return;
const layer=document.createElement('div');
layer.className='section-effect-layer circuit-layer';
layer.setAttribute('aria-hidden','true');
const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
svg.classList.add('circuit-network');
svg.setAttribute('viewBox','0 0 1000 760');
svg.setAttribute('preserveAspectRatio','xMidYMid meet');
svg.innerHTML='<g data-circuit-base><g class="circuit-palette" data-circuit-wires fill="none" stroke="#fff"></g><g class="circuit-palette" data-circuit-components></g><g class="circuit-palette" data-circuit-packets></g></g>';
layer.appendChild(svg);section.prepend(layer);
DiceSectionContour.mount(section,[layer],geometry=>{
 const portrait=geometry.width<=980;
 const padding=portrait?10:24;
 const top=geometry.raised+padding;
 const bottom=(geometry.notch?geometry.notch.top:geometry.height)-padding;
 // Fit the complete map inside the unobstructed area; never crop it beneath either tab.
 const scale=Math.max(0,Math.min(1,(geometry.width-padding*2)/(portrait?760:1000),(bottom-top)/(portrait?1000:760)));
 svg.dataset.orientation=portrait?'portrait':'landscape';
 svg.style.width=1000*scale+'px';
 svg.style.height=760*scale+'px';
 svg.style.top=(top+bottom)/2+'px';
});
let frameId=0,visible=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

const ns='http://www.w3.org/2000/svg';const wires=svg.querySelector('[data-circuit-wires]'),components=svg.querySelector('[data-circuit-components]'),packets=svg.querySelector('[data-circuit-packets]');function el(tag,attrs,parent){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.appendChild(e);return e;}
const specs=[[65,145,62,89],[171,153,58,55],[171,223,58,42],[209,66,45,48],[302,187,65,107],[111,326,48,93],[397,87,95,43],[529,58,55,55],[630,89,103,49],[398,233,95,54],[559,252,52,60],[639,221,104,61],[519,350,106,81],[449,494,151,68,'mux'],[786,229,103,93],[915,246,43,55],[844,125,79,35],[737,370,121,70],[742,478,48,78],[809,484,83,55],[909,437,39,54],[902,557,47,36],[107,470,110,38],[116,546,82,30],[111,616,87,24],[251,463,82,58],[254,553,75,64],[53,679,134,48],[363,643,85,60],[535,643,64,72],[655,629,68,78],[771,641,44,64],[846,641,51,62],[924,648,37,42],[18,165,13,12,1],[277,150,13,13,1],[472,170,11,11,1],[590,172,13,10,1],[760,186,10,12,1],[891,190,12,10,1],[202,594,10,10,1],[470,675,12,12,1],[620,671,12,12,1],[827,588,12,12,1],[962,523,12,12,1],[33,452,10,10,1],[494,40,10,10,1],[348,115,10,10,1],[687,35,10,10,1]];
const blocks=specs.map(([x,y,w,h,type],i)=>({x,y,w,h,type,i,level:0,receives:0,flash:type!==1&&i%3!==1,pins:new Set()}));function port(b,s,t=.5){const{x,y,w,h,type}=b;if(s==='T')return[x+w*t,y];if(s==='B')return[x+w*(type==='mux'?.35+.3*t:t),y+h];return[x+(s==='L'?(type==='mux'?w*.35*t:0):w-(type==='mux'?w*.35*t:0)),y+h*t];}
const paths=[];function connect(a,sa,ta,b,sb,tb,via=[],bus=false){const A=blocks[a],B=blocks[b],pts=[port(A,sa,ta),...via,port(B,sb,tb)],clean=[pts[0]];for(let i=1;i<pts.length;i++){const prev=clean.at(-1),p=pts[i];if(prev[0]!==p[0]&&prev[1]!==p[1]){const vertical=i===1?(sa==='T'||sa==='B'):i===pts.length-1?(sb==='L'||sb==='R'):false;clean.push(vertical?[prev[0],p[1]]:[p[0],prev[1]]);}clean.push(p);}const p=el('path',{d:clean.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' '),stroke:'#fff','stroke-width':bus?2:1,opacity:.35},wires);paths.push({p,points:clean,len:p.getTotalLength(),bus,a:A,b:B});A.pins.add(sa+':'+ta);B.pins.add(sb+':'+tb);}
const links=[[34,'R',.5,0,'L',.3,[]],[0,'R',.3,1,'L',.4,[]],[0,'R',.75,2,'L',.5,[[147,212],[147,244]]],[1,'R',.5,4,'L',.1,[[265,181],[265,198]],1],[2,'R',.5,4,'L',.55,[]],[3,'L',.5,1,'T',.3,[[184,90]]],[3,'R',.5,35,'T',.5,[[283,90]]],[35,'B',.5,4,'T',.5,[[283,175],[334,175]]],[0,'L',.5,5,'L',.45,[[42,190],[42,368]],1],[5,'R',.25,4,'L',.85,[[280,349],[280,278]]],[5,'R',.65,13,'L',.3,[[383,386],[383,514]],1],[5,'L',.8,24,'L',.3,[[25,400],[25,623]]],[4,'R',.2,9,'L',.5,[[379,210],[379,260]]],[4,'R',.45,6,'L',.5,[[382,235],[382,108]]],[4,'R',.83,9,'L',.8,[]],[4,'R',.65,6,'B',.5,[[445,256]],1],[6,'T',.5,46,'L',.5,[[445,45]]],[46,'R',.5,7,'T',.5,[[557,45]]],[6,'R',.5,7,'L',.5,[[513,108],[513,85]]],[7,'R',.5,8,'L',.5,[[607,85],[607,114]]],[7,'R',.2,16,'T',.33,[[611,69],[611,20],[870,20]],1],[8,'L',.5,36,'R',.5,[[606,113],[606,175]]],[36,'B',.5,9,'T',.83,[]],[8,'B',.5,11,'T',.4,[]],[8,'B',.8,11,'T',.8,[[712,195],[722,195]]],[8,'B',.2,37,'R',.5,[[651,177]]],[37,'B',.5,10,'T',.6,[]],[7,'B',.2,9,'T',.6,[[540,188],[455,188]],1],[9,'R',.33,10,'L',.3,[]],[9,'R',.7,12,'L',.4,[[510,271],[510,382]]],[10,'R',.5,11,'L',.5,[[625,282],[625,251]]],[10,'B',.5,12,'T',.62,[]],[11,'B',.5,12,'R',.5,[[691,390]],1],[12,'B',.3,13,'T',.68,[]],[12,'B',.7,13,'T',.9,[]],[9,'L',.8,13,'T',.17,[[387,277],[387,474],[475,474]]],[11,'L',.7,13,'T',.78,[[630,264],[630,458],[567,458]],1],[11,'R',.35,14,'L',.23,[[763,243],[763,250]]],[11,'R',.7,14,'L',.7,[[775,264],[775,294]]],[14,'B',.1,17,'T',.24,[[796,345]]],[14,'R',.23,15,'L',.15,[]],[14,'R',.7,15,'L',.6,[[901,294],[901,279]]],[16,'B',.5,14,'T',.9,[]],[16,'L',.5,8,'R',.2,[[817,143],[817,68],[747,68],[747,99]]],[16,'R',.5,20,'R',.6,[[978,143],[978,469]],1],[15,'R',.5,44,'T',.5,[[968,274]]],[44,'B',.5,21,'R',.5,[[968,575]]],[14,'B',.5,17,'T',.83,[]],[14,'B',.3,17,'T',.5,[[816,345],[797,345]]],[14,'B',.7,19,'T',.72,[[858,354],[869,354]]],[17,'L',.5,18,'L',.4,[[718,405],[718,510]]],[17,'R',.5,20,'L',.5,[[887,405],[887,464]]],[17,'B',.28,18,'T',.6,[]],[17,'B',.65,19,'T',.25,[]],[18,'R',.5,19,'L',.62,[]],[19,'R',.53,20,'B',.4,[[925,513]]],[20,'B',.7,21,'T',.7,[]],[18,'L',.83,30,'T',.5,[[707,543],[707,608],[689,608]],1],[19,'B',.5,43,'T',.5,[[850,570],[833,570]]],[43,'B',.5,21,'B',.5,[[833,611],[925,611]]],[13,'R',.5,31,'T',.45,[[659,528],[659,602],[791,602]],1],[13,'B',.5,29,'T',.5,[[524.5,601],[567,601]],1],[13,'L',.52,28,'T',.5,[[407,529]],1],[22,'L',.5,5,'L',.45,[[54,489],[54,368]]],[22,'R',.5,25,'L',.5,[]],[25,'B',.5,26,'T',.5,[]],[25,'L',.7,23,'R',.5,[[235,503],[235,561]]],[23,'L',.5,22,'B',.2,[[83,561],[83,528],[129,528]]],[23,'B',.5,24,'T',.5,[]],[24,'R',.5,40,'B',.5,[[207,628]]],[40,'R',.5,26,'L',.7,[]],[24,'B',.5,27,'T',.75,[]],[24,'L',.5,27,'L',.5,[[45,628],[45,703]]],[27,'R',.5,28,'L',.8,[],1],[26,'R',.45,28,'L',.33,[[344,582],[344,663]]],[26,'R',.8,32,'B',.65,[[350,604],[350,737],[879,737]],1],[28,'R',.47,41,'L',.5,[]],[41,'R',.5,29,'L',.53,[]],[28,'R',.8,29,'L',.94,[[490,691],[490,711]]],[29,'R',.32,42,'L',.5,[]],[42,'R',.5,30,'L',.7,[]],[29,'R',.65,30,'L',.86,[[633,690],[633,697]]],[30,'R',.28,31,'L',.16,[]],[30,'R',.75,31,'L',.72,[[749,687]]],[31,'R',.36,32,'L',.37,[]],[32,'R',.3,33,'L',.3,[]],[32,'R',.75,33,'L',.7,[[911,687],[911,677]]],[33,'R',.5,27,'B',.1,[[981,669],[981,738],[66,738]],1],[27,'L',.2,34,'B',.5,[[18,689],[18,185],[24,185]],1],[27,'R',.8,44,'B',.5,[[220,718],[220,746],[968,746]]],[4,'T',.1,47,'B',.5,[[309,168],[353,168]]],[9,'L',.25,45,'T',.5,[[372,246],[372,441],[38,441]]],[45,'B',.5,22,'L',.5,[[38,489]]],[25,'L',.2,5,'R',.7,[[238,475],[238,448],[68,448],[68,416],[187,416],[187,391]]],[8,'L',.22,48,'L',.5,[[618,100],[618,40]]],[48,'R',.5,38,'L',.5,[[750,40],[750,192]]],[38,'B',.5,14,'L',.15,[[765,243]]],[11,'R',.95,30,'T',.76,[[754,279],[754,455],[730,455],[730,557],[707,557]]],[13,'R',.18,11,'B',.5,[[647,506],[647,296],[691,296]],1],[12,'L',.63,13,'T',.12,[[504,401],[504,475],[467,475]]],[12,'R',.2,13,'T',.8,[[636,366],[636,448],[570,448]]],[1,'L',.25,0,'T',.25,[[155,167],[155,130],[81,130]]],[28,'L',.18,24,'R',.5,[[350,654],[350,635],[233,635],[233,628]]],[39,'B',.5,14,'T',.98,[]],[39,'T',.5,16,'B',.57,[]],[13,'B',.8,30,'T',.1,[[538,582],[588,582],[588,606],[662,606]],1]];links.forEach(l=>connect(...l));
function drawPin(b,s,t,connected){const[x,y]=port(b,s,t),dx=s==='L'?-1:s==='R'?1:0,dy=s==='T'?-1:s==='B'?1:0,length=connected?5:9;el('path',{d:`M${x} ${y} l${dx*length} ${dy*length}`,stroke:'#fff','stroke-width':1.1},b.group);const bw=dx?4:6,bh=dx?6:4;el('rect',{x:x-bw/2,y:y-bh/2,width:bw,height:bh,fill:'#fff'},b.group);}
function drawDetails(b){
 const bx=b.x+b.w*.24,by=b.y+b.h*.28,bw=b.w*.52,bh=b.h*.44;
 const add=(tag,attrs)=>b.details.push(el(tag,attrs,b.group));
 const style={fill:'none',stroke:'#fff','stroke-width':1,opacity:.75};
 const x=t=>bx+bw*t,y=t=>by+bh*t;
 const type=b.i%4;
 b.group.setAttribute('data-circuit-symbol',['register','clock','capacitor','logic-gate'][type]);
 add('rect',{x:bx,y:by,width:bw,height:bh,fill:'none',stroke:'#fff','stroke-width':.8,opacity:.55});
 if(type===0){
  for(let j=0;j<3;j++)add('rect',{x:bx+3+j*bw/3,y:y(.35),width:Math.max(2,bw/3-5),height:Math.max(2,bh*.3),fill:'#fff',opacity:.75});
 }else if(type===1){
  add('path',{...style,d:`M${x(.08)} ${y(.65)} H${x(.25)} V${y(.3)} H${x(.45)} V${y(.65)} H${x(.65)} V${y(.3)} H${x(.85)} V${y(.65)} H${x(.94)}`});
 }else if(type===2){
  add('path',{...style,d:`M${x(.1)} ${y(.5)} H${x(.42)} M${x(.42)} ${y(.2)} V${y(.8)} M${x(.58)} ${y(.2)} V${y(.8)} M${x(.58)} ${y(.5)} H${x(.9)}`});
 }else{
  add('path',{...style,d:`M${x(.08)} ${y(.5)} H${x(.28)} M${x(.28)} ${y(.18)} L${x(.67)} ${y(.5)} L${x(.28)} ${y(.82)} Z M${x(.76)} ${y(.5)} H${x(.93)}`});
  add('circle',{...style,cx:x(.72),cy:y(.5),r:Math.min(bw*.045,bh*.12)});
 }
}
for(const b of blocks){
 b.group=el('g',{'data-circuit-block':b.i},components);
 const{x,y,w,h,type}=b,attrs={fill:type===1?'#fff':'#080808',stroke:'#fff','stroke-width':type==='mux'?1.6:1.4};
 b.shape=type==='mux'?el('path',{...attrs,d:`M${x} ${y} H${x+w} L${x+w*.65} ${y+h} H${x+w*.35} Z`},b.group):el('rect',{...attrs,x,y,width:w,height:h},b.group);
 b.details=[];
 if(type===1)continue;
 if(w>45&&h>35&&type!=='mux')drawDetails(b);
 for(const p of b.pins){const[s,t]=p.split(':');drawPin(b,s,Number(t),true);}
 if(type!=='mux'&&b.i%5!==2)for(const s of ['T','B']){
  const n=Math.max(2,Math.floor(w/20));
  for(let j=1;j<=n;j++){
   const t=j/(n+1);
   if((j+b.i)%4===0||[...b.pins].some(p=>{const[q,v]=p.split(':');return q===s&&Math.abs(Number(v)-t)*w<8;}))continue;
   drawPin(b,s,t,false);
  }
 }
}
const symbols=Array.from('☆★✧✦♡♥❥♠♡♢♣♤♥♦♧♜♞♝♛♚❀✿➤◇◆◈◊▣▤♩♪♫♬ꕤꕥ𖤐𖦹𖧷𖠋𖹭');
const codes=[
'while True: signal.transmit("010101")',
'const future = await Promise.resolve("ACCESS_GRANTED");',
'for(;;) { quantum_core.activate(); }',
'System.out.println("SYSTEM ONLINE");',
'await Network.SendAsync(packet);',
'fn main() { println!("INIT_SEQUENCE"); }',
'echo hash("sha256", "NEURAL_LINK");',
'SELECT * FROM universe WHERE life = TRUE;',
'<canvas id="quantum-reality"></canvas>',
'@keyframes warp { to { transform: translateX(100vw); } }',
'const matrix: number[] = Array.from({length: 256}, (_,i) => i);',
'sudo systemctl start neural_network.service',
'go func(){ transmit("DATA_STREAM") }()',
'loop { puts SecureRandom.hex(16) }',
'MOV AX, 0xFF ; EXECUTE',
'function decodeSignal(data){let result="";for(let i=0;i<data.length;i++){if(data[i]===1){result+="█";}else{result+="_";}}return result;}',
'def quantum_scan(nodes): return [node["id"] for node in nodes if node["energy"]>90 and node["active"]==True]',
'int calculatePower(int x){int result=1;for(int i=0;i<x;i++){result*=2;}return result;}',
'public static boolean authenticate(String key){if(key==null||key.length()<8)return false;return key.equals("NEURAL-X9");}',
'public async Task<string> Transmit(byte[] data){if(data.Length==0)return "ERROR";await channel.SendAsync(data);return "TRANSMISSION_COMPLETE";}',
'fn process_signal(data: Vec<i32>) -> Vec<i32> { data.into_iter().filter(|x| *x > 0).map(|x| x * 2).collect() }',
'function generateToken($length){$chars="ABCDEF0123456789";$token="";for($i=0;$i<$length;$i++){$token.=$chars[random_int(0,strlen($chars)-1)];}return $token;}',
'func validateNode(power int, active bool) string { if power > 90 && active { return "AUTHORIZED" }; return "ACCESS_DENIED" }',
'def scan_matrix(matrix); matrix.each_with_index.map{|row,i| row.select{|v| v > 100}.map{|v| "NODE_#{i}_#{v}"}}; end',
'async function initializeCore(id:string){const node=await fetchNode(id);if(!node.active){throw new Error("CORE_OFFLINE");}return {...node,status:"INITIALIZED",timestamp:Date.now()};}',
'async function activateProtocol(){const key=await decrypt("0x7FA92");if(key.valid){await system.boot();return "WELCOME_TO_THE_FUTURE";}return "ACCESS_REVOKED";}',
'def initialize_universe(): return {"reality":True,"dimension":7,"quantum_state":"STABLE","coordinates":[0xFF,0xA7,0x3C],"status":"ONLINE"}',
'void launchSequence(){for(int i=0;i<100;i++){if(systemReady()){engines[i].ignite();}else{engines[i].shutdown();}}}',
'while(system.isActive()){Signal packet=network.receive();if(packet.isEncrypted()){packet.decrypt(PRIVATE_KEY);}database.store(packet);}' ];
const pick=a=>a[Math.floor(Math.random()*a.length)];
let active=[];
function limitStreamCharacters(chars){
 // Keep every scheduled packet, but reserve only two 32-character slots and
 // one 64-character slot. Overflow becomes a short stream, never a dropped one.
 const medium=active.filter(a=>a.nodes.length>=32&&a.nodes.length<64).length;
 const large=active.filter(a=>a.nodes.length>=64).length;
 const limit=chars.length>=64&&large<1?64:chars.length>=32&&medium<2?32:16;
 return chars.slice(0,limit);
}
function spawn(){
 const type=pick(['circles','binary','symbols','code']),count=pick([2,4,8,16,32,64]);
 const requested=type==='code'?Array.from(pick(codes)):Array.from({length:count},()=>type==='circles'?pick(['●','◯']):type==='binary'?pick(['1','0']):pick(symbols));
 const chars=limitStreamCharacters(requested),long=chars.length>=32;
 const available=paths.filter(p=>p.len>(long?180:65)&&!active.some(a=>a.route===p));
 if(!available.length)return;
 const preferred=long?available.filter(p=>p.bus):available,route=pick(preferred.length?preferred:available);
 const group=el('g',{'data-stream-length':chars.length},packets);
 const nodes=chars.map(c=>{
  if(type==='circles')return el('circle',{r:4.158,fill:c==='●'?'#fff':'#080808',stroke:'#fff','stroke-width':1.512,visibility:'hidden'},group);
  const t=el('text',{'font-size':type==='code'?12.7512:15.12,'font-family':'monospace','text-anchor':'middle','dominant-baseline':'central',fill:'#fff',stroke:'#080808','stroke-width':3.78,'paint-order':'stroke',visibility:'hidden'},group);
  t.textContent=c;return t;
 });
 const speed=(45+Math.random()*32)*(chars.length>=64?2.2:chars.length>=32?1.65:1),reverse=Math.random()<.4;
 route.p.setAttribute('opacity','1');
 active.push({route,group,nodes,shown:Array(chars.length).fill(false),head:0,spacing:type==='code'?8.8389:type==='circles'?12.6:17.64,speed,reverse,destination:reverse?route.a:route.b});
}
const interaction=window.DiceCircuitInteraction?window.DiceCircuitInteraction.create(section,svg,blocks,()=>active,reduced):null;
let last=performance.now(),next=last+100;
function frame(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;
 for(const b of blocks)b.receives=0;
 if(now>=next){
  const n=1+Math.floor(Math.random()*3);
  for(let i=0;i<n&&active.length<11;i++)spawn();
  next=now+(1800+Math.random()*2500)/1.15;
 }
 for(const a of active){
  a.head+=a.speed*dt;
  if(a.broken)continue;
  const tail=a.head-(a.nodes.length-1)*a.spacing;
  if(a.head>=a.route.len&&tail<=a.route.len+5)a.destination.receives++;
  a.nodes.forEach((node,i)=>{
   const d=a.head-i*a.spacing;
   if(d<0||d>a.route.len){
    if(a.shown[i])node.setAttribute('visibility','hidden');
    a.shown[i]=false;return;
   }
   const pos=a.reverse?a.route.len-d:d,p=a.route.p.getPointAtLength(pos),q=a.route.p.getPointAtLength(Math.min(a.route.len,pos+1)),b=a.route.p.getPointAtLength(Math.max(0,pos-1));
   let angle=Math.atan2(q.y-b.y,q.x-b.x)*180/Math.PI;
   if(angle>90||angle<-90)angle+=180;
   if(!a.shown[i])node.setAttribute('visibility','visible');
   a.shown[i]=true;
   node.setAttribute('transform',`translate(${p.x} ${p.y}) rotate(${angle})`);
   node.setAttribute('opacity',Math.max(0,Math.min(1,d/10,(a.route.len-d)/8)));
  });
 }
 for(const b of blocks){
  if(!b.flash)continue;
  const target=b.receives>0?1:0;
  b.level+=(target-b.level)*(1-Math.exp(-dt*(target?16:5)));
  const v=Math.round(8+b.level*247);
  b.shape.setAttribute('fill',`rgb(${v},${v},${v})`);
  for(const d of b.details){
   const c=255-v;
   if(d.getAttribute('fill')==='none')d.setAttribute('stroke',`rgb(${c},${c},${c})`);
   else d.setAttribute('fill',`rgb(${c},${c},${c})`);
  }
 }
 active=active.filter(a=>{
  if(a.head>a.route.len+a.nodes.length*a.spacing){a.group.remove();a.route.p.setAttribute('opacity','.35');return false;}
  return true;
 });
 if(interaction)interaction.frame(dt);
 frameId=requestAnimationFrame(frame);
}
function playback(){
 cancelAnimationFrame(frameId);
 if(visible&&!document.hidden&&!reduced.matches){
  last=performance.now();if(next<last)next=last+100;
  frameId=requestAnimationFrame(frame);
 }
 else if(interaction)interaction.clear();
}
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;playback();}).observe(svg);
document.addEventListener('visibilitychange',playback);
reduced.addEventListener('change',()=>{
 if(reduced.matches){for(const a of active){a.group.remove();a.route.p.setAttribute('opacity','.35');}active=[];}
 playback();
});

}());
