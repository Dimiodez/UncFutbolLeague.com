const endpoint = '/api/league-suite/league-results';

export function installLeagueNightPicker({card, form, fixture, leagueId, accepted, pending, choose}) {
  if (!leagueId || !fixture.home.eaClubId || !fixture.away.eaClubId) return;
  const panel = document.createElement('section');
  panel.className = 'league-night-picker';
  panel.innerHTML = `<div class="league-night-picker-head"><strong>EA records</strong>
    <button class="button button-secondary" type="button">Search EA history</button></div>
    <p role="status">Open this match to load the archive.</p>
    <fieldset hidden><legend>Choose an EA record</legend><div data-ea-records></div></fieldset>`;
  form.before(panel);
  const button = panel.querySelector('button');
  const status = panel.querySelector('[role="status"]');
  const fields = panel.querySelector('fieldset');
  const records = panel.querySelector('[data-ea-records]');
  const candidates = new Map();
  const pendingCandidates = pending?.candidates ?? [];
  let loaded = false;
  let running = false;
  let selected = pendingCandidates[0]?.matchId;
  const dateLabel = stamp => globalThis.UFLTime?.format(stamp) || new Date(stamp).toLocaleString();

  function showCandidates(archive) {
    candidates.clear();
    const archivedIds = new Set(archive.map(result=>result.matchId));
    for (const result of pendingCandidates) if(!archivedIds.has(result.matchId))candidates.set(result.matchId,{result, archived:false});
    for (const result of archive) candidates.set(result.reviewKey||result.matchId,{result, archived:true});
    records.replaceChildren();
    fields.hidden = !candidates.size;
    fields.querySelector('legend').textContent = accepted ? `Archived records (${candidates.size})` : `Choose an EA record (${candidates.size})`;
    const versions=new Map();
    for (const {result} of candidates.values()) versions.set(result.matchId,(versions.get(result.matchId)||0)+1);
    const seenVersions=new Map();
    for (const [key,{result}] of candidates) {
      const version=versions.get(result.matchId)>1;
      const number=(seenVersions.get(result.matchId)||0)+1;
      seenVersions.set(result.matchId,number);
      const timing = result.outsideLeagueNight ? 'different match night' : result.outsideKickoff ? 'outside kickoff window' : '';
      const notes = [timing, result.flagged ? 'score needs review' : '',
        version ? result.observedAt ? `EA response ${dateLabel(Date.parse(result.observedAt))}` : `EA version ${number}` : '',
        result.usedBy ? result.usedBy === fixture.id ? 'counted here' : 'used by another fixture' : ''].filter(Boolean);
      const option = document.createElement('label');
      option.className='ea-record-card';
      const radio=document.createElement('input');
      radio.type='radio';
      radio.name='ea-record-'+fixture.id;
      radio.value=key;
      radio.disabled=Boolean(result.usedBy||accepted);
      radio.checked=key===selected&&!radio.disabled;
      const info=document.createElement('span'),score=document.createElement('strong'),meta=document.createElement('small');
      score.textContent=`${result.homeScore}–${result.awayScore}`;
      meta.textContent=`${dateLabel(result.timestamp)} · EA ${result.matchId}${notes.length?' · '+notes.join(' · '):''}`;
      info.append(score,meta);
      const counts=result.playerCounts||[fixture.home.id,fixture.away.id].map(id=>(result.appearances||[]).filter(p=>p.teamId===id).length);
      const stats=document.createElement('span');
      stats.className='ea-record-stats';
      const complete=counts.length===2&&counts.every(n=>n>0);
      stats.dataset.complete=String(complete);
      stats.textContent=complete?`Both teams · ${counts.join(' / ')} rows`:counts.some(n=>n>0)?'One team’s stats':'No player stats';
      option.append(radio,info,stats);
      records.append(option);
    }
  }

  async function load(refresh) {
    if (running) return;
    running = true;
    button.disabled = true;
    button.textContent = refresh ? 'Checking both EA clubs…' : 'Loading archive…';
    status.textContent = refresh ? 'Searching available history for these two clubs across all dates…' : 'Loading saved league-night records…';
    const query = new URLSearchParams({'match-night':fixture.id,league:leagueId});
    try {
      const response = await fetch(refresh ? endpoint : `${endpoint}?${query}`, refresh ? {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({id:leagueId,fixtureId:fixture.id,operation:'check-match-history'}),
        signal:AbortSignal.timeout(35000),
      } : {cache:'no-store',signal:AbortSignal.timeout(15000)});
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'EA review is temporarily unavailable.');
      loaded = true;
      showCandidates(data.candidates);
      const count = candidates.size;
      const games=new Set([...candidates.values()].map(entry=>entry.result.matchId)).size;
      const available = refresh ? data.feedsChecked === 2 ? 'EA friendly history available for both clubs.' : data.feedsChecked === 1 ? 'EA history was available for one club.' : 'EA history is unavailable. Showing saved records.' : 'Saved EA archive.';
      const found = count ? `${count} EA record${count===1?'':'s'} across ${games} game${games===1?'':'s'}.` : refresh ?
        'No head-to-head records found in the available history.' : 'No saved records for this pair on the league night.';
      const verify = data.candidates.some(result=>result.outsideLeagueNight&&!result.usedBy) ? ' Confirm the play date and match before accepting a record from another night.' : '';
      status.textContent = `${available} ${found}${verify}`;
    } catch (error) {
      status.textContent = error.message || 'Could not check EA. Try again.';
    } finally {
      running = false;
      button.disabled = false;
      button.textContent = 'Search EA history';
    }
  }

  records.addEventListener('change', event => {
    const entry = candidates.get(event.target.value);
    if (!entry || entry.result.usedBy || accepted) return;
    selected=event.target.value;
    choose(entry.result,entry.archived);
  });
  showCandidates([]);
  card.addEventListener('toggle', () => { if (card.open && !loaded) load(false); });
  if (card.open) load(false);
  button.addEventListener('click', () => load(true));
}
