const endpoint = '/api/league-suite/league-results';

export function installLeagueNightPicker({card, form, fixture, leagueId, accepted, pending, choose}) {
  if (!leagueId || !fixture.home.eaClubId || !fixture.away.eaClubId) return;
  const panel = document.createElement('section');
  panel.className = 'league-night-picker';
  panel.innerHTML = `<div class="league-night-picker-head"><div><strong>EA games on this league night</strong><p>Checks both registered clubs. Review the kickoff, score and player rows before accepting.</p></div>
    <button class="button button-secondary" type="button">Check EA for more results</button></div>
    <p role="status">Open this match to load the archive.</p>
    <label hidden>EA record to review<select><option value="">Choose an EA record</option></select></label>`;
  form.before(panel);
  const button = panel.querySelector('button');
  const status = panel.querySelector('[role="status"]');
  const select = panel.querySelector('select');
  const candidates = new Map();
  const pendingCandidates = pending?.candidates ?? [];
  let loaded = false;
  let running = false;
  const dateLabel = stamp => globalThis.UFLTime?.format(stamp) || new Date(stamp).toLocaleString();

  function showCandidates(archive) {
    const selected = select.value || pendingCandidates[0]?.matchId;
    candidates.clear();
    const archivedIds = new Set(archive.map(result=>result.matchId));
    for (const result of pendingCandidates) if(!archivedIds.has(result.matchId))candidates.set(result.matchId,{result, archived:false});
    for (const result of archive) candidates.set(result.reviewKey||result.matchId,{result, archived:true});
    select.replaceChildren(new Option('Choose an EA record', ''));
    const versions=new Map();
    for (const {result} of candidates.values()) versions.set(result.matchId,(versions.get(result.matchId)||0)+1);
    for (const [key,{result}] of candidates) {
      const version=versions.get(result.matchId)>1;
      const notes = [result.outsideKickoff ? 'outside kickoff window' : '', result.flagged ? 'score needs review' : '',
        result.playerCounts ? `${result.playerCounts.join(' / ')} player rows` : '',
        version ? result.observedAt ? `EA response ${dateLabel(Date.parse(result.observedAt))}` : 'preferred EA record' : '',
        result.usedBy ? result.usedBy === fixture.id ? 'counted here' : 'used by another fixture' : ''].filter(Boolean);
      const option = new Option(`${result.homeScore}–${result.awayScore} · ${dateLabel(result.timestamp)} · ${result.matchId}${notes.length ? ' · '+notes.join(', ') : ''}`,key);
      option.disabled = Boolean(result.usedBy || accepted);
      select.append(option);
    }
    select.closest('label').hidden = !candidates.size;
    if (candidates.has(selected)) select.value = selected;
  }

  async function load(refresh) {
    if (running) return;
    running = true;
    button.disabled = true;
    button.textContent = refresh ? 'Checking both EA clubs…' : 'Loading archive…';
    status.textContent = refresh ? 'Checking both registered club IDs and the archive…' : 'Loading saved league-night records…';
    const query = new URLSearchParams({'match-night':fixture.id,league:leagueId});
    try {
      const response = await fetch(refresh ? endpoint : `${endpoint}?${query}`, refresh ? {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({id:leagueId,fixtureId:fixture.id,operation:'check-match-night'}),
        signal:AbortSignal.timeout(35000),
      } : {cache:'no-store',signal:AbortSignal.timeout(15000)});
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'EA review is temporarily unavailable.');
      loaded = true;
      showCandidates(data.candidates);
      const count = candidates.size;
      const games=new Set([...candidates.values()].map(entry=>entry.result.matchId)).size;
      const available = refresh ? data.feedsChecked === 2 ? 'EA friendly history available for both clubs.' : data.feedsChecked === 1 ? 'EA history was available for one club.' : 'EA history is unavailable. Showing saved records.' : 'Saved EA archive.';
      status.textContent = `${available} ${count ? `${count} distinct EA response${count===1?'':'s'} across ${games} game${games===1?'':'s'}.` : 'No match records found for this pair on the league night.'}`;
    } catch (error) {
      status.textContent = error.message || 'Could not check EA. Try again.';
    } finally {
      running = false;
      button.disabled = false;
      button.textContent = 'Check EA for more results';
    }
  }

  select.addEventListener('change', () => {
    const entry = candidates.get(select.value);
    if (!entry || entry.result.usedBy || accepted) return;
    choose(entry.result,entry.archived);
  });
  showCandidates([]);
  card.addEventListener('toggle', () => { if (card.open && !loaded) load(false); });
  button.addEventListener('click', () => load(true));
}
