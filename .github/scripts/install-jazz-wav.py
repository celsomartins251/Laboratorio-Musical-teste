from pathlib import Path
import sys

p = Path(sys.argv[1])
s = p.read_text(encoding="utf-8")

def replace_once(old, new, label):
    global s
    if old not in s:
        raise SystemExit(f"Patch cancelado: marcador não encontrado ({label}).")
    s = s.replace(old, new, 1)

# Jazz Real: bateria WAV separada dos padrões MIDI e sintéticos.
replace_once(
    "\n];\nSTYLES.forEach(s=>{s.full=s.g+'-'+s.n;});",
    """
 {id:'jazzreal',g:'Jazz',n:'Jazz Real (WAV)',bpm:150,sw:.667,piano:'piano',bass:'acoustic',kit:'jazzwav',bk:'walk',
  d4:[],d3:[],c4:[[[0,.9],[1,.45],[2,.8],[3,.45]]],c3:[[[0,.9],[1,.45],[2,.8]]]},
];
STYLES.forEach(s=>{s.full=s.g+'-'+s.n;});""",
    "inserção do estilo Jazz Real"
)

replace_once(
    "pandeiroLoop:'Pandeiro_de_Choro_60.wav',triangleOpen:",
    "pandeiroLoop:'Pandeiro_de_Choro_60.wav',jazzLoop:'loop_jazz.wav',triangleOpen:",
    "carregamento do WAV Jazz"
)

# O arquivo recebido foi preparado para 150 BPM, 24 tempos e 9,600 s exatos.
# O loop preserva a fase musical quando o BPM muda durante a execução.
marker = "function startPlayback(song,startBar){"
insert = r"""
const JAZZ_LOOP_SOURCE_BPM=150;
const JAZZ_LOOP_BEATS=24;
function stopJazzLoop(at,resetPhase=false){
  const src=Pl.jazzLoopSource,gain=Pl.jazzLoopGain;
  if(src){
    const now=Au.ctx.currentTime,when=Math.max(now,at||now);
    if(gain){
      try{
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value,now);
        gain.gain.linearRampToValueAtTime(0,when+.025);
      }catch(e){}
    }
    src.onended=()=>{
      try{src.disconnect();}catch(e){}
      if(gain)try{gain.disconnect();}catch(e){}
    };
    try{src.stop(when+.03);}catch(e){
      try{src.disconnect();}catch(_){}
      if(gain)try{gain.disconnect();}catch(_){}
    }
  }
  Pl.jazzLoopSource=null;Pl.jazzLoopGain=null;Pl.jazzLoopTempo=0;Pl.jazzLoopStartedAt=0;
  if(resetPhase)Pl.jazzLoopPhaseBeats=0;
}
function startJazzLoop(at,bpm){
  const original=Au.sampleBuffers&&Au.sampleBuffers.jazzLoop;
  if(!original){toast('A gravação Jazz Real não foi carregada.',3500);return false;}
  const when=Math.max(Au.ctx.currentTime,at||Au.ctx.currentTime);
  if(Pl.jazzLoopSource&&Math.abs((Pl.jazzLoopTempo||0)-bpm)<.01)return true;

  let phase=Number(Pl.jazzLoopPhaseBeats)||0;
  if(Pl.jazzLoopSource&&Pl.jazzLoopStartedAt){
    phase+=(Math.max(0,when-Pl.jazzLoopStartedAt)*(Pl.jazzLoopTempo||bpm)/60);
  }
  phase=((phase%JAZZ_LOOP_BEATS)+JAZZ_LOOP_BEATS)%JAZZ_LOOP_BEATS;
  stopJazzLoop(when,false);

  const ratio=bpm/JAZZ_LOOP_SOURCE_BPM,key=Math.round(bpm*10)/10;
  Au.jazzLoopCache=Au.jazzLoopCache||{};
  let stretched=Au.jazzLoopCache[key];
  if(!stretched){
    stretched=stretchBufferPreservePitch(original,ratio);
    Au.jazzLoopCache[key]=stretched;
    const keys=Object.keys(Au.jazzLoopCache);
    if(keys.length>5)delete Au.jazzLoopCache[keys[0]];
  }

  const C=Au.ctx,exact=JAZZ_LOOP_BEATS*60/bpm;
  const frames=Math.max(1,Math.round(exact*C.sampleRate));
  const cycle=C.createBuffer(stretched.numberOfChannels,frames,C.sampleRate);
  for(let ch=0;ch<cycle.numberOfChannels;ch++){
    const srcData=stretched.getChannelData(ch),dst=cycle.getChannelData(ch);
    const n=Math.min(srcData.length,frames);
    dst.set(srcData.subarray(0,n));
    if(n<frames){
      for(let i=n;i<frames;i++)dst[i]=srcData[(i-n)%Math.max(1,n)]||0;
    }
  }

  /* Duas voltas concatenadas permitem iniciar em qualquer fase e manter
     a mesma fase depois da primeira volta, sem salto para o tempo 1. */
  const phaseSeconds=(phase%JAZZ_LOOP_BEATS)*60/bpm;
  const offset=Math.min(frames-1,Math.max(0,Math.round(phaseSeconds*C.sampleRate)));
  const doubled=C.createBuffer(cycle.numberOfChannels,frames*2,C.sampleRate);
  for(let ch=0;ch<cycle.numberOfChannels;ch++){
    const a=cycle.getChannelData(ch),b=doubled.getChannelData(ch);
    b.set(a,0);b.set(a,frames);
  }

  const src=C.createBufferSource(),gain=C.createGain();
  src.buffer=doubled;src.loop=true;
  src.loopStart=offset/C.sampleRate;
  src.loopEnd=(offset+frames)/C.sampleRate;
  gain.gain.value=1;
  src.connect(gain);gain.connect(Au.drums);
  src.start(when,offset/C.sampleRate);
  Pl.jazzLoopSource=src;Pl.jazzLoopGain=gain;Pl.jazzLoopTempo=bpm;
  Pl.jazzLoopStartedAt=when;Pl.jazzLoopPhaseBeats=phase;
  return true;
}
"""
replace_once(marker, insert+marker, "funções de reprodução do Jazz Real")

replace_once(
    "function startPlayback(song,startBar){\n  auInit();Au.ctx.resume();",
    "function startPlayback(song,startBar){\n  auInit();Au.ctx.resume();\n  if(song.style==='jazzreal'&&!(Au.sampleBuffers&&Au.sampleBuffers.jazzLoop)){toast('Aguarde o carregamento da gravação Jazz Real.',3000);return false;}\n  stopJazzLoop(undefined,true);",
    "inicialização da reprodução"
)

replace_once(
    "function stopPlayback(){\n  if(!Pl.on)return;Pl.on=false;clearInterval(Pl.timer);",
    "function stopPlayback(){\n  if(!Pl.on)return;Pl.on=false;clearInterval(Pl.timer);stopJazzLoop(undefined,true);",
    "parada do loop"
)

replace_once(
    "function playBeat(){\n  const song=Pl.song,st=styleById(song.style),t=Pl.t,spb=60/Pl.bpm,tm=effTimbre(st);",
    "function playBeat(){\n  const song=Pl.song,st=styleById(song.style),t=Pl.t,spb=60/Pl.bpm,tm=effTimbre(st);\n  if(Pl.count<=0){if(st.id==='jazzreal'){if(!Pl.jazzLoopSource||Math.abs((Pl.jazzLoopTempo||0)-Pl.bpm)>.01)startJazzLoop(t,Pl.bpm);}else if(Pl.jazzLoopSource)stopJazzLoop(t,true);}",
    "sincronização após a contagem"
)

replace_once(
    "  if(Pl.ending){\n    const f=Pl.finalChord;",
    "  if(Pl.ending){\n    stopJazzLoop(t,true);\n    const f=Pl.finalChord;",
    "encerramento da levada WAV"
)

replace_once(
    "if(st.g==='Jazz'&&sw>.6&&tm.kit!=='none'",
    "if(st.g==='Jazz'&&st.id!=='jazzreal'&&sw>.6&&tm.kit!=='none'",
    "exclusividade da bateria WAV"
)

p.write_text(s, encoding="utf-8")
print("Jazz Real sincronizado instalado no código-fonte:", p)
