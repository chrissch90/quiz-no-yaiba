/* Quiz no Yaiba · Online-Duell (Supabase, nur Benutzername)
   Wird nach app.js geladen und hängt sich über window.Online an render/armQuiz/arenaPage. */
(function(){
'use strict';
const CFG=window.QNY_ONLINE||{};
const ready=()=>Boolean(CFG.url&&CFG.key);
const OL_MAX=5,OL_MS=60*60*1000,OL_PRICE=600,MAX_DUELS=3,ROUNDS=6,PER=3,POLL_MS=20000;
const REWARD={win:15,draw:10,loss:3};
const OCATS=()=>categories; // Online nur Grundkategorien (ohne Zusatzpaket)
const ACC_KEY='qny-online';
let acc=null;try{acc=JSON.parse(localStorage.getItem(ACC_KEY))}catch{}
const S={friends:[],duels:[],loaded:false,error:null,busy:false,last:0};
let cur=null,Q=null,roundDone=null,lastEnd=null,pollTimer=null,pending=null;

/* ---------- Server ---------- */
async function rpc(fn,args){
  const r=await fetch(CFG.url.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:CFG.key,Authorization:'Bearer '+CFG.key,'Content-Type':'application/json'},body:JSON.stringify(args||{})});
  const txt=await r.text();let body=null;try{body=txt?JSON.parse(txt):null}catch{body=txt}
  if(!r.ok){const m=(body&&body.message)||String(txt);const e=new Error(m);e.code=m;throw e}
  return body;
}
const me=()=>({p_id:acc.id,p_secret:acc.secret});
function saveAcc(){try{localStorage.setItem(ACC_KEY,JSON.stringify(acc))}catch{}}

/* ---------- Online-Atem (lokal) ---------- */
function ol(){if(!progress.ol||typeof progress.ol!=='object')progress.ol={lives:OL_MAX,ts:Date.now()};const o=progress.ol;
  if(o.lives>=OL_MAX){o.ts=Date.now()}else{const n=Math.floor((Date.now()-o.ts)/OL_MS);if(n>0){o.lives=Math.min(OL_MAX,o.lives+n);o.ts+=n*OL_MS;if(o.lives>=OL_MAX)o.ts=Date.now()}}return o}
const hhmm=ms=>{const m=Math.ceil(ms/60000);return Math.floor(m/60)?Math.floor(m/60)+' Std. '+(m%60)+' Min.':m+' Min.'};
function olHtml(){const o=ol();return Array.from({length:OL_MAX},(_,i)=>`<span class="life ol-life ${i<o.lives?'on':''}" aria-hidden="true">息</span>`).join('')}
const ARENA_PAGES=['arena','oduel','opick','oquiz','oturn','oresult'];
function fillPill(el){const o=ol(),left=o.lives<OL_MAX?OL_MS-(Date.now()-o.ts):0,m=Math.ceil(left/60000);
  el.innerHTML=`<span class="lives">${olHtml()}</span>${o.lives<OL_MAX?`<small class="life-timer">${m>=60?Math.floor(m/60)+':'+String(m%60).padStart(2,'0')+' h':m+' min'}</small>`:''}`;
  el.setAttribute('aria-label',`Online-Atem: ${o.lives} von ${OL_MAX}${o.lives<OL_MAX?', nächster in '+hhmm(left):''} – antippen zum Kaufen`)}
function buyOl(){const o=ol();if(o.lives>=OL_MAX){toast('Dein Online-Atem ist voll.');return}if(progress.coins<OL_PRICE){toast(`1 Online-Atem kostet ${OL_PRICE} Mondmünzen – du hast ${progress.coins}.`);return}
  askConfirm(`1 Online-Atem für ${OL_PRICE} Mondmünzen kaufen?`,'Kaufen').then(ok=>{if(!ok)return;const o=ol();progress.coins-=OL_PRICE;o.lives=Math.min(OL_MAX,o.lives+1);if(o.lives>=OL_MAX)o.ts=Date.now();save();keepScrollRender();toast('+1 Online-Atem')})}

/* ---------- Duell-Daten ---------- */
const full=a=>a.length===PER;
function mapDuel(x){const s=x.side,o=3-s;return{id:x.id,side:s,opp:{id:x.opp?.id,name:x.opp?.name||'?',av:cleanAvatar(x.opp?.avatar||{},false)},starter:s===1?'me':'opp',
  rounds:(x.rounds||[]).map(r=>({cat:r.cat,qs:r.qs||[],me:(r['a'+s]||[]).map(a=>a.ok===true),opp:(r['a'+o]||[]).map(a=>a.ok===true),oppPick:(r['a'+o]||[]).map(a=>a.pick)})),
  status:x.status,forfeit:x.forfeit===s?'me':x.forfeit===o?'opp':null,updated:Date.parse(x.updated_at)||Date.now()}}
function stateOf(d){
  const r=d.rounds.findIndex(x=>!(x.cat&&full(x.me)&&full(x.opp)));
  if(r<0||d.status==='done')return{r:-1,turn:null};
  const chooser=r%2===0?d.starter:(d.starter==='me'?'opp':'me'),other=chooser==='me'?'opp':'me',R=d.rounds[r];
  if(!R.cat)return{r,turn:chooser,choose:true};
  return{r,turn:full(R[chooser])?other:chooser,choose:false};
}
const sum=(d,who)=>d.rounds.reduce((a,x)=>a+x[who].filter(Boolean).length,0);
function result(d){const m=sum(d,'me'),o=sum(d,'opp');if(d.forfeit==='me')return 'loss';if(d.forfeit==='opp')return 'win';return m>o?'win':m<o?'loss':'draw'}
function ago(t){const s=Math.max(0,(Date.now()-t)/1000);return s<90?'gerade eben':s<3600?`vor ${Math.round(s/60)} Min.`:s<86400?`vor ${Math.round(s/3600)} Std.`:`vor ${Math.round(s/86400)} Tagen`}
const curDuel=()=>S.duels.find(x=>x.id===cur);
const myTurnCount=()=>S.duels.filter(d=>d.status==='active'&&stateOf(d).turn==='me').length;

async function refresh(){
  if(!ready()||!acc||S.busy)return false;S.busy=true;
  try{const st=await rpc('qny_state',me());
    const before=JSON.stringify(S.duels.map(d=>[d.id,d.updated,d.status]));
    S.friends=(st.friends||[]).map(f=>({id:f.id,name:f.name,av:cleanAvatar(f.avatar||{},false)}));
    S.duels=(st.duels||[]).map(mapDuel);S.loaded=true;S.error=null;S.last=Date.now();
    settleFinished();
    return before!==JSON.stringify(S.duels.map(d=>[d.id,d.updated,d.status]));
  }catch(e){S.error=e.code==='auth'?'auth':'net';if(e.code==='auth'){acc=null;try{localStorage.removeItem(ACC_KEY)}catch{}}return true}
  finally{S.busy=false}
}
/* Belohnung für beendete Duelle genau einmal */
function settleFinished(){progress.olSeen=progress.olSeen||[];let changed=false;
  for(const d of S.duels){if(d.status!=='done'||progress.olSeen.includes(d.id))continue;progress.olSeen.push(d.id);changed=true;
    const res=result(d),bonus=REWARD[res];progress.coins+=bonus;let lifeLost=false;if(res==='loss'){const o=ol();if(o.lives>0){if(o.lives>=OL_MAX)o.ts=Date.now();o.lives--;lifeLost=true}}
    progress.olWins=(progress.olWins||0)+(res==='win'?1:0);
    if(d.id===cur&&page!=='arena'){lastEnd={res,me:sum(d,'me'),op:sum(d,'opp'),opp:d.opp,bonus,lifeLost,forfeit:d.forfeit}}
    else if(typeof toast==='function')toast(`Duell gegen ${d.opp.name}: ${res==='win'?'Sieg! +'+bonus+' 月':res==='draw'?'Unentschieden · +'+bonus+' 月':'Niederlage · +'+bonus+' 月'+(lifeLost?' · −1 Online-Atem':'')}`)}
  progress.olSeen=progress.olSeen.slice(-80);if(changed)save()}

/* ---------- Grafik ---------- */
const avIcon=(a,s=40,cls='')=>`<span class="player-icon av-icon ${cls}">${avatarSVG(a,{view:'33 16 54 54',w:s,h:s})}</span>`;
function laurel(inner,c,size=70){const leaves=[];[250,226,202,178,154,130].forEach((deg,i)=>{const t=deg*Math.PI/180,x=50+39*Math.cos(t),y=50-39*Math.sin(t),tan=Math.atan2(-Math.cos(t),-Math.sin(t))*180/Math.PI,rot=tan-90+42,sz=1-i*.06;
    leaves.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(3.6*sz).toFixed(1)}" ry="${(10*sz).toFixed(1)}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
    leaves.push(`<ellipse cx="${(100-x).toFixed(1)}" cy="${y.toFixed(1)}" rx="${(3.6*sz).toFixed(1)}" ry="${(10*sz).toFixed(1)}" transform="rotate(${(-rot).toFixed(0)} ${(100-x).toFixed(1)} ${y.toFixed(1)})"/>`)});
  return `<span class="medal ${c?'has':''}" style="--mc:${c?c.accent:'#e8c67d'};width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M41 88A38 38 0 0 1 20 24M59 88A38 38 0 0 0 80 24" fill="none" stroke="${c?'#c9a35a':'#2c3a60'}" stroke-width="2"/><g fill="${c?'#e8c67d':'#34446c'}">${leaves.join('')}</g><circle cx="50" cy="50" r="27" fill="${c?'url(#mdG)':'#16203a'}" stroke="${c?'#ffe9a8':'#34446c'}" stroke-width="2.5"/></svg><b>${inner}</b></span>`}
const MEDAL_DEFS='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="mdG" cx=".4" cy=".35"><stop offset="0" stop-color="#2c3a66"/><stop offset="1" stop-color="#101830"/></radialGradient></defs></svg>';
function crow(){return `<svg class="crow" viewBox="0 0 80 80" aria-hidden="true"><ellipse cx="38" cy="52" rx="24" ry="20" fill="#14141f" stroke="#e8c67d" stroke-width="2"/><circle cx="40" cy="30" r="17" fill="#1b1b2a" stroke="#e8c67d" stroke-width="2"/><path d="M54 28l17 5-17 5z" fill="#e8c67d"/><circle cx="46" cy="26" r="4.5" fill="#fff"/><circle cx="47" cy="26" r="2.2" fill="#111"/><path d="M24 44q14 9 28 0" stroke="#b8434f" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`}
const bubble=t=>`<div class="crow-tip">${crow()}<div class="crow-bubble"><small>Botenkrähe</small>${t}</div></div>`;
const ball=(v,hidden)=>`<i class="ball ${hidden?'hid':v===true?'ok':v===false?'bad':''}">${hidden?'?':v===true?'✓':v===false?'✕':''}</i>`;

/* ---------- Anmeldung: nur Benutzername ---------- */
const NAME_RE=/^[A-Za-zÄÖÜäöüß0-9 _-]{3,16}$/;
let nameState={v:'',ok:false,msg:''},nameTimer=null;
function localCheck(v){v=v.trim();if(!v)return{ok:false,msg:''};if(v.length<3)return{ok:false,msg:'Mindestens 3 Zeichen'};if(!NAME_RE.test(v))return{ok:false,msg:'Nur Buchstaben, Zahlen, Leerzeichen, - und _'};return null}
function checkName(v){const l=localCheck(v);const p=document.getElementById('olCheck'),go=document.getElementById('olGo');
  const show=(ok,msg)=>{nameState={v,ok,msg};if(p){p.textContent=msg;p.className='ol-check '+(ok?'ok':'bad')}if(go)go.disabled=!ok};
  if(l){show(l.ok,l.msg);return}show(false,'Prüfe …');clearTimeout(nameTimer);
  nameTimer=setTimeout(async()=>{try{const free=await rpc('qny_name_free',{p_name:v.trim()});if(document.getElementById('olName')?.value!==v)return;show(free,free?'✓ Name ist frei':'✗ Dieser Name ist schon vergeben')}catch{show(false,'Keine Verbindung zum Server')}},350)}
function loginPage(){return `<div class="page-heading"><span class="eyebrow">ONLINE-ARENA</span><h1>Wähle deinen Kämpfernamen</h1><p>Mehr brauchst du nicht – keine E-Mail, kein Passwort. Unter diesem Namen finden dich deine Freunde.</p></div>
<article class="card ol-login"><form id="olLogin" autocomplete="off"><label class="form-label" for="olName">Benutzername</label><input class="name-input" id="olName" value="${esc(progress.name==='Spieler'?'':progress.name)}" maxlength="16" required>
<p class="ol-check" id="olCheck" aria-live="polite"></p>
<button class="primary" type="submit" id="olGo" disabled>Los geht's &nbsp;›</button><p class="empty" style="text-align:center">3–16 Zeichen. Der Name kann später nicht mehr geändert werden.</p></form></article>`}

/* ---------- Arena ---------- */
function duelRow(d){const s=stateOf(d),m=sum(d,'me'),o=sum(d,'opp'),res=d.status==='done'?result(d):null;
  const gain=res?REWARD[res]+m*2:0;
  const label=res?(res==='win'?'<b class="ol-win">Gewonnen</b>':res==='loss'?'<b class="ol-loss">Verloren</b>':'<b>Unentschieden</b>')+(d.forfeit?' (Zeit abgelaufen)':'')+` · <b class="ol-gain">+${gain} 月</b>${res==='loss'?' <span class="ol-lifeloss">−1 息</span>':''}`:s.turn==='me'?`Runde ${s.r+1} von 6`:`${esc(d.opp.name)} spielt`;
  return `<button class="ol-row ${s.turn==='me'&&d.status==='active'?'mine':''}" data-oduel="${d.id}">${avIcon(d.opp.av,42)}<span class="ol-row-mid"><b>${esc(d.opp.name)}</b><small>${label} · ${ago(d.updated)}</small></span><span class="ol-score">${m} – ${o}</span><span class="ol-go" aria-hidden="true">›</span></button>`}
function arena(){
  if(!ready())return `<div class="page-heading"><span class="eyebrow">ONLINE-ARENA</span><h1>Die Arena ist offen!</h1><p>Der Server für die Online-Duelle wird gerade eingerichtet. Schau bald wieder vorbei.</p></div>`;
  if(!acc)return loginPage();
  if(!S.loaded){if(!S.busy)refresh().then(()=>{if(page==='arena')keepScrollRender()});return `<div class="page-heading"><span class="eyebrow">ONLINE-ARENA</span><h1>Arena</h1><p>${S.error==='net'?'Keine Verbindung – bitte prüfe dein Internet.':'Lade deine Duelle …'}</p></div>`}
  const o=ol(),act=S.duels.filter(d=>d.status==='active'),mine=act.filter(d=>stateOf(d).turn==='me'),wait=act.filter(d=>stateOf(d).turn!=='me'),done=S.duels.filter(d=>d.status==='done');
  const sec=(t,list,empty)=>`<section class="ol-sec"><h3>${t}</h3>${list.length?list.map(duelRow).join(''):`<p class="empty">${empty}</p>`}</section>`;
  return `<div class="page-heading"><span class="eyebrow">ONLINE-ARENA</span><h1>Arena</h1><p>${S.error==='net'?'⚠ Gerade keine Verbindung – angezeigt wird der letzte Stand.':'Fordere Freunde heraus – 6 Runden mit je 3 Fragen, ihr spielt abwechselnd.'}</p></div>
<button class="primary ol-new wide" id="olNew" ${act.length>=MAX_DUELS||o.lives<=0?'disabled':''}>⚔ &nbsp; Neues Duell <small>${o.lives<=0?'kein Online-Atem – oben antippen zum Kaufen':act.length+' von '+MAX_DUELS+' Duellen laufen'}</small></button>
${sec('Du bist dran',mine,'Gerade nichts zu tun – fordere jemanden heraus!')}${sec('Warte auf Gegner',wait,'Keine offenen Duelle.')}${sec('Beendet',done,'Noch keine beendeten Duelle.')}
<div class="ol-grid"><article class="card"><h3>Freunde</h3><p class="empty">Dein Name in der Arena: <b class="ol-code">${esc(acc.name)}</b></p><ul class="ol-friends">${S.friends.length?S.friends.map(f=>{const st=friendStats(f.id);return `<li>${avIcon(f.av,34)}<span><b>${esc(f.name)}</b><small>${st.w} Siege · ${st.l} Niederlagen</small></span></li>`}).join(''):'<li class="empty">Noch keine Freunde – suche nach einem Benutzernamen.</li>'}</ul>
<form id="olAdd" class="ol-add"><input class="name-input" id="olCode" placeholder="Benutzername suchen" maxlength="16"><button class="secondary" type="submit">Hinzufügen</button></form></article>
<article class="card"><h3>So funktioniert's</h3><ul class="ol-rules"><li>Sieg <b>+${REWARD.win}</b> · Unentschieden <b>+${REWARD.draw}</b> · Niederlage <b>+${REWARD.loss}</b> Münzen, dazu 2 pro richtiger Antwort</li><li>Ein verlorenes Duell kostet 1 Online-Atem</li><li>Online-Atem: 5 Stück, +1 pro Stunde</li><li>Höchstens ${MAX_DUELS} Duelle gleichzeitig</li><li>3 Tage nicht gespielt = Niederlage</li><li>Keine Hilfen im Online-Duell</li></ul>
<p class="empty">Deinen Online-Atem siehst du in der Arena oben statt des normalen Atems – in Violett.</p><button class="secondary" id="olBuy" ${o.lives>=OL_MAX?'disabled':''}>+1 Online-Atem · ${OL_PRICE} ${COIN}</button></article></div>`}
function friendStats(id){let w=0,l=0;for(const d of S.duels)if(d.opp.id===id&&d.status==='done'){const r=result(d);if(r==='win')w++;else if(r==='loss')l++}return{w,l}}

/* ---------- Duellseite ---------- */
function duelView(){const d=curDuel();if(!d)return arena();const s=stateOf(d),m=sum(d,'me'),o=sum(d,'opp'),res=d.status==='done'?result(d):null;
  const status=res?(res==='win'?'Gewonnen!':res==='loss'?'Verloren':'Unentschieden'):s.turn==='me'?'Du bist dran':esc(d.opp.name)+' spielt';
  const rows=d.rounds.map((R,i)=>{const c=R.cat&&cat(R.cat),hideOpp=full(R.opp)&&!full(R.me);
    return `<div class="dr ${i===s.r?'now':''}"><div class="balls">${[0,1,2].map(k=>ball(R.me[k])).join('')}</div><div class="dr-mid">${laurel(c?c.icon:i+1,c,62)}${c?`<small>${c.name}</small>`:''}</div><div class="balls">${[0,1,2].map(k=>ball(R.opp[k],hideOpp)).join('')}</div></div>`}).join('');
  let action,tip;
  if(res){action=`<button class="primary" id="olRematch">⟳ &nbsp; Revanche</button>`;tip=d.forfeit?(d.forfeit==='me'?'Die 3 Tage sind abgelaufen – das Duell zählt als verloren.':`${esc(d.opp.name)} hat 3 Tage nicht gespielt – du gewinnst!`):res!=='loss'?'Starker Kampf! Lust auf eine Revanche?':'Nicht aufgeben – beim nächsten Mal klappt es!'}
  else if(s.turn==='me'){action=`<button class="primary" id="olPlay">${s.choose?'Weiter &nbsp;›':'Runde '+(s.r+1)+' spielen &nbsp;›'}</button>`;tip=s.choose?'Du darfst die nächste Kategorie wählen!':'Spiel die Runde nach – danach wählst du die nächste Kategorie.'}
  else{action=`<button class="secondary" id="olRefresh">⟳ &nbsp; Aktualisieren</button>`;tip='Trainier ruhig weiter – ich sage dir Bescheid, wenn du dran bist!'}
  return `${MEDAL_DEFS}<section class="duel-board"><div class="db-top"><button class="ghost round-btn" data-nav="arena" aria-label="Zurück zur Arena">‹</button><h1 class="db-status">${status}</h1><span></span></div>
<div class="db-heads"><div>${avIcon(progress.avatar,76,'big')}<b>${esc(acc.name)}</b></div><strong>${m} – ${o}</strong><div>${avIcon(d.opp.av,76,'big')}<b>${esc(d.opp.name)}</b></div></div>
<div class="db-rounds">${rows}</div>${bubble(tip)}<div class="db-action">${action}</div></section>`}

/* ---------- Kategorie-Rad ---------- */
function arc(r,a0,a1){const p=a=>{const t=(a-90)*Math.PI/180;return [(r*Math.cos(t)).toFixed(2),(r*Math.sin(t)).toFixed(2)]};const [x0,y0]=p(a0),[x1,y1]=p(a1);return `M0 0L${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}Z`}
function pickPage(){const d=curDuel(),s=stateOf(d),R=d.rounds[s.r];
  if(!R.offer)R.offer=shuffle(OCATS()).slice(0,3).map(c=>c.id);
  const P=(r,a)=>{const t=(a-90)*Math.PI/180;return [r*Math.cos(t),r*Math.sin(t)]};
  const defs=R.offer.map((id,i)=>{const c=cat(id);return `<radialGradient id="cwG${i}" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(112)"><stop offset=".25" stop-color="#0d1730"/><stop offset=".62" stop-color="${c.border}"/><stop offset="1" stop-color="${c.accent}"/></radialGradient>`}).join('');
  const arcP=(r,from,to,sweep)=>{const [x0,y0]=P(r,from),[x1,y1]=P(r,to);return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 ${sweep} ${x1.toFixed(1)} ${y1.toFixed(1)}`};
  const segs=R.offer.map((id,i)=>{const c=cat(id),a0=i*120-60,a1=a0+120,mid=a0+60,[mx,my]=P(56,mid),low=((mid%360)+360)%360>90&&((mid%360)+360)%360<270;
    const tp=low?arcP(101,a1-4,a0+4,0):arcP(92,a0+4,a1-4,1);
    return `<g class="cw-seg" data-opick="${id}" role="button" tabindex="0" aria-label="${c.name}" style="--sc:${c.accent}"><path d="${arc(110,a0,a1)}" fill="url(#cwG${i})"/><path d="${arc(110,a0,a1)}" fill="url(#cwWave)" opacity=".2"/>
<path id="cwT${i}" d="${tp}" fill="none"/><text class="cw-name"><textPath href="#cwT${i}" startOffset="50%" text-anchor="middle">${c.name.replace('Die ','').toUpperCase()}</textPath></text>
<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="22" fill="#0b1426" stroke="#e8c67d" stroke-width="2"/><circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="18" fill="none" stroke="${c.accent}" stroke-opacity=".6" stroke-width="1"/>
<text x="${mx.toFixed(1)}" y="${(my+1).toFixed(1)}" class="cw-icon" fill="${c.accent}">${c.icon}</text></g>`}).join('');
  const seps=[-60,60,180].map(a=>{const [x,y]=P(110,a);return `<line x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="url(#cwRim)" stroke-width="3.5"/>`}).join('');
  let studs='';for(let i=0;i<18;i++){const [x,y]=P(118,i*20+10);studs+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="url(#cwStud)"/>`}
  return `<section class="pick-wrap"><div class="db-top"><button class="ghost round-btn" data-oduel="${d.id}" aria-label="Zurück">‹</button><h1 class="db-status">Runde ${s.r+1}</h1><span></span></div>
${bubble(`${esc(d.opp.name)} muss danach dieselben 3 Fragen beantworten.`)}
<h2 class="cw-title">Wähle eine Kategorie</h2>
<div class="cw-stage"><svg class="cat-wheel" viewBox="-132 -132 264 264" aria-label="Kategorie-Rad"><defs>${defs}
<pattern id="cwWave" width="14" height="7" patternUnits="userSpaceOnUse"><g fill="none" stroke="#fff3c4" stroke-width=".6"><path d="M0 7a7 7 0 0 1 14 0M2 7a5 5 0 0 1 10 0M4 7a3 3 0 0 1 6 0"/></g></pattern>
<linearGradient id="cwRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".35" stop-color="#d9ab5c"/><stop offset=".6" stop-color="#8a6327"/><stop offset="1" stop-color="#f3d38c"/></linearGradient>
<radialGradient id="cwStud" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffbe6"/><stop offset=".5" stop-color="#e2b866"/><stop offset="1" stop-color="#7a5520"/></radialGradient>
<clipPath id="cwHub"><circle r="25"/></clipPath></defs>
<circle r="128" fill="none" stroke="#e8c67d" stroke-opacity=".25" stroke-width="8" class="cw-glow"/>
<circle r="124" fill="url(#cwRim)"/><circle r="113" fill="#0b1120"/>${studs}
<g class="cw-spin">${segs}${seps}</g><circle r="110" fill="none" stroke="#e8c67d" stroke-width="2"/>
<circle r="30" fill="url(#cwRim)"/><circle r="26.5" fill="#0b1426"/><image href="assets/icon.jpg" x="-25" y="-25" width="50" height="50" clip-path="url(#cwHub)" preserveAspectRatio="xMidYMid slice"/></svg></div>
<p class="cw-hint">Tippe auf ein Feld</p></section>`}
function choose(id){const d=curDuel(),s=stateOf(d),R=d.rounds[s.r];if(R.cat||!R.offer||!R.offer.includes(id))return;
  document.querySelector('.cat-wheel')?.classList.add('chosen');document.querySelector(`.cw-seg[data-opick="${id}"]`)?.classList.add('sel');
  R.cat=id;R.chosenNow=true;R.qs=shuffle(baseData().filter(q=>q.cat===id)).slice(0,PER).map(q=>q.id);sound.effect('click');setTimeout(()=>startRound(d),800)}

/* ---------- Fragen ---------- */
function startRound(d){const s=stateOf(d),R=d.rounds[s.r];Q={duel:d.id,r:s.r,ids:R.qs,i:0,res:[],picks:[],answered:false,chosen:null,seconds:QUESTION_SECONDS,deadline:null,revealing:true,fit:null,choices:shuffle(data[R.qs[0]].choices),follow:full(R.opp),cat:R.chosenNow?R.cat:null};page='oquiz';render()}
/* Gleicher Aufbau wie das normale Quiz: Kopfzeile, Duell-Leiste, drehende Karte, Zeit, Antworten, Weiter */
function oquizPage(){const A=Q,d=curDuel(),q=data[A.ids[A.i]],c=cat(q.cat),answered=A.answered,valid=A.chosen===q.correct,R=d.rounds[A.r],rev=A.revealing&&!answered;
  const fb=answered?(valid?'✓ Richtig!':A.chosen===null?'Zeit abgelaufen!':'Leider falsch!'):'';
  const shown=A.i+(answered?1:0);
  const myDots=`<div class="q-dots" aria-hidden="true">${[0,1,2].map(i=>`<i class="${A.res[i]===true?'ok':A.res[i]===false?'bad':i===A.i?'now':''}"></i>`).join('')}</div>`;
  const opDots=`<div class="q-dots" aria-hidden="true">${[0,1,2].map(i=>`<i class="${A.follow&&i<shown?(R.opp[i]?'ok':'bad'):''}"></i>`).join('')}</div>`;
  const meScore=sum(d,'me')+A.res.filter(Boolean).length,opScore=sum(d,'opp')-(A.follow?R.opp.filter(Boolean).length:0)+(A.follow?R.opp.slice(0,shown).filter(Boolean).length:0);
  const oppPick=A.follow?R.oppPick[A.i]:null,cs=`--accent:${c.accent};--accent-border:${c.border};--glow:${c.glow};--qart:url(assets/${QART[CAT_ART[q.cat]]||'path.jpg'})`;
  return `<section class="quiz-shell qd adventure-quiz online-quiz"><div class="quiz-header"><button class="ghost" data-nav="arena">✕ &nbsp; <span>Verlassen</span></button><span class="oq-round">${c.icon} Runde ${A.r+1} von 6</span><span class="timer ${A.seconds<=5?'urgent':''} ${answered?'stopped':''}" id="timer" role="timer" aria-live="off"><span class="timer-clock" aria-hidden="true">◷</span> <b id="timerSeconds">${A.seconds} s</b></span></div>
<div class="vs-bar"><div class="vs-side">${avIcon(progress.avatar,40)}<div class="vs-info"><b>${esc(acc.name)}</b>${myDots}</div></div><div class="vs-mid"><small>Frage ${A.i+1} / 3</small><strong>${meScore} : ${opScore}</strong></div><div class="vs-side right"><div class="vs-info"><b>${esc(d.opp.name)}</b>${A.follow?opDots:'<small>spielt danach</small>'}</div>${avIcon(d.opp.av,40)}</div></div>
<article id="quizPanel" class="quiz-panel ${rev?'revealing':''} ${answered?'answered':''}"><div class="question-perspective"><div class="question-rotator"><div class="question-face q-face ${answered?(valid?'hit':'miss'):''}" style="${cs}"><div class="question-label">${c.icon} &nbsp;${c.name}</div><h1 class="question">${esc(q.q)}</h1>${answered?`<div class="q-feedback-in ${valid?'ok':'bad'}" aria-live="polite"><b>${fb}</b> ${esc(q.info)}</div>`:''}</div><div class="question-back"><img src="assets/icon.jpg" alt=""><span>Quiz no Yaiba</span></div></div></div>
<div class="countdown-wrap"><div class="countdown-label"><span>${rev?'Bereit machen':answered?'Runde läuft':'Verbleibende Zeit'}</span><span>✧ ${A.res.filter(Boolean).length} richtig</span></div><div class="countdown-track ${A.seconds<=5?'urgent':''} ${answered?'stopped':''}" id="countdownTrack" aria-hidden="true"><i id="countdownFill" style="width:${A.seconds/QUESTION_SECONDS*100}%"></i></div></div>
<div class="answers">${A.choices.map((ch,i)=>`<button class="answer ${answered?(ch===q.correct?'correct':ch===A.chosen?'wrong':''):''}" data-oanswer="${i}" ${answered||rev?'disabled':''}><span>${esc(ch)}</span>${answered&&ch===oppPick?`<span class="opp-pick" title="Antwort von ${esc(d.opp.name)}">${avatarSVG(d.opp.av,{view:'33 16 54 54',w:30,h:30})}</span>`:''}</button>`).join('')}</div>
<div class="quiz-actions">${answered?`<button class="primary auto-next" id="oNext">${A.i===2?'Runde beenden':'Nächste Frage'} &nbsp;›</button>`:'<div class="quiz-action-spacer"></div>'}</div></article></section>`}
let revealT=null;
function runIntro(){const A=Q;if(!A||!A.revealing||A.answered)return;clearTimeout(revealT);
  const go=()=>{if(page!=='oquiz'||Q!==A||A.answered)return;A.revealing=false;try{document.querySelectorAll('[data-oanswer]').forEach(b=>b.disabled=false);document.getElementById('quizPanel')?.classList.remove('revealing');const l=document.querySelector('.countdown-label span');if(l)l.textContent='Verbleibende Zeit'}catch{}oTimer()};
  if(typeof reduceMotion==='function'&&reduceMotion())go();else revealT=setTimeout(go,REVEAL_MS)}
let otick=null,onext=null;
function oTimer(){clearInterval(otick);const A=Q;A.deadline=A.deadline||Date.now()+QUESTION_SECONDS*1000;let prev=A.seconds;
  otick=setInterval(()=>{if(page!=='oquiz'||A.answered||Q!==A){clearInterval(otick);return}const rem=Math.max(0,A.deadline-Date.now());A.seconds=Math.ceil(rem/1000);
    const t=document.getElementById('timerSeconds'),f=document.getElementById('countdownFill');if(!t)return;
    if(A.seconds!==prev){t.textContent=A.seconds+' s';if(A.seconds>0&&A.seconds<=5)sound.effect('tick',A.seconds);prev=A.seconds}
    f.style.width=(rem/(QUESTION_SECONDS*1000)*100)+'%';document.getElementById('timer')?.classList.toggle('urgent',A.seconds<=5);
    if(rem<=0){clearInterval(otick);oAnswer(null)}},80)}
function oAnswer(i){const A=Q;if(!A||A.answered||A.revealing)return;clearInterval(otick);const q=data[A.ids[A.i]];A.answered=true;A.chosen=i===null?null:A.choices[i];const ok=A.chosen===q.correct;A.res[A.i]=ok;A.picks[A.i]=A.chosen;
  if(ok)progress.coins+=2;else if(typeof zap==='function')zap();sound.effect(ok?'correct':i===null?'timeout':'wrong');save();keepScrollRender();clearTimeout(onext);onext=setTimeout(oNext,AUTO_NEXT_MS+1200)}
function oNext(){clearTimeout(onext);const A=Q;if(!A||!A.answered||page!=='oquiz')return;
  if(A.i<2){A.i++;A.answered=false;A.chosen=null;A.seconds=QUESTION_SECONDS;A.deadline=null;A.revealing=true;A.fit=null;A.choices=shuffle(data[A.ids[A.i]].choices);keepScrollRender();runIntro();return}
  submitRound(A)}
async function submitRound(A,silent){
  const d=S.duels.find(x=>x.id===A.duel);Q=null;if(!d)return;
  const answers=[0,1,2].map(i=>({ok:A.res[i]===true,pick:A.picks[i]??null}));
  pending={duel:A.duel,round:A.r,cat:A.cat,qs:A.cat?A.ids:null,answers};
  const R=d.rounds[A.r];R.me=answers.map(a=>a.ok);delete R.chosenNow;
  await sendPending();
  if(silent)return;
  const nd=curDuel();if(nd&&nd.status==='done'&&lastEnd){page='oresult';render();sound.effect('finish');if(lastEnd.res==='win')setTimeout(()=>confetti(70),1700);return}
  const s=nd?stateOf(nd):{};roundDone={r:A.r,next:s.turn==='me'&&s.choose};page='oturn';render()}
async function sendPending(){if(!pending)return;const p=pending;
  try{const x=await rpc('qny_play',{...me(),p_duel:p.duel,p_round:p.round,p_cat:p.cat,p_qs:p.qs,p_answers:p.answers});pending=null;
    const nd=mapDuel(x),i=S.duels.findIndex(d=>d.id===nd.id);if(i>=0)S.duels[i]=nd;else S.duels.unshift(nd);settleFinished()}
  catch(e){if(/already|not_your_turn|finished/.test(e.code||''))pending=null;else toast('Keine Verbindung – deine Runde wird gesendet, sobald du wieder online bist.')}}
function turnPage(){const d=curDuel(),t=roundDone,R=d.rounds[t.r],c=cat(R.cat),m=R.me.filter(Boolean).length,o=R.opp.filter(Boolean).length,both=full(R.opp);
  return `${MEDAL_DEFS}<section class="turn-wrap"><h1 class="db-status">Runde ${t.r+1} geschafft</h1>
<article class="card turn-card"><div class="dr big"><div class="balls">${R.me.map(v=>ball(v)).join('')}</div><div class="dr-mid">${laurel(c.icon,c,80)}<small>${c.name}</small></div><div class="balls">${[0,1,2].map(k=>ball(R.opp[k])).join('')}</div></div>
<p class="turn-score">${both?`Du ${m} – ${o} ${esc(d.opp.name)}`:`Du hast ${m} von 3 richtig`}</p><p class="empty" style="text-align:center;margin:4px 0 0">Gesamt ${sum(d,'me')} – ${sum(d,'opp')}</p></article>
${bubble(pending?'Deine Runde wird gesendet, sobald du wieder Internet hast.':t.next?'Jetzt wählst du die nächste Kategorie!':`Jetzt ist ${esc(d.opp.name)} dran. Ich sage dir Bescheid, sobald du wieder spielen kannst.`)}
<div class="db-action"><button class="primary" id="${t.next&&!pending?'olChoose':'olBack'}">Weiter &nbsp;›</button></div></section>`}
function oresultPage(){const e=lastEnd;if(!e)return arena();return `<section class="oresult"><h1 class="db-status big">${e.res==='win'?'Glückwunsch!':e.res==='draw'?'Unentschieden!':'Knapp daneben!'}</h1>
<div class="or-heads"><div class="${e.res==='win'?'winner':''}">${avIcon(progress.avatar,92,'big')}<b>${esc(acc.name)}</b></div><strong>${e.me} – ${e.op}</strong><div class="${e.res==='loss'?'winner':''}">${avIcon(e.opp.av,92,'big')}<b>${esc(e.opp.name)}</b></div></div>
<p class="or-line">${e.res==='win'?'Du hast '+esc(e.opp.name)+' besiegt!':e.res==='draw'?'Ihr seid gleich stark.':esc(e.opp.name)+' war diesmal besser.'}</p>
<ul class="reward-list"><li><span>${e.res==='win'?'Duell gewonnen':e.res==='draw'?'Unentschieden':'Trostpreis'}</span><b>+${e.bonus} ${COIN}</b></li><li><span>${e.me} richtige Antworten</span><b>+${e.me*2} ${COIN}</b></li></ul>${e.lifeLost?'<p class="life-note">−1 Online-Atem</p>':''}
<div class="db-action"><button class="primary" data-nav="arena">Weiter &nbsp;›</button></div></section>`}

/* ---------- Dialog: neues Duell ---------- */
function newDuelDialog(){if(!S.friends.length){toast('Füge zuerst einen Freund über seinen Benutzernamen hinzu.');return}
  const o=document.createElement('div');o.className='confirm-overlay';
  o.innerHTML=`<div class="card confirm-box ol-dialog"><h3>Wen forderst du heraus?</h3>${S.friends.map((f,i)=>{const st=friendStats(f.id);return `<button class="ol-row" data-ofriend="${i}">${avIcon(f.av,38)}<span class="ol-row-mid"><b>${esc(f.name)}</b><small>${st.w} Siege · ${st.l} Niederlagen</small></span><span class="ol-go">⚔</span></button>`}).join('')}<div class="result-actions"><button class="secondary" data-oclose>Abbrechen</button></div></div>`;
  o.addEventListener('click',async e=>{e.stopPropagation();const f=e.target.closest('[data-ofriend]');if(f){o.remove();await startDuel(S.friends[+f.dataset.ofriend].id);return}if(e.target.closest('[data-oclose]')||e.target===o)o.remove()});document.body.appendChild(o)}
async function startDuel(oppId){try{const x=await rpc('qny_new_duel',{...me(),p_opp:oppId}),d=mapDuel(x);S.duels.unshift(d);cur=d.id;page='opick';render()}
  catch(e){toast(e.code==='too_many'?'Du hast schon 3 laufende Duelle.':'Das hat nicht geklappt – bitte prüfe dein Internet.')}}

/* ---------- Duellseite an Bildschirmhöhe anpassen ---------- */
function fitDuel(){const bd=document.querySelector('.duel-board');if(!bd||!bd.style)return;
  bd.classList.remove('compact','named');bd.style.setProperty('--rh','40px');
  const nav=document.querySelector('.mobile-nav'),navH=nav&&getComputedStyle(nav).display!=='none'?nav.getBoundingClientRect().height:0;
  const avail=()=>innerHeight-bd.getBoundingClientRect().top-navH-10,rowsH=()=>document.querySelector('.db-rounds').getBoundingClientRect().height;
  let rh=(avail()-(bd.getBoundingClientRect().height-rowsH()))/6;
  if(rh<38){bd.classList.add('compact');rh=(avail()-(bd.getBoundingClientRect().height-rowsH()))/6}
  if(rh>=64){bd.classList.add('named');rh-=8}rh=Math.max(24,Math.min(66,rh));bd.style.setProperty('--rh',rh.toFixed(1)+'px')}

/* ---------- Hilfsanzeigen ---------- */
function badge(){const n=acc&&S.loaded?myTurnCount():0;document.querySelectorAll('[data-nav="arena"]:not(.ghost),.mobile-nav [data-nav="duel"]').forEach(b=>{let s=b.querySelector('.ol-badge');if(!n){s&&s.remove();return}if(!s){s=document.createElement('span');s.className='ol-badge';b.appendChild(s)}s.textContent=n})}
function teaser(){if(!acc)return '';const n=S.loaded?myTurnCount():0;return n?`<p class="ol-turn-note">⚔ Du bist in ${n} ${n===1?'Online-Duell':'Online-Duellen'} dran!</p>`:''}

/* ---------- Push-Nachrichten (nur in der Android-App) ---------- */
let pushSetup=false;
async function setupPush(){const C=window.Capacitor,P=C&&C.Plugins&&C.Plugins.PushNotifications;
  if(pushSetup||!P||!acc||!ready()||(C.getPlatform&&C.getPlatform()!=='android'))return;pushSetup=true;
  try{
    P.addListener('registration',t=>{if(!t||!t.value)return;if(t.value===progress.pushToken&&progress.pushFor===acc.id)return;
      rpc('qny_set_push',{...me(),p_token:t.value}).then(()=>{progress.pushToken=t.value;progress.pushFor=acc.id;save()}).catch(()=>{})});
    P.addListener('pushNotificationReceived',()=>{refresh().then(()=>{badge();if(['home','arena','oduel'].includes(page))keepScrollRender()})});
    P.addListener('pushNotificationActionPerformed',()=>{refresh().then(()=>{if(page!=='oquiz')goTo('arena')})});
    let st=await P.checkPermissions();if(st.receive==='prompt'||st.receive==='prompt-with-rationale')st=await P.requestPermissions();
    if(st.receive!=='granted')return;await P.register();
  }catch(e){}}

/* ---------- Schnittstelle zu app.js ---------- */
const PAGES={oduel:duelView,opick:pickPage,oquiz:oquizPage,oturn:turnPage,oresult:oresultPage};
window.Online={
  pages:PAGES,arena,teaser,ready,
  isOnlinePage:p=>p in PAGES,isArenaPage:p=>ARENA_PAGES.includes(p)&&Boolean(acc)&&ready(),fillPill,
  after(p){badge();if(typeof updateLifePill==='function')updateLifePill();if(p==='oduel')fitDuel();if(p==='oquiz'&&Q&&typeof fitQuiz==='function')fitQuiz(Q);try{document.body.classList.toggle('fit-page',p==='oduel');document.body.classList.toggle('quiz-fit',p==='quiz'||p==='oquiz')}catch{}},
  arm(p){if(p==='oquiz'&&Q){if(Q.revealing)runIntro();else if(!Q.answered)oTimer()}},
  soundPage:p=>p==='oquiz'?'quiz':p,
  answered:()=>Boolean(Q&&Q.answered),
  /* Runde abbrechen: offene Fragen zählen als falsch */
  abort(){if(!Q)return;clearInterval(otick);clearTimeout(onext);const A=Q;for(let i=0;i<3;i++)if(A.res[i]===undefined){A.res[i]=false;A.picks[i]=null}submitRound(A,true)},
  refresh,badge
};
function poll(){if(document.hidden||!acc||!ready())return;
  if(pending){sendPending();return}
  if(['home','arena','oduel','duel'].includes(page))refresh().then(ch=>{badge();if(ch&&['home','arena','oduel'].includes(page)&&!(window.QnyMoonTransition&&QnyMoonTransition.busy))keepScrollRender()});}
if(typeof setInterval==='function'&&typeof document.addEventListener==='function'){
  pollTimer=setInterval(poll,POLL_MS);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
  setTimeout(()=>{if(acc&&ready()){refresh().then(()=>{badge();if(page==='home')keepScrollRender()});setupPush()}},1500);
}

/* ---------- Eingaben ---------- */
if(typeof document.addEventListener==='function'){
document.addEventListener('click',e=>{
  if(window.QnyMoonTransition&&QnyMoonTransition.busy)return;
  const seg=e.target.closest&&e.target.closest('[data-opick]');if(seg){e.stopImmediatePropagation();choose(seg.dataset.opick);return}
  const b=e.target.closest&&e.target.closest('button');if(!b)return;
  if(b.dataset.oduel){e.stopImmediatePropagation();cur=b.dataset.oduel;page='oduel';render();return}
  if(b.id==='olNew'){e.stopImmediatePropagation();newDuelDialog();return}
  const d=curDuel();
  if(b.id==='olPlay'&&d){e.stopImmediatePropagation();const s=stateOf(d);if(s.choose){page='opick';render()}else startRound(d);return}
  if(b.id==='olChoose'){e.stopImmediatePropagation();page='opick';render();return}
  if(b.id==='olBack'){e.stopImmediatePropagation();page='oduel';render();return}
  if(b.id==='olRefresh'){e.stopImmediatePropagation();b.disabled=true;refresh().then(()=>keepScrollRender());return}
  if(b.dataset.oanswer!==undefined){e.stopImmediatePropagation();oAnswer(+b.dataset.oanswer);return}
  if(b.id==='oNext'){e.stopImmediatePropagation();oNext();return}
  if(b.id==='olRematch'&&d){e.stopImmediatePropagation();if(S.duels.filter(x=>x.status==='active').length>=MAX_DUELS){toast('Du hast schon 3 laufende Duelle.');return}if(ol().lives<=0){toast('Kein Online-Atem mehr – warte oder kaufe einen im Laden der Arena.');return}startDuel(d.opp.id);return}
  if(b.id==='olBuy'||(b.id==='lifePill'&&ARENA_PAGES.includes(page))){e.stopImmediatePropagation();if(page==='oquiz')return;buyOl();return}
},true);
document.addEventListener('keydown',e=>{const seg=e.target.closest&&e.target.closest('[data-opick]');if(seg&&(e.key==='Enter'||e.key===' ')){e.preventDefault();choose(seg.dataset.opick)}});
document.addEventListener('submit',async e=>{
  if(e.target.id==='olLogin'){e.preventDefault();const v=document.getElementById('olName').value.trim();if(!nameState.ok||nameState.v.trim()!==v)return;
    const go=document.getElementById('olGo');go.disabled=true;go.textContent='Einen Moment …';
    try{const r=await rpc('qny_register',{p_name:v,p_avatar:progress.avatar||{}});acc={id:r.id,secret:r.secret,name:r.name};saveAcc();progress.name=r.name;save();S.loaded=false;await refresh();keepScrollRender();toast('Willkommen in der Arena, '+r.name+'!');setupPush()}
    catch(err){toast(/name_taken|duplicate/.test(err.code||'')?'Der Name ist leider gerade vergeben worden.':'Keine Verbindung zum Server.');keepScrollRender()}}
  if(e.target.id==='olAdd'){e.preventDefault();const inp=document.getElementById('olCode'),v=inp.value.trim();if(!v)return;
    if(v.toLowerCase()===acc.name.toLowerCase()){toast('Das bist du selbst 😉');return}
    try{const f=await rpc('qny_add_friend',{...me(),p_name:v});toast(f.name+' ist jetzt dein Freund!');await refresh();keepScrollRender()}
    catch(err){toast(/not_found/.test(err.code||'')?`Niemand mit dem Namen „${v}“ gefunden.`:'Keine Verbindung zum Server.')}}
},true);
document.addEventListener('input',e=>{if(e.target.id==='olName')checkName(e.target.value)});
}
})();
