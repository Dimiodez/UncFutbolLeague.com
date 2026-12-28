import {fixtureCandidates} from './league-engine.js';
import {awardLeagueKey} from './league-awards-model.js';
import {PLAYER_POSITIONS,DETAIL_FIELDS,numeric,eaPosition,clubPlayers,detailedStats} from './league-player-stats.js?v=20261015-recovery1';
import {correctFixture} from './league-result-corrections.js';
import {checkedProvenance} from './league-history.js';
const score=value=>{if(value===null||value===undefined||value==='')throw Error('EA did not provide both scores. Do not guess a result.');const n=Number(value);if(!Number.isInteger(n)||n<0||n>100)throw Error('Invalid EA score.');return n;};
export const standardTrial=draft=>(!!(draft.settings.trialSchedule||draft.settings.collectionEnabled)||['standard','overtime'].includes(draft.settings.competitionRules?.pointsSystem))&&draft.settings.scoringMode!=='noDraws';
export function eaMatchSeconds(game){
 const seconds=Object.keys(game.clubs||{}).flatMap(id=>clubPlayers(game,id)
  .filter(([,player])=>String(player.playername??player.name??'').trim())
  .map(([,player])=>numeric(player.secondsPlayed))
  .filter(value=>Number.isSafeInteger(value)&&value>0));
 return Math.max(0,...seconds)||null;
}
export function matchClockLabel(seconds){
 if(!Number.isSafeInteger(seconds)||seconds<=0)return 'EA clock unavailable';
 return `EA clock ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}
export function matchUsesOvertime(result){
 return result.finish==='extraTime'||result.finish==='auto'&&result.secondsPlayed>6000;
}

export function acceptFixtureResult(draft,fixtureId,game,finish,postedAt=Date.now()){
 const fixture=draft.fixtures.find(f=>f.id===fixtureId),results=draft.acceptedResults||[];
 if(!fixture||results.some(r=>r.fixtureId===fixtureId))throw Error('Fixture is missing or already accepted.');
 if(standardTrial(draft)&&finish==='pending')finish='auto';
 if(!['regular','extraTime'].includes(finish)&&!((draft.settings.trialSchedule||standardTrial(draft))&&['pending','standard','auto'].includes(finish)))throw Error('Confirm whether the game ended in regular time or extra time.');
 const candidates=fixtureCandidates(fixture,[game],{timeZone:draft.settings.timeZone,acceptedMatchIds:results.map(r=>r.matchId)});
 if(candidates.candidates.length!==1)throw Error('This EA game does not match the scheduled clubs, date and kickoff window, or was already used.');
 return {...draft,acceptedResults:[...results,{...fixtureResultFromEA(fixture,game,finish,standardTrial(draft)),postedAt}]};
}

// Both automatic acceptance and staff review use the same score and player parsing.
export function fixtureResultFromEA(fixture,game,finish,canDraw){
 const home=game.clubs[fixture.home.eaClubId],away=game.clubs[fixture.away.eaClubId];if(!home||!away)throw Error('Missing EA club data.');
 const homeScore=score(home.goals??home.score),awayScore=score(away.goals??away.score);if(homeScore===awayScore&&!canDraw)throw Error('No draws allowed. A tied/penalty result needs a separate reviewed winner workflow.');
 const secondsPlayed=eaMatchSeconds(game);
 if(finish==='auto'&&!secondsPlayed)finish='standard';
 const result={...(secondsPlayed?{secondsPlayed}:{}),fixtureId:fixture.id,matchId:String(game.matchId??game.id),homeScore,awayScore,finish,timestamp:game.playedAt??Number(game.timestamp)*1000,appearances:[]};
 for(const team of [fixture.home,fixture.away])for(const [playerId,player] of clubPlayers(game,team.eaClubId)){
  const name=player.playername??player.name;if(typeof name!=='string'||!name.trim())continue;
  const position=eaPosition(player.position??player.vProPosition??player.pos);
  result.appearances.push({playerId,name,teamId:team.id,teamName:team.name,position,rating:numeric(player.rating),goals:numeric(player.goals),assists:numeric(player.assists),details:detailedStats(player)});
 }
 return result;
}
// Restore through the same match/duplicate/score gate, not a trusted imported status flag.
export function restoreAcceptedResults(draft,results=[]){
 if(!Array.isArray(results)||results.length>1600)throw Error('Invalid saved results.');
 let checked={...draft,acceptedResults:[]};
 for(const result of results){const fixture=checked.fixtures.find(f=>f.id===result.fixtureId);if(!fixture)throw Error('Saved result has no scheduled fixture.');
  if(result.correction){if(checked.acceptedResults.some(r=>r.fixtureId===result.fixtureId))throw Error('Duplicate saved correction.');checked=correctFixture(checked,result.fixtureId,{...result,reason:result.correction.reason,statsReview:result.correction.statsReview},{actor:result.correction.actor,now:result.correction.at});Object.assign(checked.acceptedResults.at(-1),{matchId:String(result.matchId),timestamp:result.timestamp,eaOriginal:result.eaOriginal||null,history:result.history||[]});if(result.correction.localOnly===true)checked.acceptedResults.at(-1).correction.localOnly=true;continue;}
  checked=acceptFixtureResult(checked,result.fixtureId,{matchId:result.matchId,playedAt:result.timestamp,clubs:{[fixture.home.eaClubId]:{goals:result.homeScore},[fixture.away.eaClubId]:{goals:result.awayScore}}},result.finish);
  if(!Array.isArray(result.appearances)||result.appearances.length>50)throw Error('Invalid saved player appearances.');
  const seen=new Set();checked.acceptedResults.at(-1).appearances=result.appearances.map(p=>{if(!p||typeof p.playerId!=='string'||!p.playerId||seen.has(p.playerId)||typeof p.name!=='string'||p.name.length>100||!p.name.trim()||![fixture.home.id,fixture.away.id].includes(p.teamId)||p.position!==null&&!PLAYER_POSITIONS.includes(p.position)||['rating','goals','assists'].some(key=>p[key]!==null&&(!Number.isFinite(p[key])||p[key]<0))||p.rating>10)throw Error('Invalid saved player appearance.');if(p.details!==undefined&&(!p.details||typeof p.details!=='object'||Array.isArray(p.details)||Object.entries(p.details).some(([key,value])=>!DETAIL_FIELDS.includes(key)||value!==null&&(!Number.isFinite(value)||value<0))))throw Error('Invalid saved detailed stats.');seen.add(p.playerId);return {...p,teamName:[fixture.home,fixture.away].find(t=>t.id===p.teamId).name};});
 }for(const result of checked.acceptedResults){const original=results.find(r=>r.fixtureId===result.fixtureId);if(original.postedAt!==undefined&&(!Number.isSafeInteger(original.postedAt)||original.postedAt<=0))throw Error('Invalid result posting time.');
 if(original.postedAt!==undefined)result.postedAt=original.postedAt;else delete result.postedAt;
 if(Number.isSafeInteger(original?.secondsPlayed)&&original.secondsPlayed>0){result.secondsPlayed=original.secondsPlayed;if(original.finish==='auto'&&standardTrial(draft))result.finish='auto';}if(['home','away'].includes(original?.forfeitAward))result.forfeitAward=original.forfeitAward;if(original?.provenance)result.provenance=checkedProvenance(original.provenance,checked.fixtures.find(f=>f.id===result.fixtureId));}return checked;
}
export function leaguePlayerIdentity(draft,player){
 const link=draft.internationalBaseline?.playerLinks?.find(link=>link.teamId===player.teamId&&link.eaPlayerId===player.playerId);
 return link?{...player,playerId:link.playerId,name:link.name}:player;
}
export function acceptedAppearances(draft){return (draft.acceptedResults||[]).flatMap(result=>result.appearances.map(player=>({...leaguePlayerIdentity(draft,player),fixtureId:result.fixtureId,matchId:result.matchId,timestamp:result.timestamp,status:'accepted',statsUnderReview:result.correction?.statsReview===true,leagueKey:awardLeagueKey(draft.settings),season:draft.settings.season})));}
export function leagueStandings(draft){
 const policy=draft.settings.pageContent?.standings||{},rows=new Map(draft.settings.teams.map(team=>[team.id,{...team,played:0,wins:0,regularWins:0,extraWins:0,extraLosses:0,regularLosses:0,goalsFor:0,goalsAgainst:0,points:0,headToHead:0}]));
 if(standardTrial(draft)){
  for(const t of rows.values())t.draws=0;
  for(const r of draft.acceptedResults||[]){const f=draft.fixtures.find(f=>f.id===r.fixtureId);if(!f)continue;for(const [id,own,other] of [[f.home.id,r.homeScore,r.awayScore],[f.away.id,r.awayScore,r.homeScore]]){const t=rows.get(id);if(!t)continue;t.played++;t.goalsFor+=own;t.goalsAgainst+=other;if(own===other){t.draws++;t.points++;}else if(own>other){t.wins++;if(matchUsesOvertime(r)){t.extraWins++;t.points+=draft.settings.competitionRules?.pointsSystem==='standard'?3:2;}else{t.regularWins++;t.points+=3;}}else if(matchUsesOvertime(r)){t.extraLosses++;if(draft.settings.competitionRules?.pointsSystem!=='standard')t.points++;}else t.regularLosses++;}}
  return [...rows.values()].sort((a,b)=>b.points-a.points||(b.goalsFor-b.goalsAgainst)-(a.goalsFor-a.goalsAgainst)||b.goalsFor-a.goalsFor||a.name.localeCompare(b.name));
 }
 for(const result of draft.acceptedResults||[]){const f=draft.fixtures.find(f=>f.id===result.fixtureId);if(!f)continue;const home=rows.get(f.home.id),away=rows.get(f.away.id);if(!home||!away)continue;
  for(const [team,own,other] of [[home,result.homeScore,result.awayScore],[away,result.awayScore,result.homeScore]]){team.played++;team.goalsFor+=own;team.goalsAgainst+=other;const win=own>other,extra=result.finish==='extraTime';if(win)team.wins++;if(result.finish==='pending'){team.pendingPoints=(team.pendingPoints||0)+1;continue;}team[extra?(win?'extraWins':'extraLosses'):(win?'regularWins':'regularLosses')]++;team.points+=extra?(win?(policy.extraTimeWin??2):(policy.extraTimeLoss??1)):(win?(policy.win??3):(policy.loss??0));}
 }
 for(const result of draft.acceptedResults||[]){if(result.finish==='pending')continue;const f=draft.fixtures.find(f=>f.id===result.fixtureId),a=rows.get(f?.home.id),b=rows.get(f?.away.id);if(!a||!b||a.points!==b.points)continue;for(const [team,own,other] of [[a,result.homeScore,result.awayScore],[b,result.awayScore,result.homeScore]])team.headToHead+=result.finish==='extraTime'?(own>other?(policy.extraTimeWin??2):(policy.extraTimeLoss??1)):(own>other?(policy.win??3):(policy.loss??0));}
 const metric=(row,key)=>key==='goalDifference'?row.goalsFor-row.goalsAgainst:row[key];
 return [...rows.values()].sort((a,b)=>{let diff=b.points-a.points;for(const key of policy.tiebreakers||['goalDifference','goalsFor','wins','headToHead'])diff||=metric(b,key)-metric(a,key);return diff||a.name.localeCompare(b.name);});
}
