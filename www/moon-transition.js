/* Quiz no Yaiba · Mondschleier v1.0 · no dependencies, no audio, no storage */
(function () {
  'use strict';
  const timing = Object.freeze({cover:585,hold:85,reveal:930,total:1600}); /* auf 1,6 s verlangsamt */
  const scriptURL = document.currentScript?.src || location.href;
  const iconURL = new URL('assets/icon.jpg',scriptURL).href;
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const petals = [
    [9,20,10,-22,.55],[24,12,7,48,.65],[70,16,11,15,.55],[86,27,8,-38,.8],
    [13,43,9,65,.58],[33,28,6,-29,.5],[64,29,7,30,.5],[91,54,10,12,.5],
    [5,71,7,20,.6],[27,73,11,-40,.65],[75,68,9,24,.7],[61,86,8,-12,.57],
    [38,91,7,39,.48],[88,86,6,-16,.6]
  ];
  let overlay = null, busy = false;
  function ensure() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'qny-moon-veil'; overlay.hidden = true;
    overlay.setAttribute('aria-hidden','true');
    const fog = document.createElement('span'); fog.className = 'qny-moon-fog';
    const crest = document.createElement('div'); crest.className = 'qny-moon-crest';
    const ring = document.createElement('span'); ring.className = 'qny-moon-ring';
    const orbit = document.createElement('span'); orbit.className = 'qny-moon-orbit';
    const crown = document.createElement('span'); crown.className = 'qny-moon-crown'; crown.textContent = '☽';
    const emblem = document.createElement('img'); emblem.className = 'qny-moon-emblem';
    emblem.src = iconURL; emblem.alt = ''; emblem.draggable = false;
    crest.append(ring,orbit,emblem,crown);
    const field = document.createElement('div'); field.className = 'qny-moon-petals';
    for (const [x,y,w,r,o] of petals) {
      const petal = document.createElement('i'); petal.className = 'qny-moon-petal';
      for (const [k,v] of Object.entries({x:x+'%',y:y+'%',w:w+'px',r:r+'deg',o:String(o)})) petal.style.setProperty('--'+k,v);
      field.append(petal);
    }
    overlay.append(fog,crest,field); document.body.append(overlay);
    return overlay;
  }
  const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
  async function fade(el,from,to,ms,easing) {
    // Composited opacity is the only full-screen animation. A fallback keeps routing functional.
    if (!el.animate) { el.style.opacity = String(to); await sleep(ms); return; }
    const a = el.animate([{opacity:from},{opacity:to}],{duration:ms,easing,fill:'forwards'});
    let watchdog;
    try {
      await Promise.race([a.finished.catch(()=>{}),new Promise(resolve=>{watchdog=setTimeout(resolve,ms+160)})]);
    } finally { clearTimeout(watchdog); el.style.opacity = String(to); a.cancel(); }
  }
  // Returns false if a second transition is already running. Callbacks run exactly once.
  async function run({swap,done=()=>{},root=document.getElementById('app')}={}) {
    if (typeof swap !== 'function') throw new TypeError('swap must be a function');
    if (busy) return false;
    busy = true;
    let el,previousInert=false,locked=false,didSwap=false;
    const commit = () => { if (!didSwap) { didSwap=true; swap(); } };
    try {
      if (reduced() || document.hidden) { commit(); return true; }
      el=ensure();
      if (root && 'inert' in root) {previousInert=root.inert;root.inert=true;locked=true;}
      document.documentElement.classList.add('qny-moon-running');
      el.style.opacity='0'; el.hidden=false;
      el.classList.remove('is-active'); void el.offsetWidth; el.classList.add('is-active');
      await fade(el,0,1,timing.cover,'cubic-bezier(.32,.08,.28,1)');
      commit();
      await sleep(timing.hold);
      await fade(el,1,0,timing.reveal,'cubic-bezier(.38,.09,.26,1)');
      return true;
    } catch (error) {
      if (!didSwap) { commit(); return true; }
      throw error;
    } finally {
      if (el) {el.hidden=true;el.classList.remove('is-active');el.style.opacity='0';}
      if (locked) root.inert=previousInert;
      document.documentElement.classList.remove('qny-moon-running');
      busy=false; done();
    }
  }
  window.QnyMoonTransition = Object.freeze({run,get busy(){return busy;},timing,preload:ensure});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure,{once:true});else ensure();
})();
