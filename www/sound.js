'use strict';
/* Quiz no Yaiba – Musik und Soundeffekte.
   Musik startet erst nach einer Interaktion (Autoplay-Regeln), Ton ist abschaltbar
   und wird unter 'quiz-no-yaiba-sound' gespeichert. */
(function(){
  const KEY='quiz-no-yaiba-sound';
  let enabled=true;
  try{enabled=localStorage.getItem(KEY)!=='off'}catch{}
  let unlocked=false,ctx=null;
  const tracks={dojo:new Audio('assets/audio/dojo-v2.mp3'),battle:new Audio('assets/audio/battle-v2.mp3')};
  const BASE={dojo:.5,battle:.35},DIMMED=.2;
  let wanted=null;
  for(const a of Object.values(tracks)){a.loop=true;a.preload='auto';a.volume=BASE.dojo}

  function store(){try{localStorage.setItem(KEY,enabled?'on':'off')}catch{}}
  /* Spielt nur, solange das Stück noch gewünscht ist – verhindert, dass zwei Stücke gleichzeitig laufen. */
  function play(a){try{const p=a.play();if(p&&p.then)p.then(()=>{if(tracks[wanted]!==a)a.pause()}).catch(()=>{})}catch{}}
  function stopAll(){wanted=null;for(const a of Object.values(tracks))a.pause()}

  function updateButton(){
    const b=document.getElementById('soundToggle');if(!b)return;
    const on=unlocked&&enabled;
    const label=!unlocked&&enabled?'Ton starten':on?'Ton an':'Ton aus';
    const title=on?'Musik und Töne ausschalten':'Musik und Töne einschalten';
    b.innerHTML='<span aria-hidden="true">♪</span><span class="sound-label">'+label+'</span>';
    b.setAttribute('aria-pressed',on?'true':'false');
    b.setAttribute('aria-label',title);
    b.setAttribute('title',title);
    b.classList.toggle('muted',!enabled);
  }

  function sync(page,answered){
    updateButton();
    if(!unlocked||!enabled){stopAll();return}
    const mode=page==='quiz'?'battle':'dojo';
    const cur=tracks[mode];wanted=mode;
    for(const [k,a] of Object.entries(tracks))if(k!==mode)a.pause();
    cur.volume=mode==='battle'&&answered?DIMMED:BASE[mode];
    if(cur.paused)play(cur);
  }

  function audioCtx(){
    if(ctx)return ctx;
    const AC=(typeof window!=='undefined')&&(window.AudioContext||window.webkitAudioContext);
    if(!AC)return null;
    try{ctx=new AC()}catch{ctx=null}
    return ctx;
  }
  function tone(freq,start,dur,vol,type){
    const c=audioCtx();if(!c)return;
    const t=c.currentTime+start,o=c.createOscillator(),g=c.createGain();
    o.type=type||'sine';o.frequency.setValueAtTime(freq,t);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(vol,t+.012);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(c.destination);o.start(t);o.stop(t+dur+.05);
  }
  function thunder(){
    const c=audioCtx();if(!c)return;
    const len=Math.floor(c.sampleRate*.5),buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,2.5)*(t<.04?1:.55)}
    const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    src.buffer=buf;f.type='lowpass';f.frequency.value=1800;g.gain.value=.22;
    src.connect(f).connect(g).connect(c.destination);src.start();
  }
  function effect(name,arg){
    if(!unlocked||!enabled)return;
    const c=audioCtx();if(!c)return;
    if(c.state==='suspended')c.resume().catch(()=>{});
    switch(name){
      case 'tick':tone(arg<=2?1320:1040,0,.09,.16,'triangle');break;
      case 'correct':tone(784,0,.16,.2);tone(1175,.1,.28,.2);break;
      case 'wrong':thunder();tone(330,0,.2,.16,'triangle');tone(247,.14,.32,.14,'triangle');break;
      case 'timeout':thunder();tone(440,0,.18,.17,'square');tone(330,.18,.18,.15,'square');tone(220,.36,.36,.13,'square');break;
      case 'click':tone(1500,0,.03,.05,'square');break;
      case 'finish':[523,659,784,1047].forEach((f,i)=>tone(f,i*.11,.4,.17));break;
    }
  }

  function unlock(){
    if(unlocked)return;
    unlocked=true;
    const c=audioCtx();if(c&&c.state==='suspended')c.resume().catch(()=>{});
  }
  function resume(page,answered){if(unlocked)sync(page,answered);else updateButton()}
  function toggle(page,answered){
    if(!unlocked){unlocked=true;enabled=true;audioCtx()}
    else enabled=!enabled;
    store();sync(page,answered);
  }

  window.QuizSound={sync,effect,unlock,resume,toggle};
})();
