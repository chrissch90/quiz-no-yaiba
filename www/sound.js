'use strict';
// User-provided music tracks are gain-balanced; feedback effects are original.
window.QuizSound=(()=>{
 let enabled=true,master=.8;
 try{enabled=localStorage.getItem('quiz-no-yaiba-sound')!=='off';const stored=localStorage.getItem('quiz-no-yaiba-volume');if(stored!==null&&Number.isFinite(Number(stored)))master=Math.max(0,Math.min(1,Number(stored)))}catch{}
 let unlocked=false,blocked=false,ctx=null,nodes=null,mode='dojo',quiet=false,serial=0,raf=0,desired='',suspended=false;
 const tracks={dojo:new Audio('assets/audio/moonlit-wisteria.mp3'),battle:new Audio('assets/audio/trial-by-mind.mp3')};
 const levels={dojo:0,battle:0};
 Object.values(tracks).forEach(track=>{track.loop=true;track.preload='metadata';track.volume=0});
 function save(){try{localStorage.setItem('quiz-no-yaiba-sound',enabled?'on':'off');localStorage.setItem('quiz-no-yaiba-volume',String(master))}catch{}}
 function updateButton(){
  const b=document.getElementById('soundToggle');if(!b)return;
  const on=enabled&&unlocked&&!blocked;
  b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Musik und Töne ausschalten':'Musik und Töne einschalten');
  b.title=on?'Musik und Töne ausschalten':'Musik und Töne einschalten';b.classList.toggle('muted',!enabled);
  b.innerHTML='<span aria-hidden="true">'+(enabled?'♪':'♪̸')+'</span><span class="sound-label">'+(on?'Ton an':enabled?'Ton starten':'Ton aus')+'</span>';
 }
 function context(){
  if(!enabled)return null;
  try{
   const Constructor=window.AudioContext||window.webkitAudioContext;if(!Constructor)return null;
   if(!ctx)ctx=new Constructor();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   return ctx
  }catch{return null}
 }
 function musicNodes(){
  if(nodes)return;
  const audio=context();if(!audio)return;
  try{
   const gains={};
   for(const [key,track] of Object.entries(tracks)){const source=audio.createMediaElementSource(track),gain=audio.createGain();gain.gain.value=0;source.connect(gain);gain.connect(audio.destination);track.volume=1;gains[key]=gain}
   nodes=gains;
  }catch{}
 }
 function setLevels(){for(const [key,track] of Object.entries(tracks)){const v=Math.max(0,Math.min(1,levels[key]*master));if(nodes)nodes[key].gain.value=v;else track.volume=v}}
 function cancelFade(){if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=0}
 function fade(destination,level,duration,restart=false){
  const token=++serial;cancelFade();
  const target=destination&&enabled&&unlocked&&!suspended?destination:null;
  if(target){
   const track=tracks[target];
   if(restart){try{track.currentTime=0}catch{}}
   if(track.paused){
    const p=track.play();
    if(p?.then)p.then(()=>{if(token===serial){blocked=false;updateButton()}}).catch(()=>{if(token===serial){blocked=true;desired='';updateButton()}})
   }else blocked=false
  }
  const initial={...levels};
  const go=t=>{const s=t*t*(3-2*t);for(const key of Object.keys(tracks))levels[key]=initial[key]+((key===target?level:0)-initial[key])*s;setLevels()};
  const finish=()=>{go(1);for(const [key,track] of Object.entries(tracks))if(key!==target)track.pause();raf=0};
  if(typeof requestAnimationFrame!=='function'||duration<=0){finish();updateButton();return}
  const began=performance.now();
  function frame(now){if(token!==serial)return;const t=Math.min(1,(now-began)/duration);go(t);if(t<1)raf=requestAnimationFrame(frame);else finish()}
  raf=requestAnimationFrame(frame);updateButton()
 }
 function sync(page,answered=false){
  const prior=mode;mode=page==='quiz'?'battle':'dojo';quiet=page==='quiz'&&answered;
  if(!enabled||!unlocked||suspended){if(desired!=='off'){desired='off';fade(null,0,500)}updateButton();return}
  const target=quiet?.72:1,key=mode+':'+target;
  if(desired===key&&!tracks[mode].paused){updateButton();return}
  const changing=mode!==prior||!desired.startsWith(mode);
  desired=key;fade(mode,target,changing?1500:450,prior!==mode&&mode==='battle');updateButton()
 }
 function unlock(){
  if(!enabled)return;
  unlocked=true;blocked=false;musicNodes();context();
 }
 function toggle(page,answered){
  if(enabled&&unlocked&&!blocked){enabled=false;save();desired='';sync(page,answered)}
  else{enabled=true;save();unlock();desired='';sync(page,answered)}
 }
 function setVolume(value){master=Math.max(0,Math.min(1,Number(value)||0));setLevels();save()}
 function getVolume(){return master}
 function tone(audio,freq,start,dur,gain,type='sine',endFreq=freq){
  const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,start);
  if(endFreq!==freq)o.frequency.exponentialRampToValueAtTime(endFreq,start+dur);
  g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(Math.max(.00015,gain),start+.018);g.gain.exponentialRampToValueAtTime(.0001,start+dur);
  o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+dur+.025)
 }
 function thunder(audio,v){
  try{const len=Math.floor(audio.sampleRate*.5),buf=audio.createBuffer(1,len,audio.sampleRate),d=buf.getChannelData(0);
   for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,2.5)*(t<.04?1:.55)}
   const src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();src.buffer=buf;f.type='lowpass';f.frequency.value=1600;g.gain.value=.16*v;src.connect(f);f.connect(g);g.connect(audio.destination);src.start()}catch{}
 }
 function effect(kind,seconds=0){
  if(!enabled||!unlocked||document.hidden||master===0)return;
  const audio=context();if(!audio||audio.state==='closed')return;const t=audio.currentTime+.015,v=Math.max(.15,master);
  if(kind==='tick'){tone(audio,seconds<=2?400:320,t,.10,.018*v,'sine',seconds<=2?290:235)}
  else if(kind==='correct'){[523.25,659.25,783.99].forEach((f,i)=>tone(audio,f,t+i*.10,.43,.037*v,'sine'))}
  else if(kind==='wrong'){thunder(audio,v);tone(audio,329.63,t,.26,.028*v,'sine',293.66)}
  else if(kind==='timeout'){thunder(audio,v);tone(audio,180,t,.35,.035*v,'sine',100)}
  else if(kind==='click'){tone(audio,1400,t,.03,.012*v,'square')}
  else if(kind==='finish'){[392,523.25,659.25,783.99].forEach((f,i)=>tone(audio,f,t+i*.14,.55,.036*v,'sine'))}
 }
 function suspend(){suspended=true;desired='';++serial;cancelFade();Object.values(tracks).forEach(t=>t.pause());levels.dojo=levels.battle=0;setLevels()}
 function resume(page,answered){suspended=false;if(enabled&&unlocked)sync(page,answered)}
 return {sync,unlock,toggle,effect,resume,suspend,updateButton,setVolume,getVolume}
})();
