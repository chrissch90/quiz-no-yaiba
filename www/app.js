'use strict';
const categories=[
 {id:'characters',name:'Charakterwissen',sub:'Die Reisegefährten',icon:'人',accent:'#78e6c6',border:'#3d8d85',glow:'#24756b66'},
 {id:'breath',name:'Atemtechniken',sub:'Die Kraft der Elemente',icon:'水',accent:'#93d4ff',border:'#4b81ae',glow:'#335fb466'},
 {id:'hashira',name:'Die Säulen',sub:'Die Elite des Korps',icon:'炎',accent:'#ffd195',border:'#a97941',glow:'#94612f66'},
 {id:'demons',name:'Die Dämonen',sub:'Geheimnisse der Nacht',icon:'月',accent:'#f2a0bf',border:'#9b526d',glow:'#9e405766'},
 {id:'story',name:'Die Geschichte',sub:'Abenteuer & Missionen',icon:'花',accent:'#d7b3ff',border:'#8063ad',glow:'#68469a66'},
 {id:'details',name:'Die Welt',sub:'Kleine Details & Wissen',icon:'鳥',accent:'#c9df8b',border:'#697e4f',glow:'#566a3266'}
];
const data=[...(window.QUESTIONS||[]),...(window.QUESTIONS_CASTLE||[])].map((v,id)=>({id,cat:v[0],q:v[1],correct:v[2],choices:v.slice(2,6),info:v[6]}));
/* Zusatzpaket Unendlichkeitsschloss: nach Kapitel 4 freischaltbar, im Profil per Schieber an/aus */
const CASTLE_CAT={id:'castle',name:'Unendlichkeitsschloss',sub:'Zusatzpaket · Film 1',icon:'城',accent:'#ff9db4',border:'#9b4f68',glow:'#a0405f66'};
function castleUnlocked(){return typeof worldCleared==='function'&&worldCleared(3)}
function castleOn(){return Boolean(progress&&progress.castlePack)&&castleUnlocked()}
function baseData(){return data.filter(q=>q.cat!=='castle')}
function playData(){return castleOn()?data:baseData()}
function playCategories(){return castleOn()?[...categories,CASTLE_CAT]:categories}
const view=document.querySelector('#view');
let progress;
try{progress=JSON.parse(localStorage.getItem('quiz-no-yaiba-v1'))}catch{}
if(!progress||typeof progress!=='object')progress={name:'Spieler',xp:0,rounds:0,correct:0,total:0,wins:0,perfect:0,history:[],daily:''};
progress={name:'Spieler',xp:0,rounds:0,correct:0,total:0,wins:0,perfect:0,history:[],daily:'',...progress};
if(progress.xpScale!==2){progress.xp=Math.round((progress.xp||0)/2);progress.xpScale=2}
if(!progress.missions||typeof progress.missions!=='object')progress.missions={};
let page='home',active=null,tick=null,autoNext=null,renderedPage=null,revealTimer=null;
const AUTO_NEXT_MS=1200;
const QUESTION_SECONDS=15;
const sound=window.QuizSound;
const ranks=[
 {min:0,name:'Mond-Anwärter',icon:'☽',place:'Dorf am Mondhang',scene:'village'},
 {min:300,name:'Glyzinien-Schüler',icon:'花',place:'Glyzinienhain',scene:'wisteria'},
 {min:800,name:'Laternen-Träger',icon:'灯',place:'Laternenpfad',scene:'lantern'},
 {min:1500,name:'Nebel-Wächter',icon:'霧',place:'Nebelwald',scene:'fog'},
 {min:2400,name:'Fluss-Läufer',icon:'水',place:'Silberfluss',scene:'river'},
 {min:3400,name:'Kranich-Krieger',icon:'鶴',place:'Kranichsee',scene:'lake'},
 {min:4500,name:'Sternen-Jäger',icon:'✦',place:'Sternenfeld',scene:'stars'},
 {min:5800,name:'Donner-Klinge',icon:'雷',place:'Donnerpass',scene:'mountain'},
 {min:7200,name:'Flammen-Hüter',icon:'炎',place:'Glutschlucht',scene:'fire'},
 {min:8700,name:'Mond-Meister',icon:'月',place:'Mondterrasse',scene:'moon'},
 {min:10300,name:'Säulen-Anwärter',icon:'柱',place:'Halle der Säulen',scene:'pillar'},
 {min:12000,name:'Quiz-Hashira',icon:'♛',place:'Gipfeltempel',scene:'temple'}
];
function rankIndex(){let i=0;ranks.forEach((x,k)=>{if(progress.xp>=x.min)i=k});return i}
function rankPct(i){const r=ranks[i],n=ranks[i+1];return n?Math.max(0,Math.min(1,(progress.xp-r.min)/(n.min-r.min))):1}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const save=()=>{try{localStorage.setItem('quiz-no-yaiba-v1',JSON.stringify(progress))}catch{} updateHeader()};
function updateHeader(){const av=document.querySelector('.topbar .avatar');if(av)av.innerHTML=avatarSVG(progress.avatar,{view:'33 16 54 54',w:44,h:44,label:'Mein Profil'});document.getElementById('headerName').textContent='Willkommen, '+progress.name+'!';document.getElementById('headerXp').textContent=progress.xp;const hc=document.getElementById('headerCoins');if(hc)hc.textContent=progress.coins??0;if(typeof updateLifePill==='function')updateLifePill()}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function cat(id){return id==='castle'?CASTLE_CAT:categories.find(c=>c.id===id)}
function today(){const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')}
/* ---------- Mondpfad (V3): 5 Welten mit je 2 Prüfungen ---------- */
const PASS_SCORE=3,MISSION_BONUS=10,EXAM_BONUS=25;
const worlds=[
 {id:'wisteria',name:'Glyzinienwald',symbol:'花',art:'wisteria',color:'#c8a9ff',text:'Unter violetten Blüten beginnt deine Reise.',card:'Segen der Glyzinien',rounds:['characters','details','story','breath',null]},
 {id:'water',name:'Tempel des Wassers',symbol:'水',art:'water',color:'#90e8e3',text:'Folge der Strömung und meistere die Elemente.',card:'Siegel der Strömung',rounds:['breath','story','characters','details','hashira',null]},
 {id:'mist',name:'Berg der Nebel',symbol:'霧',art:'mist',color:'#acd7f7',text:'Durchdringe den Nebel mit deinem Wissen.',card:'Wächter des Nebels',rounds:['hashira','characters','breath','demons','details','story',null]},
 {id:'flame',name:'Tal der Flammen',symbol:'炎',art:'flame',color:'#f9ba72',text:'Bewahre Ruhe, wenn die Nacht heller wird.',card:'Siegel der Flamme',rounds:['breath','demons','hashira','characters','story','details',null]},
 {id:'moon',name:'Festung des Mondes',symbol:'月',art:'moon',color:'#ead48e',text:'Dein Wissen führt dich bis zum Mondpalast.',card:'Krone des Mondes',rounds:['story','demons','hashira','breath','characters','details','demons','hashira',null]}
];
let openedWorld=0;
function roundCount(w){return worlds[w].rounds.length}
function qCount(w){return w+6}
function missionSize(w,m){return m==='exam'?roundCount(w):qCount(w)}
function missionNeed(w,m){return m==='exam'?roundCount(w):qCount(w)-1}
function missionKey(w,m){return worlds[w].id+(m==='exam'?'-exam':'-r'+m)}
function best(w,m){return Number((progress.missions||{})[missionKey(w,m)]||0)}
function missionDone(w,m){return best(w,m)>=missionNeed(w,m)}
function roundsDone(w){return worlds[w].rounds.filter((_,m)=>missionDone(w,m)).length}
function worldCleared(w){return missionDone(w,'exam')}
function unlockedWorld(w){return w===0||(worldCleared(w-1)&&unlockedWorld(w-1))}
function missionOpen(w,m){if(!unlockedWorld(w))return false;if(m==='exam')return roundsDone(w)===roundCount(w);return m===0||missionDone(w,m-1)}
function currentWorld(){const n=worlds.findIndex((_,i)=>!worldCleared(i));return n<0?worlds.length-1:n}
function currentMission(w){const m=worlds[w].rounds.findIndex((_,i)=>!missionDone(w,i));return m<0?'exam':m}
function missionTitle(w,m){if(m==='exam')return 'Abschlussprüfung';const c=worlds[w].rounds[m];return `Runde ${m+1} · ${c?cat(c).name:'Gemischt'}`}
function collected(){return worlds.filter((_,w)=>worldCleared(w)).length}
const TOTAL_STEPS=worlds.reduce((n,_,w)=>n+roundCount(w)+1,0);
function doneMissions(){return worlds.reduce((n,_,w)=>n+roundsDone(w)+(worldCleared(w)?1:0),0)}
function adventureQuestions(w,m){
  const key=missionKey(w,m);progress.roundQs=progress.roundQs||{};
  if(m==='exam')return worlds[w].rounds.map((c,i)=>{const ids=progress.roundQs[missionKey(w,i)]||[];const pool=ids.length?ids.map(id=>data[id]).filter(Boolean):baseData().filter(q=>!c||q.cat===c);return shuffle(pool)[0]}).filter(Boolean);
  const c=worlds[w].rounds[m],used=new Set(worlds[w].rounds.flatMap((_,i)=>i===m?[]:(progress.roundQs[missionKey(w,i)]||[])));
  const pool=baseData().filter(q=>!c||q.cat===c),fresh=shuffle(pool.filter(q=>!used.has(q.id))),rest=shuffle(pool.filter(q=>used.has(q.id)));
  return [...fresh,...rest].slice(0,qCount(w));
}
function reduceMotion(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}
const REVEAL_MS=1250;
const QART={wisteria:'path.jpg',water:'night.jpg',mist:'mist.jpg',flame:'flame.jpg',moon:'moon.jpg'};
const CAT_ART={characters:'wisteria',story:'wisteria',breath:'water',details:'water',hashira:'flame',demons:'moon'};
function rankCard(){const r=[...ranks].reverse().find(x=>progress.xp>=x.min)||ranks[0],next=ranks[ranks.indexOf(r)+1],pct=next?Math.max(0,Math.min(100,(progress.xp-r.min)/(next.min-r.min)*100)):100;return `<article class="card rank-card"><div class="rank-head"><span class="rank-medal">${r.icon}</span><div><h3>${r.name}</h3><small>Dein aktueller Rang</small></div></div><div class="progress" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="progress-label"><span>${progress.xp} XP</span><span>${next?(next.min-progress.xp)+' XP bis '+next.name:'Höchster Rang'}</span></div><button class="map-link" data-nav="map"><span aria-hidden="true">道</span> Weiter auf der Weltkarte</button><div class="mini-stats"><div><b>${progress.rounds}</b><small>Quizrunden</small></div><div><b>${progress.wins}</b><small>Duellsiege</small></div></div></article>`}
function categoryCard(c){return `<button class="category-card" style="--accent:${c.accent};--accent-border:${c.border};--glow:${c.glow}" data-category="${c.id}"><span class="category-symbol" aria-hidden="true">${c.icon}</span><b>${c.name}</b><small>${c.sub}</small></button>`}
function chapterMini(w,i){const open=unlockedWorld(i),done=worldCleared(i);return `<button class="chapter-tile art art-${w.art} ${!open?'chapter-locked':''}" data-world="${i}" ${!open?'aria-label="'+esc(w.name)+' – gesperrt"':''}><span class="tile-state">${done?'✓':open?'☽':'◆'}</span><span class="chapter-num">Kapitel ${i+1}</span><b>${w.name}</b><small>${done?'Gemeistert':open?'Entdecken':'Gesperrt'}</small></button>`}
function home(){const w=currentWorld(),m=currentMission(w),wr=worlds[w],finished=collected()===worlds.length;
return `<section class="hero adventure-hero">${heroWheel()}<div class="hero-emblem" aria-hidden="true"><img src="assets/icon.jpg" alt=""></div><div class="hero-copy"><div class="hero-kicker">${doneMissions()?'Deine Reise geht weiter':'Deine Reise beginnt'}</div><h1>Pfad des<span>Mondes</span></h1><p>${finished?'Du hast alle fünf Welten gemeistert. Kehre zu deinen Prüfungen zurück.':'Kapitel '+(w+1)+' · '+esc(wr.name)+' · '+esc(missionTitle(w,m))}</p><div class="hero-actions"><button class="primary" id="advGo">${doneMissions()?'Abenteuer fortsetzen':'Abenteuer beginnen'}</button><button class="hero-training" data-start="mixed">Freies Quiz</button></div><div class="hero-progress"><span>${doneMissions()} / ${TOTAL_STEPS} Etappen · ${collected()} / 5 Kapitel</span><div class="progress"><i style="width:${doneMissions()/TOTAL_STEPS*100}%"></i></div></div></div></section>
<section class="world-preview"><div class="section-heading"><h2>Deine Reise</h2><button data-nav="adventure">Mondpfad</button></div><div class="chapter-strip">${worlds.map(chapterMini).join('')}</div></section>
<section class="home-shortcuts"><button class="shortcut" data-nav="cards"><img src="assets/icon.jpg" alt=""><div><b>Deine Mondkarten</b><small>${collected()} von 5 gesammelt</small></div><span>›</span></button><button class="shortcut" data-nav="duel"><span class="shortcut-symbol">⚔</span><div><b>Quiz-Duell</b><small>Mond-Rivale</small></div><span>›</span></button><button class="shortcut" data-nav="map"><span class="shortcut-symbol">道</span><div><b>Weltkarte</b><small>Station ${rankIndex()+1} · ${ranks[rankIndex()].place}</small></div><span>›</span></button><button class="shortcut" data-nav="achievements"><span class="shortcut-symbol">✦</span><div><b>Erfolge</b><small>${badges.filter(x=>x[3]()).length} von ${badges.length}</small></div><span>›</span></button></section>
<div class="dashboard-grid"><section><div class="section-heading"><h2>Trainingsplatz</h2><button data-nav="categories">Alle Kategorien</button></div><div class="category-grid">${playCategories().map(categoryCard).join('')}</div></section>
<section class="stack"><div class="section-heading"><h2>Dein Fortschritt</h2></div><article class="card daily-card"><h3>☽ Tagesmission</h3><p>${progress.daily===today()?'Heute erledigt! Du kannst weiter üben.':'5 Fragen. Verdiene dir deinen täglichen Trainingsbonus.'}</p><button class="secondary" data-start="daily">${progress.daily===today()?'Erneut üben':'Mission starten'}</button></article>${homeExtras()}${rankCard()}</section></div>`}
function adventurePage(){const w=worlds[openedWorld],open=unlockedWorld(openedWorld),done=worldCleared(openedWorld);
return `<div class="page-heading adventure-title"><h1>Pfad des Mondes</h1><p>${collected()} von 5 Kapiteln gemeistert · ${collected()} von 5 Karten</p></div>
<div class="adventure-layout"><section class="moon-map" aria-label="Abenteuerkarte"><div class="map-caption"><span>Fünf Welten</span><span>☽</span></div><div class="map-trail" aria-hidden="true"></div>
${worlds.map((world,i)=>{const a=unlockedWorld(i),c=worldCleared(i),cls=(c?'cleared':a?'unlocked':'sealed')+(i===openedWorld?' selected':'');return `<button class="map-node node-${i} ${cls}" data-world="${i}" aria-pressed="${i===openedWorld}" aria-label="Kapitel ${i+1}: ${world.name}${a?'':' – gesperrt'}"><span class="map-seal" style="--chapter-color:${world.color}">${c?'✓':a?world.symbol:'◆'}</span><span class="map-label"><small>Kapitel ${i+1}</small><b>${world.name}</b></span></button>`}).join('')}</section>
<section class="chapter-detail"><div class="chapter-banner art art-${w.art}"><span class="chapter-tag">Kapitel ${openedWorld+1}</span><h2>${w.name}</h2><p>${w.text}</p></div>
${!open?`<div class="chapter-lock card"><b>Dieses Kapitel ist noch gesperrt.</b><p>Meistere zuerst ${worlds[openedWorld-1].name}.</p></div>`:''}
<p class="chapter-rules">${roundCount(openedWorld)} Runden mit je ${qCount(openedWorld)} Fragen – höchstens 1 Fehler pro Runde. Danach die Abschlussprüfung: aus jeder Runde eine Frage, alle müssen richtig sein.</p><div class="mission-list">${[...worlds[openedWorld].rounds.map((_,m)=>m),'exam'].map(m=>{const ok=missionOpen(openedWorld,m),complete=missionDone(openedWorld,m),score=best(openedWorld,m),n=missionSize(openedWorld,m),c=m==='exam'?null:w.rounds[m];return `<button class="mission-row ${complete?'mission-done':''} ${m==='exam'?'mission-exam':''}" data-mission="${openedWorld}:${m}" ${ok?'':'disabled'}><span class="mission-icon">${complete?'✓':ok?(m==='exam'?'試':c?cat(c).icon:'✦'):'◆'}</span><span><b>${missionTitle(openedWorld,m)}</b><small>${n} Fragen · ${missionNeed(openedWorld,m)} richtig zum Bestehen${score?' · Bestleistung '+score+'/'+n:''}</small></span><span class="mission-state">${complete?'Wiederholen':ok?'Kämpfen':'Gesperrt'}</span></button>`}).join('')}</div>
<div class="collection-note"><img src="assets/icon.jpg" alt=""><div><b>${w.card}</b><small>${done?'Karte in deiner Sammlung':'Bestehe die Abschlussprüfung dieses Kapitels.'}</small></div></div>
${done?'<button class="secondary full" data-nav="cards">Karte ansehen</button>':''}</section></div>`}
function cardPage(){return `<div class="page-heading"><h1>Deine Mondkarten</h1><p>${collected()} von 5 gesammelt. Meistere ein Kapitel des Mondpfads, um seine Karte freizuschalten. Tippe auf eine gesammelte Karte, um sie umzudrehen.</p></div><div class="collectible-grid">${worlds.map((w,i)=>{const own=worldCleared(i);return `<button class="collectible ${own?'owned':'not-owned'}" data-flip="${i}" ${own?'aria-pressed="false"':'disabled'}><span class="collectible-inner"><span class="collectible-face art art-${w.art}"><span class="card-corner">${own?'✧':'◆'}</span><span class="card-sigil">${w.symbol}</span><span class="collectible-name">${w.card}<small>${own?w.name:'Noch gesperrt'}</small></span></span><span class="collectible-back"><img src="assets/icon.jpg" alt=""><b>${w.card}</b><small>${w.text}</small><span class="card-owned-label">Kapitel ${i+1} gemeistert</span></span></span></button>`}).join('')}</div><button class="primary cards-continue" data-nav="adventure">Zum Mondpfad</button>`}
function castleCard(){const open=castleUnlocked(),on=castleOn();return `<article class="card castle-card ${open?'':'locked'}"><h3><span aria-hidden="true">城</span> Zusatzpaket: Unendlichkeitsschloss</h3>${open?`<label class="switch-row"><span><b>Fragen zum Film aktivieren</b><small>${window.QUESTIONS_CASTLE?.length||0} Fragen · enthält Spoiler zu „Infinity Castle – Teil 1“</small></span><input type="checkbox" role="switch" class="slide" id="castleToggle" ${on?'checked':''} aria-label="Zusatzpaket Unendlichkeitsschloss"></label>`:`<p class="empty">Wird freigeschaltet, sobald du Kapitel 4 „${worlds[3].name}“ im Mondpfad gemeistert hast.</p>`}</article>`}
function advGo(){const w=currentWorld();if(worldCleared(w)){goTo('adventure');return}const m=currentMission(w);if(missionOpen(w,m)){openedWorld=w;start('adventure',null,{w,m})}else goTo('adventure')}
function selectWorld(w){if(!Number.isInteger(w)||w<0||w>=worlds.length)return;if(!unlockedWorld(w)){toast(`Kapitel ${w+1} ist noch gesperrt – meistere zuerst ${worlds[w-1].name}.`);return}if(!worldCleared(w)){const m=currentMission(w);if(missionOpen(w,m)){openedWorld=w;start('adventure',null,{w,m});return}}const already=page==='adventure';openedWorld=w;if(!already){goTo('adventure');return}keepScrollRender();if(typeof matchMedia==='function'&&matchMedia('(max-width: 800px)').matches)document.querySelector('.chapter-detail')?.scrollIntoView({behavior:reduceMotion()?'instant':'smooth',block:'start'})}
function categoryPage(){return `<div class="page-heading"><span class="eyebrow">TRAININGSPLATZ</span><h1>Wähle deine Kategorie</h1><p>Jede Runde hat fünf Fragen. Du hast pro Frage 15 Sekunden Zeit.</p></div><div class="all-categories category-grid">${playCategories().map(categoryCard).join('')}</div><div style="margin-top:22px"><button class="primary" data-start="mixed">Alle Kategorien mischen</button></div>`}
function scoreBoard(){const live=active&&active.mode==='duel',me=live?active.score:(progress.wins||0),op=live?active.rival:(progress.duelLosses||0);return `<div class="scoreboard"><div class="player"><span class="player-icon av-icon">${avatarSVG(progress.avatar,{view:'33 16 54 54',w:43,h:43})}</span><div><small>${esc(progress.name)}${live?'':' · Siege'}</small><strong>${me}</strong></div></div><span class="vs">VS</span><div class="player enemy"><span class="player-icon">☾</span><div><small>Mond-Rivale${live?'':' · Siege'}</small><strong>${op}</strong></div></div></div>${live?'':`<p class="empty" style="text-align:center;margin:6px 0 12px">Eure Bilanz${progress.duelDraws?` · ${progress.duelDraws} Unentschieden`:''}</p>`}`}
function duelPage(){return `<div class="page-heading"><span class="eyebrow">DUELL-ARENA</span><h1>Das Mond-Duell</h1><p>Stelle dein Wissen unter Beweis – fünf Fragen, zwei Herausforderer.</p></div><div class="duel-intro"><div class="card duel-card"><span class="label-chip">COMPUTERGEGNER</span><h3>Dein Gegner wartet</h3><p>Du hast 15 Sekunden für jede Frage. Für jede richtige Antwort gibt es einen Punkt. Der Computer-Rivale beantwortet dieselben Fragen mit simulierten Ergebnissen.</p>${scoreBoard()}<button class="primary" data-start="duel">⚔ &nbsp; Duell beginnen</button></div><div class="card duel-card online-duel-card"><span class="label-chip">ONLINE</span><h3>Gegen Freunde spielen</h3><p>${arenaOpen()?'Fordere Freunde in der Online-Arena heraus – wie bei Quizduell, abwechselnd 6 Runden.':'Die Online-Arena öffnet sich nach Ausbildung und Abschlussprüfung.'}</p>${arenaOpen()&&window.Online?Online.teaser():''}<button class="secondary" data-nav="arena">${arenaOpen()?'闘 &nbsp; Zur Online-Arena':'封 &nbsp; Zum Tor'}</button></div></div>`}
const B=(icon,name,desc,val,goal)=>[icon,name,desc,()=>val()>=goal,()=>[Math.min(val(),goal),goal]];
const badges=[
 B('☽','Erster Schritt','10 Quizrunden spielen',()=>progress.rounds,10),
 B('✧','Wissensfunke','100 richtige Antworten',()=>progress.correct,100),
 B('花','Glyzinien-Kraft','Den Laternenpfad erreichen',()=>rankIndex()+1,3),
 B('☀','Pflichtbewusst','20 Tagesmissionen erfüllen',()=>progress.dailyCount||0,20),
 B('⚔','Mond-Sieger','10 Duelle gewinnen',()=>progress.wins,10),
 B('✦','Meisterleistung','10 Runden mit 5 von 5',()=>progress.perfect,10),
 B('雷','Blitzserie','15 richtige Antworten am Stück',()=>progress.bestStreak||0,15),
 B('店','Sammler','15 Teile im Mondladen kaufen',()=>(progress.owned||[]).length,15),
 B('鶴','Kranich-Reise','Den Kranichsee erreichen',()=>rankIndex()+1,6),
 B('剣','Duell-Meister','50 Duelle gewinnen',()=>progress.wins,50),
 B('◈','Ausdauer','150 Quizrunden spielen',()=>progress.rounds,150),
 B('♛','Quiz-Hashira','Den Gipfeltempel erreichen',()=>rankIndex()+1,12),
 B('水','Wanderer des Mondes','Ein Kapitel des Mondpfads meistern',()=>collected(),1),
 B('月','Mondlegende','Alle fünf Kapitel des Mondpfads meistern',()=>collected(),5)
];
function achievementPage(){return `<div class="page-heading"><span class="eyebrow">DEINE SAMMLUNG</span><h1>Erfolge</h1><p>${badges.filter(b=>b[3]()).length} von ${badges.length} Abzeichen freigeschaltet. Jedes Abzeichen ist ein echtes Ziel – manche brauchen Wochen.</p></div><div class="achievement-grid">${badges.map(b=>{const [cur,goal]=b[4](),done=b[3]();return `<article class="card achievement ${done?'':'locked'}"><div class="achievement-symbol">${b[0]}</div><b>${b[1]}</b><small>${b[2]}</small><div class="progress"><i style="width:${cur/goal*100}%"></i></div><small>${done?'✓ Freigeschaltet':cur+' / '+goal}</small></article>`}).join('')}</div>`}
function profilePage(){return `<div class="page-heading"><span class="eyebrow">DEIN PROFIL</span><h1>Mein Trainingsweg</h1><p>Deine Fortschritte und deine Figur werden auf diesem Gerät gespeichert.</p></div><div class="profile-grid"><div class="pstack">${charCard()}</div><div class="pstack"><article class="card"><div class="av-title"><h3>Figur gestalten</h3><button class="secondary small" id="avRandom">⟳ Zufällig</button></div>${avatarEditor()}</article><article class="card audio-settings"><h3>Musik &amp; Ton</h3><label for="musicVolume">Musiklautstärke <b id="volumeValue">${Math.round((sound.getVolume?.()??.8)*100)}%</b></label><input id="musicVolume" type="range" min="0" max="100" step="5" value="${Math.round((sound.getVolume?.()??.8)*100)}"><p class="empty">Menü: Moonlit Wisteria · Kampf: Trial by Mind</p></article><article class="card"><h3>Deine Sammlung</h3><p class="empty">${COIN} ${progress.coins} Mondmünzen · ${collected()} von 5 Mondkarten</p><button class="secondary full" data-nav="cards">Mondkarten ansehen</button><button class="secondary full" data-nav="achievements">Erfolge ansehen</button></article>${castleCard()}<article class="card"><h3>Dein Spielername</h3><form id="nameForm"><label for="name" class="form-label">Name</label><input id="name" class="name-input" value="${esc(progress.name)}" maxlength="24" required><button class="primary" type="submit">Speichern</button></form></article><article class="card"><h3>Letzte Missionen</h3>${progress.history.length?`<ul class="history-list">${progress.history.slice(0,8).map(h=>`<li><span>${esc(h.label)}</span><b>${h.score}/${h.of||5}</b></li>`).join('')}</ul>`:'<p class="empty">Du hast noch keine Quizrunde abgeschlossen.</p>'}<p class="empty">Trefferquote: ${progress.total?Math.round(progress.correct/progress.total*100):0}%</p><button class="danger" id="reset">Fortschritt zurücksetzen</button></article></div></div>`}
function render(){const T=window.QnyMoonTransition;if(T&&T.busy)return;
  if(T&&renderedPage&&renderedPage!==page&&!reduceMotion()&&typeof document.createElement==='function'){clearInterval(tick);T.run({root:document.getElementById('app'),swap:()=>renderNow(true),done:armQuiz}).catch(()=>{});return}
  renderNow(false)}
function armQuiz(){if(window.Online)Online.arm(page);if(page==='quiz'&&active&&!active.answered){if(active.revealing)runReveal();else startTimer()}}
function renderNow(veil){clearInterval(tick);document.querySelectorAll('[data-nav]').forEach(x=>{x.classList.toggle('active',x.dataset.nav===page);if(x.matches('nav button')){if(x.dataset.nav===page)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')}});document.querySelectorAll('.nav[data-nav="wheel"]').forEach(b=>{b.hidden=!wheelUnlocked()});const fn={...(window.Online?Online.pages:{}),home,adventure:adventurePage,cards:cardPage,map:mapPage,shop:shopPage,wheel:wheelPage,arena:arenaPage,categories:categoryPage,duel:duelPage,achievements:achievementPage,profile:profilePage,quiz:quizPage,result:resultPage};view.innerHTML=fn[page]();if(view.dataset)view.dataset.page=page;updateHeader();sound.sync(window.Online?Online.soundPage(page):page,Boolean(active?.answered||(window.Online&&Online.answered())));if(renderedPage!==page&&view.classList&&typeof view.classList.remove==='function'){view.classList.remove('scene-enter');void view.offsetWidth;if(!veil)view.classList.add('scene-enter')}renderedPage=page;try{document.body.classList.toggle('quiz-fit',page==='quiz');if(page==='quiz')fitQuiz()}catch{}if(window.Online)Online.after(page);if(!veil)armQuiz();window.scrollTo({top:0,behavior:'instant'});if(page==='map'&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>document.getElementById('mapFigure')?.scrollIntoView({block:'center',behavior:'instant'}))}
function askConfirm(msg,yes){return new Promise(resolve=>{if(document.querySelector('.confirm-overlay'))return resolve(false);const o=document.createElement('div');o.className='confirm-overlay';o.innerHTML=`<div class="card confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="confirmText"><p id="confirmText">${esc(msg)}</p><div class="result-actions"><button class="secondary" data-confirm="no">Abbrechen</button><button class="primary" data-confirm="yes">${esc(yes||'Ja')}</button></div></div>`;const done=ok=>{o.remove();document.removeEventListener('keydown',key,true);resolve(ok)};const key=e=>{if(e.key==='Escape'){e.preventDefault();done(false)}};o.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-confirm]');if(b)done(b.dataset.confirm==='yes');else if(e.target===o)done(false)});document.addEventListener('keydown',key,true);document.body.appendChild(o);o.querySelector('[data-confirm="no"]').focus()})}
function navigate(p){if(p==='wheel'){openWheel();return}if(page==='oquiz'){askConfirm('Runde wirklich verlassen? Nicht beantwortete Fragen zählen als falsch.','Verlassen').then(ok=>{if(ok){Online.abort();goTo(p)}});return}if(page==='quiz'){askConfirm('Möchtest du die aktuelle Runde wirklich verlassen?','Verlassen').then(ok=>{if(ok)goTo(p)});return}goTo(p)}
function goTo(p){if(p==='wheel'){openWheel();return}if(p==='adventure'&&page!=='adventure'&&page!=='result')openedWorld=currentWorld();clearInterval(tick);if(typeof clearTimeout==='function')clearTimeout(revealTimer);if(typeof clearTimeout==='function')clearTimeout(autoNext);active=null;page=p;render()}
const HELP={fifty:80,skip:250};
const NO_HELP_MODES=['exam','online'];
function pickExam(){return shuffle(categories).slice(0,5).map(c=>shuffle(data.filter(q=>q.cat===c.id))[0]).filter(Boolean)}
function start(mode,category,mission=null){
  clearInterval(tick);
  if(mode==='exam'&&!examAvailable())return;
  if(mode==='adventure'&&(!mission||!missionOpen(mission.w,mission.m)))return;
  if(mode==='adventure')category=mission.m==='exam'?null:worlds[mission.w].rounds[mission.m];
  if(LIFE_MODES.includes(mode)){syncLives();if(progress.lives<=0){noLivesDialog();return}}
  let available=category?data.filter(q=>q.cat===category):playData();
  let selected=shuffle(available).slice(0,5);
  if(mode==='daily'){const seed=today().split('-').reduce((a,b)=>a*31+Number(b),17),pick=[];for(let k=0;pick.length<5&&k<60;k++){const bd=baseData(),q=bd[(seed+k*37)%bd.length];if(!pick.includes(q))pick.push(q)}selected=pick}
  if(mode==='exam')selected=pickExam();
  if(mode==='adventure')selected=adventureQuestions(mission.w,mission.m);
  active={mode,category,questions:selected.map(q=>({...q,choices:shuffle(q.choices)})),index:0,score:0,rival:0,answered:false,chosen:null,seconds:QUESTION_SECONDS,deadline:null,earned:0,coins:0,finalized:false,results:[],rivalResults:[],rivalChoice:null,hidden:[],helpUsed:false,skipped:0,wasSkip:false,animDone:false,mission,revealing:true};
  page='quiz';render();
}
function dots(res,rival){return `<div class="q-dots" aria-hidden="true">${active.questions.map((_,i)=>i).map(i=>`<i class="${res[i]===true?'ok':res[i]===false?'bad':(!rival&&i===active.index)?'now':''}"></i>`).join('')}</div>`}
function helpBar(){
  if(active.mode==='exam'||active.mission?.m==='exam')return '<p class="help-note">In der Abschlussprüfung sind keine Hilfen erlaubt.</p>';
  if(NO_HELP_MODES.includes(active.mode))return '<div class="quiz-action-spacer"></div>';
  const used=active.helpUsed;
  const btn=(k,icon,label)=>`<button class="help" data-help="${k}" ${used||progress.coins<HELP[k]?'disabled':''}><span class="help-icon" aria-hidden="true">${icon}</span><span class="help-name">${label}</span><span class="help-price">${COIN} ${HELP[k]}</span></button>`;
  return `<div class="helps">${btn('fifty','½','50/50')}${btn('skip','⤼','Überspringen')}</div>`;
}
function quizPage(){const q=active.questions[active.index],answered=active.answered,valid=active.chosen===q.correct,c=cat(q.cat),duel=active.mode==='duel',exam=active.mode==='exam',mission=active.mission,wr=mission?worlds[mission.w]:null;
const roundName=duel?'Mond-Rivale':exam?'Abschlussprüfung':wr?missionTitle(mission.w,mission.m):active.mode==='daily'?'Tagesmission':active.category?cat(active.category).name:'Gemischtes Quiz';
const roundIcon=duel?'☾':exam?'試':wr?wr.symbol:active.mode==='daily'?'☽':active.category?cat(active.category).icon:'✦';
const fx=answered?(valid?'hit':'miss'):'';
const fb=answered?(active.wasSkip?'⤼ Übersprungen – zählt als richtig.':valid?'✓ Richtig!':active.chosen===null?(active.lostTimeout?'Zeit abgelaufen! −1 Atem':'Zeit abgelaufen!'):'Leider falsch!'):'';
const rev=active.revealing&&!answered;
return `<section class="quiz-shell qd adventure-quiz">${wr?`<div class="battle-context art art-${wr.art}"><div><small>${wr.name}</small><b>${missionTitle(mission.w,mission.m)}</b></div><span>${wr.symbol}</span></div>`:''}<div class="quiz-header"><button class="ghost" data-nav="${duel?'duel':exam?'arena':wr?'adventure':'home'}">✕ &nbsp; <span>Verlassen</span></button><span class="timer ${active.seconds<=5?'urgent':''} ${answered?'stopped':''}" id="timer" role="timer" aria-live="off"><span class="timer-clock" aria-hidden="true">◷</span> <b id="timerSeconds">${active.seconds} s</b></span></div>
<div class="vs-bar"><div class="vs-side"><span class="player-icon av-icon">${avatarSVG(progress.avatar,{view:'33 16 54 54',w:40,h:40})}</span><div class="vs-info"><b>${esc(progress.name)}</b>${dots(active.results)}</div></div><div class="vs-mid"><small>Frage ${active.index+1} / ${active.questions.length}</small><strong>${duel?active.score+' : '+active.rival:active.score+' ✓'}</strong></div><div class="vs-side right"><div class="vs-info"><b>${esc(roundName)}</b>${duel?dots(active.rivalResults,true):exam?'<small>4 von 5 zum Bestehen</small>':wr?`<small>${missionNeed(mission.w,mission.m)} von ${active.questions.length} zum Bestehen</small>`:'<small>5 Fragen · 15 s</small>'}</div><span class="player-icon">${roundIcon}</span></div></div>
<article id="quizPanel" class="quiz-panel ${rev?'revealing':''} ${answered?'answered':''}"><div class="question-perspective"><div class="question-rotator"><div class="question-face q-face ${fx}" style="--accent:${c.accent};--accent-border:${c.border};--glow:${c.glow};--qart:url(assets/${QART[wr?wr.art:CAT_ART[q.cat]]||'path.jpg'})"><div class="question-label">${c.icon} &nbsp;${c.name}</div><h1 class="question">${esc(q.q)}</h1>${answered?`<div class="q-feedback-in ${valid?'ok':'bad'}" aria-live="polite"><b>${fb}</b> ${esc(q.info)}</div>`:''}</div><div class="question-back"><img src="assets/icon.jpg" alt=""><span>Quiz no Yaiba</span></div></div></div>
<div class="countdown-wrap"><div class="countdown-label"><span>${rev?'Bereit machen':answered?'Runde läuft':'Verbleibende Zeit'}</span><span>✧ ${active.score} richtig</span></div><div class="countdown-track ${active.seconds<=5?'urgent':''} ${answered?'stopped':''}" id="countdownTrack" aria-hidden="true"><i id="countdownFill" style="width:${active.seconds/QUESTION_SECONDS*100}%"></i></div></div>
<div class="answers">${q.choices.map((choice,i)=>{const gone=!answered&&active.hidden.includes(choice);return `<button class="answer ${answered?(choice===q.correct?'correct':choice===active.chosen&&!active.wasSkip?'wrong':''):''} ${gone?'gone':''}" data-answer="${i}" ${answered||gone||rev?'disabled':''} ${gone?'aria-hidden="true"':''}><span>${esc(choice)}</span>${duel&&answered&&choice===active.rivalChoice?'<span class="rival-mark" title="Antwort des Mond-Rivalen">☾</span>':''}</button>`}).join('')}</div>
${answered?`<div class="quiz-actions"><span class="empty">${exam?'':valid&&!active.wasSkip?'+10 XP · +2 Münzen':valid?'+10 XP':''}</span><button class="primary auto-next" id="next">${active.index===active.questions.length-1?'Ergebnis anzeigen':'Nächste Frage'}</button></div>`:helpBar()}</article></section>`}
function startTimer(){
  clearInterval(tick);
  const timer=document.getElementById('timer'),secondsText=document.getElementById('timerSeconds');
  const track=document.getElementById('countdownTrack'),fill=document.getElementById('countdownFill');
  active.deadline=active.deadline||Date.now()+QUESTION_SECONDS*1000;
  let previous=active.seconds;
  function refresh(){
    if(page!=='quiz'||!active||active.answered){clearInterval(tick);return}
    const remaining=Math.max(0,active.deadline-Date.now());
    active.seconds=Math.ceil(remaining/1000);
    if(active.seconds!==previous){
      secondsText.textContent=active.seconds+' s';
      if(active.seconds>0&&active.seconds<=5)sound.effect('tick',active.seconds);
      previous=active.seconds;
    }
    fill.style.width=(remaining/(QUESTION_SECONDS*1000)*100)+'%';
    timer.classList.toggle('urgent',active.seconds<=5);
    track.classList.toggle('urgent',active.seconds<=5);
    if(remaining<=0){clearInterval(tick);answer(null)}
  }
  tick=setInterval(refresh,80);
  refresh();
}
/* Fragekarte so hoch wie möglich, aber alles bleibt ohne Scrollen sichtbar */
function fitQuiz(st){st=st||active;if(typeof innerWidth!=='number'||innerWidth>800)return;const sh=document.querySelector('.adventure-quiz');if(!sh||!sh.style)return;
  if(st.fit){sh.style.setProperty('--qmin',st.fit.q+'px');sh.style.setProperty('--ah',st.fit.a+'px');return}
  sh.style.setProperty('--qmin','132px');sh.style.setProperty('--ah','50px');
  const nav=document.querySelector('.mobile-nav'),navTop=nav&&getComputedStyle(nav).display!=='none'?nav.getBoundingClientRect().top:innerHeight;
  const last=sh.querySelector('#quizPanel')?.lastElementChild;if(!last)return;
  const spare=Math.max(0,navTop-10-last.getBoundingClientRect().bottom),cardExtra=Math.min(90,spare*.3),q=Math.round(132+cardExtra),a=Math.round(Math.min(130,50+(spare-cardExtra)/2));
  sh.style.setProperty('--qmin',q+'px');sh.style.setProperty('--ah',a+'px');
  const rest=navTop-10-last.getBoundingClientRect().bottom,a2=Math.round(Math.min(140,Math.max(50,a+rest/2)));st.fit={q,a:a2};sh.style.setProperty('--ah',a2+'px')}
function unreveal(){active.revealing=false;try{document.querySelectorAll('[data-answer]').forEach(b=>{if(!(b.classList&&b.classList.contains&&b.classList.contains('gone')))b.disabled=false});const p=document.getElementById('quizPanel');if(p&&p.classList&&p.classList.remove)p.classList.remove('revealing');const l=document.querySelector('.countdown-label span');if(l)l.textContent='Verbleibende Zeit'}catch{}startTimer()}
function runReveal(){if(typeof setTimeout!=='function'||reduceMotion()){unreveal();return}
  clearTimeout(revealTimer);const run=active,idx=active.index;revealTimer=setTimeout(()=>{if(page!=='quiz'||active!==run||active.index!==idx||active.answered)return;unreveal()},REVEAL_MS)}
function rivalMove(q){if(active.mode!=='duel')return;const rOk=Math.random()<.58;if(rOk)active.rival++;active.rivalResults[active.index]=rOk;const wrong=q.choices.filter(x=>x!==q.correct);active.rivalChoice=rOk?q.correct:wrong[Math.floor(Math.random()*wrong.length)]}
function answer(i){
  if(page!=='quiz'||!active||active.answered||active.revealing)return;
  clearInterval(tick);
  if(active.deadline){
    active.seconds=Math.max(0,Math.ceil((active.deadline-Date.now())/1000));
    if(active.seconds===0)i=null;
  }
  const q=active.questions[active.index];
  active.chosen=i===null?null:q.choices[i];
  if(active.chosen!==null&&active.hidden.includes(active.chosen))active.chosen=null;
  active.answered=true;
  const ok=active.chosen===q.correct;
  if(ok)active.score++;
  active.results[active.index]=ok;
  progress.streak=ok?(progress.streak||0)+1:0;progress.bestStreak=Math.max(progress.bestStreak||0,progress.streak);
  if(!ok)zap();
  active.lostTimeout=false;
  if(active.chosen===null&&LIFE_MODES.includes(active.mode)){active.lostTimeout=loseLife();if(active.lostTimeout){active.livesLost=(active.livesLost||0)+1;save()}}
  rivalMove(q);
  sound.effect(active.chosen===null?'timeout':ok?'correct':'wrong');
  render();
  scheduleNext();
}
function useHelp(type){
  if(page!=='quiz'||!active||active.answered||active.revealing||active.helpUsed||NO_HELP_MODES.includes(active.mode)||active.mission?.m==='exam')return;
  const price=HELP[type];if(!price||progress.coins<price)return;
  const q=active.questions[active.index];
  progress.coins-=price;active.helpUsed=true;save();
  if(type==='fifty'){active.hidden=shuffle(q.choices.filter(c=>c!==q.correct)).slice(0,2);sound.effect('tick',4);render();return}
  clearInterval(tick);
  active.wasSkip=true;active.skipped++;active.chosen=q.correct;active.answered=true;active.score++;active.results[active.index]=true;
  rivalMove(q);sound.effect('correct');render();scheduleNext();
}
function scheduleNext(){
  if(typeof setTimeout!=='function')return;
  clearTimeout(autoNext);
  const run=active,idx=active.index;
  autoNext=setTimeout(()=>{if(page==='quiz'&&active===run&&active.answered&&active.index===idx)next()},AUTO_NEXT_MS);
}
function next(){if(typeof clearTimeout==='function')clearTimeout(autoNext);if(!active?.answered)return;if(active.index>=active.questions.length-1){finish();return}active.index++;active.answered=false;active.chosen=null;active.seconds=QUESTION_SECONDS;active.deadline=null;active.hidden=[];active.helpUsed=false;active.wasSkip=false;active.animDone=false;active.revealing=true;active.fit=null;render()}
function finish(){
  if(active.finalized)return;active.finalized=true;
  if(active.mode==='exam'){finishExam();return}
  const s=active.score,duelWin=active.mode==='duel'&&s>active.rival,rankBefore=rankIndex(),rw=[],real=s-active.skipped;
  if(s>0)rw.push({label:`${s} richtig`,xp:s*10,coins:real*2});
  if(s>0)rw.push({label:'Runde abgeschlossen',xp:5,coins:5});
  const n=active.questions.length;
  if(s===n)rw.push({label:`Alle ${n} richtig`,xp:0,coins:5});
  if(duelWin)rw.push({label:'Duell gewonnen',xp:0,coins:10});
  if(active.mode==='adventure'&&active.mission){const {w,m}=active.mission,hadWorld=worldCleared(w),hadMission=missionDone(w,m);progress.missions[missionKey(w,m)]=Math.max(best(w,m),s);if(m!=='exam'){progress.roundQs=progress.roundQs||{};progress.roundQs[missionKey(w,m)]=active.questions.map(q=>q.id)}active.newMission=!hadMission&&missionDone(w,m);active.newCard=!hadWorld&&worldCleared(w);if(active.newMission)rw.push({label:m==='exam'?'Abschlussprüfung bestanden':'Runde erstmals bestanden',xp:0,coins:m==='exam'?EXAM_BONUS:MISSION_BONUS})}
  if(active.mode==='daily'&&progress.daily!==today()&&s>0){rw.push({label:'Tagesmission erfüllt',xp:15,coins:15});progress.daily=today();progress.dailyCount=(progress.dailyCount||0)+1}
  active.rewards=rw;active.earned=rw.reduce((a,r)=>a+r.xp,0);active.coins=rw.reduce((a,r)=>a+r.coins,0);
  progress.coins+=active.coins;progress.xp+=active.earned;progress.rounds++;progress.correct+=s;progress.total+=n;
  if(s===n)progress.perfect++;if(duelWin)progress.wins++;if(active.mode==='duel'&&s<active.rival)progress.duelLosses=(progress.duelLosses||0)+1;if(active.mode==='duel'&&s===active.rival)progress.duelDraws=(progress.duelDraws||0)+1;
  if(active.mission&&active.mission.w===3&&active.newCard)setTimeout(()=>toast('城 Zusatzpaket Unendlichkeitsschloss freigeschaltet! Aktiviere es im Profil.'),3400);
  active.wheelUnlockedNow=progress.rounds===WHEEL_UNLOCK_ROUNDS;if(active.wheelUnlockedNow)progress.wheelNew=true;
  active.roundLifeLost=false;if(s<3&&LIFE_MODES.includes(active.mode)){active.roundLifeLost=loseLife();if(active.roundLifeLost)active.livesLost=(active.livesLost||0)+1}
  active.rankUp=rankIndex()>rankBefore;if(active.rankUp)gainLives(LIFE_MAX);
  if(active.mode==='category'&&active.category&&!progress.catsPlayed.includes(active.category))progress.catsPlayed.push(active.category);
  progress.history.unshift({label:active.mission?'K'+(active.mission.w+1)+' · '+missionTitle(active.mission.w,active.mission.m):active.mode==='duel'?'Quiz-Duell':active.mode==='daily'?'Tagesmission':active.category?cat(active.category).name:'Gemischtes Quiz',score:s,of:n});progress.history=progress.history.slice(0,10);
  save();page='result';sound.effect('finish');render();
  if((active.mission&&active.newMission)||duelWin||(s===n&&!active.mission)||active.newCard){if(typeof setTimeout==='function')setTimeout(()=>confetti(active.newCard?80:55),window.QnyMoonTransition?1500:300)}
  if(active.rankUp&&typeof setTimeout==='function')setTimeout(()=>toast(`✦ Rangaufstieg: ${ranks[rankIndex()].name}! Atem voll aufgefüllt.`),600);
  if(active.wheelUnlockedNow&&typeof setTimeout==='function')setTimeout(()=>toast('☸ Mondrad freigeschaltet! Du findest es oben in der Hauptkachel.'),active.rankUp?3200:600);
}
function examState(){if(!progress.exam||typeof progress.exam!=='object')progress.exam={passed:false,day:'',fails:0};const e=progress.exam;if(e.day!==today()){e.day=today();e.fails=0}return e}
function trainingReqs(){return [
  {go:'start:mixed',label:'10 Quizrunden spielen',cur:Math.min(progress.rounds,10),goal:10},
  {go:'cat',label:'Jede der 6 Kategorien einmal spielen',cur:Math.min(progress.catsPlayed.length,6),goal:6,hint:categories.map(c=>`<span class="cat-tick ${progress.catsPlayed.includes(c.id)?'on':''}" style="--accent:${c.accent}" title="${c.name}">${c.icon}</span>`).join('')},
  {go:'start:duel',label:'3 Duelle gegen den Mond-Rivalen gewinnen',cur:Math.min(progress.wins,3),goal:3},
  {go:'nav:map',label:'Station 2 erreichen: Glyzinienhain',cur:rankIndex()>=1?1:0,goal:1,sub:rankIndex()>=1?'':`Noch ${Math.max(0,ranks[1].min-progress.xp)} XP`}
]}
function reqsDone(){return trainingReqs().every(r=>r.cur>=r.goal)}
function examAvailable(){const e=examState();return !e.passed&&reqsDone()&&e.fails<3}
function arenaOpen(){return Boolean((progress.exam&&progress.exam.passed)||progress.arenaKey)}
function finishExam(){const e=examState(),ok=active.score>=4;active.examPassed=ok;if(ok)e.passed=true;else e.fails++;save();page='result';sound.effect(ok?'finish':'wrong');render();if(ok&&typeof setTimeout==='function')setTimeout(unlockScene,500)}
function resultPage(){
  if(active.mode==='exam'){const e=examState(),ok=active.examPassed,left=3-e.fails;
    return `<section class="card result"><div class="result-icon">${ok?'門':'試'}</div><h1>${ok?'Prüfung bestanden!':'Noch nicht bestanden'}</h1><p>${ok?'Das Tor zur Online-Arena öffnet sich.':left>0?`Du brauchst 4 von 5 richtigen Antworten. Du hast heute noch ${left} ${left===1?'Versuch':'Versuche'}.`:'Für heute sind alle 3 Versuche verbraucht. Morgen kannst du es wieder versuchen.'}</p><div class="result-score"><div><b>${active.score}/5</b><small>Richtig</small></div></div><div class="result-actions">${!ok&&left>0?'<button class="primary" id="replay">Nochmal versuchen</button>':''}<button class="${ok||left<=0?'primary':'secondary'}" data-nav="arena">Zur Arena</button></div></section>`}
  const sc=active.score;
  const nq=active.questions.length,passed=active.mission?missionDone(active.mission.w,active.mission.m)&&sc>=missionNeed(active.mission.w,active.mission.m):false;
  const title=active.mission?(passed?(active.mission.m==='exam'?'Kapitel gemeistert!':'Runde bestanden!'):'Gut gekämpft!'):active.mode==='duel'?(sc>active.rival?'Duell gewonnen!':sc===active.rival?'Unentschieden!':'Gut gekämpft!'):sc===nq?'Meisterleistung!':sc>=3?'Stark gemacht!':sc===2?'Weiter üben!':'Nicht aufgeben!';
  const icon=sc===5?'♛':sc>=3?'✦':'☽';
  const lines=(active.rewards||[]).map(r=>`<li><span>${r.label}</span><b>${r.xp?'+'+r.xp+' XP':''}${r.xp&&r.coins?' · ':''}${r.coins?'+'+r.coins+' 月':''}</b></li>`).join('');
  const lost=active.livesLost||0;
  const lifeNote=lost?`<p class="life-note">${livesHtml()}<span>−${lost} Atem${active.roundLifeLost?' (weniger als 3 richtig)':''}</span></p>`:'';
  const wr=active.mission?worlds[active.mission.w]:null,cardRw=active.newCard?`<div class="card-reward art art-${wr.art}"><span>✦ Neue Mondkarte</span><b>${wr.card}</b><small>${active.mission.w<4?'Das nächste Kapitel ist freigeschaltet.':'Alle Kapitel gemeistert!'}</small><button class="secondary" data-nav="cards">Karte ansehen</button></div>`:active.mission&&!passed?`<p class="unlock-note">Zum Bestehen brauchst du ${missionNeed(active.mission.w,active.mission.m)} von ${nq} richtigen Antworten.</p>`:active.mission&&active.newMission&&active.mission.m!=='exam'?`<p class="unlock-note">${missionOpen(active.mission.w,'exam')?'Die Abschlussprüfung ist jetzt offen!':'Die nächste Runde ist jetzt offen.'}</p>`:'';
  return `<section class="card result victory-result"><div class="victory-emblem"><img src="assets/icon.jpg" alt=""></div><h1>${title}</h1><p>${active.mode==='duel'?'Du '+sc+' : '+active.rival+' Mond-Rivale. ':''}${sc===0?'Diesmal gab es keine Belohnung – beim nächsten Mal klappt es!':'Jede Runde bringt dich deinem nächsten Rang näher.'}</p><div class="result-score"><div><b>${sc}/${nq}</b><small>Richtig</small></div><div><b>+${active.earned}</b><small>XP erhalten</small></div><div class="coin-score"><b>+${active.coins||0}</b><small>Mondmünzen</small></div></div>${lines?`<ul class="reward-list">${lines}</ul>`:''}${cardRw}${lifeNote}${active.wheelUnlockedNow?'<p class="unlock-note">☸ Neu freigeschaltet: das Mondrad!</p>':''}<div class="result-actions"><button class="primary result-next" ${active.mission&&!active.newCard&&!(active.mission.m==='exam'&&worldCleared(active.mission.w))?'id="advGo"':`data-nav="${active.mode==='duel'?'duel':active.mission?'adventure':'home'}"`}>Weiter &nbsp;›</button></div></section>`
}
function gateSVG(open,cls=''){
  return `<svg class="gate-svg ${open?'open':'closed'} ${cls}" viewBox="0 0 200 170" role="img" aria-label="${open?'Geöffnetes Tor zur Online-Arena':'Versiegeltes Tor zur Online-Arena'}">
<defs><radialGradient id="gateGlow" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#bff6ff"/><stop offset=".45" stop-color="#5de6c7" stop-opacity=".55"/><stop offset="1" stop-color="#5de6c7" stop-opacity="0"/></radialGradient>
<linearGradient id="gateWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a1f2c"/><stop offset=".5" stop-color="#9b3a4c"/><stop offset="1" stop-color="#4a1824"/></linearGradient>
<linearGradient id="doorL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a3156"/><stop offset="1" stop-color="#3d4a86"/></linearGradient></defs>
<ellipse cx="100" cy="160" rx="90" ry="8" fill="#000" fill-opacity=".4"/>
<rect x="44" y="46" width="112" height="112" fill="url(#gateGlow)" class="gate-light"/>
<g class="door door-l"><rect x="46" y="48" width="54" height="110" fill="url(#doorL)" stroke="#e8c67d" stroke-width="1.5"/><path d="M52 60h42M52 80h42M52 100h42M52 120h42M52 140h42" stroke="#e8c67d" stroke-opacity=".35"/><circle cx="93" cy="104" r="3" fill="#e8c67d"/></g>
<g class="door door-r"><rect x="100" y="48" width="54" height="110" fill="url(#doorL)" stroke="#e8c67d" stroke-width="1.5"/><path d="M106 60h42M106 80h42M106 100h42M106 120h42M106 140h42" stroke="#e8c67d" stroke-opacity=".35"/><circle cx="107" cy="104" r="3" fill="#e8c67d"/></g>
<g class="seal"><circle cx="100" cy="100" r="17" fill="#b8434f" stroke="#ffe3a2" stroke-width="2"/><text x="100" y="107" text-anchor="middle" font-size="19" font-family="Georgia,serif" fill="#ffe3a2">封</text></g>
<rect x="30" y="40" width="12" height="122" fill="url(#gateWood)"/><rect x="158" y="40" width="12" height="122" fill="url(#gateWood)"/>
<rect x="34" y="30" width="132" height="10" fill="url(#gateWood)"/>
<path d="M14 18 Q100 4 186 18 L182 28 Q100 16 18 28Z" fill="#7a2f3f" stroke="#e8c67d" stroke-width="1.2"/>
<rect x="90" y="24" width="20" height="16" fill="#1a2539" stroke="#e8c67d"/><text x="100" y="36" text-anchor="middle" font-size="10" font-family="Georgia,serif" fill="#ffe3a2">闘</text></svg>`;
}
function arenaPage(){
  const e=examState(),open=arenaOpen(),reqs=trainingReqs(),done=reqsDone();
  if(open&&window.Online)return Online.arena();
  if(open)return `<div class="page-heading"><span class="eyebrow">ONLINE-ARENA</span><h1>Die Arena ist offen!</h1><p>Du hast die Abschlussprüfung bestanden. Hier trittst du bald gegen andere Dämonenjäger an – zum Beispiel gegen Papa.</p></div>
<article class="card arena-card open"><div class="gate-wrap">${gateSVG(true)}</div><h3>Online-Duelle kommen bald</h3><p class="empty">Duelle wie bei Quizduell: 6 Runden mit je 3 Fragen, abwechselnd spielen, Kategorie wählen. Dieser Bereich wird mit dem nächsten großen Update freigeschaltet.</p></article>`;
  const left=3-e.fails;
  const examBtn=!done?'<button class="secondary" disabled>Erst die Ausbildung abschließen</button>':left<=0?'<button class="secondary" disabled>☽ Heute keine Versuche mehr – morgen wieder</button>':`<button class="primary" data-start="exam">試 &nbsp; Prüfung starten · Versuch ${e.fails+1} von 3</button>`;
  return `<div class="page-heading"><span class="eyebrow">ONLINE-ARENA</span><h1>Das versiegelte Tor</h1><p>Schließe die Ausbildung ab und bestehe die Abschlussprüfung. Dann öffnet sich das Tor zur Online-Arena.</p></div>
<div class="arena-grid"><article class="card arena-card"><div class="gate-wrap">${gateSVG(false)}</div></article>
<div class="pstack"><article class="card"><h3><span class="step-no">1</span> Ausbildung</h3><ul class="req-list">${reqs.map(r=>`<li class="${r.cur>=r.goal?'ok':'req-go'}" ${r.cur>=r.goal?'':`data-req="${r.go}" role="button" tabindex="0" aria-label="${r.label} – jetzt erledigen"`}><span class="req-check" aria-hidden="true">${r.cur>=r.goal?'✓':''}</span><div><b>${r.label}</b>${r.hint?`<div class="cat-ticks">${r.hint}</div>`:''}<div class="progress"><i style="width:${r.cur/r.goal*100}%"></i></div><small>${r.cur>=r.goal?'Erledigt':(r.sub||r.cur+' / '+r.goal)+' · Antippen zum Loslegen ›'}</small></div></li>`).join('')}</ul></article>
<article class="card ${done?'exam-ready':''}"><h3><span class="step-no">2</span> Abschlussprüfung</h3><p class="empty">5 Fragen aus verschiedenen Kategorien, 15 Sekunden pro Frage. Mindestens 4 müssen richtig sein. Hilfen sind nicht erlaubt. Pro Tag hast du 3 Versuche.</p>${examBtn}</article></div></div>`;
}
function unlockScene(){
  if(typeof document.createElement!=='function'||document.querySelector('.unlock'))return;
  const o=document.createElement('div');o.className='unlock';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-labelledby','unlockTitle');
  o.innerHTML=`<div class="unlock-inner"><div class="unlock-gate">${gateSVG(false,'anim')}</div><h2 id="unlockTitle">Die Online-Arena ist geöffnet!</h2><p>Du hast die Abschlussprüfung bestanden – willkommen im Kreis der echten Dämonenjäger!</p><button class="primary" id="unlockOk">Weiter</button></div>`;
  document.body.appendChild(o);sound.effect('finish');
  setTimeout(()=>o.querySelector('.gate-svg')?.classList.add('opening'),700);
  setTimeout(()=>confetti(70),1300);
  o.querySelector('#unlockOk').addEventListener('click',()=>{o.remove();navigate('arena')});
  o.querySelector('#unlockOk').focus();
}
function confetti(n){if(typeof document.createElement!=='function'||reduceMotion())return;const box=document.createElement('div');box.className='petal-rain';box.setAttribute('aria-hidden','true');
  const cols=[['#f4dcf7','#c8a9ff'],['#ffe1ec','#f3a6c4'],['#e9dcff','#9f86e6'],['#fff1f6','#e9a2c8']];const count=Math.min(70,Math.round(n*.9));
  for(let i=0;i<count;i++){const p=document.createElement('i'),c=cols[i%cols.length],w=7+Math.random()*9;p.style.cssText=`left:${(Math.random()*110-5).toFixed(1)}vw;width:${w.toFixed(1)}px;height:${(w*1.45).toFixed(1)}px;background:linear-gradient(165deg,${c[0]},${c[1]});--dx:${(Math.random()*240-60).toFixed(0)}px;--r0:${(Math.random()*360).toFixed(0)}deg;--r1:${(Math.random()*720+180).toFixed(0)}deg;--sway:${(14+Math.random()*26).toFixed(0)}px;animation-duration:${(3.2+Math.random()*2.6).toFixed(2)}s,${(1.4+Math.random()*1.2).toFixed(2)}s;animation-delay:${(Math.random()*1.4).toFixed(2)}s,0s;opacity:${(.65+Math.random()*.35).toFixed(2)}`;box.appendChild(p)}
  document.body.appendChild(box);setTimeout(()=>box.remove(),7600)}
function resetProgress(){const name=progress.name,avatar=progress.avatar;progress={name,avatar,lives:LIFE_MAX,livesTs:Date.now(),coins:400,econ:2,owned:[],xpScale:2,dailyCount:0,streak:0,bestStreak:0,catsPlayed:[],exam:{passed:false,day:'',fails:0},wheel:{day:'',spins:0},missions:{},xp:0,rounds:0,correct:0,total:0,wins:0,perfect:0,history:[],daily:''};progress.avatar=cleanAvatar(progress.avatar);save();render()}
function reqGo(go){if(go==='cat'){const c=categories.find(c=>!progress.catsPlayed.includes(c.id));if(c)start('category',c.id);else goTo('categories');return}const [k,v]=go.split(':');if(k==='start')start(v);else navigate(v)}
document.addEventListener('click',e=>{
  if(window.QnyMoonTransition&&window.QnyMoonTransition.busy)return;
  const rq=e.target.closest&&e.target.closest('[data-req]');if(rq){sound.unlock();reqGo(rq.dataset.req);return}
  const g=e.target.closest&&e.target.closest('[data-gate]');if(g){navigate('arena');return}
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='soundToggle'){sound.toggle(page,Boolean(active?.answered));return}
  sound.unlock();sound.resume(page,Boolean(active?.answered));
  if(b.dataset.help){useHelp(b.dataset.help);return}
  if(b.id==='wheelSpin'){spinWheel();return}
  if(b.dataset.tier!==undefined){wheelPreview=+b.dataset.tier;refreshWheel();return}
  if(b.id==='closeWheel'){closeWheel();return}
  if(b.id==='advGo'){advGo();return}
  if(b.dataset.world!==undefined){selectWorld(Number(b.dataset.world));return}
  if(b.dataset.mission){const [ws,ms]=b.dataset.mission.split(':'),w=Number(ws),m=ms==='exam'?'exam':Number(ms);if(worlds[w]&&(m==='exam'||worlds[w].rounds[m]!==undefined))start('adventure',null,{w,m});return}
  if(b.dataset.flip!==undefined){if(worldCleared(Number(b.dataset.flip))){b.classList.toggle('flipped');b.setAttribute('aria-pressed',String(b.classList.contains('flipped')))}return}
  if(b.dataset.buylife){buyLife(b.dataset.buylife);return}
  if(b.dataset.buy){buyItem(b.dataset.buy);return}
  if(b.dataset.equip){equipItem(b.dataset.equip,true);return}
  if(b.dataset.unequip){equipItem(b.dataset.unequip,false);return}
  if(b.dataset.shopcat){shopCat=b.dataset.shopcat;keepScrollRender();return}
  if(b.dataset.shopgo){shopCat=b.dataset.shopgo;navigate('shop');return}
  if(b.dataset.av){setAvatar(b.dataset.av,b.dataset.val);return}
  if(b.id==='avRandom'){randomAvatar();return}
  if(b.dataset.nav){navigate(b.dataset.nav);return}
  if(b.dataset.category){start('category',b.dataset.category);return}
  if(b.dataset.start){start(b.dataset.start);return}
  if(b.dataset.answer!==undefined){answer(Number(b.dataset.answer));return}
  if(b.id==='next'){next();return}
  if(b.id==='replay'){const {mode,category,mission}=active;start(mode,category,mission);return}
  if(b.id==='reset'){askConfirm('Alle Punkte, Münzen, Gegenstände und Erfolge auf diesem Gerät löschen?','Löschen').then(ok=>{if(ok)resetProgress()})}
});
(function(){const d=typeof document.getElementById==='function'?document.getElementById('wheelDialog'):null;if(!d||!d.addEventListener)return;d.addEventListener('cancel',e=>{if(wheelBusy)e.preventDefault()});d.addEventListener('close',()=>{if(page==='home')keepScrollRender();else updateHeader()});d.addEventListener('click',e=>{if(e.target===d&&!wheelBusy)closeWheel()})})();
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest&&e.target.closest('[data-gate]')){e.preventDefault();navigate('arena')}const rq=(e.key==='Enter'||e.key===' ')&&e.target.closest&&e.target.closest('[data-req]');if(rq){e.preventDefault();reqGo(rq.dataset.req)}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.suspend?.();else sound.resume(page,Boolean(active?.answered))});
document.addEventListener('change',e=>{if(e.target.id!=='castleToggle')return;progress.castlePack=e.target.checked;save();toast(e.target.checked?'城 Unendlichkeitsschloss aktiviert – neue Kategorie im Trainingsplatz':'Zusatzpaket ausgeschaltet')});
document.addEventListener('input',e=>{if(e.target.id!=='musicVolume')return;const v=Number(e.target.value);sound.setVolume?.(v/100);const l=document.getElementById('volumeValue');if(l)l.textContent=v+'%'});
document.addEventListener('submit',e=>{if(e.target.id!=='nameForm')return;e.preventDefault();let name=document.getElementById('name').value.trim();if(name.toLowerCase()==='micky'){document.getElementById('name').value=progress.name||'';if(progress.arenaKey){toast('Die Online-Arena ist schon offen.');return}progress.arenaKey=true;save();render();confetti(40);toast('🔓 Online-Arena freigeschaltet!');return}if(name){progress.name=name;save();render();const btn=document.querySelector('#nameForm button');btn.textContent='✓ Gespeichert'}})
/* ---------- Spielfigur (selbst gestaltet) ---------- */
/* ---------- Mondladen: Mondmünzen und kaufbare Gegenstände ---------- */
const COIN='<span class="coin" aria-hidden="true">月</span>';
const SHOP_CATS=[['cloak','Umhänge'],['pattern','Muster'],['mask','Masken'],['head','Kopfschmuck'],['blade','Schwertgriffe'],['pet','Begleiter'],['frame','Kartenrahmen'],['title','Titel']];
const SHOP=[
 {id:'cloak-midnight',key:'cloak',val:'#1a1d2e',name:'Mitternacht',price:80},
 {id:'cloak-sakura',key:'cloak',val:'#e59bb5',name:'Kirschrosa',price:80},
 {id:'cloak-emerald',key:'cloak',val:'#2f7a4a',name:'Smaragd',price:100},
 {id:'cloak-silver',key:'cloak',val:'#9fb3c8',name:'Mondsilber',price:120},
 {id:'cloak-sun',key:'cloak',val:'#d9733b',name:'Sonnenorange',price:120},
 {id:'pattern-clouds',key:'pattern',val:'clouds',name:'Wolken',price:150},
 {id:'pattern-moons',key:'pattern',val:'moons',name:'Mondsicheln',price:180},
 {id:'pattern-constellation',key:'pattern',val:'constellation',name:'Sternbild',price:220},
 {id:'pattern-flames',key:'pattern',val:'flames',name:'Flammensaum',price:260},
 {id:'mask-half',key:'mask',val:'half',name:'Augenmaske',price:200},
 {id:'mask-cat',key:'mask',val:'cat',name:'Katzenmaske',price:250},
 {id:'head-flower',key:'head',val:'flower',name:'Blütenspange',price:150},
 {id:'head-ears',key:'head',val:'ears',name:'Katzenohren',price:220},
 {id:'head-crown',key:'head',val:'crown',name:'Mondkrone',price:1200},
 {id:'head-butterfly',key:'head',val:'butterfly',name:'Schmetterlingsspange (Kanao)',price:480},
 {id:'blade-ember',key:'blade',val:'#ff9b5e',name:'Glut',price:70},
 {id:'blade-white',key:'blade',val:'#f7f3ed',name:'Mondweiß',price:70},
 {id:'pet-sparrow',key:'pet',val:'sparrow',name:'Spatz',price:300},
 {id:'pet-crow',key:'pet',val:'crow',name:'Botenkrähe',price:350},
 {id:'pet-cat',key:'pet',val:'cat',name:'Mondkatze',price:400},
 {id:'pet-fox',key:'pet',val:'fox',name:'Kleiner Fuchs',price:450},
 {id:'pet-fireflies',key:'pet',val:'fireflies',name:'Glühwürmchen',price:500},
 {id:'frame-sakura',key:'frame',val:'sakura',name:'Kirschblüte',price:400},
 {id:'frame-ember',key:'frame',val:'ember',name:'Glut',price:450},
 {id:'frame-night',key:'frame',val:'night',name:'Sternennacht',price:600},
 {id:'frame-aurora',key:'frame',val:'aurora',name:'Polarlicht',price:800},
 {id:'title-spark',key:'title',val:'spark',name:'Wissensfunke',price:100},
 {id:'title-moonchild',key:'title',val:'moonchild',name:'Mondkind',price:150},
 {id:'title-lantern',key:'title',val:'lantern',name:'Laternenlicht',price:150},
 {id:'title-fog',key:'title',val:'fog',name:'Nebelschritt',price:200},
 {id:'title-storm',key:'title',val:'storm',name:'Sturmherz',price:250},
 {id:'title-blossom',key:'title',val:'blossom',name:'Kirschblütengeist',price:300},
 {id:'title-legend',key:'title',val:'legend',name:'Quiz-Legende',price:1500}
];
/* Bestehende Spielstände bekommen einmalig ein Startguthaben aus ihren bisherigen XP. */
if(typeof progress.coins!=='number'||!isFinite(progress.coins))progress.coins=Math.floor((progress.xp||0)/4);
if(!Array.isArray(progress.owned))progress.owned=[];
progress.owned=progress.owned.filter(id=>SHOP.some(it=>it.id===id));
if(progress.econ!==2){progress.coins=400;progress.econ=2}
if(!Array.isArray(progress.catsPlayed))progress.catsPlayed=[];
let shopCat='cloak';

/* ---------- Spielfigur (selbst gestaltet) ---------- */
const AV_OPTS=[
 {key:'skin',label:'Hautton',color:true,vals:[['#f6d7bf','Hell'],['#e8b896','Pfirsich'],['#c98d66','Bronze'],['#8d5a3b','Dunkel']]},
 {key:'hair',label:'Frisur',vals:[['short','Kurz'],['spiky','Wuschelig'],['tail','Zopf'],['long','Lang']]},
 {key:'hairColor',label:'Haarfarbe',color:true,vals:[['#1c1a24','Schwarz'],['#5a3826','Braun'],['#c9a56a','Blond'],['#d9e0ea','Silber'],['#7a55b8','Violett'],['#b8434f','Rot']]},
 {key:'cloak',label:'Umhang',color:true,vals:[['#4b3a7a','Violett'],['#2f6f6a','Türkis'],['#7a2f3f','Weinrot'],['#2d4a7a','Nachtblau'],['#a8823c','Gold'],['#d9d2c3','Weiß']]},
 {key:'pattern',label:'Muster',vals:[['plain','Einfarbig'],['waves','Wellen'],['stars','Sterne'],['flowers','Blüten']]},
 {key:'head',label:'Kopf',vals:[['none','Nichts'],['hood','Kapuze'],['band','Stirnband']]},
 {key:'mask',label:'Maske',vals:[['none','Keine'],['fox','Fuchsmaske'],['cloth','Mundtuch']]},
 {key:'blade',label:'Schwertgriff',color:true,vals:[['#5de6c7','Türkis'],['#e8c67d','Gold'],['#c8a9ff','Violett'],['#e9859b','Rosé'],['#93d4ff','Himmelblau']]},
 {key:'pet',label:'Begleiter',vals:[['none','Keiner']]},
 {key:'frame',label:'Kartenrahmen',vals:[['none','Nach Rang']]},
 {key:'title',label:'Titel',vals:[['none','Kein Titel']]}
];
const DEFAULT_AV={skin:'#f6d7bf',hair:'short',hairColor:'#1c1a24',cloak:'#4b3a7a',pattern:'waves',head:'none',mask:'none',blade:'#5de6c7',pet:'none',frame:'none',title:'none'};
const owns=id=>progress.owned.includes(id);
function avChoices(o){return [...o.vals,...SHOP.filter(it=>it.key===o.key&&owns(it.id)).map(it=>[it.val,it.name])]}
function avAllowed(o,v,ownedOnly){return o.vals.some(x=>x[0]===v)||SHOP.some(it=>it.key===o.key&&it.val===v&&(!ownedOnly||owns(it.id)))}
function cleanAvatar(a,ownedOnly=true){const out={};for(const o of AV_OPTS){const v=a&&a[o.key];out[o.key]=avAllowed(o,v,ownedOnly)?v:DEFAULT_AV[o.key]}return out}
progress.avatar=cleanAvatar(progress.avatar);
function shade(hex,f){const n=parseInt(hex.slice(1),16),c=[n>>16,n>>8&255,n&255].map(v=>Math.round(f<0?v*(1+f):v+(255-v)*f));return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}
let avSeq=0;
function avPattern(type){
  let o='';
  if(type==='waves'){for(let y=80;y<=118;y+=8){let d=`M18 ${y}`;for(let x=18;x<102;x+=10)d+=` q5 -4 10 0`;o+=`<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="1.3"/>`}}
  else if(type==='stars'){let r=0;for(let y=80;y<=118;y+=9,r++)for(let x=22+(r%2)*5;x<100;x+=10)o+=`<path d="M${x} ${y-3}L${x+.9} ${y-.9}L${x+3} ${y}L${x+.9} ${y+.9}L${x} ${y+3}L${x-.9} ${y+.9}L${x-3} ${y}L${x-.9} ${y-.9}Z" fill="#fff" fill-opacity=".5"/>`}
  else if(type==='flowers'){let r=0;for(let y=82;y<=118;y+=11,r++)for(let x=24+(r%2)*6;x<100;x+=12){for(let k=0;k<5;k++){const an=k*1.2566;o+=`<circle cx="${(x+Math.cos(an)*2.4).toFixed(1)}" cy="${(y+Math.sin(an)*2.4).toFixed(1)}" r="1.5" fill="#fff" fill-opacity=".42"/>`}o+=`<circle cx="${x}" cy="${y}" r="1.1" fill="#ffe3a2"/>`}}
  else if(type==='clouds'){let r=0;for(let y=84;y<=118;y+=12,r++)for(let x=22+(r%2)*8;x<100;x+=16)o+=`<path d="M${x-5} ${y+2} a3 3 0 0 1 2 -5 a4 4 0 0 1 7 -1 a3 3 0 0 1 3 6 Z" fill="#fff" fill-opacity=".4"/>`}
  else if(type==='moons'){let r=0;for(let y=82;y<=118;y+=10,r++)for(let x=24+(r%2)*6;x<100;x+=12)o+=`<path d="M${x} ${y-3.5} a3.5 3.5 0 1 0 0 7 a2.6 2.6 0 1 1 0 -7Z" fill="#ffe3a2" fill-opacity=".75"/>`}
  else if(type==='constellation'){const pts=[[26,84],[36,92],[30,104],[44,110],[76,86],[86,94],[82,108],[92,112],[34,80],[86,80]];o+=`<path d="M26 84 L36 92 L30 104 L44 110 M76 86 L86 94 L82 108 L92 112" stroke="#d1f6ff" stroke-opacity=".5" stroke-width=".8" fill="none"/>`+pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join('')}
  else if(type==='flames'){let d='M20 118';for(let x=20;x<100;x+=8)d+=` Q${x+2} 106 ${x+4} 104 Q${x+3} 110 ${x+8} 118`;o+=`<path d="${d}Z" fill="#ff9b5e" fill-opacity=".9"/>`;d='M20 118';for(let x=20;x<100;x+=8)d+=` Q${x+3} 112 ${x+4} 110 Q${x+4} 114 ${x+8} 118`;o+=`<path d="${d}Z" fill="#ffe3a2" fill-opacity=".85"/>`}
  return o;
}
function petSVG(type){
  switch(type){
    case 'crow':return `<g transform="translate(4 112)"><ellipse cx="14" cy="22" rx="10" ry="8" fill="#1c1c28"/><path d="M8 20 Q14 12 24 22 Q16 22 8 20Z" fill="#2c2c3e"/><circle cx="21" cy="12" r="6" fill="#1c1c28"/><path d="M26 11 L32 13 L26 15Z" fill="#e8a23a"/><circle cx="22.5" cy="11" r="1.3" fill="#fff"/><path d="M6 26 L1 30 L8 28Z" fill="#1c1c28"/><path d="M12 30 v4 M17 30 v4" stroke="#e8a23a" stroke-width="1.3"/></g>`;
    case 'sparrow':return `<g transform="translate(6 118)"><ellipse cx="12" cy="16" rx="9" ry="7" fill="#9b6b45"/><ellipse cx="13" cy="19" rx="6" ry="4" fill="#efe2cc"/><circle cx="19" cy="9" r="5" fill="#9b6b45"/><path d="M23 9 L27 10 L23 11.5Z" fill="#4a3a2a"/><circle cx="20" cy="8" r="1.1" fill="#1a1a2a"/><path d="M5 14 L0 11 L4 17Z" fill="#7a5235"/><path d="M10 23 v4 M15 23 v4" stroke="#4a3a2a" stroke-width="1.2"/></g>`;
    case 'cat':return `<g transform="translate(4 110)"><path d="M6 34 Q-2 24 6 18" stroke="#3a3550" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="15" cy="26" rx="9" ry="9" fill="#3a3550"/><circle cx="16" cy="12" r="7.5" fill="#3a3550"/><path d="M10 7 L10 0 L15 5Z M22 7 L22 0 L17 5Z" fill="#3a3550"/><ellipse cx="13" cy="12" rx="1.4" ry="2" fill="#ffd166"/><ellipse cx="19" cy="12" rx="1.4" ry="2" fill="#ffd166"/><path d="M15 16 l1 1 l1 -1" stroke="#c8a9ff" stroke-width=".9" fill="none"/></g>`;
    case 'fox':return `<g transform="translate(2 110)"><path d="M6 32 Q-4 26 4 16 Q8 26 14 28Z" fill="#e8833a"/><path d="M1 22 Q0 18 4 16 Q4 20 3 23Z" fill="#fff"/><ellipse cx="17" cy="26" rx="8.5" ry="8.5" fill="#e8833a"/><ellipse cx="17" cy="29" rx="5" ry="5" fill="#fbe9d6"/><path d="M11 14 Q17 4 23 14 Q22 20 17 21 Q12 20 11 14Z" fill="#e8833a"/><path d="M11 13 L10 4 L15 9Z M23 13 L24 4 L19 9Z" fill="#e8833a"/><path d="M13 17 Q17 22 21 17 Q17 19 13 17Z" fill="#fbe9d6"/><circle cx="14.5" cy="14" r="1.2" fill="#1a1a2a"/><circle cx="19.5" cy="14" r="1.2" fill="#1a1a2a"/><circle cx="17" cy="19" r="1" fill="#1a1a2a"/></g>`;
    case 'fireflies':return [[18,70],[102,62],[12,104],[106,96],[24,40],[98,30]].map(([x,y],i)=>`<g class="ff" style="animation-delay:${i*.4}s"><circle cx="${x}" cy="${y}" r="5" fill="#fff3a0" fill-opacity=".25"/><circle cx="${x}" cy="${y}" r="1.8" fill="#fff6c0"/></g>`).join('');
  }
  return '';
}
function avatarSVG(a,{w=120,h=150,view='0 0 120 150',label='Spielfigur',cls=''}={}){
  a=cleanAvatar(a,false);const u='av'+(++avSeq),dark=shade(a.cloak,-.38),hood=shade(a.cloak,-.18);
  const HAORI='M40 74 Q35 78 31 114 L52 116 L53 76 Z M80 74 Q85 78 89 114 L68 116 L67 76 Z M41 75 Q27 82 27 104 L40 105 Z M79 75 Q93 82 93 104 L80 105 Z';
  const hairBack=a.hair==='long'?`<path d="M37 46 Q33 84 46 90 L74 90 Q87 84 83 46 Z" fill="${a.hairColor}"/>`:a.hair==='tail'?`<path d="M71 25 Q101 29 95 76 Q88 60 75 43 Z" fill="${a.hairColor}"/><circle cx="76" cy="27" r="3.2" fill="${a.blade}"/>`:'';
  const front=a.hair==='spiky'?'M37 48 L39 30 L46 34 L49 21 L56 29 L62 18 L67 28 L74 21 L77 33 L84 30 L83 48 Q76 37 60 38 Q45 37 37 48Z':'M38 47 Q37 22 60 22 Q83 22 82 47 Q77 35 69 37 Q64 30 58 36 Q50 32 45 40 Q41 42 38 47Z';
  const eyes='<ellipse cx="52" cy="50" rx="3" ry="4" fill="#1a1a2a"/><ellipse cx="68" cy="50" rx="3" ry="4" fill="#1a1a2a"/><circle cx="53" cy="48.6" r="1.1" fill="#fff"/><circle cx="69" cy="48.6" r="1.1" fill="#fff"/>';
  const headwear={
    hood:`<path d="M33 54 Q30 15 60 15 Q90 15 87 54 Q86 66 79 72 L78 52 Q78 29 60 29 Q42 29 42 52 L41 72 Q34 66 33 54Z" fill="${hood}"/><path d="M42 52 Q42 29 60 29 Q78 29 78 52" fill="none" stroke="${dark}" stroke-width="1.2"/>`,
    band:`<path d="M37 39 Q60 30 83 39 L83 44 Q60 35 37 44Z" fill="${a.blade}"/><path d="M82 40 Q92 43 98 52 L94 54 Q89 47 82 44Z" fill="${a.blade}"/>`,
    flower:`<g transform="translate(42 30)">${[0,1,2,3,4].map(k=>`<circle cx="${(Math.cos(k*1.2566-1.57)*4).toFixed(1)}" cy="${(Math.sin(k*1.2566-1.57)*4).toFixed(1)}" r="3.4" fill="#f3a6c4"/>`).join('')}<circle r="2.2" fill="#ffe3a2"/></g>`,
    butterfly:`<g transform="translate(41 31) rotate(-24)"><path d="M0 0 C-4 -9 -13 -11 -14 -4 C-15 2 -8 4 0 1Z" fill="#f39cc6" stroke="#7a4fb0" stroke-width=".8"/><path d="M0 0 C4 -9 13 -11 14 -4 C15 2 8 4 0 1Z" fill="#f39cc6" stroke="#7a4fb0" stroke-width=".8"/><path d="M-1 -1 C-4 -6 -9 -8 -11 -5 C-9 -3 -5 -1 -1 0Z M1 -1 C4 -6 9 -8 11 -5 C9 -3 5 -1 1 0Z" fill="#fde0ee"/><path d="M-14 -4 C-14 -8 -11 -10 -9 -9 C-11 -7 -12 -5 -14 -4Z M14 -4 C14 -8 11 -10 9 -9 C11 -7 12 -5 14 -4Z" fill="#a97ee0"/><path d="M0 1 C-3 4 -9 8 -8 11 C-6 13 -2 8 0 3Z" fill="#c69ae8" stroke="#7a4fb0" stroke-width=".7"/><path d="M0 1 C3 4 9 8 8 11 C6 13 2 8 0 3Z" fill="#c69ae8" stroke="#7a4fb0" stroke-width=".7"/><ellipse cx="0" cy="2" rx="1.2" ry="4" fill="#4a3366"/></g>`,
    ears:`<path d="M39 32 L41 11 L55 24Z" fill="${a.hairColor}"/><path d="M42 27 L43 16 L51 24Z" fill="#f3a6c4"/><path d="M81 32 L79 11 L65 24Z" fill="${a.hairColor}"/><path d="M78 27 L77 16 L69 24Z" fill="#f3a6c4"/>`,
    crown:`<path d="M47 26 L50 13 L55 21 L60 8 L65 21 L70 13 L73 26 Q60 22 47 26Z" fill="#e8c67d" stroke="#a97941" stroke-width=".8"/><circle cx="60" cy="19" r="2.2" fill="#5de6c7"/><path d="M57 12 a3 3 0 1 0 6 0 a2.2 2.2 0 1 1 -6 0Z" fill="#fff6d0"/>`
  }[a.head]||'';
  const mask={
    fox:`<g transform="rotate(-18 82 31)"><path d="M73 25 L75 16 L79.5 22 L84.5 22 L89 16 L91 25 Q93 35 82 41 Q71 35 73 25Z" fill="#f7f3ed" stroke="#c9c1b0" stroke-width=".8"/><path d="M76 28 l3.4 1.6 M88 28 l-3.4 1.6" stroke="#c94a4a" stroke-width="1.5" stroke-linecap="round"/><path d="M76 20.5 l1.6 -2.6 M88 20.5 l-1.6 -2.6" stroke="#c94a4a" stroke-width="1.2" stroke-linecap="round"/><circle cx="82" cy="36" r="1.3" fill="#c94a4a"/></g>`,
    cat:`<g transform="rotate(-18 82 31)"><path d="M72 26 L73 15 L79 21 L85 21 L91 15 L92 26 Q92 37 82 40 Q72 37 72 26Z" fill="#2a2a3a" stroke="#5d5878" stroke-width=".8"/><ellipse cx="78" cy="28" rx="2" ry="1.4" fill="#ffd166"/><ellipse cx="86" cy="28" rx="2" ry="1.4" fill="#ffd166"/><path d="M80 33 l2 1.5 l2 -1.5 M74 32 h-4 M90 32 h4" stroke="#c8a9ff" stroke-width=".9" fill="none"/></g>`,
    cloth:`<path d="M41 53 Q60 49 79 53 Q79 64 72 68 Q60 72 48 68 Q41 64 41 53Z" fill="#2a3146"/><path d="M47 60 Q60 64 73 60" fill="none" stroke="#3d4662" stroke-width="1.2"/>`,
    half:`<path d="M38 44 Q60 38 82 44 Q82 55 72 56 Q65 56 60 52 Q55 56 48 56 Q38 55 38 44Z" fill="#6b4fa8" stroke="#c8a9ff" stroke-width="1"/><circle cx="76" cy="44" r="1.6" fill="#ffe3a2"/>${eyes}`
  }[a.mask]||'';
  const pet=a.pet!=='fireflies'?petSVG(a.pet):'';
  return `<svg class="avatar-svg ${cls}" viewBox="${view}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}"><defs><clipPath id="${u}c"><path d="${HAORI}"/></clipPath></defs>
<ellipse cx="60" cy="143" rx="28" ry="4.5" fill="#000" fill-opacity=".35"/>${hairBack}
<path d="M44 108 L40 140 L56 140 L60 116 L64 140 L80 140 L76 108 Z" fill="#1b2233"/><ellipse cx="48" cy="141" rx="8" ry="3" fill="#0f1420"/><ellipse cx="72" cy="141" rx="8" ry="3" fill="#0f1420"/>
<path d="M42 74 Q60 68 78 74 L80 112 L40 112 Z" fill="#1f2638"/><path d="M60 71 L60 112" stroke="#e8c67d" stroke-opacity=".5" stroke-width="1"/>
<path d="${HAORI}" fill="${a.cloak}"/><g clip-path="url(#${u}c)">${avPattern(a.pattern)}</g><path d="${HAORI}" fill="none" stroke="${dark}" stroke-width="1"/>
<rect x="40" y="96" width="40" height="5" rx="1" fill="#d9d2c3"/>
<g transform="rotate(35 84 98)"><rect x="82" y="72" width="5" height="22" rx="2" fill="${a.blade}"/><path d="M82 77h5M82 82h5M82 87h5" stroke="#0b1120" stroke-opacity=".35"/><ellipse cx="84.5" cy="95" rx="6.5" ry="2.2" fill="#e8c67d"/><rect x="82.6" y="97" width="3.8" height="30" rx="1.5" fill="#262c3f"/></g>
<circle cx="33.5" cy="106" r="4.5" fill="${a.skin}"/><circle cx="86.5" cy="106" r="4.5" fill="${a.skin}"/>
<rect x="55" y="62" width="10" height="9" fill="${shade(a.skin,-.12)}"/><circle cx="60" cy="46" r="22" fill="${a.skin}"/>
<ellipse cx="48" cy="56" rx="3.6" ry="2" fill="#f08a9b" fill-opacity=".45"/><ellipse cx="72" cy="56" rx="3.6" ry="2" fill="#f08a9b" fill-opacity=".45"/>
${eyes}<path d="M56.5 58 Q60 61 63.5 58" fill="none" stroke="#7a3b3b" stroke-width="1.4" stroke-linecap="round"/>
<path d="${front}" fill="${a.hairColor}"/>${headwear}${mask}${pet}${a.pet==='fireflies'?petSVG('fireflies'):''}</svg>`;
}
function avatarEditor(){
  const av=progress.avatar;
  return AV_OPTS.map(o=>{const ch=avChoices(o);const onlyNone=ch.length===1;
    return `<div class="av-group"><span class="form-label">${o.label}</span><div class="av-opts">${ch.map(([v,n])=>o.color
    ?`<button class="swatch ${av[o.key]===v?'active':''}" style="background:${v}" data-av="${o.key}" data-val="${v}" aria-label="${o.label}: ${n}" aria-pressed="${av[o.key]===v}" title="${n}"></button>`
    :`<button class="chip ${av[o.key]===v?'active':''}" data-av="${o.key}" data-val="${v}" aria-pressed="${av[o.key]===v}">${n}</button>`).join('')}${onlyNone?`<button class="chip shop-chip" data-shopgo="${o.key}">${COIN} Im Mondladen</button>`:''}</div></div>`}).join('');
}
function keepScrollRender(){const y=window.scrollY;render();window.scrollTo({top:y,behavior:'instant'})}
function setAvatar(key,val){progress.avatar=cleanAvatar({...progress.avatar,[key]:val});save();keepScrollRender()}
function randomAvatar(){const a={};for(const o of AV_OPTS){const ch=avChoices(o);a[o.key]=ch[Math.floor(Math.random()*ch.length)][0]}progress.avatar=cleanAvatar(a);save();keepScrollRender()}

/* ---------- Mondladen-Seite ---------- */
function shopItemCard(it){
  const have=owns(it.id),worn=progress.avatar[it.key]===it.val,afford=progress.coins>=it.price;
  let prev;
  if(it.key==='frame')prev=`<div class="frame-prev frame-${it.val}"><div>${avatarSVG(progress.avatar,{w:58,h:72,label:it.name})}</div></div>`;
  else if(it.key==='title')prev=`<div class="title-prev"><small>${esc(progress.name)}</small><b>„${it.name}“</b></div>`;
  else prev=avatarSVG({...progress.avatar,[it.key]:it.val},{w:96,h:120,label:it.name});
  const btn=!have?`<button class="${afford?'primary':'secondary'} buy" data-buy="${it.id}" ${afford?'':'disabled'}>${afford?`${COIN} ${it.price} kaufen`:`Noch ${it.price-progress.coins} ${COIN}`}</button>`
    :worn?`<button class="secondary buy worn" data-unequip="${it.id}">✓ Angelegt · ablegen</button>`
    :`<button class="secondary buy" data-equip="${it.id}">Anlegen</button>`;
  return `<article class="card shop-item ${have?'owned':''}"><div class="shop-prev">${prev}</div><b>${it.name}</b><small>${have?'Gehört dir':`${COIN} ${it.price}`}</small>${btn}</article>`;
}
function shopPage(){
  const items=SHOP.filter(i=>i.key===shopCat);
  return `<div class="page-heading"><span class="eyebrow">MONDLADEN</span><h1>Der Mondladen</h1><p>Gib deine Mondmünzen für neue Ausrüstung aus. Deine XP und dein Rang bleiben dabei erhalten.</p></div>
<article class="card coin-card"><div class="coin-big">${COIN}</div><div><small>Dein Guthaben</small><b>${progress.coins} Mondmünzen</b><p>Pro richtige Antwort 2 · pro Runde 5 · 5/5 +5 · Duellsieg +10 · Tagesmission +15</p></div></article>
${lifeShopCard()}
<div class="shop-tabs" role="tablist">${SHOP_CATS.map(([k,n])=>`<button class="chip ${k===shopCat?'active':''}" role="tab" aria-selected="${k===shopCat}" data-shopcat="${k}">${n}</button>`).join('')}</div>
<div class="shop-grid">${items.map(shopItemCard).join('')}</div>`;
}
function buyItem(id){
  const it=SHOP.find(x=>x.id===id);if(!it||owns(id))return;
  if(progress.coins<it.price)return;
  askConfirm(`„${it.name}“ für ${it.price} Mondmünzen kaufen?`,'Kaufen').then(ok=>{
    if(!ok||owns(id)||progress.coins<it.price)return;
    progress.coins-=it.price;progress.owned.push(id);
    progress.avatar=cleanAvatar({...progress.avatar,[it.key]:it.val});
    save();sound.effect('finish');keepScrollRender();toast(`✦ ${it.name} gekauft und angelegt!`);
  });
}
function equipItem(id,on){const it=SHOP.find(x=>x.id===id);if(!it||!owns(id))return;progress.avatar=cleanAvatar({...progress.avatar,[it.key]:on?it.val:DEFAULT_AV[it.key]});save();keepScrollRender()}
function toast(msg){if(typeof document.createElement!=='function')return;const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2400)}

/* ---------- Charakterkarte ---------- */
function charCard(){
  const i=rankIndex(),r=ranks[i],next=ranks[i+1],pct=rankPct(i)*100;
  const tier=progress.avatar.frame!=='none'?'frame-'+progress.avatar.frame:i>=11?'holo':i>=8?'gold':i>=4?'silver':'bronze';const titleIt=SHOP.find(x=>x.key==='title'&&x.val===progress.avatar.title);
  const quote=progress.total?Math.round(progress.correct/progress.total*100):0;
  return `<article class="char-card ${tier}"><div class="cc-inner">
<div class="cc-head"><span class="cc-icon">${r.icon}</span><div class="cc-name"><b>${esc(progress.name)}</b><small>${r.name}</small>${titleIt?`<em class="cc-title">„${titleIt.name}“</em>`:''}</div><span class="cc-lvl">${i+1}<small>/12</small></span></div>
<div class="cc-art">${avatarSVG(progress.avatar,{w:170,h:212,label:'Deine Figur'})}<span class="cc-place">${r.place}</span></div>
<div class="progress" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
<div class="progress-label"><span>${progress.xp} XP</span><span>${next?(next.min-progress.xp)+' XP bis '+next.name:'Höchster Rang'}</span></div>
<div class="cc-stats"><div><b>${progress.rounds}</b><small>Runden</small></div><div><b>${quote}%</b><small>Treffer</small></div><div><b>${progress.wins}</b><small>Siege</small></div><div><b>${progress.perfect}</b><small>5/5</small></div></div>
<div class="cc-badges">${badges.map(b=>`<span class="${b[3]()?'on':''}" title="${b[1]}">${b[0]}</span>`).join('')}</div>
</div></article>`;
}

/* ---------- Weltkarte ---------- */
const MAP_W=360,MAP_STEP=118,MAP_H=90+(ranks.length-1)*MAP_STEP+130,MAP_X=[180,90,270,110,250,90,270,130,240,90,260,180];
function mapPoint(i){return{x:MAP_X[i],y:MAP_H-90-i*MAP_STEP}}
function bez(a,b,t){const m=(a.y+b.y)/2,u=1-t;return{x:u*u*u*a.x+3*u*u*t*a.x+3*u*t*t*b.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*m+3*u*t*t*m+t*t*t*b.y}}
function scene(type,x,y){
  const g=(c)=>`<g class="scene" transform="translate(${x} ${y})">${c}</g>`;
  switch(type){
    case 'village':return g(`<rect x="-16" y="-6" width="14" height="11" fill="#2a2f4a"/><path d="M-19 -6 L-9 -15 L1 -6Z" fill="#3b2f4f"/><rect x="-12" y="-3" width="4" height="4" fill="#ffcf7a"/><rect x="3" y="-2" width="12" height="9" fill="#2a2f4a"/><path d="M0 -2 L9 -10 L18 -2Z" fill="#3b2f4f"/><rect x="7" y="1" width="3.5" height="3.5" fill="#ffcf7a"/>`);
    case 'wisteria':return g([[-12,-14],[-4,-18],[4,-13],[12,-17]].map(([a,b])=>`<path d="M${a} ${b} q-3 8 0 16 q3 -8 0 -16Z" fill="#c8a9ff" fill-opacity=".85"/><circle cx="${a}" cy="${b+17}" r="1.6" fill="#e6d6ff"/>`).join('')+`<path d="M-18 -20 Q0 -26 18 -20" stroke="#3a5a3a" stroke-width="2" fill="none"/>`);
    case 'lantern':return g(`<circle cx="0" cy="-8" r="14" fill="#ffcf7a" fill-opacity=".12"/><rect x="-1.5" y="-2" width="3" height="16" fill="#5a4a3a"/><rect x="-6" y="-14" width="12" height="12" rx="2" fill="#ffd38a"/><path d="M-8 -14 L0 -19 L8 -14Z" fill="#7a2f3f"/>`);
    case 'fog':return g(`<ellipse cx="-6" cy="0" rx="24" ry="6" fill="#dfe8ff" fill-opacity=".14"/><ellipse cx="8" cy="-8" rx="18" ry="5" fill="#dfe8ff" fill-opacity=".12"/><path d="M-10 4 L-4 -12 L2 4Z" fill="#1f3550"/>`);
    case 'river':return g(`<path d="M-22 -6 q6 -5 11 0 t11 0 t11 0 t11 0" stroke="#93d4ff" stroke-width="2" fill="none"/><path d="M-22 2 q6 -5 11 0 t11 0 t11 0 t11 0" stroke="#5de6c7" stroke-opacity=".7" stroke-width="2" fill="none"/>`);
    case 'lake':return g(`<ellipse cx="0" cy="2" rx="22" ry="8" fill="#335fb4" fill-opacity=".55"/><path d="M-6 -6 l5 3 l5 -3 M-1 -3 l0 4" stroke="#f7f3ed" stroke-width="1.6" fill="none" stroke-linecap="round"/>`);
    case 'stars':return g([[-12,-8,4],[6,-14,3],[12,2,3.5],[-4,6,2.5]].map(([a,b,r])=>`<path d="M${a} ${b-r}L${a+r*.3} ${b-r*.3}L${a+r} ${b}L${a+r*.3} ${b+r*.3}L${a} ${b+r}L${a-r*.3} ${b+r*.3}L${a-r} ${b}L${a-r*.3} ${b-r*.3}Z" fill="#ffe3a2"/>`).join(''));
    case 'mountain':return g(`<path d="M-22 8 L-8 -14 L2 2 L10 -8 L22 8Z" fill="#2b3556"/><path d="M-11 -9 L-8 -14 L-5 -9Z" fill="#e6ecf5"/><path d="M14 -22 L8 -12 L13 -12 L7 -2" stroke="#ffd195" stroke-width="2" fill="none" stroke-linejoin="round"/>`);
    case 'fire':return g(`<circle cx="0" cy="-4" r="15" fill="#ff8a4a" fill-opacity=".14"/><path d="M0 8 Q-10 0 -4 -10 Q-2 -4 0 -6 Q2 -14 8 -16 Q4 -8 9 -2 Q10 6 0 8Z" fill="#ffb15e"/><path d="M0 7 Q-4 2 -1 -3 Q2 1 4 0 Q5 5 0 7Z" fill="#ffe3a2"/>`);
    case 'moon':return g(`<circle cx="0" cy="-6" r="12" fill="#d1f6ff"/><circle cx="5" cy="-9" r="10" fill="#151d3a"/>`);
    case 'pillar':return g(`<rect x="-14" y="-14" width="6" height="22" fill="#9aa4b8"/><rect x="8" y="-14" width="6" height="22" fill="#9aa4b8"/><rect x="-18" y="-18" width="36" height="5" fill="#c9b07a"/><rect x="-18" y="8" width="36" height="3" fill="#6b7488"/>`);
    case 'temple':return g(`<path d="M-20 -6 L0 -18 L20 -6Z" fill="#7a2f3f"/><rect x="-14" y="-6" width="28" height="12" fill="#2a2f4a"/><path d="M-16 -14 L0 -24 L16 -14Z" fill="#9b3a4c"/><rect x="-4" y="-2" width="8" height="8" fill="#ffcf7a"/>`);
  }
  return '';
}
function mapPage(){
  const idx=rankIndex(),r=ranks[idx],next=ranks[idx+1],t=rankPct(idx);
  const P=ranks.map((_,i)=>mapPoint(i)),H=MAP_H;
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const depth=y=>.62+.5*(y/H);
  /* Himmel: Sterne, Mond, Bergketten mit beleuchteten Flanken */
  let stars='';for(let i=0;i<90;i++)stars+=`<circle cx="${(rnd()*MAP_W).toFixed(1)}" cy="${(rnd()*340).toFixed(1)}" r="${(rnd()*1.3+.3).toFixed(2)}" fill="#fff" fill-opacity="${(rnd()*.6+.2).toFixed(2)}"/>`;
  const ranges=[{y:205,h:95,dark:'#262b55',lit:'#3c4a86',snow:true},{y:240,h:80,dark:'#1b2246',lit:'#2b3a6e'},{y:275,h:62,dark:'#141b36',lit:'#213058'}];
  let mountains='';ranges.forEach((L,li)=>{let x=-30;while(x<MAP_W+30){const w=60+rnd()*60,px=x+w*(.4+rnd()*.2),py=L.y-L.h*(.55+rnd()*.45);
    mountains+=`<path d="M${x.toFixed(1)} ${L.y} L${px.toFixed(1)} ${py.toFixed(1)} L${px.toFixed(1)} ${L.y}Z" fill="${L.dark}"/><path d="M${px.toFixed(1)} ${py.toFixed(1)} L${(x+w).toFixed(1)} ${L.y} L${px.toFixed(1)} ${L.y}Z" fill="${L.lit}"/>`;
    if(L.snow)mountains+=`<path d="M${(px-(px-x)*.18).toFixed(1)} ${(py+(L.y-py)*.18).toFixed(1)} L${px.toFixed(1)} ${py.toFixed(1)} L${(px+(x+w-px)*.18).toFixed(1)} ${(py+(L.y-py)*.18).toFixed(1)} L${px.toFixed(1)} ${(py+(L.y-py)*.26).toFixed(1)}Z" fill="#dfe8ff" fill-opacity=".8"/>`;
    x+=w*.75}
    mountains+=`<rect x="0" y="${L.y-10}" width="${MAP_W}" height="24" fill="url(#mapMist)"/>`});
  /* Hügel an den Rändern für Volumen */
  let hills='';for(let k=0;k<16;k++){const y=320+k*(H-340)/15,left=k%2===0,s=depth(y);hills+=`<ellipse cx="${left?-10:370}" cy="${y.toFixed(1)}" rx="${(95*s).toFixed(1)}" ry="${(46*s).toFixed(1)}" fill="url(#mapHill)"/>`}
  /* Bäume mit Licht- und Schattenseite, nach Tiefe sortiert */
  const treeList=[];for(let i=0;i<58;i++){const left=rnd()<.5;treeList.push({x:left?6+rnd()*56:298+rnd()*56,y:330+rnd()*(H-370)})}
  treeList.sort((a,b)=>a.y-b.y);
  const trees=treeList.map(({x,y})=>{const s=depth(y)*(0.8+rnd()*.5),h=30*s,w=11*s;let o=`<ellipse cx="${(x+w*.5).toFixed(1)}" cy="${y.toFixed(1)}" rx="${(w*1.3).toFixed(1)}" ry="${(w*.35).toFixed(1)}" fill="#000" fill-opacity=".35"/><rect x="${(x-1.2*s).toFixed(1)}" y="${(y-5*s).toFixed(1)}" width="${(2.4*s).toFixed(1)}" height="${(5*s).toFixed(1)}" fill="#2a2230"/>`;
    for(let k=0;k<3;k++){const by=y-4*s-k*h*.24,ty=by-h*.48,ww=w*(1-k*.22);o+=`<path d="M${(x-ww).toFixed(1)} ${by.toFixed(1)} L${x.toFixed(1)} ${ty.toFixed(1)} L${x.toFixed(1)} ${by.toFixed(1)}Z" fill="#12233a"/><path d="M${x.toFixed(1)} ${ty.toFixed(1)} L${(x+ww).toFixed(1)} ${by.toFixed(1)} L${x.toFixed(1)} ${by.toFixed(1)}Z" fill="#21406a"/>`}
    return o}).join('');
  /* Erhöhter Weg: Schatten, Kante, Oberfläche */
  let road='',done='';
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],m=(a.y+b.y)/2,d=`M${a.x} ${a.y} C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}`;
    road+=`<path d="${d}" transform="translate(0 7)" fill="none" stroke="#02050c" stroke-opacity=".55" stroke-width="18" stroke-linecap="round"/><path d="${d}" transform="translate(0 3.5)" fill="none" stroke="#232c40" stroke-width="15" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#45516b" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#5d6a86" stroke-width="2" stroke-dasharray="1 10" stroke-linecap="round"/>`;
    if(i<idx||(i===idx&&t>0)){const part=i<idx?'':` pathLength="1" stroke-dasharray="${t.toFixed(3)} 1"`;
      done+=`<path d="${d}" transform="translate(0 3.5)"${part} fill="none" stroke="#7a5a2c" stroke-width="15" stroke-linecap="round"/><path d="${d}"${part} fill="none" stroke="url(#mapGold)" stroke-width="12" stroke-linecap="round"/><path d="${d}"${part} fill="none" stroke="#fff3c4" stroke-opacity=".55" stroke-width="2.5" stroke-linecap="round" transform="translate(-2 -2)"/>`}}
  /* Stationen als Sockel mit aufrechtem Medaillon */
  const stations=ranks.map((rk,i)=>{const p=P[i],ok=i<=idx,cur=i===idx,sc=scene(rk.scene,p.x<=180?p.x-58:p.x+58,p.y-2);
    return `${sc}<g transform="translate(${p.x} ${p.y})">${cur?`<ellipse class="map-now" cx="0" cy="6" rx="38" ry="14" fill="none" stroke="#5de6c7" stroke-width="2.5"/>`:''}
<ellipse cx="3" cy="16" rx="33" ry="11" fill="#000" fill-opacity=".5"/>
<path d="M-26 4 v9 a26 9 0 0 0 52 0 v-9 Z" fill="url(#${ok?'pedSide':'pedSideL'})"/><ellipse cx="0" cy="4" rx="26" ry="9" fill="url(#${ok?'pedTop':'pedTopL'})"/>
<rect x="-3" y="-6" width="6" height="10" fill="${ok?'#7a5a2c':'#2b354d'}"/>
<circle cx="0" cy="-20" r="18" fill="url(#${ok?'medal':'medalL'})" stroke="${ok?'#e8c67d':'#4b5670'}" stroke-width="2.5"/><circle cx="0" cy="-20" r="13.5" fill="none" stroke="${ok?'#e8c67d55':'#ffffff14'}"/>
<text x="0" y="-13.5" text-anchor="middle" font-size="18" font-family="Georgia,serif" fill="${ok?'#ffe3a2':'#5d6b85'}">${rk.icon}</text>
<ellipse cx="-6" cy="-29" rx="7" ry="3.5" fill="#fff" fill-opacity="${ok?'.22':'.08'}"/></g>`}).join('');
  const labels=ranks.map((rk,i)=>{const p=P[i],ok=i<=idx,right=p.x<=180,lx=right?p.x+32:p.x-32,anchor=right?'start':'end';
    return `<text x="${lx}" y="${p.y-22}" text-anchor="${anchor}" class="map-label" font-size="13" font-weight="700" font-family="Georgia,serif" fill="${ok?'#f7f3ed':'#7c89a3'}">${rk.place}</text><text x="${lx}" y="${p.y-6}" text-anchor="${anchor}" class="map-label" font-size="10.5" fill="${ok?'#e8c67d':'#5d6b85'}">${i+1}. ${rk.name}${ok?'':' · '+rk.min+' XP'}</text>`}).join('');
  const f=next?bez(P[idx],P[idx+1],Math.max(t,.3)):{x:P[idx].x+40,y:P[idx].y+8};
  const fig=`<g id="mapFigure" filter="url(#figShadow)" transform="translate(${(f.x-27).toFixed(1)} ${(f.y-66).toFixed(1)})"><ellipse cx="27" cy="68" rx="20" ry="6" fill="#5de6c7" fill-opacity=".3"/><g class="map-fig">${avatarSVG(progress.avatar,{w:54,h:68,label:'Deine Figur auf der Karte'})}</g></g>`;
  const fog=[[60,520],[280,820],[120,1120],[250,1380]].filter(([,y])=>y<H).map(([x,y],i)=>`<ellipse class="fogd" style="animation-delay:${-i*3}s" cx="${x}" cy="${y}" rx="130" ry="22" fill="#cfe0ff" fill-opacity=".07"/>`).join('');
  return `<div class="page-heading"><span class="eyebrow">DEINE REISE</span><h1>Die Weltkarte</h1><p>Mit jeder Quizrunde sammelst du XP und wanderst weiter. Zwölf Stationen führen bis zum Gipfeltempel.</p></div>
<article class="card map-status"><span class="rank-medal">${r.icon}</span><div><b>Station ${idx+1} von ${ranks.length}: ${r.place}</b><small>${next?`Noch ${next.min-progress.xp} XP bis ${next.place}`:'Du hast den Gipfeltempel erreicht!'}</small><div class="progress"><i style="width:${t*100}%"></i></div></div></article>
<div class="map-frame"><svg class="map-svg" viewBox="0 0 ${MAP_W} ${H}" role="img" aria-label="Weltkarte mit ${ranks.length} Stationen, du bist bei Station ${idx+1}">
<defs>
<linearGradient id="mapSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d55"/><stop offset=".2" stop-color="#1a2350"/><stop offset=".45" stop-color="#111d38"/><stop offset="1" stop-color="#0a101e"/></linearGradient>
<linearGradient id="mapMist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb3ff" stop-opacity="0"/><stop offset=".5" stop-color="#9fb3ff" stop-opacity=".12"/><stop offset="1" stop-color="#9fb3ff" stop-opacity="0"/></linearGradient>
<linearGradient id="mapGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1a2e" stop-opacity="0"/><stop offset=".045" stop-color="#0f1a2e" stop-opacity=".85"/><stop offset=".08" stop-color="#0f1a2e"/><stop offset="1" stop-color="#0b1322"/></linearGradient>
<linearGradient id="mapHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#284068"/><stop offset=".35" stop-color="#172a46"/><stop offset="1" stop-color="#0c1526"/></linearGradient>
<linearGradient id="mapGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe3a2"/><stop offset="1" stop-color="#c19a57"/></linearGradient>
<radialGradient id="pedTop" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#d9b16a"/><stop offset="1" stop-color="#8a6630"/></radialGradient>
<linearGradient id="pedSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3518"/><stop offset=".55" stop-color="#a98048"/><stop offset="1" stop-color="#3d2b12"/></linearGradient>
<radialGradient id="pedTopL" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#6a7794"/><stop offset="1" stop-color="#2b354d"/></radialGradient>
<linearGradient id="pedSideL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#161d2d"/><stop offset=".55" stop-color="#3b4660"/><stop offset="1" stop-color="#121826"/></linearGradient>
<radialGradient id="medal" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#3b4a86"/><stop offset="1" stop-color="#141c36"/></radialGradient>
<radialGradient id="medalL" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#28324a"/><stop offset="1" stop-color="#10172a"/></radialGradient>
<radialGradient id="mapVig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<radialGradient id="moonGlow"><stop offset="0" stop-color="#bff6ff" stop-opacity=".45"/><stop offset="1" stop-color="#5de6c7" stop-opacity="0"/></radialGradient>
<filter id="figShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="2" dy="5" stdDeviation="3" flood-color="#000" flood-opacity=".55"/></filter>
</defs>
<rect width="${MAP_W}" height="${H}" fill="url(#mapSky)"/>${stars}
<circle cx="282" cy="78" r="120" fill="url(#moonGlow)"/><circle cx="282" cy="78" r="40" fill="#d1f6ff"/><circle cx="270" cy="68" r="7" fill="#b9e6f0"/><circle cx="293" cy="90" r="5" fill="#b9e6f0"/><circle cx="297" cy="64" r="3.5" fill="#b9e6f0"/>
${mountains}<rect x="0" y="250" width="${MAP_W}" height="${H-250}" fill="url(#mapGround)"/>${hills}${fog}${trees}${road}${done}${stations}${mapGate(P)}${fig}
<rect width="${MAP_W}" height="${H}" fill="url(#mapVig)" pointer-events="none"/>${labels}</svg></div>`;
}

function zap(){
  if(typeof document.createElement!=='function'||!document.body)return;
  document.querySelector('.zap')?.remove();
  const z=document.createElement('div');z.className='zap';z.setAttribute('aria-hidden','true');
  const x=20+Math.random()*60;
  z.innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M${x} -2 L${x-7} 30 L${x+5} 30 L${x-9} 62 L${x+3} 62 L${x-12} 102" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="bevel"/><path d="M${x} -2 L${x-7} 30 L${x+5} 30 L${x-9} 62 L${x+3} 62 L${x-12} 102" fill="none" stroke="#ffd6e0" stroke-opacity=".6" stroke-width="5" stroke-linejoin="bevel"/></svg>`;
  document.body.appendChild(z);setTimeout(()=>z.remove(),700);
}
/* ---------- Glücksrad: 5 Drehs pro Tag, 1. Dreh kostenlos ---------- */
const WN=w=>({t:'n',w});
const WHEEL=[
 {cost:0,segs:[WN(15),{t:'c',v:2,w:14},WN(15),{t:'x',v:5,w:13},WN(14),{t:'c',v:5,w:10},{t:'x',v:10,w:9},{t:'c',v:10,w:5},{t:'l',v:1,w:5}]},
 {cost:5,segs:[WN(15),{t:'c',v:3,w:13},WN(15),{t:'x',v:10,w:12},WN(14),{t:'c',v:8,w:10},{t:'l',v:1,w:8},{t:'c',v:15,w:7},{t:'c',v:25,w:4},{t:'i',w:2}]},
 {cost:10,segs:[WN(15),{t:'c',v:5,w:12},WN(15),{t:'x',v:15,w:12},WN(14),{t:'c',v:12,w:10},{t:'l',v:1,w:8},{t:'c',v:25,w:7},{t:'c',v:50,w:4},{t:'i',w:3}]},
 {cost:20,segs:[WN(15),{t:'c',v:10,w:12},WN(15),{t:'x',v:20,w:11},WN(15),{t:'c',v:30,w:10},{t:'l',v:3,w:8},{t:'c',v:60,w:6},{t:'i',w:5},{t:'c',v:100,w:3}]},
 {cost:50,segs:[WN(15),{t:'c',v:25,w:12},WN(15),{t:'x',v:50,w:11},WN(15),{t:'c',v:60,w:9},{t:'l',v:3,w:8},{t:'c',v:120,w:6},{t:'i',w:6},{t:'c',v:250,w:3}]}
];
const WHEEL_ITEM_CAP=[0,150,250,450,Infinity];
const WCOL={n:['#1e2850','#1e2850'],c:['#e0b566','#e0b566','#e0b566','#e0b566'],x:['#14806f','#14806f','#14806f'],i:['#7a55b8'],l:['#3b6fb8']};
let wheelPreview=null,wheelRot=0,wheelBusy=false;
function wheelState(){if(!progress.wheel||typeof progress.wheel!=='object')progress.wheel={day:'',spins:0};const w=progress.wheel;if(w.day!==today()){w.day=today();w.spins=0}return w}
function wheelLayout(tier){let a=0,ci=0,xi=0,ni=0;return WHEEL[tier].segs.map(s=>{const deg=s.w*3.6,o={...s,a0:a,a1:a+deg,mid:a+deg/2};a+=deg;o.col=s.t==='n'?WCOL.n[ni++%2]:s.t==='c'?WCOL.c[ci++%4]:s.t==='x'?WCOL.x[xi++%3]:s.t==='l'?WCOL.l[0]:WCOL.i[0];return o})}
function wheelArc(r,a0,a1){const p=a=>{const t=(a-90)*Math.PI/180;return [(r*Math.cos(t)).toFixed(2),(r*Math.sin(t)).toFixed(2)]};const [x0,y0]=p(a0),[x1,y1]=p(a1);return `M0 0 L${x0} ${y0} A${r} ${r} 0 ${a1-a0>180?1:0} 1 ${x1} ${y1}Z`}
const wheelShort=s=>s.t==='l'?(s.v>=3?'ATEM VOLL':'+1 ATEM'):s.t==='n'?'NIETE':s.t==='c'?`${s.v} 月`:s.t==='x'?`${s.v} XP`:'★ ITEM';
const wheelLabel=s=>s.t==='l'?(s.v>=3?'Atem voll aufgefüllt':'+1 Atem'):s.t==='n'?'Niete':s.t==='c'?`${s.v} Mondmünzen`:s.t==='x'?`${s.v} XP`:'Zufälliger Gegenstand';
const WAVE_DEFS=`<pattern id="wWave" width="16" height="8" patternUnits="userSpaceOnUse"><g fill="none" stroke="#fff3c4" stroke-width=".7"><path d="M0 8a8 8 0 0 1 16 0M2 8a6 6 0 0 1 12 0M4 8a4 4 0 0 1 8 0M6 8a2 2 0 0 1 4 0"/></g></pattern>
<pattern id="wWaveGold" width="10" height="5" patternUnits="userSpaceOnUse"><g fill="none" stroke="#e8c67d" stroke-width=".55"><path d="M0 5a5 5 0 0 1 10 0M1.6 5a3.4 3.4 0 0 1 6.8 0M3.2 5a1.8 1.8 0 0 1 3.6 0"/></g></pattern>`;
const WFILL={n:['#252c47','#17253f'],c:['#c69b52','#e2b971','#c99b52','#d8ad62'],x:['#267d77','#3f9892','#286e70'],l:['#3b6fb8'],i:['#7a55b8']};
const WINK={n:'#f4edf1',c:'#1a2233',x:'#fffdf3',l:'#fffdf3',i:'#fffdf3'};
function wheelSegs(tier){let a=0,k={n:0,c:0,x:0,l:0,i:0};return WHEEL[tier].segs.map(sg=>{const deg=sg.w*3.6,o={...sg,a0:a,a1:a+deg,mid:a+deg/2,col:WFILL[sg.t][k[sg.t]++%WFILL[sg.t].length]};a+=deg;return o})}
function wheelPage(message){
  const w=wheelState(),cur=Math.min(w.spins,4),sel=wheelPreview===null?cur:wheelPreview,t=WHEEL[sel],segs=wheelSegs(sel),done=w.spins>=5;
  const nW=segs.filter(x=>x.t==='n').reduce((a,x)=>a+x.w,0);
  const groups={};segs.forEach(x=>{const k=x.t+(x.v||'');(groups[k]=groups[k]||{s:x,w:0,col:x.col}).w+=x.w});
  const g=Object.values(groups).sort((a,b)=>(a.s.t==='n')-(b.s.t==='n')||b.w-a.w);
  const grad='conic-gradient(from 0deg,'+segs.map(x=>`${x.col} ${x.a0.toFixed(2)}deg ${x.a1.toFixed(2)}deg`).join(',')+')';
  let btn;
  if(done)btn='<button class="primary full" id="wheelSpin" disabled>Morgen wieder verfügbar</button>';
  if(message&&!done&&sel!==cur)btn=`<button class="primary full" data-tier="${cur}">Weiter zu Dreh ${cur+1} ›</button>`;
  else if(sel!==cur)btn=`<button class="primary full" data-tier="${cur}">${sel<cur?'Weiter zu':'Zurück zu'} Dreh ${cur+1} ›</button>`;
  else if(progress.coins<t.cost)btn=`<button class="primary full" id="wheelSpin" disabled>Noch ${t.cost-progress.coins} Mondmünzen zu wenig</button>`;
  else btn=`<button class="primary full" id="wheelSpin">${t.cost?t.cost+' Mondmünzen · Drehen':'Kostenlos drehen'}</button>`;
  const msg=message||(done?'Alle fünf Drehungen für heute sind genutzt.':sel!==cur?`Vorschau: So sieht Dreh ${sel+1} aus.`:w.spins===0?'Dein erster Dreh des Tages ist kostenlos.':`Dreh ${w.spins+1} von 5 – je teurer, desto größer die Gewinne.`);
  return `<div class="wheel-head"><div><h2>Mondrad</h2><p>Heute ${w.spins} von 5 Drehungen</p></div><button class="wheel-close" id="closeWheel" aria-label="Mondrad schließen">×</button></div>
<div class="wheel-balances"><span>月 <b id="wheelCoins">${progress.coins}</b> <small>Mondmünzen</small></span><span class="wheel-xp">✧ <b id="wheelXp">${progress.xp}</b> XP</span><span class="wheel-life">${livesHtml()}</span></div>
<div class="wheel-costs">${WHEEL.map((x,i)=>`<button class="${i<w.spins?'used':''} ${i===cur&&!done?'current':''} ${i===sel?'sel':''}" data-tier="${i}" aria-pressed="${i===sel}"><small>Dreh ${i+1}</small><b>${i<w.spins?'✓':x.cost?x.cost+' ☽':'Frei'}</b></button>`).join('')}</div>
<div class="wheel-stage"><div class="wheel-pointer"></div><div class="wheel-rim"><div id="wheelDisk" class="wheel-disk" style="background:${grad};transform:rotate(${wheelRot.toFixed(2)}deg)">${segs.map(x=>`<span class="wheel-segment ${x.w<7?'narrow':''}" style="--angle:${x.mid.toFixed(2)}deg;--segment-ink:${WINK[x.t]}"><b>${wheelShort(x)}</b></span>`).join('')}<span class="wheel-center"><img src="assets/icon.jpg" alt=""></span></div></div></div>
<p class="wheel-message" id="wheelMessage" aria-live="polite">${msg}</p>
${btn}
<details class="wheel-odds"><summary>Gewinnchancen bei Dreh ${sel+1} · Niete ${nW} %</summary><div class="odds-bar">${segs.map(x=>`<i style="width:${x.w}%;background:${x.col}"></i>`).join('')}</div><div class="odds-list">${g.map(x=>`<div class="odds-item"><i style="background:${x.col}"></i><span>${wheelLabel(x.s)}</span><b>${x.w} %</b></div>`).join('')}</div></details>
<p class="wheel-note">Nur Spielmünzen, kein Echtgeld. Je teurer der Dreh, desto größer die Gewinne – die Nieten-Felder bleiben etwas größer.</p>`;
}
function wheelDialog(){return typeof document.getElementById==='function'?document.getElementById('wheelDialog'):null}
function openWheel(){
  if(!wheelUnlocked()){toast(`Das Mondrad öffnet sich nach ${WHEEL_UNLOCK_ROUNDS} Quizrunden. Noch ${WHEEL_UNLOCK_ROUNDS-progress.rounds}!`);return}
  if(wheelBusy)return;
  if(progress.wheelNew){progress.wheelNew=false;save()}
  const d=wheelDialog();if(!d)return;
  wheelPreview=null;d.innerHTML=wheelPage();if(!d.open){if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','')}
}
function refreshWheel(message){const d=wheelDialog();if(d&&d.open)d.innerHTML=wheelPage(message)}
function closeWheel(){if(wheelBusy)return;const d=wheelDialog();if(d&&d.open){if(typeof d.close==='function')d.close();else d.removeAttribute('open')}wheelPreview=null;if(page==='home')keepScrollRender();else updateHeader()}
function spinWheel(){
  const w=wheelState();if(wheelBusy||w.spins>=5)return;
  const tier=w.spins,t=WHEEL[tier];if(progress.coins<t.cost)return;
  const segs=wheelSegs(tier);let r=Math.random()*100,win=segs[segs.length-1];for(const x of segs){if((r-=x.w)<0){win=x;break}}
  wheelBusy=true;progress.coins-=t.cost;w.spins++;
  const res=applyWheelWin(win,tier);save();
  const disk=document.getElementById('wheelDisk'),btn=document.getElementById('wheelSpin'),close=document.getElementById('closeWheel');
  if(btn){btn.disabled=true;btn.textContent='Das Mondrad dreht sich …'}if(close)close.disabled=true;
  document.querySelectorAll('.wheel-costs button').forEach(b=>b.disabled=true);
  const m=document.getElementById('wheelMessage');if(m)m.textContent='';const wc=document.getElementById('wheelCoins');if(wc)wc.textContent=progress.coins-(res.coins||0);
  const off=win.a0+(win.a1-win.a0)*(.2+Math.random()*.6),base=((wheelRot%360)+360)%360,delta=((360-off)-base+720)%360;
  wheelRot+=360*4+delta;const reduce=reduceMotion();
  if(disk){disk.style.transition=reduce?'none':'transform 4.2s cubic-bezier(.15,.55,.13,1)';disk.style.transform=`rotate(${wheelRot.toFixed(2)}deg)`}
  setTimeout(()=>{wheelBusy=false;wheelPreview=tier;if(win.t==='n')sound.effect('wrong');else{sound.effect('finish');confetti(win.t==='i'?80:40)}refreshWheel(`<b>${res.title}</b><br>${res.text}`);updateHeader()},reduce?60:4300);
}
function applyWheelWin(x,tier){
  if(x.t==='n')return{title:'Niete',text:'Diesmal kein Gewinn. Vielleicht beim nächsten Dreh!'};
  if(x.t==='c'){progress.coins+=x.v;return{title:`+${x.v} Mondmünzen`,text:'Die Münzen liegen schon in deinem Beutel.',coins:x.v}}
  if(x.t==='x'){const rb=rankIndex();progress.xp+=x.v;let text='Du kommst deinem nächsten Rang ein Stück näher.';if(rankIndex()>rb){gainLives(LIFE_MAX);text+=' Rangaufstieg – dein Atem ist wieder voll!'}return{title:`+${x.v} XP`,text}}
  if(x.t==='l'){const g=gainLives(x.v);if(g>0)return{title:x.v>=3?'Atem voll!':'+1 Atem',text:x.v>=3?'Dein Atem ist vollständig aufgefüllt.':'Du kannst wieder kräftig durchatmen.'};const v=10+tier*5;progress.coins+=v;return{title:`+${v} Mondmünzen`,text:'Dein Atem war schon voll – dafür gibt es Münzen.',coins:v}}
  const pool=SHOP.filter(it=>!owns(it.id)&&it.price<=WHEEL_ITEM_CAP[tier]);
  if(pool.length){const it=pool[Math.floor(Math.random()*pool.length)];progress.owned.push(it.id);return{title:'Gegenstand gewonnen!',text:`„${it.name}“ gehört jetzt dir. Du kannst ihn im Profil anlegen.`}}
  const v=WHEEL[tier].cost*3;progress.coins+=v;return{title:`+${v} Mondmünzen`,text:'Du hast schon alle Gegenstände dieser Stufe – dafür gibt es Münzen.',coins:v};
}
function homeExtras(){
  const open=arenaOpen(),reqs=trainingReqs(),n=reqs.filter(r=>r.cur>=r.goal).length;
  return `<article class="card arena-teaser ${open?'open':''}"><h3>${open?'闘':'封'} &nbsp; Online-Arena</h3>${open&&window.Online?Online.teaser():''}<p>${open?'Die Arena ist geöffnet!':`Versiegelt · Ausbildung ${n} von ${reqs.length}${n===reqs.length?' · Prüfung wartet':''}`}</p><button class="secondary" data-nav="arena">${open?'Zur Arena':'Zum Tor'}</button></article>`;
}
function mapGate(P){const p=P[1],open=arenaOpen(),x=300,y=p.y-6;
  return `<g data-gate class="map-gate" role="link" tabindex="0" aria-label="${open?'Online-Arena, geöffnet':'Online-Arena, versiegelt'}" transform="translate(${x-26} ${y-40})"><ellipse cx="26" cy="46" rx="30" ry="7" fill="#000" fill-opacity=".45"/>${open?'<ellipse cx="26" cy="26" rx="30" ry="26" fill="#5de6c7" fill-opacity=".18"/>':''}<rect x="4" y="8" width="5" height="38" fill="#9b3a4c"/><rect x="43" y="8" width="5" height="38" fill="#9b3a4c"/><path d="M-2 4 Q26 -2 54 4 L52 9 Q26 4 0 9Z" fill="#7a2f3f" stroke="#e8c67d" stroke-width=".8"/><rect x="2" y="12" width="48" height="4" fill="#7a2f3f"/>${open?'<rect x="10" y="17" width="32" height="29" fill="#bff6ff" fill-opacity=".55"/>':'<rect x="10" y="17" width="32" height="29" fill="#2a3156" stroke="#e8c67d" stroke-width=".8"/><circle cx="26" cy="31" r="7" fill="#b8434f" stroke="#ffe3a2"/><text x="26" y="34.5" text-anchor="middle" font-size="8.5" font-family="Georgia,serif" fill="#ffe3a2">封</text>'}<text x="26" y="60" text-anchor="middle" class="map-label" font-size="10.5" font-weight="700" fill="${open?'#a6f4d6':'#e9859b'}">${open?'Arena offen':'Arena'}</text></g>`}
/* ---------- Atem (Leben): 3 Stück, 1 kommt alle 10 Minuten zurück ---------- */
const LIFE_MAX=5,LIFE_MS=10*60*1000,LIFE_PRICE={one:40,full:100};
const LIFE_MODES=['category','mixed','daily','duel','adventure'];
if(typeof progress.lives!=='number'||!isFinite(progress.lives))progress.lives=LIFE_MAX;
if(typeof progress.livesTs!=='number')progress.livesTs=Date.now();
function syncLives(){
  progress.lives=Math.max(0,Math.min(LIFE_MAX,progress.lives|0));
  if(progress.lives>=LIFE_MAX){progress.livesTs=Date.now();return}
  const gain=Math.floor((Date.now()-progress.livesTs)/LIFE_MS);
  if(gain>0){progress.lives=Math.min(LIFE_MAX,progress.lives+gain);progress.livesTs+=gain*LIFE_MS;if(progress.lives>=LIFE_MAX)progress.livesTs=Date.now()}
}
function nextLifeIn(){syncLives();return progress.lives>=LIFE_MAX?0:Math.max(0,LIFE_MS-(Date.now()-progress.livesTs))}
const mmss=ms=>{const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function loseLife(){syncLives();if(progress.lives<=0)return false;if(progress.lives>=LIFE_MAX)progress.livesTs=Date.now();progress.lives--;return true}
function gainLives(n){syncLives();const before=progress.lives;progress.lives=Math.min(LIFE_MAX,progress.lives+n);if(progress.lives>=LIFE_MAX)progress.livesTs=Date.now();return progress.lives-before}
const LIFE_ICON=on=>`<span class="life ${on?'on':''}" aria-hidden="true">息</span>`;
function livesHtml(){syncLives();return Array.from({length:LIFE_MAX},(_,i)=>LIFE_ICON(i<progress.lives)).join('')}
function updateLifePill(){
  const el=document.getElementById('lifePill');if(!el)return;
  const on=Boolean(window.Online&&Online.isArenaPage&&Online.isArenaPage(page));el.classList.toggle('online',on);if(on){Online.fillPill(el);return}
  const t=nextLifeIn();
  el.innerHTML=`<span class="lives">${livesHtml()}</span>${progress.lives<LIFE_MAX?`<small class="life-timer">${mmss(t)}</small>`:''}`;
  el.setAttribute('aria-label',`Atem: ${progress.lives} von ${LIFE_MAX}${progress.lives<LIFE_MAX?', nächster in '+mmss(t):''}`);
}
if(typeof document.createElement==='function'&&typeof setInterval==='function')setInterval(()=>{const had=progress.lives;updateLifePill();if(progress.lives!==had)save()},1000);
function noLivesDialog(){
  if(typeof document.createElement!=='function'||document.querySelector('.confirm-overlay'))return;
  const o=document.createElement('div');o.className='confirm-overlay';
  const draw=()=>{const t=nextLifeIn(),can1=progress.coins>=LIFE_PRICE.one;
    o.innerHTML=`<div class="card confirm-box nolife" role="alertdialog" aria-modal="true" aria-labelledby="nlTitle"><div class="nolife-icons">${livesHtml()}</div><p id="nlTitle">Außer Atem!</p><small class="empty">Auch Dämonenjäger brauchen eine Pause.<br>Nächster Atem in <b>${mmss(t)}</b>.</small><div class="nolife-actions"><button class="primary" data-life="one" ${can1?'':'disabled'}>Atem kaufen · ${COIN} ${LIFE_PRICE.one}</button>${wheelUnlocked()?'<button class="secondary" data-life="wheel">☸ Zum Glücksrad</button>':''}<button class="secondary" data-life="close">Warten</button></div></div>`};
  draw();const iv=setInterval(()=>{if(!document.body.contains(o)){clearInterval(iv);return}syncLives();if(progress.lives>0){clearInterval(iv);o.remove();save();toast('息 Du hast wieder Atem!');return}draw()},1000);
  o.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-life]');if(!b&&e.target!==o)return;const k=b?b.dataset.life:'close';
    if(k==='one'){if(buyLife('one')){clearInterval(iv);o.remove()}return}
    clearInterval(iv);o.remove();if(k==='wheel')navigate('wheel')});
  document.body.appendChild(o);o.querySelector('[data-life="close"]').focus();
}
function buyLife(kind){
  syncLives();const price=LIFE_PRICE[kind];if(progress.lives>=LIFE_MAX||progress.coins<price)return false;
  progress.coins-=price;gainLives(kind==='full'?LIFE_MAX:1);save();updateLifePill();toast(kind==='full'?'息 Atem voll aufgefüllt!':'息 +1 Atem');if(page==='shop')keepScrollRender();return true;
}
function lifeShopCard(){
  syncLives();const full=progress.lives>=LIFE_MAX,t=nextLifeIn();
  return `<article class="card life-card"><div class="life-card-head"><div><small>Dein Atem</small><b class="lives big">${livesHtml()}</b></div><p class="empty">${full?'Dein Atem ist voll.':`Nächster Atem in ${mmss(t)}`}</p></div>
<p class="empty">Du verlierst einen Atem, wenn die Zeit bei einer Frage abläuft und wenn du in einer Runde weniger als 3 richtig hast. Alle 10 Minuten kommt ein Atem zurück – bei einem Rangaufstieg ist er sofort wieder voll.</p>
<div class="life-buy"><button class="secondary" data-buylife="one" ${full||progress.coins<LIFE_PRICE.one?'disabled':''}>+1 Atem · ${COIN} ${LIFE_PRICE.one}</button><button class="secondary" data-buylife="full" ${full||progress.coins<LIFE_PRICE.full?'disabled':''}>Atem voll · ${COIN} ${LIFE_PRICE.full}</button></div></article>`;
}

const WHEEL_UNLOCK_ROUNDS=2;
function wheelUnlocked(){return progress.rounds>=WHEEL_UNLOCK_ROUNDS}
function heroWheel(){
  if(!wheelUnlocked())return '';
  const w=wheelState(),free=w.spins===0,left=5-w.spins;
  return `<button class="wheel-launch ${free?'free-wheel':''} ${progress.wheelNew?'is-new':''}" id="openWheel" data-nav="wheel" aria-label="Mondrad öffnen${free?', heute einmal kostenlos':left>0?`, noch ${left} Drehungen heute`:''}"><span class="wheel-launch-ring"><img src="assets/icon.jpg" alt=""></span><span class="wheel-launch-label">Mondrad</span>${progress.wheelNew?'<span class="free-dot new">Neu!</span>':free?'<span class="free-dot">Frei</span>':left>0?`<span class="free-dot count">${left}</span>`:''}</button>`;
}
render();
/* Musik gleich beim Start: in der Android-App klappt das sofort, im Browser beim ersten Antippen irgendwo */
(function(){
  const go=()=>{sound.unlock();sound.resume(page,Boolean(active?.answered))};
  try{if(window.Capacitor||!(navigator.userActivation&&!navigator.userActivation.hasBeenActive))go()}catch{}
  const first=e=>{if(e&&e.target&&e.target.closest&&e.target.closest('#soundToggle'))return;go();['pointerdown','touchstart','keydown'].forEach(t=>document.removeEventListener(t,first,true))};
  ['pointerdown','touchstart','keydown'].forEach(t=>document.addEventListener(t,first,{capture:true,passive:true}));
})();
