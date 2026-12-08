from pathlib import Path
import sys

p = Path(sys.argv[1])
s = p.read_text(encoding="utf-8")

def replace_once(old, new, label):
    global s
    if old not in s:
        raise SystemExit(f"Patch cancelado: marcador não encontrado ({label}).")
    s = s.replace(old, new, 1)

# Nova opção de bateria: o áudio WAV fica separado dos padrões MIDI/sintéticos.
replace_once(
    "\n];\nSTYLES.forEach(s=>{s.full=s.g+'-'+s.n;});",
    """
 {id:'jazzreal',g:'Jazz',n:'Jazz Real (WAV)',bpm:147,sw:.667,piano:'piano',bass:'acoustic',kit:'jazzwav',bk:'walk',
  d4:[],d3:[],c4:[[[0,.9],[1,.45],[2,.8],[3,.45]]],c3:[[[0,.9],[1,.45],[2,.8]]]},
];
STYLES.forEach(s=>{s.full=s.g+'-'+s.n;});""",
    "inserção do estilo Jazz Real"
)

replace_once(
    "pandeiroLoop:'Pandeiro_de_Choro_60.wav',triangleOpen:",
    "pandeiroLoop:'Pandeiro_de_Choro_60.wav',jazzLoop:'loop_jazz.wav',triangleOpen:",
    "carregamento do WAV"
)

# O loop usa o WSOLA já existente no aplicativo para alterar duração sem transpor a afinação.
# A calibração inicial assume 12 compassos de 4/4 na gravação; será validada na audição.
marker = "function startPlayback(song,startBar){"
insert = r"""
const JAZZ_LOOP_SOURCE_BPM=147.37; // 12 compassos x 4 tempos / duração medida do WAV
function stopJazzLoop(at){
  const src=Pl.jazzLoopSource,gain=Pl.jazzLoopGain;
  if(src){
    const now=Au.ctx.currentTime,when=Math.max(now,at||now);
    if(gain){try{gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now);gain.gain.linearRampToValueAtTime(0,when+.025);}catch(e){}}
    src.onended=()=>{try{src.disconnect();}catch(e){}if(gain)try{gain.disconnect();}catch(e){}};
    try{src.stop(when+.03);}catch(e){try{src.disconnect();}catch(_){}if(gain)try{gain.disconnect();}catch(_){}}
  }
  Pl.jazzLoopSource=null;Pl.jazzLoopGain=null;Pl.jazzLoopTempo=0;
}
function startJazzLoop(at,bpm){
  const original=Au.sampleBuffers&&Au.sampleBuffers.jazzLoop;
  if(!original){toast('A gravação Jazz Real não foi carregada.',3500);return false;}
  if(Pl.jazzLoopSource&&Math.abs((Pl.jazzLoopTempo||0)-bpm)<.01)return true;
  stopJazzLoop(at);
  const ratio=bpm/JAZZ_LOOP_SOURCE_BPM;
  const key=Math.round(bpm*10)/10;
  Au.jazzLoopCache=Au.jazzLoopCache||{};
  let stretched=Au.jazzLoopCache[key];
  if(!stretched){
    stretched=stretchBufferPreservePitch(original,ratio);
    Au.jazzLoopCache[key]=stretched;
    const keys=Object.keys(Au.jazzLoopCache);
    if(keys.length>5)delete Au.jazzLoopCache[keys[0]];
  }
  const C=Au.ctx,src=C.createBufferSource(),gain=C.createGain();
  src.buffer=stretched;src.loop=true;src.loopStart=0;src.loopEnd=stretched.duration;
  gain.gain.value=1;
  src.connect(gain);gain.connect(Au.drums);
  src.start(Math.max(C.currentTime,at||C.currentTime));
  Pl.jazzLoopSource=src;Pl.jazzLoopGain=gain;Pl.jazzLoopTempo=bpm;
  return true;
}
"""
replace_once(marker, insert+marker, "funções de reprodução do loop")

replace_once(
    "function startPlayback(song,startBar){\n  auInit();Au.ctx.resume();",
    "function startPlayback(song,startBar){\n  auInit();Au.ctx.resume();\n  if(song.style==='jazzreal'&&!(Au.sampleBuffers&&Au.sampleBuffers.jazzLoop)){toast('Aguarde o carregamento da gravação Jazz Real.',3000);return false;}\n  stopJazzLoop();",
    "inicialização da reprodução"
)

replace_once(
    "function stopPlayback(){\n  if(!Pl.on)return;Pl.on=false;clearInterval(Pl.timer);",
    "function stopPlayback(){\n  if(!Pl.on)return;Pl.on=false;clearInterval(Pl.timer);stopJazzLoop();",
    "parada do loop"
)

replace_once(
    "function playBeat(){\n  const song=Pl.song,st=styleById(song.style),t=Pl.t,spb=60/Pl.bpm,tm=effTimbre(st);",
    "function playBeat(){\n  const song=Pl.song,st=styleById(song.style),t=Pl.t,spb=60/Pl.bpm,tm=effTimbre(st);\n  if(st.id==='jazzreal'){if(!Pl.jazzLoopSource||Math.abs((Pl.jazzLoopTempo||0)-Pl.bpm)>.01)startJazzLoop(t,Pl.bpm);}\n  else if(Pl.jazzLoopSource)stopJazzLoop(t);",
    "sincronização do loop com o playback"
)

replace_once(
    "function setBpm(v){v=clamp(Math.round(v),30,300);P.song.bpm=v;if(Pl.on){Pl.bpm=v;Pl.lastShownBpm=-1;}",
    "function setBpm(v){v=clamp(Math.round(v),30,300);P.song.bpm=v;if(Pl.on){Pl.bpm=v;Pl.lastShownBpm=-1;}",
    "controle de andamento"
)

# O encerramento natural da música também precisa desligar o áudio em loop.
replace_once("if(Pl.ending){", "if(Pl.ending){"+chr(10)+"    stopJazzLoop(t);", "encerramento da levada")
# Não acrescenta ataques sintéticos aleatórios por cima da bateria WAV.
replace_once("if(st.g==='Jazz'&&sw>.6&&tm.kit!=='none'", "if(st.g==='Jazz'&&st.id!=='jazzreal'&&sw>.6&&tm.kit!=='none'", "exclusividade da bateria WAV")

# O estilo jazzreal tem d4/d3 vazios; bumbo/ride/caixa vêm exclusivamente do WAV.
p.write_text(s, encoding="utf-8")
print("Jazz Real instalado no código-fonte:", p)
