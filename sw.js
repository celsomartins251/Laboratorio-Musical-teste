/* Service worker do Laboratório Musical — cache offline.
   Ao publicar uma nova versão do index.html ou do banco, troque o número em VERSAO para os aparelhos atualizarem. */
const VERSAO='lm-v67';;
const ARQUIVOS=['./index.html','./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png','./midi-reader.js','./chord-diagrams.js','./jazz-midi/Jazz_Balada_Vassoura_64bpm.mid','./jazz-midi/Jazz_Rapido_Vassoura_180bpm.mid','./jazz-midi/Swing_132bpm.mid','./jazz-midi/Up_Swing_240bpm.mid','./jazz-midi/Latin_Jazz_112bpm.mid','./Aro_Caixa.wav','./Pandeiro_de_Choro_60.wav','./Surdo .wav','./Tamborim.wav','./Zabumba_Aguda.wav','./Zabumba_Grave.wav','./Zabumba_Vareta.wav','./Triângulo_Aberto1.wav','./Triângulo_Triangulo_aberto_2.wav','./Triângulo_fechado.wav','./Mambo.mid','./Salsa.mid','./ritmos-midi-convertidos/Salsa.T557.mid','./Samba1.mid','./Forro_piseiro-.mid','./rockblocks-beat.mid','./ritmos-midi-convertidos/1.mid','./ritmos-midi-convertidos/12 BOLERO-LENTO 1.mid','./ritmos-midi-convertidos/2.mid','./ritmos-midi-convertidos/25 PAGODE-SAMBA 3.mid','./ritmos-midi-convertidos/3.mid','./ritmos-midi-convertidos/5.mid','./ritmos-midi-convertidos/Forro_piseiro_audio.mid.gz.b64','./ritmos-midi-convertidos/85-Guarania.mid','./ritmos-midi-convertidos/90sAltGrungeRock.T548.mid','./ritmos-midi-convertidos/90sEuroReggae.T547.mid','./ritmos-midi-convertidos/90sGuitarPop.T547.mid','./ritmos-midi-convertidos/AFOXE.mid','./ritmos-midi-convertidos/ARROCVAL_G800.mid','./ritmos-midi-convertidos/Avioes BOM.mid','./ritmos-midi-convertidos/BAIAO_MX.mid','./ritmos-midi-convertidos/BEBOP.mid','./ritmos-midi-convertidos/BOSSA1 (1).mid','./ritmos-midi-convertidos/BRASA_FORRO.mid','./ritmos-midi-convertidos/Banda calypso original.mid','./ritmos-midi-convertidos/BigBandSwing.T555.mid','./ritmos-midi-convertidos/Bomba.T557.mid','./ritmos-midi-convertidos/ChartDancePop.T547.mid','./ritmos-midi-convertidos/CubanCha-Cha.T557.mid','./ritmos-midi-convertidos/EuroPopMambo.T557.mid','./ritmos-midi-convertidos/FUNKYFSN.mid','./ritmos-midi-convertidos/GRUPO ARROCHA.S837.mid','./ritmos-midi-convertidos/Guaguanco.T557.mid','./ritmos-midi-convertidos/Jazz Latin.mid','./ritmos-midi-convertidos/JazzSamba.T557.mid','./ritmos-midi-convertidos/LovelyShuffle.T552.mid','./ritmos-midi-convertidos/NATIRUTI.mid','./ritmos-midi-convertidos/PIZADINHA-ARROCHA.STY.mid','./ritmos-midi-convertidos/REGGUE20.mid','./ritmos-midi-convertidos/Salsa.T557.mid','./ritmos-midi-convertidos/Samba Duro Finno.mid','./ritmos-midi-convertidos/SambaRio.T557.mid',"./ritmos-midi-convertidos/Smokin'Soul.T552.mid",'./ritmos-midi-convertidos/SuperGroove.T552.mid','./ritmos-midi-convertidos/ThrowbackPop.T547.mid'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSAO).then(c=>c.addAll(ARQUIVOS)).then(()=>caches.open(VERSAO).then(c=>c.add('./banco-enxuto.sf2').catch(err=>console.warn('SoundFont não foi pré-baixado:',err)))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSAO).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin)return;
  if(r.mode==='navigate'){
    /* Atualiza a interface instalada pela rede; mantém fallback offline. */
    e.respondWith(fetch(r,{cache:'no-store'}).then(res=>{
      if(res&&res.ok){const cp=res.clone();caches.open(VERSAO).then(ch=>ch.put('./index.html',cp));return res;}
      return caches.match('./index.html').then(cached=>cached||res);
    }).catch(()=>caches.match('./index.html')));
    return;
  }
  /* banco-enxuto.sf2 entra no cache no primeiro download e depois vem do aparelho */
  e.respondWith(caches.match(r).then(c=>c||fetch(r).then(res=>{if(res&&res.status===200){const cp=res.clone();caches.open(VERSAO).then(ch=>ch.put(r,cp));}return res;})));
});
