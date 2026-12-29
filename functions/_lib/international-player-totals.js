// Preserve VA's published names, team assignments and eligibility at handover.
export function internationalPlayerTotals(draft, fixtures) {
 const baseline = draft.internationalBaseline;
 if (!baseline?.cutover) throw Error('International player baseline is unavailable.');
 const history = new Set(baseline.cutover.fixtureIds);
 const rows = new Map(baseline.sourcePlayerTotals.map(p => [p.playerId, {...p}]));
 const samples = new Map();
 const identities = new Map();
 for (const link of baseline.playerLinks) {
  const previous = identities.get(link.eaPlayerId);
  identities.set(link.eaPlayerId, previous === undefined || previous === link.playerId ? link.playerId : null);
 }
 const ordered = fixtures.filter(f => f.status === 'played' && f.statsStatus === 'available')
  .sort((a,b) => Number(history.has(b.id)) - Number(history.has(a.id)) || a.startsAt - b.startsAt);
 for (const f of ordered) {
  for (const a of f.appearances) {
   const id = identities.get(a.playerId) || a.playerId;
   let sample = samples.get(id);
   if (!sample) samples.set(id, sample = {rating:0, ratings:0, tackles:0, tackleGames:0});
   if (Number.isFinite(a.rating)) { sample.rating += a.rating; sample.ratings++; }
   if (Number.isFinite(a.details.tacklesWon)) { sample.tackles += a.details.tacklesWon; sample.tackleGames++; }
   if (history.has(f.id)) continue;
   let row = rows.get(id);
   if (!row) rows.set(id, row = {id, playerId:id, name:a.name, apps:0, goals:null, assists:null, cleanSheets:0});
   const team = f.home.id === a.teamId ? f.home : f.away;
   const against = team === f.home ? f.awayScore : f.homeScore;
   row.teamId = team.id;
   row.teamName = team.name;
   row.apps++;
   for (const field of ['goals','assists']) if (Number.isFinite(a[field])) row[field] = (row[field] ?? 0) + a[field];
   row.goalContributions = row.goals == null || row.assists == null ? null : row.goals + row.assists;
   row.rating = sample.ratings ? sample.rating / sample.ratings : null;
   row.tacklesPerGame = sample.tackleGames ? sample.tackles / sample.tackleGames : null;
   if (against === 0 && ['DEF','CB','LCB','RCB','LB','RB','LWB','RWB'].includes(a.position)) row.cleanSheets = (row.cleanSheets ?? 0) + 1;
  }
 }
 return [...rows.values()];
}
