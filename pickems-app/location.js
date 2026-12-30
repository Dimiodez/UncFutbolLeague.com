(() => {
 function competitionParams(key) {
  if (key === 's1-internationals') return new URLSearchParams({competition:key});
  const match = /^s(1|2|3|league_[\w-]{1,80})-(6v6|10v10)$/.exec(key || '');
  return match ? new URLSearchParams({season:match[1],division:match[2]}) : null;
 }

 function normalizeCompetition(params) {
  const selection = competitionParams(params.get('competition'));
  if (!selection?.has('season')) return false;
  params.delete('competition');
  for (const [key,value] of selection) params.set(key,value);
  return true;
 }

 window.UFLPickemsLocation = {competitionParams, normalizeCompetition};
})();
