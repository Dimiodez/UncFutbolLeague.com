import {AWARD_FORMATIONS,AWARD_POSITIONS,awardSlots,awardLeagueKey,defaultAwardBoard,validateAwardBoard,awardBoardKey,awardPeriod,rankAwardCandidates,suggestAwardLineup,assignAwardCandidate} from './league-awards-model.js?v=20261203-awards3';
import {updatePageSettings} from './league-page-model.js';
import {downloadAwardImage} from './league-awards-export.js';
import {awardComplete,publicationIdentity,validatePublication} from './league-awards-publication.js';
import {awardCompetition,awardGameweeks,awardGameweekLabel} from './league-award-gameweeks.js';
if(!document.querySelector('#award-publication-styles')){const css=document.createElement('link');css.id='award-publication-styles';css.rel='stylesheet';css.href='/league-suite-assets/totw-archive.css';document.head.append(css);}
if(!document.querySelector('#league-award-styles')){const css=document.createElement('link');css.id='league-award-styles';css.rel='stylesheet';css.href='/league-suite-assets/league-awards.css?v=20261203-followup';document.head.append(css);}
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function renderAwardsWorkbench({host,draft,onSettings,records=[]}){
 const awardShell=host.closest('.league-page')||host;
 const settings=draft.settings,content=settings.pageContent?.awards||{},saved=content.savedBoards||[];
 let competition=awardCompetition(settings);
 const defaultBoard=defaultAwardBoard(settings);
 let weeks=competition?[]:awardGameweeks(draft),calendarReady=!competition;
 const fixtureMap=new Map(draft.fixtures.map(f=>[f.id,f]));
 let board=validateAwardBoard(content.workbench||defaultAwardBoard(settings)),activeSlot=awardSlots(board.formation)[0].id,demo=false,selectedCandidate=null,dragId=null,dirty=false;
 host.innerHTML=`<div class="awards-intro"><h3>Team of the Week / Team of the Season</h3><p>Always an 11-player award team, including a goalkeeper. ${escape(settings.format)} match rules do not change this formation.</p><p>League: <strong>${escape(settings.league)}</strong> · Season: <strong>${escape(settings.season)}</strong></p></div><form class="awards-filters"><label>Award<select name="type"><option value="week">Team of the Week</option><option value="season">Team of the Season</option></select></label><label data-week-filter>Gameweek<select name="period" required></select></label><label>Formation<select name="formation">${Object.keys(AWARD_FORMATIONS).map(formation=>`<option>${formation}</option>`).join('')}</select></label><label>Minimum appearances<input type="number" name="minAppearances" min="1" max="100" required></label><button class="button button-primary">Apply filters / load selection</button><small>Team of the Week uses the fixtures assigned to that gameweek. Team of the Season uses every accepted game in this league season.</small></form><div class="awards-actions"><button type="button" data-save-award>Save selection on this device</button><button type="button" data-export-award>Download PNG</button><label class="workshop-checkbox"><input type="checkbox" data-sample-award>Preview with sample players</label></div><p role="status" aria-live="polite" data-award-status></p><div class="awards-layout"><section class="awards-pitch-panel"><h3 data-board-title></h3><p data-board-period></p><div class="awards-pitch" aria-label="11-player award formation"></div><p>Choose a slot, then drag an eligible player onto it. You can also use a player’s Select button and choose a slot — no dragging required. Selected players may be removed individually.</p></section><aside class="awards-sidebar"><section class="award-eligibility"><h3>Position eligibility</h3><label>Winning position<select data-active-slot></select></label><p>Choose which played positions qualify for this slot. Goalkeepers remain goalkeeper-only. Eligibility uses recorded positions, never guesses from broad “defender” or “midfielder” labels.</p><div class="eligibility-options"></div></section><section class="award-candidates"><h3>Highest-rated eligible players</h3><p data-candidate-context></p><label>Find a candidate<input type="search" data-candidate-search placeholder="Player name"></label><div class="award-candidate-list"></div></section></aside></div>`;
 const form=host.querySelector('form'),pitch=host.querySelector('.awards-pitch'),slotSelect=host.querySelector('[data-active-slot]'),status=host.querySelector('[data-award-status]'),list=host.querySelector('.award-candidate-list');
 const suggest=document.createElement('button');
 suggest.type='button';suggest.textContent='Suggest lineup by rating';
 host.querySelector('.awards-actions').prepend(suggest);
 suggest.onclick=()=>{
  if(demo)return;
  try{
   const before=Object.keys(board.selections).length;
   const next=suggestAwardLineup(board,records,{leagueKey:awardLeagueKey(settings),season:settings.season,timeZone:settings.timeZone,gameweekFixtures:fixtureIds(),excludeDisconnectRatings:settings.pageContent?.stats?.excludeDisconnectRatings??true},{includeKeeper:keeperMode.value==='player'});
   const added=Object.keys(next.selections).length-before;
   if(added){board=next;dirty=true;draw();}
   report(added?'Filled '+added+' open places. Review the lineup before saving or publishing.':'No eligible players for the open places. Check recorded positions and minimum appearances.');
  }catch(e){report(e.message);}
 };
 const ratings=document.createElement('details');ratings.className='award-ratings-panel';ratings.open=true;
 ratings.innerHTML='<summary data-ratings-heading>Player ratings</summary><div class="award-ratings-scroll" tabindex="0" aria-label="Player ratings table"></div>';
 form.after(ratings);
 const manualLabel=document.createElement('label');manualLabel.className='workshop-checkbox';manualLabel.innerHTML='<input type="checkbox">Manual outfield placement · show all rated outfield players';host.querySelector('.award-candidates h3').after(manualLabel);const manual=manualLabel.querySelector('input');manual.checked=board.manualPlacement===true;manual.onchange=()=>{if(!manual.checked&&Object.keys(board.selections).length){manual.checked=true;report('Clear the selected lineup before switching back to strict position eligibility.');return;}board.manualPlacement=manual.checked;dirty=true;draw();report(manual.checked?'Manual placement enabled. EA broad roles are preserved; you choose the award slot.':'Strict recorded-position eligibility enabled.');};
 const roleHelp=document.createElement('p');roleHelp.textContent='EA may report FWD, MID or DEF rather than an exact position. Enable manual outfield placement to view ratings and drag players to your chosen slots; this does not change their recorded match position.';manualLabel.after(roleHelp);
 host.querySelector('.awards-actions').insertAdjacentHTML('beforebegin',`<section class="award-publish-panel"><h3>Keeper & publication</h3><p>The ten outfield places form the award team. A keeper is optional. An AI keeper is a display entry only—not a player award or a rated player.</p><div class="awards-filters"><label>Goalkeeper<select data-keeper-mode><option value="blank">Leave blank</option><option value="ai">Manually enter AI keeper</option><option value="player">Select a player keeper</option></select></label><label data-ai-label hidden>AI keeper name<input data-ai-name maxlength="80" placeholder="In-game AI keeper name"></label><label data-publish-week hidden>Archive week number<input data-week-number type="number" min="1" max="100" value="1"></label><label data-public-award-label hidden>Publish to<select data-public-award><option value="">Suite archive</option><option value="public">Public awards page</option></select></label></div><button type="button" data-publish-award disabled>Publish to TOTW page</button> <a href="/totw" target="_blank" rel="noopener">View published TOTW / TOTS</a><p data-publish-access>Checking publishing access…</p><label class="workshop-checkbox" data-replace-label hidden><input type="checkbox" data-replace-award>Replace this league’s already-published selection for this week/season (previous revision is retained).</label></section>`);
 const publicAward=host.querySelector('[data-public-award]');host.querySelector('[data-public-award-label]').hidden=!competition;
 const keeperMode=host.querySelector('[data-keeper-mode]'),aiName=host.querySelector('[data-ai-name]'),weekInput=host.querySelector('[data-week-number]'),publishButton=host.querySelector('[data-publish-award]');
 const layout=host.querySelector('.awards-layout'),publishPanel=host.querySelector('.award-publish-panel'),actionFeedback=document.createElement('p');
 actionFeedback.setAttribute('role','status');actionFeedback.dataset.awardPublishFeedback='';
 publishPanel.querySelector('h3').textContent='Publish lineup';
 publishPanel.querySelector('h3').insertAdjacentHTML('afterend','<p data-publish-period></p>');
 const keeper=document.createElement('details');keeper.className='award-keeper-options';keeper.innerHTML='<summary>Goalkeeper options</summary>';
 const keeperHelp=publishPanel.querySelector('p:not([data-publish-period])');
 keeper.append(keeperHelp,keeperMode.closest('label'),aiName.closest('label'));
 layout.before(keeper);layout.after(host.querySelector('.awards-actions'),publishPanel);
 publishButton.after(actionFeedback);
 const lineup=document.createElement('p');lineup.dataset.lineupProgress='';layout.before(lineup);
 host.querySelector('[data-save-award]').textContent='Save lineup draft on this device';
 const localFeedback=document.createElement('span');localFeedback.setAttribute('role','status');localFeedback.dataset.awardLocalFeedback='';
 host.querySelector('[data-save-award]').after(localFeedback);
 const intro=host.querySelector('.awards-intro');
 intro.querySelector('h3').remove();
 intro.querySelector('p').remove();
 if(competition)intro.querySelector('p').textContent='UFL '+settings.format+' · '+settings.season;
 form.elements.type.options[0].textContent='TOTW';
 form.elements.type.options[1].textContent='TOTS';
 form.querySelector('button').textContent='Apply lineup settings';
 let publications=[],canPublish=false,archiveReady=false,publishing=false;
 const activeWeek=()=>weeks.find(week=>week.number===board.gameweek);
 const fixtureIds=()=>new Set(activeWeek()?.fixtures.map(f=>f.id)||[]);
 const publishingPublic=()=>Boolean(competition&&publicAward.value==='public');
 const publicationPayload=()=>({settings:publishingPublic()?{...settings,id:!competition.startsWith('s2-')?settings.serverLeagueId:competition}:settings,board,weekNumber:board.type==='week'?(board.gameweek||Number(weekInput.value)):null,...(publishingPublic()?{publicCompetition:competition}:{})});
 const currentPublication=()=>{const payload=publicationPayload();return publications.find(entry=>publicationIdentity(entry)===publicationIdentity({...payload,leagueKey:awardLeagueKey(payload.settings)}));};
 function publishState(){
  const existing=currentPublication(),publicView=publishingPublic();
  const slots=awardSlots(board.formation).filter(slot=>slot.position!=='GK');
  const filled=slots.filter(slot=>board.selections[slot.id]).length;
  const week=activeWeek();
  const period=board.type==='season'?'Team of the Season':week?awardGameweekLabel(week):`Archive week ${weekInput.value}`;
  lineup.textContent=`Lineup · ${filled}/${slots.length} outfield slots filled`;
  publishPanel.querySelector('[data-publish-period]').textContent=`${competition?.startsWith('s2-')?'UFL '+settings.format+' · Season 2':settings.league+' · '+settings.season} · ${period} · ${filled}/${slots.length} outfield slots`;
  publishButton.disabled=publishing||demo||!canPublish||!archiveReady||!awardComplete(board)||(publicView&&board.type==='week'&&!week);
  publishButton.textContent=existing?'Replace published selection':publicView?'Publish to public awards':'Publish to Suite archive';
  host.querySelector('[data-replace-label]').hidden=!existing;
  host.querySelector('[data-publish-week]').hidden=board.type!=='week'||Boolean(board.gameweek)||publicView;
  const params=publicView?new URLSearchParams({season:competition.slice(1,-(settings.format.length+1)),division:settings.format,award:board.type==='season'?'tots':'totw',...(board.gameweek?{week:board.gameweek}:{})}):null;
  const link=host.querySelector('.award-publish-panel a');
  link.href=params?(board.type==='season'?'/tots?':'/totw?')+params:'/league-suite/awards';
  link.textContent=publicView?'View public awards':'View Suite award archive';
 }
 function keeperFields(){keeperMode.value=board.aiKeeper?'ai':board.selections['GK-1']?'player':'blank';aiName.value=board.aiKeeper?.name||'';host.querySelector('[data-ai-label]').hidden=!board.aiKeeper;}
 keeperMode.onchange=()=>{delete board.selections['GK-1'];board.aiKeeper=keeperMode.value==='ai'?{name:aiName.value}:null;host.querySelector('[data-ai-label]').hidden=keeperMode.value!=='ai';dirty=true;draw();};
 aiName.oninput=()=>{board.aiKeeper={name:aiName.value};dirty=true;draw();};publicAward.onchange=weekInput.oninput=()=>{host.querySelector('[data-replace-award]').checked=false;publishState();};
 Promise.all([fetch('/api/auth/session').then(r=>r.json()),fetch('/api/league-suite/awards').then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error);return data;})]).then(([session,archive])=>{canPublish=['owner','admin'].includes(session.user?.role);if(!Array.isArray(archive.publications))throw Error('Award archive unavailable');publications=archive.publications;archiveReady=true;host.querySelector('[data-publish-access]').innerHTML=canPublish?'Owner/admin publishing enabled. Choose where to publish this selection.':'Publishing requires a website owner/admin. <a href="/api/auth/discord">Sign in with Discord</a>.';publishState();}).catch(()=>{host.querySelector('[data-publish-access]').textContent='Publishing is unavailable right now. Local saves and image download still work.';});
 publishButton.onclick=async()=>{
  publishing=true;publishButton.disabled=true;
  try{
   if(demo)throw Error('Sample awards cannot be published.');
   const existing=currentPublication();
   if(existing&&!host.querySelector('[data-replace-award]').checked)throw Error('Confirm replacement using the checkbox first.');
   const payload={...publicationPayload(),revision:existing?.revision||0};validatePublication(payload);
   actionFeedback.textContent='Publishing…';
   const response=await fetch('/api/league-suite/awards',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),result=await response.json();
   if(!response.ok)throw Error(result.error||'Publishing failed.');
   publications=publications.filter(entry=>entry.id!==result.id);
   publications.push({...payload,leagueKey:awardLeagueKey(payload.settings),id:result.id,revision:result.revision});
   host.querySelector('[data-replace-award]').checked=false;
   actionFeedback.textContent=payload.publicCompetition?'Published to public league awards.':'Published to the Suite award archive.';
  }catch(error){actionFeedback.textContent=error.message;}finally{publishing=false;publishState();}
 };

 const report=text=>status.textContent=text;
 const syncType=()=>{
  const weekly=form.elements.type.value==='week';
  host.querySelector('[data-week-filter]').hidden=!weekly;
  form.elements.period.disabled=!weekly;
  form.querySelector('button').disabled=weekly&&!form.elements.period.value;
 };
 const periodValue=entry=>entry.gameweek?'gameweek:'+entry.gameweek:'legacy:'+entry.weekDate;
 function fillPeriods(){
  const options=weeks.map(week=>new Option(awardGameweekLabel(week).replace('Gameweek ','GW '),periodValue({gameweek:week.number})));
  const oldBoards=[...saved,board].filter(entry=>entry.type==='week'&&!entry.gameweek&&(entry===board||Object.keys(entry.selections||{}).length));
  for(const date of new Set(oldBoards.map(entry=>entry.weekDate))){
   if((competition||weeks.length||!calendarReady)&&!oldBoards.some(entry=>entry.weekDate===date&&Object.keys(entry.selections||{}).length))continue;
   options.push(new Option('Saved date range · '+date,'legacy:'+date));
  }
  const period=form.elements.period;
  period.replaceChildren(new Option(calendarReady?'Choose a gameweek':'Loading league gameweeks…',''),...options);
  period.value=board.type==='week'?periodValue(board):options[0]?.value||'';
  if(!period.value&&options.length)period.value=options[0].value;
  syncType();
 }
 function syncForm(){
  form.elements.type.value=board.type;form.elements.formation.value=board.formation;form.elements.minAppearances.value=board.minAppearances;
  fillPeriods();
 }
 form.elements.type.onchange=form.elements.period.onchange=()=>{syncType();if(!form.querySelector('button').disabled)form.requestSubmit();};
 const sampleRecords=()=>AWARD_POSITIONS.flatMap((position,index)=>[0,1].flatMap(number=>[0,1].map(game=>({status:'accepted',leagueKey:awardLeagueKey(settings),season:settings.season,fixtureId:activeWeek()?.fixtures[game]?.id,matchId:'sample-'+game,timestamp:Date.parse(board.weekDate+'T18:00:00Z')+game*86400000,playerId:'sample-'+position+'-'+number,name:'Sample '+position+' '+(number+1),teamId:'sample-team-'+number,teamName:'Sample team '+(number+1),position,rating:Math.min(9.9,7.2+(index%6)*.3+number*.1+game*.1),badgeUrl:'/assets/ufl-mark.png'}))));
 const candidateFor=slotId=>{
  if(board.type==='week'&&!board.gameweek&&!calendarReady&&!demo)return [];
  return rankAwardCandidates(demo?sampleRecords():records,{leagueKey:awardLeagueKey(settings),season:settings.season,timeZone:settings.timeZone,board,slotId,gameweekFixtures:fixtureIds(),excludeDisconnectRatings:settings.pageContent?.stats?.excludeDisconnectRatings??true});
 };
 function chooseInitialWeek(){
  if(board.type!=='week'||board.gameweek||Object.keys(board.selections).length||dirty||!weeks.length)return;
  const accepted=new Set((draft.acceptedResults||[]).map(result=>result.fixtureId));
  const selected=weeks.findLast(week=>week.fixtures.some(f=>accepted.has(f.id)))||weeks[0];
  const prior=saved.find(entry=>entry.type==='week'&&entry.gameweek===selected.number);
  board=validateAwardBoard({...(prior||board),gameweek:selected.number,weekDate:selected.date||board.weekDate});
 }
 const image=(url,label,cls)=>url?`<img class="${cls}" src="${escape(url)}" alt="${escape(label)}" crossorigin="anonymous" loading="lazy">`:`<span class="${cls} award-placeholder" aria-label="${escape(label)}">${escape(label.slice(0,2).toUpperCase())}</span>`;
 function matchRatings(player){
  return player.matchRatings.map(match=>{
   const fixture=fixtureMap.get(match.fixtureId);
   const opponent=fixture?.home.id===player.teamId?fixture.away.name:fixture?.away.id===player.teamId?fixture.home.name:'';
   return {text:(fixture?.round?'R'+fixture.round+' ':'')+(opponent?'vs '+opponent+' · ':'')+match.rating.toFixed(2),round:fixture?.round||0};
  }).sort((a,b)=>a.round-b.round).map(match=>escape(match.text)).join(' · ');
 }
 function drawRatings(){
  const players=candidateFor(),week=activeWeek(),weekly=board.type==='week',games=weekly&&Boolean(week);
  ratings.querySelector('summary').textContent=(demo?'Sample · ':'')+settings.format+' '+(week?'Gameweek '+week.number:weekly?'weekly':'season')+' player ratings';
  ratings.querySelector('div').innerHTML=players.length?`<table><thead><tr><th scope="col">Player${games?' &amp; match ratings':''}</th><th scope="col">Avg</th><th scope="col">Rated / played</th></tr></thead><tbody>${players.map(p=>`<tr><th scope="row">${escape(p.name)}<small>${escape(p.teamName)}</small>${games?`<small class="award-ratings-matches">${matchRatings(p)}</small>`:''}</th><td><strong>${p.averageRating.toFixed(2)}</strong></td><td>${p.ratingCount} / ${p.appearances}</td></tr>`).join('')}</tbody></table>`:`<p>${calendarReady||!weekly?'No accepted player ratings for this period yet.':'Loading scheduled gameweeks…'}</p>`;
 }
 function assign(slotId,id){try{const player=candidateFor(slotId).find(player=>player.id===id);if(!player)throw Error('This player does not qualify for that position and date range.');if(slotId==='GK-1')board.aiKeeper=null;board=assignAwardCandidate(board,slotId,player);keeperFields();activeSlot=slotId;selectedCandidate=null;dirty=true;draw();report(`${player.name} selected for ${slotId}. Save the selection to keep it.`);}catch(error){report(error.message);}}
 function drawCandidates(){
  const query=host.querySelector('[data-candidate-search]').value.trim().toLowerCase(),candidates=candidateFor(activeSlot).filter(player=>player.name.toLowerCase().includes(query));
  manual.checked=board.manualPlacement===true;host.querySelector('[data-candidate-context]').textContent=`${activeSlot} · ${board.manualPlacement?'Manual placement: all outfield roles, rated from scheduled appearances':'Strict recorded-position eligibility'} · ${board.minAppearances}+ appearances. ${demo?'SAMPLE DATA — not league results.':records.length?'Accepted league appearances only.':'No scheduled player appearances imported yet.'}`;
  list.innerHTML=candidates.map(player=>{const used=Object.values(board.selections).some(selected=>selected.id===player.id);return `<article class="award-candidate" draggable="${!used}" data-candidate="${escape(player.id)}">${image(player.portraitUrl,player.name,'candidate-face')}<div><strong>${escape(player.name)}</strong><small>${escape(player.teamName)} · ${escape(player.positions.join('/'))}</small><span>${player.averageRating.toFixed(2)} avg · ${player.ratingCount} rated / ${player.appearances} played</span>${board.gameweek?`<small class="award-match-ratings">${player.matchRatings.map(match=>{const f=fixtureMap.get(match.fixtureId);const opponent=f?.home.id===player.teamId?f.away.name:f?.home.name;return escape((f?.round?`R${f.round} `:'')+(opponent?`vs ${opponent} · `:'')+match.rating.toFixed(2));}).join(' | ')}</small>`:''}</div><button type="button" ${used?'disabled':''}>${used?'Selected':'Select'}</button></article>`;}).join('')||'<p class="award-empty">No eligible candidates. Check the selected gameweek, position eligibility, or minimum appearances. Missing exact positions or valid ratings are never guessed.</p>';
  list.querySelectorAll('[data-candidate]').forEach(row=>{row.ondragstart=event=>{dragId=row.dataset.candidate;event.dataTransfer.setData('text/plain',dragId);event.dataTransfer.effectAllowed='copy';};row.ondragend=()=>dragId=null;row.querySelector('button').onclick=()=>{selectedCandidate=row.dataset.candidate;report('Choose a formation slot to place this player.');};});
  list.querySelectorAll('img').forEach(img=>img.onerror=()=>{const placeholder=document.createElement('span');placeholder.className=img.className+' award-placeholder';placeholder.textContent=(img.alt||'?').slice(0,2).toUpperCase();img.replaceWith(placeholder);});
 }
 function draw(){
  publishState();
  const slots=awardSlots(board.formation),period=awardPeriod(board);if(!slots.some(slot=>slot.id===activeSlot))activeSlot=slots[0].id;
  const week=activeWeek();
  host.querySelector('[data-board-title]').textContent=`${demo?'SAMPLE · ':''}${board.type==='week'?'Team of the Week':'Team of the Season'} · ${board.formation}`;
  host.querySelector('[data-board-period]').textContent=board.type==='week'?(week?`${settings.format} · ${awardGameweekLabel(week)}${week.rounds.length?' · Rounds '+week.rounds.join(' & '):''}`:`Saved date range · ${period.from} – ${period.to}`):`${settings.format} · Full season · ${settings.season}`;
  suggest.disabled=demo||board.type==='week'&&!week;
  host.querySelector('[data-save-award]').disabled=demo;
  pitch.innerHTML=slots.map(slot=>{const player=board.selections[slot.id];return `<div class="award-slot ${activeSlot===slot.id?'is-active':''}" style="left:${slot.x}%;top:${slot.y}%;width:${slot.width}%" data-slot="${slot.id}"><button type="button" aria-label="${slot.id}${player?`, ${escape(player.name)}`:', empty'}" aria-pressed="${activeSlot===slot.id}">${player?image(player.portraitUrl,player.name,'award-player-face'):'<span class="slot-plus">+</span>'}<strong>${player?escape(player.name):slot.position}</strong>${player?`<span>${image(player.badgeUrl,player.teamName,'award-team-badge')}${player.averageRating.toFixed(2)}</span>`:`<small>${slot.id}</small>`}</button>${player?`<button type="button" class="remove-award-player" aria-label="Remove ${escape(player.name)} from ${slot.id}">×</button>`:''}</div>`;}).join('');
  pitch.querySelectorAll('[data-slot]').forEach(slot=>{
   slot.querySelector('button').onclick=()=>{if(selectedCandidate)assign(slot.dataset.slot,selectedCandidate);else{activeSlot=slot.dataset.slot;draw();}};
   slot.ondragover=event=>{event.preventDefault();event.dataTransfer.dropEffect='copy';};slot.ondrop=event=>{event.preventDefault();if(dragId)assign(slot.dataset.slot,dragId);};
   const remove=slot.querySelector('.remove-award-player');if(remove)remove.onclick=()=>{delete board.selections[slot.dataset.slot];dirty=true;draw();report('Player removed from this award selection. Save to keep the change.');};
  });
  if(board.aiKeeper){const keeper=pitch.querySelector('[data-slot="GK-1"] button');keeper.innerHTML=`<span class="slot-plus">AI</span><strong>${escape(board.aiKeeper.name||'AI keeper')}</strong><small>Not a player award</small>`;keeper.setAttribute('aria-label',`GK-1, AI keeper ${board.aiKeeper.name}`);}
  slotSelect.innerHTML=slots.map(slot=>`<option value="${slot.id}" ${slot.id===activeSlot?'selected':''}>${slot.id}</option>`).join('');
  const slot=slots.find(slot=>slot.id===activeSlot),allowed=board.eligibility[activeSlot],options=host.querySelector('.eligibility-options');
  options.innerHTML=AWARD_POSITIONS.map(position=>`<label><input type="checkbox" value="${position}" ${allowed.includes(position)?'checked':''} ${(slot.position==='GK')!==(position==='GK')?'disabled':''}>${position}</label>`).join('');
  options.querySelectorAll('input').forEach(input=>input.onchange=()=>{const next=[...options.querySelectorAll('input:checked')].map(input=>input.value);if(!next.length){input.checked=true;report('Keep at least one qualifying position.');return;}board.eligibility[activeSlot]=next;const selected=board.selections[activeSlot];if(selected&&!candidateFor(activeSlot).some(player=>player.id===selected.id)){delete board.selections[activeSlot];report('Selection removed because it no longer qualifies.');}dirty=true;draw();});
  host.querySelectorAll('img').forEach(img=>img.onerror=()=>{const placeholder=document.createElement('span');placeholder.className=img.className+' award-placeholder';placeholder.textContent=(img.alt||'?').slice(0,2).toUpperCase();img.replaceWith(placeholder);});
  drawRatings();drawCandidates();
 }
 slotSelect.onchange=()=>{activeSlot=slotSelect.value;draw();};host.querySelector('[data-candidate-search]').oninput=drawCandidates;
 form.onsubmit=event=>{event.preventDefault();try{
  const values=Object.fromEntries(new FormData(form));
  const matchday=values.type==='week'?weeks.find(week=>'gameweek:'+week.number===values.period):null;
  const weekDate=values.type==='week'?(matchday?.date||values.period?.split(':')[1]):board.weekDate;
  if(values.type==='week'&&!matchday&&!/^\d{4}-\d{2}-\d{2}$/.test(weekDate||''))throw Error('Choose a scheduled gameweek.');
  const chosen={type:values.type,weekDate:matchday?.date||(!matchday&&weekDate)||board.weekDate,gameweek:matchday?.number};
  const periodChanged=awardBoardKey(chosen)!==awardBoardKey(board),formationChanged=values.formation!==board.formation;
  const priorDirty=dirty,minimumChanged=Number(values.minAppearances)!==board.minAppearances;
  if((periodChanged||formationChanged)&&dirty&&Object.keys(board.selections).length&&!confirm('Discard unsaved lineup changes before switching?')){syncForm();return;}
  const prior=periodChanged&&!demo?saved.find(entry=>awardBoardKey(entry)===awardBoardKey(chosen)):null;
  const fresh=structuredClone(prior||((periodChanged||formationChanged)?{...defaultBoard,manualPlacement:board.manualPlacement}:board));
  const formation=prior?.formation||values.formation,minAppearances=prior?.minAppearances||Number(values.minAppearances);
  if(fresh.formation!==formation){fresh.formation=formation;fresh.eligibility={};fresh.selections={};}
  fresh.selections=Object.fromEntries(Object.entries(fresh.selections).filter(([,player])=>player.appearances>=minAppearances));
  board=validateAwardBoard({...fresh,...chosen,minAppearances});
  if(demo||records.length){
   for(const [slot,player] of Object.entries(board.selections)){
    const candidate=candidateFor(slot).find(p=>p.id===player.id);
    if(candidate)board.selections[slot]=candidate;else delete board.selections[slot];
   }
   board=validateAwardBoard(board);
  }
  if(board.gameweek)weekInput.value=board.gameweek;
  host.querySelector('[data-replace-award]').checked=false;
  keeperFields();syncForm();activeSlot=awardSlots(board.formation)[0].id;selectedCandidate=null;dirty=!periodChanged&&(priorDirty||formationChanged||minimumChanged);draw();
  report('Ratings ranked highest first for the selected '+(board.type==='week'?'gameweek.':'season.'));
 }catch(error){report(error.message);}};
 host.querySelector('[data-sample-award]').onchange=event=>{demo=event.target.checked;board.selections={};selectedCandidate=null;dirty=true;draw();report(demo?'SAMPLE MODE: fabricated players for testing the controls. Sample selections cannot be saved as league awards; exported images are watermarked.':'Sample mode off. Load a saved selection using Apply filters.');};
 host.querySelector('[data-save-award]').onclick=()=>{try{if(demo)throw Error('Sample awards cannot be saved.');const checked=validateAwardBoard(board),key=awardBoardKey(checked),boards=[...saved.filter(entry=>awardBoardKey(entry)!==key),checked];onSettings(updatePageSettings(settings,'awards',{...content,workbench:checked,savedBoards:boards}));dirty=false;(awardShell.querySelector('[data-award-local-feedback]')||localFeedback).textContent='Lineup draft saved on this device.';}catch(error){localFeedback.textContent=error.message;}};
 host.querySelector('[data-export-award]').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{const checked=validateAwardBoard(board);if(!Object.keys(checked.selections).length)throw Error('Select players before downloading an image.');const missing=await downloadAwardImage({settings,board:checked,demo});report(`PNG downloaded${!awardComplete(checked)?' — incomplete lineup labelled DRAFT':''}.${missing?' Some artwork could not load; initials/placeholders were used.':''}`);}catch(error){report(error.message);}finally{button.disabled=false;}};
 chooseInitialWeek();keeperFields();syncForm();draw();
 if(!competition&&settings.serverLeagueId&&!settings.trialSchedule&&['6v6','10v10'].includes(settings.format)){
  fetch('/api/league/active-seasons').then(r=>r.ok?r.json():null).then(async data=>{
   const active=data?.seasons?.find(s=>s.series===settings.format&&s.matchday);if(!active)return;
   const key='s'+(active.token||'3')+'-'+settings.format;
   const response=await fetch('/api/league/approved?competition='+key,{cache:'no-store'});const season=response.ok?await response.json():null;
   if(season?.leagueId!==settings.serverLeagueId)return;
   competition=key;host.querySelector('[data-public-award-label]').hidden=false;
   publishState();
  }).catch(()=>{});
 }
 if(competition)fetch('/api/league/approved?competition='+competition,{cache:'no-store',signal:AbortSignal.timeout(10000)})
  .then(response=>{if(!response.ok)throw Error('League calendar unavailable');return response.json();})
  .then(season=>{
   weeks=awardGameweeks(draft,season);calendarReady=true;
   if(!dirty)chooseInitialWeek();
   if(board.gameweek&&activeWeek()?.date)board.weekDate=activeWeek().date;
   keeperFields();syncForm();draw();
  }).catch(()=>{calendarReady=true;fillPeriods();report('Official gameweeks are temporarily unavailable. You can still open a saved board or Team of the Season.');});
 return {hasUnsavedChanges:()=>dirty};
}
