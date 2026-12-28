import test from 'node:test';
import assert from 'node:assert/strict';
import {matchAwardWinner,detailedStats} from '../league-suite-runtime/league-player-stats.js';
import {defaultAwardBoard,suggestAwardLineup} from '../league-suite-runtime/league-awards-model.js';

test('an EA match star follows the original flag and surviving accepted appearance',()=>{
 const player=(id,mom,rating)=>({playerId:id,teamId:'club',name:id,details:detailedStats({mom}),rating});
 const forward=player('Forward','0',9),mid=player('Mid','1',7);
 const result={matchId:'ea-123',appearances:[forward,mid]};
 assert.equal(matchAwardWinner(result),mid);
 for(const extra of [{matchId:'manual:1'},{provenance:{kind:'va-match-report'}},{finish:'pending'},{forfeitAward:true},{correction:{statsReview:true}},{correction:{localOnly:true}},{appearances:[forward]},{appearances:[mid,player('Other','1',9)]}])
  assert.equal(matchAwardWinner({...result,...extra}),null);
 const corrected={...mid,name:'Edited name',details:{}};
 assert.equal(matchAwardWinner({...result,eaOriginal:result,appearances:[forward,corrected]}),corrected);
 assert.equal(matchAwardWinner({...result,eaOriginal:result,appearances:[forward]}),null);
});

test('lineup suggestions respect league, gameweek, minimum appearances, selected places and season scope',()=>{
 const scope={leagueKey:'league',season:'Third season',timeZone:'America/New_York',gameweekFixtures:new Set(['night-1'])};
 const record=(playerId,rating,position,fixtureId,extra={})=>({leagueKey:scope.leagueKey,season:scope.season,status:'accepted',matchId:fixtureId,fixtureId,timestamp:Date.UTC(2027,0,1),playerId,name:playerId,teamId:'home',teamName:'Home',position,rating,...extra});
 const records=[record('Wing',7,'LW','night-1'),record('Wing',8,'LW','night-2'),record('Finisher',9,'ST','night-2'),record('Keeper',9,'GK','night-1'),record('Broad',10,'MID','night-1'),record('Pending',10,'ST','night-1',{status:'pending'}),record('Held',10,'ST','night-1',{statsUnderReview:true}),record('Other league',10,'ST','night-1',{leagueKey:'another'})];
 const board={...defaultAwardBoard({startDate:'2027-01-01'}),gameweek:1,manualPlacement:true};
 const week=suggestAwardLineup(board,records,scope);
 assert.deepEqual(Object.values(week.selections).map(p=>p.id),['Wing']);
 assert.equal(Object.keys(board.selections).length,0);
 const all=suggestAwardLineup({...week,type:'season'},records,scope,{includeKeeper:true});
 assert.deepEqual(Object.values(all.selections).map(p=>p.id).sort(),['Finisher','Keeper','Wing']);
 assert.deepEqual(all.selections['LW-1'],week.selections['LW-1']);
 const strict=suggestAwardLineup({...board,minAppearances:2,type:'season',aiKeeper:{name:'Club keeper'}},records,scope,{includeKeeper:true});
 assert.deepEqual(Object.values(strict.selections).map(p=>[p.id,p.averageRating]),[['Wing',7.5]]);
 assert.equal(strict.aiKeeper.name,'Club keeper');
});
