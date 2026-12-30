const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const seasonData = { ...(window.UFL_SEASONS || { 's1-6v6': window.UFL_SEASON }) };
const internationalKey = 's1-internationals';
const competitions = {
  's3-6v6': {season:3,division:'6v6',game:'FC27'},
  's3-10v10': {season:3,division:'10v10',game:'FC27'},
  's2-6v6': { season: 2, division: '6v6', game: 'FC27' },
  's2-10v10': { season: 2, division: '10v10', game: 'FC27' },
  's1-6v6': { season: 1, division: '6v6', game: 'FC26', archived: true },
  's1-10v10': { season: 1, division: '10v10', game: 'FC26', archived: true, unavailable: true },
  [internationalKey]: { season: 1, division: 'Internationals', game: 'Intercontinental Cup' }
};
const state = { competition: 's2-6v6', selectedSeason: 2, selectedDivision: '6v6', mode: 'simple', simpleWeek: 1, detailWeek: 1, simplePeriod: 'weekly', detailPeriod: 'weekly' };
let season;
let teamByKey;
let teams;
let matchupClubAliases = {};
const nativePicks=key=>/^s(?:3|league_[\w-]{1,80})-(6v6|10v10)$/.test(key);
function useCompetition(key, requestedWeek) {
  state.competition = key;
  const config = competitions[key];
  state.selectedSeason = config.season;
  state.selectedDivision = config.division;
  season = seasonData[key] || { teams: {}, standings: [], weeks: [] };
  teamByKey = Object.fromEntries(Object.entries(season.teams || {}).map(([teamKey,[name,logo]]) => [teamKey,{key:teamKey,name,logo}]));
  teams = Object.values(teamByKey);
  matchupClubAliases = config.season === 2 && typeof leagueRosterClubAliases === 'function'
    ? leagueRosterClubAliases(config.division, season) : {};
  const unfinished = day => day.matches.some(match => match[3] === null || match[4] === null);
  const dated = (season.weeks || []).filter(day => unfinished(day) && !day.datePending);
  const next = dated.filter(day => day.scheduledAt * 1000 > Date.now()).sort((a,b) => a.scheduledAt-b.scheduledAt)[0] || (key === internationalKey ? null : dated[0]);
  const currentWeek = season.weeks?.some(day => day.week === requestedWeek)
    ? requestedWeek
    : next?.week ?? season.weeks?.at(-1)?.week ?? 1;
  state.simpleWeek = currentWeek;
  state.detailWeek = currentWeek;
}
function selectCompetition(key, requestedWeek) {
  if(!competitions[key]&&nativePicks(key)){const division=key.split('-').at(-1);competitions[key]={division,season:key.slice(1,-(division.length+1)),game:'UFL'};}
  if (!competitions[key]) return;
  const international = key === internationalKey;
  useCompetition(key, requestedWeek);
  leaderboardEntries = [];
  const setActive = (button, active) => {
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  };
  $$('[data-pickem-season]').forEach(button => setActive(button, !international && button.dataset.pickemSeason === String(state.selectedSeason)));
  $$('[data-pickem-division]').forEach(button => setActive(button, !international && button.dataset.pickemDivision === state.selectedDivision));
  setActive($('[data-pickem-internationals]'), international);
  $('.competition-division-switch').hidden = international;
}
useCompetition(state.competition);
const rosters = {
  ARS:['Saka','Ødegaard','Rice','Havertz'], CHE:['Palmer','Jackson','Fernández','Caicedo'], LIV:['Salah','Díaz','Szoboszlai','Mac Allister'],
  MCI:['Haaland','Foden','De Bruyne','Rodri'], MUN:['Fernandes','Rashford','Garnacho','Højlund'], NEW:['Isak','Gordon','Guimarães','Tonali'],
  TOT:['Son','Maddison','Kulusevski','Johnson'], WHU:['Bowen','Kudus','Paquetá','Ward-Prowse']
};
const entries = [];
let authState = { authenticated: false, user: null };
let leaderboardEntries = [];
const serverBallots = new Map();
const saveNotices = new Map();
function ballotSignature(ballot){return JSON.stringify([Object.entries(ballot?.picks||{}).sort(([a],[b])=>a.localeCompare(b)),ballot?.tiebreaker===''||ballot?.tiebreaker==null?'':Number(ballot.tiebreaker)]);}
function displayedBallot(){const picks={};$$('[data-choice].selected').forEach(b=>picks[b.dataset.match]=b.dataset.choice);return {picks,tiebreaker:$('#tiebreaker').value};}
function updateSaveState(){
 const key=ballotKey(state.competition,state.simpleWeek),server=serverBallots.get(key),current=displayedBallot();
 const saved=Boolean(Object.keys(server?.picks||{}).length)&&ballotSignature(current)===ballotSignature(server);
 const notice=saveNotices.get(key),status=$('#save-status'),button=$('#save-simple'),day=weekData(state.simpleWeek),locked=day.datePending||(nativePicks(state.competition)&&day.matches.some(m=>m[3]!==null))||Date.now()>=(day.pickemLocksAt??day.scheduledAt)*1000||fixturesForWeek(state.simpleWeek).every(f=>Number.isFinite(f.hs)&&Number.isFinite(f.as));
 status.dataset.state=notice?.kind||(saved?'saved':'unsaved');
 status.textContent=notice?.message||(saved?'Saved ballot · Synced to your UFL account.':Object.keys(current.picks).length?'Unsaved changes · Selections are not submitted until you save.':'No saved ballot · Choose your picks, then save.');
 $('#progress-top').textContent=$('#progress-label').textContent+' · '+(saved?'Saved ballot':notice?.kind==='saving'?'Saving…':'Unsaved ballot');
 button.disabled=locked||saved||notice?.kind==='saving'||notice?.blocked===true;
 if(!locked)button.textContent=saved?'Ballot saved':notice?.kind==='saving'?'Saving…':authState.authenticated?'Save shared ballot':'Sign in to submit';
}
const escapeHtml = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const badge = team => `<img class="team-badge team-logo" src="${team.logo}" alt="${escapeHtml(team.name)} crest" loading="lazy">`;

function weekData(week) { return season.weeks?.find(item => item.week === week) || season.weeks?.[0] || null; }
function fixturesForWeek(week) {
  return (weekData(week)?.matches || []).map(([id,home,away,hs,as,kickoff,round,sourceId]) => ({
    id: String(id), home: teamByKey[home], away: teamByKey[away], hs, as, kickoff, round,
    url: nativePicks(state.competition)?'/schedules?season='+state.selectedSeason+'&division='+state.selectedDivision+'&match='+id:`https://ufl.virtualarena.app/matches/${sourceId ?? id}`
  }));
}
function ballotLabel(day) {
  if (state.competition === internationalKey) return 'Match night';
  return day.rounds ? 'Matchday' : 'Week';
}
function weekTabs(target,selected,type){
 if(type==='simple'){
  const index=season.weeks.findIndex(week=>week.week===selected);
  const label=week=>{const complete=week.matches.every(m=>m[3]!==null&&m[4]!==null);return complete?'Final':nativePicks(state.competition)&&week.matches.some(m=>m[3]!==null)?'Locked':week.datePending?'Date TBC':Date.now()>=(week.pickemLocksAt??week.scheduledAt)*1000?'Locked':'Open';};
  const pickerLabel = state.competition === internationalKey ? 'Choose match night' : 'Choose matchday';
  $(target).innerHTML='<label class="matchday-picker">'+pickerLabel+'<select id="pickem-matchday">'+season.weeks.map(week=>'<option value="'+week.week+'" '+(week.week===selected?'selected':'')+'>'+ballotLabel(week)+' '+week.week+' · '+label(week)+' · '+escapeHtml(formatKickoff(week.week))+'</option>').join('')+'</select></label><div class="pickem-week-actions"><button data-simple-week="'+(season.weeks[index-1]?.week||selected)+'" '+(index<=0?'disabled':'')+'>← Previous</button><button data-simple-week="'+(season.weeks[index+1]?.week||selected)+'" '+(index>=season.weeks.length-1?'disabled':'')+'>Next →</button></div>';
  return;
 }
 $(target).innerHTML=season.weeks.map(week=>'<button data-'+type+'-week="'+week.week+'">'+week.week+'</button>').join('');
}
function formatKickoff(week) { const data=weekData(week);return data?.datePending?(data.date||'Date to be confirmed'):data?.scheduledAt&&window.UFLTime?window.UFLTime.format(data.scheduledAt*1000):data?.date||'Date to be announced'; }
function fixtureKickoff(week,fixture){if(weekData(week)?.datePending)return formatKickoff(week);if(fixture.kickoff&&window.UFLTime)return window.UFLTime.format(fixture.kickoff*1000);return weekData(week)?.rounds?.find(round=>round.scheduledAt===fixture.kickoff)?.date||formatKickoff(week);}
function byesForWeek(week){return (weekData(week)?.byes||[]).map(bye=>`${teamByKey[bye.team]?.name||bye.team} — BYE in round ${bye.round}`).join(' · ');}
function clubUrl(team) {
  const key = encodeURIComponent(matchupClubAliases[team.key] || team.key);
  return state.competition === internationalKey ? '/internationals/teams/' + key
    : `/clubs/${key}?season=${state.selectedSeason}&division=${state.selectedDivision}`;
}
const ballotKey = (competition, week) => `${competition}:${Number(week)}`;
function readDraft(week){
 try{const draft=JSON.parse(sessionStorage.getItem('ufl-pickem-draft:'+ballotKey(state.competition,week))||'null');if(!draft||Date.now()-draft.at<0||Date.now()-draft.at>86400000)return null;
 const ids=new Set(fixturesForWeek(week).map(f=>f.id));const picks=Object.fromEntries(Object.entries(draft.picks||{}).filter(([id,choice])=>ids.has(id)&&['home','draw','away'].includes(choice)));
 const tiebreaker=draft.tiebreaker!==''&&Number.isInteger(Number(draft.tiebreaker))&&Number(draft.tiebreaker)>=0&&Number(draft.tiebreaker)<=30?Number(draft.tiebreaker):'';
 return {picks,tiebreaker};}catch{return null;}
}
function rememberDraft(){
 const picks={};$$('[data-choice].selected').forEach(b=>picks[b.dataset.match]=b.dataset.choice);
 try{sessionStorage.setItem('ufl-pickem-draft:'+ballotKey(state.competition,state.simpleWeek),JSON.stringify({picks,tiebreaker:$('#tiebreaker').value,at:Date.now()}));}catch{}
}
function loginDestination() {
  const selection = state.competition === internationalKey ? {competition: internationalKey}
    : {season: state.selectedSeason, division: state.selectedDivision};
  return '/account?returnTo=' + encodeURIComponent('/pickems?' + new URLSearchParams({...selection, matchday:state.simpleWeek}));
}
function getBallot(week) { return readDraft(week)||serverBallots.get(ballotKey(state.competition, week))||{}; }
function showToast(message) { const toast=$('#toast'); toast.textContent=message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>toast.classList.remove('show'),2400); }


function showSaveStatus(message,kind='error',key=ballotKey(state.competition,state.simpleWeek)){
 saveNotices.set(key,{message,kind});
 if(key!==ballotKey(state.competition,state.simpleWeek))return;
 const status=$('#save-status');status.textContent=message;status.dataset.state=kind;
 showToast(message);
}
async function saveSimpleBallot(){
 if(!authState.authenticated){rememberDraft();window.top.location.assign(loginDestination());return;}
 const button=$('#save-simple');if(button.disabled)return;
 const competition=state.competition,week=state.simpleWeek,picks={};
 $$('[data-choice].selected').forEach(b=>picks[b.dataset.match]=b.dataset.choice);
 const total=fixturesForWeek(week).length;
 if(Object.keys(picks).length!==total)return showSaveStatus('Choose a result for all '+total+' matches before saving.');
 const rawGoals=$('#tiebreaker').value,goals=Number(rawGoals);
 if(rawGoals===''||!Number.isInteger(goals)||goals<0||goals>30)return showSaveStatus('Enter a whole-number total-goals tiebreaker from 0 to 30.');
 button.disabled=true;button.textContent='Saving…';showSaveStatus('Saving your ballot…','saving');
 const stillHere=()=>state.competition===competition&&state.simpleWeek===week;
 try{
  const response=await fetch('/api/pickems/ballot',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({competition,week,picks,tiebreaker:goals})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.ok!==true){
   showSaveStatus(result.error||'The server did not confirm this save. Your selections are still here; please try again.','error',ballotKey(competition,week));
   return;
  }
  try{sessionStorage.removeItem('ufl-pickem-draft:'+ballotKey(competition,week));}catch{}
  serverBallots.set(ballotKey(competition,week),{picks,tiebreaker:goals});
  showSaveStatus('Saved to your UFL account. These picks will remain after a refresh.','saved',ballotKey(competition,week));if(stillHere())await loadLeaderboard();
 }catch{
  showSaveStatus('Could not reach the server. Nothing was confirmed saved. Your selections are still here; please try again.','error',ballotKey(competition,week));
 }finally{
  if(stillHere()){if(saveNotices.get(ballotKey(competition,week))?.kind==='saving')saveNotices.delete(ballotKey(competition,week));updateSaveState();}
 }
}

function renderSimple() {
  // Preserve server-confirmed and failure state across rerenders.
  const week = state.simpleWeek, data = weekData(week), fixtures = fixturesForWeek(week);
  if (!data || !fixtures.length) return;
  if (hasMatchupRosters()) updateMatchupOptions(fixtures);
  const complete = fixtures.every(f => f.hs !== null && f.as !== null);
  const open = !complete && !(nativePicks(state.competition)&&data.matches.some(m=>m[3]!==null)) && !data.datePending && Date.now() < (data.pickemLocksAt ?? data.scheduledAt) * 1000, saved = getBallot(week);
  $('#ballot-deadline').textContent=complete?'Final results · voting is closed':data.datePending?(data.date+' · Voting is not open.'):data.pickemLocksAt?'Voting closed at the original deadline · New kickoff '+formatKickoff(week):open?'Your whole ballot locks '+formatKickoff(week):'Voting locked '+formatKickoff(week)+' · awaiting official results';
  const label = ballotLabel(data);
  weekTabs('#simple-weeks',week,'simple'); $('#simple-title').textContent=`${label === 'Week' ? 'Gameweek' : label} ${week} · ${fixtures.length} match${fixtures.length===1?'':'es'}`;
  $('#simple-status').textContent=open?'Voting open':complete?'Final · voting closed':data.datePending?'Date to be confirmed':'Voting closed'; $('#simple-status').className=`status ${open?'open':'closed'}`;
  $('#live-badge').innerHTML=`<i></i> ${label.toUpperCase()} ${week} · ${open?'OPEN':complete?'FINAL':data.datePending?'DATE TBC':'LOCKED'}`;
  $('#simple-fixtures').innerHTML=fixtures.map((f,i)=>{
    const result=complete?(f.hs>f.as?'home':f.hs<f.as?'away':'draw'):null, chosen=saved.picks?.[f.id];
    const cls=choice=>`${choice===chosen?' selected':''}${complete&&choice===chosen?(choice===result?' correct':' incorrect'):''}`;
    return `<article class="simple-match"><header><span>${f.round?`Round ${f.round}`:`Match ${i+1}`} · ${fixtureKickoff(week,f)}</span><a href="${f.url}" target="_blank" rel="noopener noreferrer">${complete?`Final ${f.hs}–${f.as}`:open?'Pick one':data.datePending?'Date TBC':'Awaiting result'} ↗</a></header><div>
      <button data-choice="home" data-match="${f.id}" class="${cls('home')}" ${open?'':'disabled'}>${badge(f.home)}<span><strong>${escapeHtml(f.home.name)}</strong><small>Home win</small></span></button>
      <button data-choice="draw" data-match="${f.id}" class="draw${cls('draw')}" ${open?'':'disabled'}><b>×</b><span><strong>Draw</strong><small>Level</small></span></button>
      <button data-choice="away" data-match="${f.id}" class="${cls('away')}" ${open?'':'disabled'}>${badge(f.away)}<span><strong>${escapeHtml(f.away.name)}</strong><small>Away win</small></span></button>
    </div><footer class="fixture-club-links"><a href="${clubUrl(f.home)}" target="_top">${escapeHtml(f.home.name)} squad →</a><a href="${clubUrl(f.away)}" target="_top">${escapeHtml(f.away.name)} squad →</a></footer></article>`;
  }).join('');
  const byeNote=byesForWeek(week);if(byeNote)$('#simple-fixtures').insertAdjacentHTML('beforeend',`<p class="pickem-byes">${escapeHtml(byeNote)}. No prediction needed.</p>`);
  const featured=fixtures.at(-1), finalTotal=complete?featured.hs+featured.as:null; $('#tb-question').textContent=`Total goals in ${featured.home.name} vs ${featured.away.name}?`; $('#tb-lock').textContent=complete?`Final total: ${finalTotal} · Your pick: ${saved.tiebreaker??'—'}`:data.pickemLocksAt?'Voting closed at the original deadline':data.datePending?'Voting is paused until the date is confirmed':`Entire ${state.competition === internationalKey ? 'match night' : 'matchday'} locks ${formatKickoff(week)}`;
  $('#tiebreaker').value=saved.tiebreaker??(complete?finalTotal:''); $('#tiebreaker').disabled=!open; $('#save-simple').disabled=!open; $('#save-simple').textContent=open?(authState.authenticated?'Save shared ballot':'Sign in to submit'):complete?`${state.competition === internationalKey ? label : 'Week'} ${week} final`:data.datePending?'Date to be confirmed':`${state.competition === internationalKey ? label : 'Week'} ${week} locked`;
  $('#account-state').innerHTML=authState.authenticated?`Signed in as <strong>${escapeHtml(authState.user.displayName)}</strong> · choose your picks, then save your ballot to sync them across devices.`:`<a href="${loginDestination()}" target="_top" data-pickem-signin>Sign in with Discord</a> to save picks across devices and appear on the shared leaderboard.`;
  updateProgress(); renderSimpleLeaders(); renderActivity(open);
}
function updateProgress(){ const total=fixturesForWeek(state.simpleWeek).length, count=new Set($$('[data-choice].selected').map(b=>b.dataset.match)).size; $('#progress-label').textContent=`${count}/${total} picks made`; $('#progress-top').textContent=`${count}/${total} picks selected · save your ballot when ready`; $$('[data-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.classList.contains('selected')))); $('#progress-bar').style.width=`${total?count/total*100:0}%`; updateSaveState(); }
function renderSimpleLeaders(){
  $('#simple-leader-title').textContent=`${competitions[state.competition].division} standings`;
  $('#standings-origin').textContent = state.competition === internationalKey ? 'UFL Internationals' : nativePicks(state.competition)?'UFL worker results':'Virtual Arena';
  const source=$('#standings-source');if(source)source.href=season.standingsSource||season.seriesSource||'#';
  $('#simple-leaders').innerHTML=season.standings.map(([key,played,wins,draws,losses,gf,ga,gd,points],index)=>{
    const team=teamByKey[key];
    return `<a class="standing-row" href="${season.standingsSource}" target="_blank" rel="noopener noreferrer"><b>${index+1}</b>${badge(team)}<p><strong>${escapeHtml(team.name)}</strong><small>${wins}W · ${draws}D · ${losses}L</small></p><span>${played}</span><span>${gd>0?'+':''}${gd}</span><strong>${points}</strong></a>`;
  }).join('');
}
function renderActivity(){
  const international = state.competition === internationalKey;
  const labels = international ? ['Match night', 'Cup'] : ['Week', 'Season'];
  $('#pickem-leader-title').textContent = state.simplePeriod === 'weekly' ? `${labels[0]} ${state.simpleWeek} leaders` : `${labels[1]} leaders`;
  for (const button of $$('[data-leader-scope]')) {
    const weekly = button.dataset.leaderScope === 'weekly';
    button.textContent = weekly ? (international ? labels[0] : 'Weekly') : labels[1];
    button.classList.toggle('active', button.dataset.leaderScope === state.simplePeriod);
  }
  $('#activity').innerHTML=leaderboardEntries.length?leaderboardEntries.map(entry=>`<div class="activity-row"><span class="avatar">${entry.avatarUrl?`<img src="${escapeHtml(entry.avatarUrl)}" alt="">`:escapeHtml(entry.displayName.slice(0,2).toUpperCase())}</span><p><strong>${escapeHtml(entry.displayName)}</strong><small>@${escapeHtml(entry.username)} · ${entry.picksMade} picks${state.simplePeriod==='weekly'&&entry.tiebreaker!==null?` · TB ${entry.tiebreaker}${entry.tiebreakerDiff!==null?entry.tiebreakerDiff===0?' (exact)':` (off ${entry.tiebreakerDiff})`:''}`:''}</small></p><b>${entry.score} pt${entry.score===1?'':'s'}</b></div>`).join(''):'<p class="empty-community">No scored community ballots yet. Be the first Unc on the board.</p>';
}
async function loadAuth(){
  try { const response=await fetch('/api/auth/session',{credentials:'same-origin'}); authState=response.ok?await response.json():authState; }
  catch { authState={authenticated:false,user:null}; }
}
async function loadBallot(week){
  if(!authState.authenticated)return;
  const competition=state.competition,key=ballotKey(competition,week);
  try{const response=await fetch(`/api/pickems/ballot?competition=${encodeURIComponent(competition)}&week=${week}`,{credentials:'same-origin'});if(!response.ok)throw Error();serverBallots.set(key,await response.json());if(saveNotices.get(key)?.blocked)saveNotices.delete(key);}
  catch{saveNotices.set(key,{kind:'error',blocked:true,message:'Saved ballot could not be loaded. Your account ballot is unchanged. Reload Pick’ems before editing or submitting.'});}
}
async function loadLeaderboard(){
  const {competition, simplePeriod, simpleWeek} = state;
  const query = new URLSearchParams({competition});
  if (simplePeriod === 'weekly') query.set('week', simpleWeek);
  let entries = [];
  try {
    const response = await fetch(`/api/pickems/leaderboard?${query}`);
    if (response.ok) entries = (await response.json()).entries || [];
  } catch {}
  if (competition !== state.competition || simplePeriod !== state.simplePeriod ||
      (simplePeriod === 'weekly' && simpleWeek !== state.simpleWeek)) return;
  leaderboardEntries = entries;
  renderActivity();
}
function leaderRow(rank,name,handle,value,last){ return `<div class="leader-row ${rank===0?'leader':''}"><b>${rank+1}</b><span class="avatar">${name.slice(0,2).toUpperCase()}</span><p><strong>${name}</strong><small>${handle}</small></p><strong>${value}</strong><span>${last}</span></div>`; }

function renderDetail(){
  const week=state.detailWeek, open=week===10, fixtures=fixturesForWeek(week,teams.slice(0,8));
  weekTabs('#detail-weeks',week,'detail'); $('#detail-title').textContent=`Gameweek ${week} · 4 matches`; $('#detail-status').textContent=open?'Voting open':'Scored · voting closed'; $('#detail-status').className=`status ${open?'open':'closed'}`;
  $('#detail-fixtures').innerHTML=fixtures.map((f,i)=>{
    const saved=getBallot(`ufl-detail-${f.id}`), players=[...(rosters[f.home.short]||['Player 1','Player 2']),...(rosters[f.away.short]||['Player 3','Player 4'])];
    const options=(selected='')=>players.map(p=>`<option ${p===selected?'selected':''}>${escapeHtml(p)}</option>`).join('');
    const field=(label,key)=>`<label><span>${label}</span><div><select data-player="${key}" ${open?'':'disabled'}>${options(saved.players?.[key])}</select><select data-threshold="${key}" ${open?'':'disabled'}><option>1+</option><option ${saved.thresholds?.[key]==='2+'?'selected':''}>2+</option></select></div></label>`;
    return `<article class="detail-card" data-detail-card="${f.id}"><header><span>${open?'● VOTING OPEN':`FINAL · ${f.hs}–${f.as}`}</span><small>${formatKickoff(week,i)}</small></header><div class="score-call"><div>${badge(f.home)}<strong>${f.home.name}</strong></div><label><span>Your score</span><div><input data-home type="number" min="0" value="${saved.home??2}" ${open?'':'disabled'}><b>—</b><input data-away type="number" min="0" value="${saved.away??1}" ${open?'':'disabled'}></div></label><div>${badge(f.away)}<strong>${f.away.name}</strong></div></div><div class="player-grid">${field('Scorer 1','s1')}${field('Scorer 2','s2')}${field('Assist 1','a1')}${field('Assist 2','a2')}</div><div class="double-note"><b>2×</b><span><strong>One Double Down per match</strong><small>A 2+ player call doubles the point.</small></span></div><footer><span>${saved.saved?'Ballot saved on this device':'Demo ballot · not submitted'}</span>${open?`<button class="primary" data-save-detail="${f.id}">Save picks</button>`:''}</footer></article>`;
  }).join(''); renderDetailLeaders();
}
function renderDetailLeaders(){ const season=state.detailPeriod==='season'; $('#detail-leader-title').textContent=season?'Season leaderboard':`Week ${state.detailWeek}`; $$('[data-detail-period]').forEach(b=>b.classList.toggle('active',b.dataset.detailPeriod===state.detailPeriod)); $('#detail-leaders').innerHTML=entries.slice(0,5).map((e,i)=>leaderRow(i,e[0],e[1],season?e[4]:Math.max(4,35-i*3),season?e[5]+7-i:e[5])).join(''); }

function navigatePickems(competition, {matchday, currentDivision} = {}) {
  if (window.parent !== window) {
    window.parent.postMessage({type:'ufl-pickems-navigation',competition,currentDivision,matchday},location.origin);
    return;
  }
  const params = window.UFLPickemsLocation.competitionParams(competition);
  if (!params) return;
  if (matchday) params.set('matchday',matchday);
  history.pushState({},'',location.pathname+'?'+params);
}

async function selectMatchday(week) {
  if (week === state.simpleWeek) return;
  const competition = state.competition;
  state.simpleWeek = week;
  navigatePickems(competition,{matchday:week});
  await Promise.all([loadBallot(week),loadLeaderboard()]);
  if (competition === state.competition && week === state.simpleWeek) renderSimple();
}

document.addEventListener('click',async event=>{
  if(event.target.closest('[data-pickem-signin]'))rememberDraft();
  const seasonButton = event.target.closest('[data-pickem-season]');
  const divisionButton = event.target.closest('[data-pickem-division]');
  const internationalButton = event.target.closest('[data-pickem-internationals]');
  if (seasonButton || divisionButton || internationalButton) {
    if(divisionButton&&String(state.selectedSeason).startsWith('league_')&&divisionButton.dataset.pickemDivision!==state.selectedDivision){
      if (window.parent !== window) navigatePickems(null,{currentDivision:divisionButton.dataset.pickemDivision});
      else location.assign('/pickems?season=current&division='+divisionButton.dataset.pickemDivision);
      return;
    }
    const seasonNumber = seasonButton?.dataset.pickemSeason || state.selectedSeason;
    const division = divisionButton?.dataset.pickemDivision || (state.selectedDivision === '10v10' ? '10v10' : '6v6');
    const competition = internationalButton ? internationalKey : `s${seasonNumber}-${division}`;
    if (competition === state.competition) return;
    navigatePickems(competition);
    if (window.parent !== window) return;
    selectCompetition(competition);
    await renderCompetition();
    return;
  }
  const mode=event.target.closest('[data-mode]'); if(mode){state.mode=mode.dataset.mode; $$('[data-mode]').forEach(b=>b.classList.toggle('active',b===mode)); $$('[data-pane]').forEach(p=>p.classList.toggle('active',p.dataset.pane===state.mode)); $('#subtitle').textContent=state.mode==='simple'?'Pick the winner or a draw across the scheduled matches.':'Call scores, scorers, assists, and your Double Down.'; window.parent.postMessage({type:'ufl-app-resize'},window.location.origin);}
  const sw=event.target.closest('[data-simple-week]'); if(sw)await selectMatchday(Number(sw.dataset.simpleWeek));
  const dw=event.target.closest('[data-detail-week]'); if(dw){state.detailWeek=Number(dw.dataset.detailWeek);renderDetail();}
  const choice=event.target.closest('[data-choice]'); if(choice&&!choice.disabled){$$(`[data-match="${choice.dataset.match}"]`).forEach(b=>b.classList.remove('selected'));choice.classList.add('selected');if(!saveNotices.get(ballotKey(state.competition,state.simpleWeek))?.blocked)saveNotices.delete(ballotKey(state.competition,state.simpleWeek));rememberDraft();updateProgress();}
  const sp=event.target.closest('[data-simple-period]'); if(sp){state.simplePeriod=sp.dataset.simplePeriod;renderSimpleLeaders();}
  const scope=event.target.closest('[data-leader-scope]');if(scope){state.simplePeriod=scope.dataset.leaderScope;await loadLeaderboard();}
  const dp=event.target.closest('[data-detail-period]'); if(dp){state.detailPeriod=dp.dataset.detailPeriod;renderDetailLeaders();}
  if(event.target.closest('#save-simple'))await saveSimpleBallot();
  const save=event.target.closest('[data-save-detail]');if(save){const card=save.closest('[data-detail-card]'),players={},thresholds={};$$('[data-player]',card).forEach(s=>players[s.dataset.player]=s.value);$$('[data-threshold]',card).forEach(s=>thresholds[s.dataset.threshold]=s.value);localStorage.setItem(`ufl-detail-${save.dataset.saveDetail}`,JSON.stringify({home:$('[data-home]',card).value,away:$('[data-away]',card).value,players,thresholds,saved:true}));save.textContent='Saved ✓';showToast('Detailed picks saved.');}
});
document.addEventListener('change',event=>{if(event.target.matches('[data-threshold]')&&event.target.value==='2+'){$$('[data-threshold]',event.target.closest('.detail-card')).forEach(s=>{if(s!==event.target)s.value='1+';});}});
function hasMatchupRosters() {
  return state.competition === internationalKey || state.selectedSeason===2 || nativePicks(state.competition);
}
let clubRosterRequest;
function loadClubRosterNames() {
  clubRosterRequest ??= fetch('/api/league-rosters', {cache:'no-store'}).then(async response => {
    if (!response.ok) throw new Error('Club rosters unavailable');
    const {players} = await response.json();
    return Object.fromEntries(['6v6','10v10'].map(division => {
      const namesByClub = new Map();
      for (const {club, name} of players[division]) {
        if (!club) continue;
        if (!namesByClub.has(club)) namesByClub.set(club, []);
        namesByClub.get(club).push(name);
      }
      return [division, namesByClub];
    }));
  }).catch(error => {
    clubRosterRequest = null;
    throw error;
  });
  return clubRosterRequest;
}
async function renderMatchupRosters(fixtures = fixturesForWeek(state.simpleWeek)) {
  const select = $('#pickem-roster-match');
  const selectedId = select.value;
  const fixture = fixtures.find(match => match.id === selectedId);
  const squads = $('#pickem-roster-squads');
  squads.hidden = !fixture;
  if (!fixture) {
    squads.replaceChildren();
    return;
  }

  const {competition, selectedDivision, simpleWeek} = state;
  let clubNames;
  let unavailable = false;
  if (competition !== internationalKey && !nativePicks(competition)) {
    squads.textContent = 'Loading club rosters…';
    try {
      clubNames = (await loadClubRosterNames())[selectedDivision];
    } catch {
      unavailable = true;
    }
    if (state.competition !== competition || state.simpleWeek !== simpleWeek || select.value !== selectedId) return;
  }
  squads.innerHTML = [fixture.home, fixture.away].map(team => {
    const names = competition === internationalKey || nativePicks(competition) ? season.rosters?.[team.key] ?? []
      : clubNames?.get(matchupClubAliases[team.key] || team.key) ?? [];
    const roster = names.length
      ? '<ul>' + names.map(name => '<li>' + escapeHtml(name) + '</li>').join('') + '</ul>'
      : `<p class="helper">${unavailable ? 'Roster unavailable.' : 'No players listed yet.'}</p>`;
    const name = escapeHtml(team.name);
    return `<section><h3>${name}</h3>${roster}<a class="source-link" href="${clubUrl(team)}" target="_top" aria-label="View ${name} squad">View squad ↗</a></section>`;
  }).join('');
}
function updateMatchupOptions(fixtures) {
  const select = $('#pickem-roster-match');
  if (!select) return;
  const previous = select.value;
  select.replaceChildren(new Option('Choose a matchup', ''), ...fixtures.map(({home, away, id, round}) =>
    new Option(`${home.name} vs ${away.name}${round ? ` · Round ${round}` : ''}`, id)));
  if (fixtures.some(match => match.id === previous)) select.value = previous;
  renderMatchupRosters(fixtures);
}
function setupMatchupSidebar() {
  const panel = $('#pickem-roster-panel');
  const sidebar = $('#pickem-sidebar');
  if (!panel || !sidebar) return;
  const wide = window.matchMedia('(min-width: 951px)');
  const inline = $('#pickem-roster-inline');
  const placePanel = () => {
    if (wide.matches) sidebar.prepend(panel);
    else inline.append(panel);
  };
  placePanel();
  wide.addEventListener('change', placePanel);

  const frame = window.frameElement;
  if (!frame) return;
  const host = frame.ownerDocument.defaultView;
  const header = frame.ownerDocument.querySelector('.site-header');
  let animationFrame = null;
  const syncPosition = () => {
    animationFrame = null;
    if (!wide.matches || panel.hidden || !frame.isConnected) return;
    // The site scrolls around the full-height iframe, so use its visible top.
    const inset = Math.max(0, header?.getBoundingClientRect().bottom ?? 0) + 16;
    const frameTop = frame.getBoundingClientRect().top;
    sidebar.style.setProperty('--pickem-visible-top', `${Math.max(16, inset - frameTop)}px`);
    sidebar.style.setProperty('--pickem-visible-height', `${Math.max(0, host.innerHeight - inset - 16)}px`);
  };
  const schedulePosition = () => {
    if (animationFrame === null) animationFrame = host.requestAnimationFrame(syncPosition);
  };
  const listen = () => {
    host.addEventListener('scroll', schedulePosition, {passive:true});
    host.addEventListener('resize', schedulePosition);
    schedulePosition();
  };
  listen();
  window.addEventListener('pageshow', listen);
  window.addEventListener('pagehide', () => {
    host.removeEventListener('scroll', schedulePosition);
    host.removeEventListener('resize', schedulePosition);
    if (animationFrame !== null) host.cancelAnimationFrame(animationFrame);
    animationFrame = null;
  });
  wide.addEventListener('change', schedulePosition);
  new ResizeObserver(schedulePosition).observe(panel);
}
let competitionRender = 0;
async function renderCompetition(requestedWeek){
  const renderId = ++competitionRender, competition = state.competition;
  const config = competitions[competition], international = competition === internationalKey;
  const pane = $('[data-competition-pane="pickems"]'), future = $('#future-competition'), loading = $('#pickems-loading');
  pane.hidden = future.hidden = true;
  loading.hidden = false;
  loading.textContent = 'Loading your matchday…';
  if (international || !config.archived) {
    try {
      const response = await fetch('/api/league/approved?competition='+encodeURIComponent(competition),{cache:'no-store'});
      if (!response.ok) throw new Error('Approved Pick’ems unavailable');
      const snapshot = await response.json();
      if (renderId !== competitionRender) return;
      seasonData[competition] = snapshot;
      useCompetition(competition, requestedWeek);
    } catch {
      if (renderId === competitionRender) {
        loading.replaceChildren(document.createTextNode('Approved matchday data is temporarily unavailable. '));
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = 'Try again';
        retry.addEventListener('click', () => renderCompetition(requestedWeek));
        loading.append(retry);
      }
      return;
    }
  }
  const ready = Boolean(season.weeks?.length);
  if(String(config.season).startsWith('league_')){const last=$('[data-pickem-season="3"]');let button=$('[data-current-pickem-season]');if(!button&&last){button=last.cloneNode(false);button.dataset.currentPickemSeason='';last.after(button);}if(button){button.dataset.pickemSeason=config.season;button.textContent=season.seasonName||'Current season';button.classList.add('active');button.setAttribute('aria-pressed','true');}}
  const seasonLabel=nativePicks(competition)?season.seasonName||'Current season':'UFL Season '+config.season;
  $('#pickem-calendar-heading').textContent = international ? 'Intercontinental Cup match nights' : 'Official matchweeks';
  $('#pickem-international-calendar').hidden = !international;
  const rosterPanel = $('#pickem-roster-panel');
  if (rosterPanel) rosterPanel.hidden = !hasMatchupRosters();
  if (international) {
    const dates = season.calendarDates ? `The FC27 Internationals calendar has ${season.calendarDates} scheduled dates.` : 'Internationals runs throughout FC27.';
    $('#pickem-calendar-note').textContent = `${dates} The ballots below cover confirmed Intercontinental Cup league fixtures. Knockouts, Euro / Copa, and World Cup dates are listed in the full calendar.`;
  }
  const syncedLabel = $('#data-source');
  if (syncedLabel) syncedLabel.textContent = international ? 'UFL Internationals · official fixtures'
    : nativePicks(competition)?'UFL · accepted worker results': season.syncedAt ? `Virtual Arena · synced ${new Date(season.syncedAt).toLocaleString()}` : 'Virtual Arena · awaiting first sync';
  if(ready){
    $('#subtitle').textContent=international
      ? 'Pick the result of each match on a night’s ballot. The ballot covers both rounds when scheduled and locks at the night’s first kickoff.'
      : config.archived?'Season 1 is closed and preserved here with its final results and leaderboard.':`Pick every ${config.division} match across both rounds. The full matchday ballot locks at the first kickoff; BYEs need no pick. Times use your display timezone, labelled beside each kickoff.`;
    $('#live-badge').innerHTML=`<i></i> ${international?'INTERCONTINENTAL CUP':config.archived?'ARCHIVED':`${config.division} · ${escapeHtml(seasonLabel)}`}`;
    $('#season-heading').textContent=international?'UFL Internationals · FC27':`${config.game} · ${seasonLabel}${config.archived?' · Archive':''}`;
    await Promise.all([loadBallot(state.simpleWeek),loadLeaderboard()]);
    if (renderId !== competitionRender) return;
    renderSimple();
  }else{
    const registered=season.teamDetails?.length||0;
    $('#future-mark').textContent=String(config.season).startsWith('league_')?'UFL':`S${config.season}`;
    $('#future-kicker').textContent=`${config.game} · ${config.unavailable?'League history':'Official season feeds connected'}`;
    $('#future-title').textContent=`${seasonLabel} · ${config.division} Pick’ems`;
    $('#future-copy').textContent=config.unavailable
      ? `${config.division} was not contested in ${seasonLabel}, so there are no fixtures or Pick’ems to archive in this division.`
      : nativePicks(competition)?'Ballots will appear when this division is active and its matchdays are scheduled.': `The ${config.division} competition is connected to Virtual Arena${registered?` with ${registered} registered team${registered===1?'':'s'}`:''}. Pick’ems will open automatically when the official schedule is published.`;
    $('#live-badge').innerHTML=`<i></i> ${config.unavailable?'ARCHIVED':`${config.division} · REGISTRATION`}`;
    $('#subtitle').textContent=config.unavailable?`Season ${config.season} ${config.division} was not contested.`:`${seasonLabel} ${config.division} is ready for teams and fixtures.`;
  }
  pane.hidden = !ready;
  future.hidden = ready;
  loading.hidden = true;
  window.parent.postMessage({type:'ufl-app-resize'},window.location.origin);
}
document.addEventListener('change',async event=>{
 if (event.target.id === 'pickem-roster-match') {
   renderMatchupRosters();
   window.parent.postMessage({type:'ufl-app-resize'},window.location.origin);
   return;
 }
 if(event.target.id!=='pickem-matchday')return;
 await selectMatchday(Number(event.target.value));
});
async function initialize(loadSession=true){
 const params=new URLSearchParams(location.search);
 window.UFLPickemsLocation.normalizeCompetition(params);
 const seasonNumber = /^league_[\w-]{1,80}$/.test(params.get('season')||'')?params.get('season'):params.get('season') === '3' ? 3 : params.get('season') === '1' ? 1 : 2;
 const division = params.get('division') === '10v10' ? '10v10' : '6v6';
 const requestedWeek=Number(params.get('matchday'));
 selectCompetition(params.get('competition') === internationalKey ? internationalKey : `s${seasonNumber}-${division}`, requestedWeek);
 if (loadSession) await loadAuth();
 await renderCompetition(requestedWeek);
}
window.addEventListener('popstate',()=>initialize(false));
document.addEventListener('input',event=>{if(event.target.id==='tiebreaker'){if(!saveNotices.get(ballotKey(state.competition,state.simpleWeek))?.blocked)saveNotices.delete(ballotKey(state.competition,state.simpleWeek));rememberDraft();updateSaveState();}});
window.addEventListener('ufl-timezone-change',()=>{if(season.weeks?.length)renderSimple();});
let checkingCalendar = false;
async function checkBallotCalendar(){
  const competition=state.competition, renderId=competitionRender;
  if(checkingCalendar||document.hidden||(!['s2-6v6','s2-10v10'].includes(competition)&&!nativePicks(competition))||!season.weeks?.length)return;
  checkingCalendar=true;
  try{
    const response=await fetch('/api/league/approved?competition='+competition,{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.ok)return;
    const updated=await response.json();
    if(renderId!==competitionRender||competition!==state.competition||(nativePicks(competition)?updated.revision===season.revision&&updated.leagueId===season.leagueId:!(updated.calendarRevision>(season.calendarRevision||0))))return;
    const week=state.simpleWeek;
    seasonData[competition]=updated;if(nativePicks(competition)){await renderCompetition(week);return;}useCompetition(competition,week);renderSimple();
  }catch{/* Keep the visible ballot until the next successful refresh. */}
  finally{checkingCalendar=false;}
}
document.addEventListener('visibilitychange',checkBallotCalendar);
setInterval(checkBallotCalendar,60000);
window.UFLTime?.control(document.querySelector('.competition-switch-stack'));
setupMatchupSidebar();
initialize().catch(()=>{const loading=$('#pickems-loading');loading.hidden=false;loading.innerHTML='Matchday could not be loaded. <a href="">Reload Pick’ems</a>';});
