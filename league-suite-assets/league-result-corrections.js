import {DETAIL_FIELDS,PLAYER_POSITIONS,numeric,clubPlayers} from './league-player-stats.js';
import {statsLocked} from './competition-rules.js';
export function correctFixture(draft,fixtureId,values,{actor='Workshop editor',now=new Date().toISOString(),initialReview=false,staffOverride=false}={}){
 const fixture=draft.fixtures.find(f=>f.id===fixtureId);if(!fixture)throw Error('Unknown fixture.');
 const reason=String(values.reason||'').trim();if(reason.length<5||reason.length>500)throw Error('Enter a correction reason (5–500 characters).');
 const score=v=>{if(v===''||v===null||v===undefined||!Number.isInteger(Number(v))||Number(v)<0||Number(v)>100)throw Error('Enter both scores (0–100).');return Number(v);};
 const previous=(draft.acceptedResults||[]).find(r=>r.fixtureId===fixtureId),appearances=values.awardForfeit?previous?.appearances??[]:values.appearances??previous?.appearances??[];
 if(!staffOverride&&!initialReview&&statsLocked(draft.settings,previous,Date.parse(now))&&values.appearances!==undefined&&JSON.stringify(values.appearances)!==JSON.stringify(previous.appearances))throw Error('Player stats are locked for this match.');
 const award=values.awardForfeit;
 if(award&&!['home','away'].includes(award))throw Error('Choose the team awarded the forfeit.');
 if(award){
  const margin=draft.settings.competitionRules?.forfeitScore??3;
  values={...values,homeScore:award==='home'?margin:0,awayScore:award==='away'?margin:0,finish:'regular'};
 }
 if(!Array.isArray(appearances)||appearances.length>50)throw Error('Too many player entries.');
 const seen=new Set();for(const p of appearances){if(!p.playerId||seen.has(p.playerId)||!p.name?.trim()||p.name.length>100||![fixture.home.id,fixture.away.id].includes(p.teamId)||!PLAYER_POSITIONS.includes(p.position||'UNK')||p.rating!==null&&(numeric(p.rating)===null||p.rating>10)||['goals','assists'].some(k=>p[k]!==null&&numeric(p[k])===null)||Object.entries(p.details||{}).some(([k,v])=>!DETAIL_FIELDS.includes(k)||v!==null&&numeric(v)===null))throw Error('Invalid player stats. Use blank for unavailable and nonnegative numbers.');seen.add(p.playerId);}
 const correction={reason,actor,at:now,statsReview:values.statsReview===true};
 const result={...(previous||{}),postedAt:initialReview||!previous?Date.parse(now):previous.postedAt??previous.timestamp,fixtureId,matchId:previous?.matchId||`manual:${fixtureId}`,timestamp:previous?.timestamp||fixture.startsAt,homeScore:score(values.homeScore),awayScore:score(values.awayScore),finish:values.finish||previous?.finish||'standard',appearances:appearances.map(p=>({...p,position:p.position||'UNK',teamName:[fixture.home,fixture.away].find(t=>t.id===p.teamId).name})),correction,eaOriginal:previous?.eaOriginal||(previous?{homeScore:previous.homeScore,awayScore:previous.awayScore,appearances:previous.appearances}:null),history:[...(previous?.history||[]),{...correction,before:previous?{homeScore:previous.homeScore,awayScore:previous.awayScore,appearances:previous.appearances}:null}].slice(-30)};
 if(award)result.forfeitAward=award;
 else if(previous&&(previous.homeScore!==result.homeScore||previous.awayScore!==result.awayScore||previous.finish!==result.finish))delete result.forfeitAward;
 if(draft.settings.scoringMode==='noDraws'&&result.homeScore===result.awayScore)throw Error('This league does not allow draws.');
 if(!['standard','regular','extraTime','auto'].includes(result.finish))throw Error('Invalid match finish.');
 if(result.finish==='auto'&&draft.settings.scoringMode==='noDraws')throw Error('Choose regulation or extra time for this league.');
 return {...draft,acceptedResults:[...(draft.acceptedResults||[]).filter(r=>r.fixtureId!==fixtureId),result]};
}
export function applyConfirmedTrialCorrection(draft){const result=draft.acceptedResults?.find(r=>r.matchId==='106222996430420');if(draft.settings.trialSchedule!=='ufl-6v6-20261015'||!result||result.correction)return draft;return correctFixture(draft,result.fixtureId,{homeScore:0,awayScore:0,reason:'Owner confirmed 0–0 at regulation; forced quit when extra time began. EA quit score is not the league result.',statsReview:true},{actor:'Owner confirmation · October 16',now:'2026-10-16T12:00:00Z'});}
export function needsResultReview(game){
 const clubs=Object.entries(game.clubs||{}),scores=clubs.map(([,c])=>numeric(c.goals??c.score));
 if(scores.length!==2||!scores.includes(3)||!scores.includes(0))return false;
 // A 3–0 score or DNF flag alone does not establish a quit. Check the actual
 // human players on both teams; blank/invalid ratings and 3.0 need review.
 // Club-only 3–0 scores with no recorded human goals are inconsistent evidence,
 // even with normal ratings and no DNF flag. They need confirmation, not a guessed draw.
 const humanPlayers=clubs.flatMap(([id])=>clubPlayers(game,id).filter(([,p])=>String(p?.playername??p?.name??'').trim()).map(([,p])=>p));
 if(humanPlayers.length&&humanPlayers.every(p=>numeric(p.goals)===null||numeric(p.goals)===0))return true;
 return clubs.some(([id])=>{const players=clubPlayers(game,id).filter(([,p])=>String(p?.playername??p?.name??'').trim());return !players.length||players.some(([,p])=>{const r=numeric(p.rating);return r===null||r<=0||r>10||r===3;});});
}
