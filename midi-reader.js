/* Leitor MIDI completo do Laboratório Musical: preserva canais, partes e seções Yamaha. */
(function(){
'use strict';
const brazilDrumMap={36:'kick',37:'rim',41:'surdo',42:'hh',43:'snare',45:'snare',47:'snare',48:'snare',49:'ride',54:'pandeiro',61:'pandeiro',62:'tantan',64:'tantan',76:'tamborim',77:'tantan'};
const drumMap={17:'conga',18:'conga',19:'conga',20:'conga',21:'shaker',22:'shaker',23:'shaker',24:'conga',25:'conga',26:'conga',27:'conga',28:'conga',29:'conga',30:'conga',31:'conga',32:'conga',33:'conga',34:'conga',35:'surdo',36:'surdo',37:'tamborim',38:'snare',39:'snare',40:'snare',41:'snare',42:'hh',43:'snare',44:'hhp',45:'snare',46:'hhOpen',47:'snare',48:'snare',49:'ride',50:'snare',51:'ride',52:'ride',53:'ride',54:'shaker',55:'ride',56:'cowbell',57:'ride',58:'ride',59:'ride',60:'bongoHigh',61:'bongoLow',62:'conga',63:'congaOpen',64:'congaLow',65:'tamborim',66:'tamborim',67:'agogoHigh',68:'agogoLow',69:'shaker',70:'shaker',71:'shaker',72:'shaker',73:'shaker',74:'shaker',75:'clave',76:'clave',77:'clave',78:'conga',79:'conga',80:'triangleMute',81:'triangle',82:'shaker',83:'shaker',84:'shaker',85:'shaker',86:'shaker',87:'shaker',88:'shaker',89:'shaker'};
function parse(input,name){
 const u=input instanceof Uint8Array?input:new Uint8Array(input),v=new DataView(u.buffer,u.byteOffset,u.byteLength);
 const str=(o,n)=>String.fromCharCode(...u.subarray(o,o+n)),utf8=(o,n)=>new TextDecoder('utf-8').decode(u.subarray(o,o+n)).trim(),u32=o=>v.getUint32(o,false),u16=o=>v.getUint16(o,false);
 if(u.length<14||str(0,4)!=='MThd')throw Error('Arquivo MIDI inválido.');
 const hs=u32(4),fmt=u16(8),nt=u16(10),div=u16(12);
 if(fmt>1)throw Error('MIDI tipo 2 não é suportado.');
 if(div&0x8000)throw Error('Divisão SMPTE não suportada.');
 const ppq=div||480;let p=8+hs,tempo=500000,num=4,den=4,max=0,min=Infinity;const tracks=[],markers=[];
 const vl=end=>{let x=0,b=0,n=0;do{if(p>=end||n++>4)throw Error('Evento MIDI truncado.');b=u[p++];x=x*128+(b&127);}while(b&128);return x;};
 for(let ti=0;ti<nt&&p+8<=u.length;ti++){
  if(str(p,4)!=='MTrk')throw Error('Trilha MIDI inválida.');
  const end=p+8+u32(p+4);p+=8;let tick=0,run=0,tname='',ev=[],active=new Map(),programs={};
  while(p<end){
   tick+=vl(end);if(p>=end)break;let st=u[p];if(st<128){if(!run)throw Error('Status MIDI ausente.');st=run;}else p++;
   if(st===255){
    run=0;const typ=u[p++];if(typ===47&&p>=end)break;const len=vl(end),at=p;p+=len;
    if(typ===3)tname=utf8(at,len);
    if(typ===81&&len===3)tempo=(u[at]<<16)|(u[at+1]<<8)|u[at+2];
    if(typ===88&&len>=2){num=u[at];den=Math.pow(2,u[at+1]);}
    if(typ===6||typ===1){
     const label=String.fromCharCode(...u.subarray(at,at+len)).replace(/\0/g,'').trim().replace(/^fn:/i,'').trim();
     if(/^(Main [A-D]|Fill In [A-D]{1,2}|Intro [A-C]|Ending [A-C]|SInt)$/i.test(label))markers.push({tick,label});
    }
    if(typ===47)break;continue;
   }
   if(st===240||st===247){run=0;p+=vl(end);continue;}
   const kind=st&240,ch=st&15;if(kind<128||kind>224)throw Error('Evento MIDI desconhecido.');run=st;
   const a=u[p++],b=(kind===192||kind===208)?0:u[p++];
   if(kind===192){programs[ch]=a;continue;}
   if(kind===144&&b){const key=ch+':'+a,q=active.get(key)||[];q.push({tick,note:a,velocity:b,channel:ch,program:programs[ch]??0,track:ti});active.set(key,q);}
   else if(kind===128||(kind===144&&!b)){const q=active.get(ch+':'+a);if(q&&q.length){const on=q.shift();ev.push({...on,end:Math.max(tick,on.tick+1),trackName:tname});}}
  }
  for(const q of active.values())for(const on of q)ev.push({...on,end:on.tick+Math.round(ppq*.25),trackName:tname});
  const ignoredTrack=/^(click|count[\s_-]?in|metronome|metro)$/i.test(tname.trim());
  if(!ignoredTrack)for(const e of ev){if(e.end>max)max=e.end;if(e.tick<min)min=e.tick;}
  tracks.push({name:tname,events:ev,ignored:ignoredTrack});
  p=end;
 }
 const isYamaha=markers.length>0;const trackInstrument=name=>{const n=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/zabumba.*grave|grave.*zabumba/.test(n))return'zabumbaGrave';if(/zabumba.*agud|agud.*zabumba/.test(n))return'zabumbaAguda';if(/zabumba.*vareta|vareta.*zabumba/.test(n))return'zabumbaVareta';if(/aro.*caixa|caixa.*aro/.test(n))return'aroCaixa';if(/triangulo.*fechad|fechad.*triangulo/.test(n))return'triangleMute';if(/triangulo.*2|segundo.*triangulo/.test(n))return'triangleOpen2';if(/triangulo/.test(n))return'triangle';if(/surdo\s*2|surdo.*dois|2.*surdo/.test(n))return'surdo2';if(/surdo/.test(n))return'surdo';if(/tanta|tantan/.test(n))return'tantan';if(/pandeiro/.test(n))return'pandeiro';if(/tamborim|tamburim/.test(n))return'tamborim';if(/ganz|ganza/.test(n))return'ganza';if(/shaker|shake|chocalho/.test(n))return'ganza';if(/agog/.test(n))return'agogoHigh';if(/bongo/.test(n))return'bongoHigh';if(/conga/.test(n))return'conga';return null;};
 if(!Number.isFinite(min))throw Error('O MIDI não contém notas.');
 const origin=min;
 const beats=num*4/den,barTicks=ppq*beats;
 const count=Math.max(1,Math.ceil(Math.max(1,max-origin)/barTicks));
 const bars=Array.from({length:Math.min(1024,count)},()=>[]);
 for(const tr of tracks){
  if(tr.ignored||!tr.events.length)continue;
  const nm=(tr.name||'').toLowerCase(),namedInst=trackInstrument(tr.name);
  const byChannel={};tr.events.forEach(e=>{(byChannel[e.channel]||(byChannel[e.channel]=[])).push(e.note);});
  for(const e of tr.events){
   const avg=(byChannel[e.channel]||[]).reduce((a,b)=>a+b,0)/Math.max(1,(byChannel[e.channel]||[]).length);
   const isDr=isYamaha?(e.channel===8||e.channel===9):(/drum|bateria|percuss|kit|zabumba|surdo|pandeiro|tamborim|ganz|shaker|chocalho|aro.*caixa|triangulo/.test(nm)||e.channel===9);
   const isBass=isYamaha?e.channel===10:(/bass|baixo/.test(nm)||avg<46);
   const role=isDr?'drums':(isBass?'bass':'piano');
   if(e.tick<origin)continue;
   const bi=Math.floor((e.tick-origin)/barTicks);if(bi>=bars.length)continue;
   const rel=e.tick-origin,beat=(rel%barTicks)/ppq,len=Math.max(.04,Math.min(8,(e.end-e.tick)/ppq));
   if(role==='drums'){
    const brazilianFile=/samba|pagode|bossa/i.test(name||'');const inst=namedInst||(brazilianFile&&e.channel===9?brazilDrumMap[e.note]:null)||drumMap[e.note]||(e.note<35?'conga':'shaker');
    bars[bi].push({role,inst,beat,len,velocity:e.velocity/127,note:e.note,channel:e.channel,program:e.program,track:e.track});
   }else bars[bi].push({role,beat,len,velocity:e.velocity/127,note:e.note,channel:e.channel,program:e.program,track:e.track});
  }
 }
 bars.forEach(b=>b.sort((a,c)=>a.beat-c.beat));
 while(bars.length>1&&!bars[bars.length-1].length)bars.pop();
 if(!bars.some(b=>b.length))throw Error('O MIDI não contém eventos de notas utilizáveis.');
 const sections=[];const seen=new Set();
 markers.sort((a,b)=>a.tick-b.tick).forEach(m=>{const key=m.label.toLowerCase()+':'+m.tick;if(!seen.has(key)){seen.add(key);sections.push({name:m.label,tick:m.tick,bar:Math.max(0,Math.floor((m.tick-origin)/barTicks))});}});
 return{name:(name||'Arranjo MIDI completo').replace(/\.(mid|midi)$/i,''),trackInfo:tracks.map((tr,i)=>({index:i,name:tr.name||('Trilha '+(i+1)),events:tr.events.length,instrument:trackInstrument(tr.name)})),bpm:Math.max(30,Math.min(300,Math.round(60000000/tempo))),beats,bars,sections,format:fmt,ppq,tracks:tracks.length,channels:[...new Set(tracks.flatMap(t=>t.events.map(e=>e.channel)))],version:7};
}
window.LMMidiReader={parse};
})();