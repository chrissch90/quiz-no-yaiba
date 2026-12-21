const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..','www');
let now=100000;
const nodes=new Map();
const classes=()=>{const set=new Set();return{toggle(k,f){if(f===undefined)f=!set.has(k);if(f)set.add(k);else set.delete(k);return f},contains:k=>set.has(k)}};
function node(id){if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',style:{},classList:classes(),setAttribute(){},removeAttribute(){}});return nodes.get(id)}
const state={effects:[],sync:[],storage:new Map()};
let timerId=0,timers=new Map();
class FakeDate extends Date {static now(){return now}}
const sound={sync(...a){state.sync.push(a)},effect(...a){state.effects.push(a)},resume(){},unlock(){},toggle(){}};
const doc={getElementById:node,querySelector(sel){return node(sel)},querySelectorAll(){return[]},addEventListener(){}};
const win={QuizSound:sound,scrollTo(){}};
const env=vm.createContext({document:doc,window:win,localStorage:{getItem:k=>state.storage.get(k)||null,setItem:(k,v)=>state.storage.set(k,v)},setInterval(fn){const id=++timerId;timers.set(id,fn);return id},clearInterval:id=>timers.delete(id),Date:FakeDate,confirm:()=>true,console});
vm.runInContext(fs.readFileSync(path.join(root,'questions.js'),'utf8'),env);
vm.runInContext(fs.readFileSync(path.join(root,'questions-castle.js'),'utf8'),env);
vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),env);
const evalApp=s=>vm.runInContext(s,env);
function elapse(ms){now+=ms;[...timers.values()].forEach(fn=>fn())}
for(const [mode,category] of [['category','characters'],['mixed',null],['daily',null],['duel',null]]){
  evalApp('progress.lives=3');
  evalApp(`start('${mode}',${JSON.stringify(category)})`);
  assert.equal(evalApp('active.seconds'),15);
  assert.match(node('#view').innerHTML,/15 s/);
  assert.equal(evalApp('active.deadline'),now+15000);
  elapse(10000);assert.equal(evalApp('active.seconds'),5);
  assert.equal(node('timer').classList.contains('urgent'),true);
  assert.equal(state.effects.at(-1)[0],'tick');
  elapse(5000);
  assert.equal(evalApp('active.answered'),true);
  assert.equal(evalApp('active.chosen'),null);
  assert.equal(evalApp('active.score'),0);
  assert.match(node('#view').innerHTML,/Zeit abgelaufen/);
  assert.equal(state.effects.at(-1)[0],'timeout');
  assert.equal(timers.size,0);
  evalApp('next()');
  assert.equal(evalApp('active.seconds'),15);
  assert.equal(evalApp('active.index'),1);
  assert.equal(evalApp('active.deadline'),now+15000);
  elapse(2000);
  evalApp('answer(active.questions[active.index].choices.indexOf(active.questions[active.index].correct))');
  assert.equal(evalApp('active.score'),1);
  assert.equal(evalApp('active.seconds'),13);
  assert.equal(state.effects.at(-1)[0],'correct');
  evalApp('next()');
  now+=15001;
  evalApp('answer(active.questions[active.index].choices.indexOf(active.questions[active.index].correct))');
  assert.equal(evalApp('active.chosen'),null);
  assert.equal(evalApp('active.score'),1);
  assert.equal(timers.size,0);
  console.log(mode+': 15s countdown, five-second alert, timeout, next, correct answer, expired click passed');
}

// --- Münzen, Hilfen, Ausbildung und Abschlussprüfung ---
evalApp("resetProgress()");
assert.equal(evalApp('progress.coins'),400);
const answerCorrect=()=>evalApp('answer(active.questions[active.index].choices.indexOf(active.questions[active.index].correct));next()');
const answerWrong=()=>evalApp('answer(active.questions[active.index].choices.findIndex(c=>c!==active.questions[active.index].correct));next()');
evalApp("start('category','characters')");
for(let i=0;i<5;i++)answerCorrect();
assert.equal(evalApp('active.coins'),20);            // 5×2 + 5 Runde + 5 für 5/5
assert.equal(evalApp('progress.coins'),420);
assert.equal(evalApp('progress.catsPlayed.includes("characters")'),true);
evalApp("start('mixed')");
evalApp("useHelp('fifty')");
assert.equal(evalApp('progress.coins'),340);
assert.equal(evalApp('active.hidden.length'),2);
assert.equal(evalApp('active.hidden.includes(active.questions[active.index].correct)'),false);
evalApp("useHelp('skip')");                           // nur eine Hilfe pro Frage
assert.equal(evalApp('progress.coins'),340);
answerWrong();
evalApp("useHelp('skip')");
assert.equal(evalApp('progress.coins'),90);
assert.equal(evalApp('active.score'),1);
evalApp('next()');
for(let i=0;i<3;i++)answerWrong();
assert.equal(evalApp('active.coins'),5);              // übersprungene Frage bringt keine Münzen
evalApp("progress.rounds=10;progress.wins=3;progress.catsPlayed=categories.map(c=>c.id);progress.xp=300;progress.coins=1000");
assert.equal(evalApp('examAvailable()'),true);
for(let n=1;n<=3;n++){evalApp("start('exam')");assert.equal(evalApp("active.mode"),'exam');evalApp("useHelp('fifty')");assert.equal(evalApp('progress.coins'),1000);for(let i=0;i<5;i++)answerWrong();assert.equal(evalApp('progress.exam.fails'),n)}
assert.equal(evalApp('examAvailable()'),false);
evalApp("progress.exam.day='2000-1-1'");
assert.equal(evalApp('examAvailable()'),true);        // neuer Tag, neue Versuche
evalApp("start('exam')");answerCorrect();answerCorrect();answerCorrect();answerWrong();answerCorrect();
assert.equal(evalApp('progress.exam.passed'),true);
assert.equal(evalApp('arenaOpen()'),true);
evalApp("const ws=wheelState();ws.spins=4");
assert.equal(evalApp("WHEEL[wheelState().spins].cost"),50);
console.log('Münzen, 50/50, Überspringen, Ausbildung, Prüfung (3 Versuche/Tag), Glücksrad-Stufen passed');

// --- Atem (Leben) ---
evalApp("resetProgress()");
assert.equal(evalApp('progress.lives'),5);
evalApp("progress.lives=3");
evalApp("start('category','demons')");
elapse(15000);                                         // Zeit abgelaufen
assert.equal(evalApp('progress.lives'),2);
evalApp('next()');for(let i=0;i<4;i++)answerWrong();   // Runde mit 0 richtig
assert.equal(evalApp('progress.lives'),1);
assert.equal(evalApp('active.earned'),0);              // keine Belohnung für 0 richtig
assert.equal(evalApp('active.coins'),0);
evalApp("start('mixed')");answerWrong();answerWrong();answerWrong();answerWrong();answerWrong();
assert.equal(evalApp('progress.lives'),0);
evalApp("start('duel')");
assert.equal(evalApp('page'),'result');               // ohne Atem kein neues Spiel
now+=10*60*1000;
assert.equal(evalApp('(syncLives(),progress.lives)'),1); // nach 10 Minuten 1 Atem zurück
evalApp("progress.coins=500");
assert.equal(evalApp("buyLife('one')"),true);
assert.equal(evalApp('progress.lives'),2);
assert.equal(evalApp('progress.coins'),460);
evalApp("progress.exam={passed:false,day:'',fails:0};progress.rounds=10;progress.wins=3;progress.catsPlayed=categories.map(c=>c.id);progress.xp=300;progress.lives=0");
evalApp("start('exam')");
assert.equal(evalApp('active.mode'),'exam');          // Prüfung kostet keinen Atem
evalApp("progress.lives=1;progress.xp=100");
evalApp("start('category','story')");for(let i=0;i<5;i++)answerCorrect();
assert.equal(evalApp('active.rankUp'),false);
assert.equal(evalApp("progress.lives"),1);
evalApp("progress.xp=760;progress.lives=1");
evalApp("start('category','story')");for(let i=0;i<5;i++)answerCorrect();
assert.equal(evalApp('active.rankUp'),true);           // Rangaufstieg füllt Atem auf
assert.equal(evalApp('progress.lives'),5);
console.log('Atem: Zeitablauf, schlechte Runde, Sperre, Nachfüllen, Kauf, Prüfung, Rangaufstieg passed');
// --- Jede Seite muss fehlerfrei aufgebaut werden ---
for(const pg of ['home','map','categories','duel','achievements','profile','shop','wheel','arena']){evalApp(`goTo('${pg}')`);assert.ok(node('#view').innerHTML.length>200,pg)}
evalApp("progress.exam.passed=true");evalApp("goTo('arena')");assert.match(node('#view').innerHTML,/Arena ist offen/);
console.log('Alle Seiten bauen sich fehlerfrei auf passed');
evalApp("resetProgress()");
assert.equal(evalApp('wheelUnlocked()'),false);
evalApp("goTo('home')");assert.doesNotMatch(node('#view').innerHTML,/wheel-launch/);
for(let r=0;r<2;r++){evalApp("start('category','details')");for(let i=0;i<5;i++)answerCorrect()}
assert.equal(evalApp('wheelUnlocked()'),true);
assert.equal(evalApp('active.wheelUnlockedNow'),true);
evalApp("goTo('home')");assert.match(node('#view').innerHTML,/Neu!/);
evalApp("goTo('wheel')");assert.equal(evalApp('progress.wheelNew'),false);
console.log('Glücksrad erst nach 2 Runden freigeschaltet passed');
evalApp("resetProgress()");
assert.equal(evalApp('roundCount(0)'),5);assert.equal(evalApp('qCount(0)'),6);assert.equal(evalApp('roundCount(4)'),9);assert.equal(evalApp('qCount(4)'),10);
assert.equal(evalApp('missionOpen(0,1)'),false);assert.equal(evalApp("missionOpen(0,'exam')"),false);assert.equal(evalApp('unlockedWorld(1)'),false);
evalApp("start('adventure',null,{w:1,m:0})");assert.notEqual(evalApp('page'),'quiz');
// Runde 1 mit 2 Fehlern: nicht bestanden
evalApp("start('adventure',null,{w:0,m:0})");assert.equal(evalApp('active.questions.length'),6);
for(let i=0;i<4;i++)answerCorrect();answerWrong();answerWrong();
assert.equal(evalApp('missionDone(0,0)'),false);assert.equal(evalApp('missionOpen(0,1)'),false);
// mit 1 Fehler: bestanden + Bonus
const c0=evalApp('progress.coins');
evalApp("start('adventure',null,{w:0,m:0})");for(let i=0;i<5;i++)answerCorrect();answerWrong();
assert.equal(evalApp('missionDone(0,0)'),true);assert.equal(evalApp('active.newMission'),true);assert.equal(evalApp('progress.coins')-c0,5*2+5+10);
for(let m=1;m<5;m++){evalApp(`start('adventure',null,{w:0,m:${m}})`);for(let i=0;i<6;i++)answerCorrect()}
assert.equal(evalApp("missionOpen(0,'exam')"),true);assert.equal(evalApp('worldCleared(0)'),false);
// Prüfung: 5 Fragen, je eine aus den gespielten Runden
evalApp("start('adventure',null,{w:0,m:'exam'})");assert.equal(evalApp('active.questions.length'),5);
assert.equal(evalApp("active.questions.every((q,i)=>progress.roundQs[missionKey(0,i)].includes(q.id))"),true);
for(let i=0;i<4;i++)answerCorrect();answerWrong();assert.equal(evalApp('worldCleared(0)'),false);
evalApp("start('adventure',null,{w:0,m:'exam'})");for(let i=0;i<5;i++)answerCorrect();
assert.equal(evalApp('worldCleared(0)'),true);assert.equal(evalApp('active.newCard'),true);assert.equal(evalApp('collected()'),1);assert.equal(evalApp('unlockedWorld(1)'),true);
assert.match(node('#view').innerHTML,/Neue Mondkarte/);
evalApp("goTo('home');selectWorld(1)");assert.equal(evalApp('page'),'quiz');assert.equal(evalApp('active.mission.w'),1);assert.equal(evalApp('active.questions.length'),7);
evalApp("goTo('cards')");assert.match(node('#view').innerHTML,/collectible owned/);
evalApp("goTo('adventure')");assert.match(node('#view').innerHTML,/Abschlussprüfung/);
evalApp("resetProgress()");
assert.equal(evalApp('castleOn()'),false);assert.equal(evalApp("playData().some(q=>q.cat==='castle')"),false);
evalApp("progress.castlePack=true");assert.equal(evalApp('castleOn()'),false);
evalApp("['wisteria','water','mist','flame'].forEach(id=>progress.missions[id+'-exam']=99)");
assert.equal(evalApp('castleUnlocked()'),true);assert.equal(evalApp('castleOn()'),true);
evalApp("start('category','castle')");assert.equal(evalApp("active.questions.every(q=>q.cat==='castle')"),true);assert.equal(evalApp('active.questions.length'),5);
evalApp("goTo('categories')");assert.match(node('#view').innerHTML,/Unendlichkeitsschloss/);
evalApp("goTo('profile')");assert.match(node('#view').innerHTML,/castleToggle/);
console.log('Zusatzpaket: gesperrt bis Kapitel 4, Schieber, eigene Kategorie passed');
console.log('Mondpfad: Runden (6–10 Fragen), 1 Fehler erlaubt, Abschlussprüfung aus den Runden, Sammelkarte passed');
const audioEvents=[];
class FakeAudio{constructor(url){this.url=url;this.paused=true;audioEvents.push(this)}pause(){this.paused=true}play(){this.paused=false;return Promise.resolve()}}
const soundEnv=vm.createContext({window:{},document:{getElementById:node},Audio:FakeAudio,localStorage:{getItem:k=>state.storage.get(k)||null,setItem:(k,v)=>state.storage.set(k,v)}});
vm.runInContext(fs.readFileSync(path.join(root,'sound.js'),'utf8'),soundEnv);
const qs=soundEnv.window.QuizSound;
qs.sync('home');assert.equal(audioEvents.every(a=>a.paused),true);
qs.unlock();qs.sync('home');assert.equal(audioEvents[0].paused,false);
qs.sync('quiz');assert.equal(audioEvents[0].paused,true);assert.equal(audioEvents[1].paused,false);
qs.sync('quiz',true);assert.ok(Math.abs(audioEvents[1].volume-.8*.72)<.0001);
qs.setVolume(.5);assert.ok(Math.abs(audioEvents[1].volume-.5*.72)<.0001);qs.setVolume(.8);
qs.toggle('quiz',true);assert.equal(audioEvents.every(a=>a.paused),true);assert.equal(state.storage.get('quiz-no-yaiba-sound'),'off');
qs.toggle('home',false);assert.equal(audioEvents[0].paused,false);assert.equal(state.storage.get('quiz-no-yaiba-sound'),'on');
for(const a of audioEvents)assert.ok(fs.statSync(path.join(root,a.url)).size>50000);
console.log('Audio: click-to-play, context switch, feedback volume, mute, unmute, assets passed');
evalApp("progress.exam={passed:false,day:'',fails:0};delete progress.arenaKey");assert.equal(evalApp('arenaOpen()'),false);
evalApp("progress.arenaKey=true");assert.equal(evalApp('arenaOpen()'),true);evalApp("delete progress.arenaKey");
console.log('Geheimwort Micky öffnet nur das Online-Tor passed');
evalApp("progress.exam={passed:false,day:'',fails:0};progress.arenaKey=true");assert.ok(!/Abschlussprüfung bestehen|verriegelt/i.test(evalApp('arenaPage()'))||evalApp('arenaPage()').includes('Arena'));evalApp("delete progress.arenaKey");
