import {statsLocked} from './competition-rules.js';
import {matchClockLabel,matchUsesOvertime} from './league-results.js?v=20261209-clock';
import {installLeagueNightPicker} from './league-night-picker.js?v=20261204-ea-history';
import {DETAIL_FIELDS,PLAYER_POSITIONS,numeric,matchAwardWinner} from './league-player-stats.js';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

const managementViews=new Map();
export function workshopMatchdays(draft,now=Date.now()){
 const accepted=new Set((draft.acceptedResults||[]).map(r=>r.fixtureId)),pending=new Set((draft.pendingResults||[]).map(p=>p.fixtureId)),groups=new Map();
 for(const f of [...draft.fixtures].sort((a,b)=>a.startsAt-b.startsAt||a.id.localeCompare(b.id))){
  const date=f.datePending?'date-tbc':f.date||new Intl.DateTimeFormat('en-CA',{timeZone:draft.settings.timeZone||'America/Chicago'}).format(f.startsAt);
  if(!groups.has(date))groups.set(date,{date,fixtures:[],played:0,missing:0,review:0,upcoming:0});
  const g=groups.get(date),status=accepted.has(f.id)?'played':pending.has(f.id)?'review':f.datePending?'upcoming':Number(f.startsAt)+7200000<now?'missing':'upcoming';
  g.fixtures.push({fixture:f,status});g[status]++;
 }
 return [...groups.values()];
}

export function renderMatchManagement(host,draft,onCorrect,onReport){
 const page=host.closest('.league-page')||host;
 if(!document.querySelector('#match-management-css')){const css=document.createElement('link');css.id='match-management-css';css.rel='stylesheet';css.href='/league-suite-assets/league-match-management.css?v=20261209-mobile-scoring';document.head.append(css);}

 const groups=workshopMatchdays(draft),now=Date.now(),current=groups.find(g=>g.date!=='date-tbc'&&Math.max(...g.fixtures.map(x=>x.fixture.startsAt))+7200000>=now)||groups.at(-1);
 const key=draft.settings.serverLeagueId||draft.settings.workspaceId||draft.settings.trialSchedule||draft.settings.league,view=managementViews.get(key)||{status:'',query:'',open:null,fixtures:new Set()};
 const requested=new URLSearchParams(location.search),target=draft.fixtures.find(f=>f.id===requested.get('fixture'));if(target&&!managementViews.has(key))view.open=new Set([target.date]);
 const attention=groups.reduce((n,g)=>n+g.missing+g.review,0),section=document.createElement('section');section.className='match-management';
 section.innerHTML='<h3>Match centre & corrections</h3><p>Choose a matchnight, then open a fixture to inspect or edit its score and human-player stats. EA originals and protected manual corrections are retained.</p><div class="management-quick-actions"><button type="button" data-current-night>Current / next matchnight</button><button type="button" data-missing-matches>Missing results ('+attention+')</button><button type="button" data-all-nights>All matchnights</button></div><nav class="management-date-shortcuts" aria-label="Workshop schedule dates"></nav><div class="management-filters"><label>Find a match<input type="search" placeholder="Team name" data-find-match></label><label>Results<select data-management-status><option value="">All matches</option><option value="missing">Missing / needs review</option><option value="review">Needs review</option><option value="played">Completed</option><option value="upcoming">Upcoming / in progress</option></select></label></div><p data-management-count role="status"></p><div data-match-list></div>';
 const containers=new Map(),statuses=new Map(),cards=new Map(),list=section.querySelector('[data-match-list]'),dateNav=section.querySelector('.management-date-shortcuts');
 for(const g of groups){
  const group=document.createElement('details');group.className='management-matchday';group.dataset.date=g.date;group.open=view.open?view.open.has(g.date):g===current;
  const dateLabel=g.date==='date-tbc'?'Date to be confirmed':new Date(g.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  group.innerHTML='<summary><strong>'+esc(dateLabel)+'</strong><span>'+g.played+' final · '+(g.missing+g.review)+' missing / review · '+g.upcoming+' upcoming</span></summary><div data-day-matches></div>';
  containers.set(g.date,group);for(const x of g.fixtures)statuses.set(x.fixture.id,{status:x.status,date:g.date});
  const jump=document.createElement('button');jump.type='button';jump.textContent=dateLabel;jump.dataset.managementDate=g.date;dateNav.append(jump);list.append(group);
 }

 const acceptedByFixture=new Map((draft.acceptedResults||[]).map(result=>[result.fixtureId,result]));
 const pendingByFixture=new Map((draft.pendingResults||[]).map(result=>[result.fixtureId,result]));
 for(const fixture of draft.fixtures){const accepted=acceptedByFixture.get(fixture.id),pending=!accepted&&pendingByFixture.get(fixture.id);const result=accepted||pending?.candidates[0];const card=document.createElement('details');card.className='match-centre-card';card.dataset.search=`${fixture.home.name} ${fixture.away.name}`.toLowerCase();card.dataset.matchStatus=statuses.get(fixture.id).status;card.dataset.matchFixture=fixture.id;cards.set(fixture.id,card);card.innerHTML=`<summary>${esc(fixture.home.name)} <strong>${result?`${result.homeScore} – ${result.awayScore}`:'Pending'}</strong> ${esc(fixture.away.name)} <small>Round ${fixture.round||fixture.week} · ${pending?'Needs review · not counted':result?.correction?'Manually corrected':result?'EA imported':'Awaiting result'}</small></summary><div data-match-content></div>`;
  const winner=matchAwardWinner(accepted);
  if(winner){const award=document.createElement('small');award.textContent='★ '+winner.name+' · Man of the Match';card.querySelector('summary').append(award);}
  const group=containers.get(statuses.get(fixture.id).date);
  group.querySelector('[data-day-matches]').append(card);
  const open=()=>{if(!card.open)return;if(!card.dataset.editorMounted){card.dataset.editorMounted='true';mountEditor(card,fixture,accepted,pending);}};
  card.addEventListener('toggle',()=>{if(card.open)view.fixtures.add(fixture.id);else view.fixtures.delete(fixture.id);open();});
  if(view.fixtures.has(fixture.id)||fixture===target){group.open=true;card.open=true;open();}
 }

 function mountEditor(card,fixture,accepted,pending){
  let result=accepted||pending?.candidates[0];
  const body=card.querySelector('[data-match-content]');body.innerHTML=`<p>${fixture.datePending?'Date to be confirmed':(globalThis.UFLTime?.format(fixture.startsAt)||new Date(fixture.startsAt).toLocaleString())} · EA match ${esc(result?.matchId||'not linked')} <span data-ea-clock></span></p>${result?.correction?`<p class="workshop-warning">Correction: ${esc(result.correction.reason)}${result.correction.statsReview?' · Player stats need review':''}</p>`:''}<form class="match-correction-form"><div class="workshop-pair"><label>${esc(fixture.home.name)} score<input name="homeScore" type="number" min="0" max="100" required value="${result?.homeScore??''}"></label><label>${esc(fixture.away.name)} score<input name="awayScore" type="number" min="0" max="100" required value="${result?.awayScore??''}"></label></div><label>Match finish<select name="finish"><option value="regular">Regulation</option><option value="extraTime">Overtime</option></select></label><label>Administrative forfeit<select name="awardForfeit"><option value="">Use entered result</option><option value="home">Award ${esc(fixture.home.name)} a ${draft.settings.competitionRules?.forfeitScore??3}–0 win</option><option value="away">Award ${esc(fixture.away.name)} a ${draft.settings.competitionRules?.forfeitScore??3}–0 win</option></select></label><small data-scoring-source></small><div data-team-stats></div><fieldset><legend>Add a human player if missing</legend><div class="workshop-pair"><label>Team<select data-add-team><option value="${esc(fixture.home.id)}">${esc(fixture.home.name)}</option><option value="${esc(fixture.away.id)}">${esc(fixture.away.name)}</option></select></label><label>EA player ID / manual identifier<input data-add-id maxlength="100"></label><label>Player name<input data-add-name maxlength="100"></label></div><button type="button" data-add-player>Add player row</button></fieldset><label>Correction reason<textarea name="reason" required minlength="5" maxlength="500" placeholder="Explain the score/stat correction and evidence"></textarea></label><label><input type="checkbox" name="statsReview" ${result?.correction?.statsReview?'checked':''}> Player stats still require review</label><label>Save destination<select name="destination"><option value="local">This device only · private draft</option><option value="online">Shared workshop · owner/admin required</option></select></label><button class="button button-primary">Save match correction</button><p role="status" data-save-status></p></form>`;
  const form=body.querySelector('form'),tables=new Map();
  if(fixture===target){
   const link=host.closest('.league-page')?.querySelector('[data-matchday-back]');
   if(link){
    const back=link.cloneNode(true);delete back.dataset.matchdayBack;
    back.onclick=event=>{if(!event.button&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey){event.preventDefault();link.click();}};
    body.prepend(back);
   }
  }
  const leagueId=draft.settings.serverLeagueId||draft.settings.trialSchedule;
  const hasNightPicker=!fixture.datePending&&leagueId&&fixture.home.eaClubId&&fixture.away.eaClubId;
  let usingNightCandidate=false;
  function showFinish(record){
   const scoring = matchUsesOvertime(record??{}) ? 'extraTime' : 'regular';
   form.elements.finish.value = scoring;
   form.elements.finish.dataset.initialScoring = scoring;
   form.querySelector('[data-scoring-source]').textContent =
    record?.finish==='auto' ? 'Scoring detected from the EA clock.' :
    record?.finish==='extraTime'||record?.finish==='regular' ? 'Scoring set by staff or review.' : '';
   body.querySelector('[data-ea-clock]').textContent=record?` · ${matchClockLabel(record.secondsPlayed)}${matchUsesOvertime(record)?' · OT':''}`:'';
  }
  showFinish(result);
  if(accepted?.forfeitAward){const note=document.createElement('p');note.textContent='Recorded administrative forfeit · '+fixture[accepted.forfeitAward].name+' awarded the win.';form.before(note);}
  let entered;
  form.elements.awardForfeit.onchange=()=>{
   const {awardForfeit,homeScore,awayScore,finish}=form.elements,award=awardForfeit.value;
   if(award){
    entered??=[homeScore.value,awayScore.value,finish.value];
    homeScore.value=award==='home'?draft.settings.competitionRules?.forfeitScore??3:0;
    awayScore.value=award==='away'?draft.settings.competitionRules?.forfeitScore??3:0;finish.value='regular';
   }else if(entered){[homeScore.value,awayScore.value,finish.value]=entered;entered=null;}
   homeScore.readOnly=awayScore.readOnly=finish.disabled=!!award;
  };
  form.addEventListener('input',event=>{form.dataset.unsaved='true';if(event.target===form.elements.destination)updateSaveLabel();if(event.target.closest('[data-team-stats]'))renderPlayerSummary();});
  if(pending){const notice=document.createElement('p');notice.className='workshop-warning';notice.textContent='Reason flagged · '+pending.reason+' Review an EA record before this fixture counts.';form.before(notice);if(!hasNightPicker){const label=document.createElement('label');label.textContent='EA record to review (changing this reloads score and player rows)';const select=document.createElement('select');for(const candidate of pending.candidates){const option=document.createElement('option');option.value=candidate.matchId;option.textContent=`${candidate.homeScore}–${candidate.awayScore} · ${(globalThis.UFLTime?.format(candidate.timestamp)||new Date(candidate.timestamp).toLocaleString())} · ${candidate.matchId}`;select.append(option);}label.append(select);form.before(label);form.elements.destination.value='online';select.onchange=()=>{result=pending.candidates.find(c=>c.matchId===select.value);showSelectedScore();form.elements.homeScore.value=result.homeScore;form.elements.awayScore.value=result.awayScore;for(const tbody of tables.values())tbody.replaceChildren();for(const team of [fixture.home,fixture.away])for(const p of result.appearances||[])if(p.teamId===team.id)appendPlayer(team,p);form.dataset.unsaved='true';renderPlayerSummary();updateSaveLabel();};}form.elements.destination.value='online';}
  function appendPlayer(team,p){const row=document.createElement('tr');row.dataset.playerId=p.playerId;row.dataset.teamId=team.id;row.innerHTML=`<td><input type="checkbox" data-include checked aria-label="Include ${esc(p.name)}"></td><td><input data-name maxlength="100" value="${esc(p.name)}" aria-label="Player name"></td><td><select data-position aria-label="Played position">${PLAYER_POSITIONS.map(pos=>`<option ${pos===(p.position||'UNK')?'selected':''}>${pos}</option>`).join('')}</select></td>${['rating','goals','assists',...DETAIL_FIELDS].map(k=>`<td><input type="number" min="0" ${k==='rating'?'max="10" step="0.1"':'step="1"'} data-stat="${k}" aria-label="${esc(p.name)} ${k}" value="${p[k]??p.details?.[k]??''}" placeholder="—"></td>`).join('')}`;tables.get(team.id).append(row);}
  for(const team of [fixture.home,fixture.away]){const panel=document.createElement('section');panel.innerHTML=`<h4>${esc(team.name)}</h4><div class="match-stats-scroll"><table><thead><tr>${['Played','Player','Position','Rating','Goals','Assists',...DETAIL_FIELDS].map(k=>`<th>${esc(k)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;form.querySelector('[data-team-stats]').append(panel);tables.set(team.id,panel.querySelector('tbody'));for(const p of result?.appearances||[])if(p.teamId===team.id)appendPlayer(team,p);}
  const stats=form.querySelector('[data-team-stats]'),playerEditor=document.createElement('details');
  playerEditor.className='match-review-tools';playerEditor.innerHTML='<summary>Player stats &amp; roster edits</summary>';
  const addPlayer=form.querySelector('fieldset');
  stats.before(playerEditor);playerEditor.append(stats,addPlayer,form.elements.statsReview.closest('label'));
  const initialStats=JSON.stringify(readAppearances());
  const locked=statsLocked(draft.settings,accepted);
  if(locked){

   const notice=document.createElement('p');notice.textContent='The posting window has closed. Staff can still correct player stats with a reason.';playerEditor.before(notice);
  }
  const overview=document.createElement('section');overview.className='match-player-overview';playerEditor.before(overview);
  function showSelectedScore(){showFinish(result);card.querySelector(':scope > summary strong').textContent=result.homeScore+' – '+result.awayScore;}
  function readAppearances(){
   return [...form.querySelectorAll('tr[data-player-id]')].filter(r=>r.querySelector('[data-include]').checked).map(row=>{
    const stats=Object.fromEntries([...row.querySelectorAll('[data-stat]')].map(input=>[input.dataset.stat,numeric(input.value)]));
    return {playerId:row.dataset.playerId,teamId:row.dataset.teamId,name:row.querySelector('[data-name]').value.trim(),position:row.querySelector('[data-position]').value,rating:stats.rating,goals:stats.goals,assists:stats.assists,details:Object.fromEntries(DETAIL_FIELDS.map(k=>[k,stats[k]]))};
   });
  }
  function renderPlayerSummary(){
   const players=readAppearances();
   overview.innerHTML=[fixture.home,fixture.away].map(team=>{
    const rows=players.filter(p=>p.teamId===team.id);
    return `<section><h4>${esc(team.name)}</h4>${rows.length?`<ul>${rows.map(p=>`<li><strong>${esc(p.name)}</strong><span>${p.rating??'—'} rating · ${p.goals??'—'} G · ${p.assists??'—'} A</span></li>`).join('')}</ul>`:'<p>No player stats on this record.</p>'}</section>`;
   }).join('');
  }
  function updateSaveLabel(){
   const shared=form.elements.destination.value==='online';
   form.querySelector('.button-primary').textContent=shared?'Save result to shared league':'Save result on this device';
  }
  renderPlayerSummary();
  updateSaveLabel();
  form.elements.destination.closest('label').classList.add('match-save-destination');
  form.elements.reason.closest('label').classList.add('match-correction-reason');
  form.querySelector('[data-add-player]').onclick=()=>{const id=form.querySelector('[data-add-id]').value.trim(),name=form.querySelector('[data-add-name]').value.trim();if(!id||!name)return onReport('Enter a player identifier and name.');if([...form.querySelectorAll('tr[data-player-id]')].some(r=>r.dataset.playerId===id))return onReport('That player already has a row.');const team=[fixture.home,fixture.away].find(t=>t.id===form.querySelector('[data-add-team]').value);appendPlayer(team,{playerId:id,name,position:'UNK'});form.dataset.unsaved='true';renderPlayerSummary();};
  if(hasNightPicker)installLeagueNightPicker({card,form,fixture,leagueId,accepted,pending,choose(candidate,archived){
    form.elements.awardForfeit.value='';form.elements.awardForfeit.onchange();usingNightCandidate=archived;result=candidate;showSelectedScore();
    form.elements.homeScore.value=candidate.homeScore;form.elements.awayScore.value=candidate.awayScore;
    showFinish(candidate);form.elements.statsReview.checked=Boolean(candidate.flagged);
    form.elements.destination.value='online';form.elements.destination.disabled=archived;
    for(const tbody of tables.values())tbody.replaceChildren();
    for(const team of [fixture.home,fixture.away])for(const player of candidate.appearances||[])if(player.teamId===team.id)appendPlayer(team,player);
    form.dataset.unsaved='true';
    updateSaveLabel();renderPlayerSummary();
  }});
  form.onsubmit=async event=>{
   event.preventDefault();
   const button=form.querySelector('.button-primary'),status=form.querySelector('[data-save-status]'),destination=form.elements.destination.value;
   button.disabled=true;
   try{
    view.fixtures.add(fixture.id);
    await onCorrect(fixture.id,{awardForfeit:form.elements.awardForfeit.value,acceptNight:usingNightCandidate&&!form.elements.awardForfeit.value,acceptPending:!!pending&&!usingNightCandidate&&!form.elements.awardForfeit.value,eaMatchId:result?.matchId,reviewKey:result?.reviewKey,homeScore:form.elements.homeScore.value,awayScore:form.elements.awayScore.value,finish:result?.finish==='auto'&&form.elements.finish.value===form.elements.finish.dataset.initialScoring?'auto':form.elements.finish.value,reason:form.elements.reason.value,statsReview:form.elements.awardForfeit.value?!!accepted?.correction?.statsReview:form.elements.statsReview.checked,...(locked&&JSON.stringify(readAppearances())===initialStats?{}:{appearances:form.elements.awardForfeit.value?accepted?.appearances??[]:readAppearances()})},destination);
    delete form.dataset.unsaved;
    const updated=[...page.querySelectorAll('[data-match-fixture]')].find(el=>el.dataset.matchFixture===fixture.id);
    const feedback=updated&&!updated.hidden&&!updated.closest('.management-matchday')?.hidden?updated.querySelector('[data-save-status]'):page.querySelector('[data-management-count]');
    (feedback||status).textContent=destination==='online'?'Saved to the shared league. Check Matchday for public result status.':'Saved as a draft on this device.';
   }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  };
  if(result?.eaOriginal){const original=document.createElement('details');original.innerHTML='<summary>Original EA record & correction history</summary>';const pre=document.createElement('pre');pre.textContent=JSON.stringify({original:result.eaOriginal,history:result.history},null,2);original.append(pre);body.append(original);}
 }

 const search=section.querySelector('[data-find-match]'),status=section.querySelector('[data-management-status]');
 search.value=view.query;status.value=view.status;
 const remember=()=>{view.query=search.value;view.status=status.value;view.open=new Set([...containers].filter(([,g])=>g.open).map(([date])=>date));managementViews.set(key,view);};
 const apply=()=>{let visible=0;for(const card of cards.values()){const matchesStatus=!status.value||(status.value==='missing'?['missing','review'].includes(card.dataset.matchStatus):card.dataset.matchStatus===status.value);card.hidden=!(matchesStatus&&card.dataset.search.includes(search.value.toLowerCase()));if(!card.hidden)visible++;}
  for(const group of containers.values()){group.hidden=![...group.querySelectorAll('.match-centre-card')].some(card=>!card.hidden);if(!group.hidden&&(status.value||search.value))group.open=true;}
  section.querySelector('[data-management-count]').textContent=visible+' of '+draft.fixtures.length+' fixtures'+(status.value==='missing'?' · overdue or awaiting review':'');remember();};
 const jump=date=>{status.value='';apply();const group=containers.get(date);if(!group)return;if(group.hidden){search.value='';apply();}group.open=true;remember();group.scrollIntoView({block:'start',behavior:'smooth'});};
 search.oninput=apply;status.onchange=apply;
 for(const group of containers.values())group.addEventListener('toggle',remember);
 dateNav.querySelectorAll('button').forEach(button=>button.onclick=()=>jump(button.dataset.managementDate));
 section.querySelector('[data-current-night]').onclick=()=>jump(current?.date);
 section.querySelector('[data-missing-matches]').onclick=()=>{status.value='missing';apply();[...containers.values()].find(g=>!g.hidden)?.scrollIntoView({block:'start',behavior:'smooth'});};
 section.querySelector('[data-all-nights]').onclick=()=>{status.value='';search.value='';for(const group of containers.values())group.open=false;apply();};
 apply();host.prepend(section);
 if(target&&!section.dataset.deepLinkApplied){const card=cards.get(target.id);if(card){card.open=true;requestAnimationFrame(()=>card.scrollIntoView({block:"start"}));}section.dataset.deepLinkApplied="true";}
}
