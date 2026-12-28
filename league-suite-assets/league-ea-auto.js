import {fixtureCandidates} from './league-engine.js?v=20261014-trial1';
import {acceptFixtureResult} from './league-results.js?v=20261016-suite1';
import {applyConfirmedTrialCorrection,needsResultReview} from './league-result-corrections.js';
import {automaticCandidates} from './league-ea-candidates.js';
import {statsLocked} from './competition-rules.js';
export function importAutomaticTrial(draft,games,now=Date.now()){
 if(!draft.settings.trialSchedule&&!draft.settings.collectionEnabled)throw Error('Enable shared collection for this preview league first.');
 let next=draft,added=0,updated=0;const warnings=[];
 for(const saved of draft.acceptedResults||[]){if(saved.correction||statsLocked(draft.settings,saved,now))continue;const game=games.find(g=>String(g.matchId??g.id)===saved.matchId);if(!game)continue;if(needsResultReview(game)&&saved.matchId!=='106222996430420'){
  next={...next,acceptedResults:next.acceptedResults.filter(r=>r.fixtureId!==saved.fixtureId),pendingResults:[...(next.pendingResults||[]).filter(p=>p.fixtureId!==saved.fixtureId),{fixtureId:saved.fixtureId,status:'needs-review',priorAcceptedResult:saved,firstSeenAt:new Date(now).toISOString(),reason:'Previously automatic result has inconsistent EA score evidence; confirm the regulation score.',candidates:[]}]};updated++;warnings.push('Previously automatic 3–0 result moved to review; original acceptance retained.');continue;
 }try{const base={...next,acceptedResults:next.acceptedResults.filter(r=>r.fixtureId!==saved.fixtureId)},verified=acceptFixtureResult(base,saved.fixtureId,game,saved.finish).acceptedResults.at(-1);if(verified.homeScore!==saved.homeScore||verified.awayScore!==saved.awayScore){warnings.push('Saved score differs from EA; left unchanged for review.');continue;}const appearancesChanged=verified.appearances.length&&JSON.stringify(verified.appearances)!==JSON.stringify(saved.appearances);
 if(appearancesChanged||verified.secondsPlayed&&verified.secondsPlayed!==saved.secondsPlayed){next={...next,acceptedResults:next.acceptedResults.map(r=>r.fixtureId===saved.fixtureId?{...r,...(appearancesChanged?{appearances:verified.appearances}:{}),...(verified.secondsPlayed?{secondsPlayed:verified.secondsPlayed}:{})}:r)};updated++;}}catch{warnings.push('Existing result could not be enriched safely; left unchanged.');}}
 for(const fixture of draft.fixtures){
  if(fixture.startsAt>now||!fixture.home.eaClubId||!fixture.away.eaClubId||(next.acceptedResults||[]).some(r=>r.fixtureId===fixture.id)||(next.pendingResults||[]).some(p=>p.fixtureId===fixture.id&&p.staffReviewRequired===true))continue;
  const found=fixtureCandidates(fixture,games,{timeZone:draft.settings.timeZone,acceptedMatchIds:(next.acceptedResults||[]).map(r=>r.matchId)});found.candidates=automaticCandidates(found.candidates);
  if(found.candidates.length>1){warnings.push(`${fixture.home.name} vs ${fixture.away.name}: multiple EA games; not guessed.`);continue;}
  if(found.candidates.length!==1)continue;
  if(needsResultReview(found.candidates[0])&&String(found.candidates[0].matchId)!=='106222996430420'){warnings.push(`${fixture.home.name} vs ${fixture.away.name}: 3–0 result has missing/3.0 ratings or no recorded player goals; review the regulation result.`);continue;}
  try{next=acceptFixtureResult(next,fixture.id,found.candidates[0],'pending',now);added++;}catch(e){warnings.push(`${fixture.home.name} vs ${fixture.away.name}: ${e.message}`);}
 }
 const corrected=applyConfirmedTrialCorrection(next);if(corrected!==next)updated++;return {draft:corrected,added,updated,warnings};
}
