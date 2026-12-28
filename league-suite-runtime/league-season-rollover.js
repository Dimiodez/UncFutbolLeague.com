export function renderSeasonRollover(host){
 const link=document.createElement('a');
 link.href='/league-suite';
 link.textContent='Open League Suite to import previous-season teams and assign managers';
 host.append(link);
}
