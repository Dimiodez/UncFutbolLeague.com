import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtureResultFromEA, leagueStandings, matchClockLabel} from '../league-suite-runtime/league-results.js';
import {correctFixture} from '../league-suite-runtime/league-result-corrections.js';

const home = {id:'palace', name:'Palace', eaClubId:'23137'};
const away = {id:'night', name:'Night Shift', eaClubId:'30258'};
const fixture = {id:'f1', home, away};
const game = {
 matchId:'241656147510467', timestamp:1796788691,
 clubs:{23137:{goals:2},30258:{goals:3}},
 players:{23137:{p1:{playername:'Palace player',secondsPlayed:'7289'}},
  30258:{p2:{playername:'Night Shift player',secondsPlayed:'5468'}}}
};
const draftWith = result => ({
 settings:{collectionEnabled:true, teams:[home,away]}, fixtures:[fixture], acceptedResults:[result]
});
const points = draft => Object.fromEntries(leagueStandings(draft).map(row=>[row.id,row.points]));

test('EA clocks drive overtime points and manual overrides take precedence',()=>{
 const result=fixtureResultFromEA(fixture,game,'auto',true);
 assert.equal(result.secondsPlayed,7289);
 assert.equal(matchClockLabel(result.secondsPlayed),'EA clock 121:29');
 assert.deepEqual(points(draftWith(result)),{night:2,palace:1});
 assert.deepEqual(points(draftWith({...result,secondsPlayed:6000})),{night:3,palace:0});
 assert.deepEqual(points(draftWith({...result,secondsPlayed:6001})),{night:2,palace:1});
 assert.deepEqual(points(draftWith({...result,finish:'standard'})),{night:3,palace:0});
 assert.deepEqual(points(draftWith({...result,homeScore:3})),{night:1,palace:1});
 const override={homeScore:2,awayScore:3,reason:'Reviewed EA match finish'};
 const off=correctFixture(draftWith(result),fixture.id,{...override,finish:'regular'});
 assert.deepEqual(points(off),{night:3,palace:0});
 assert.equal(off.acceptedResults[0].secondsPlayed,7289);
 assert.equal(leagueStandings(off).find(row=>row.id==='night').regularWins,1);
 assert.equal(leagueStandings(off).find(row=>row.id==='palace').extraLosses,0);
 const on=correctFixture(draftWith({...result,secondsPlayed:5500}),fixture.id,{...override,finish:'extraTime'});
 assert.deepEqual(points(on),{night:2,palace:1});
 assert.equal(leagueStandings(on).find(row=>row.id==='night').extraWins,1);
 assert.equal(leagueStandings(on).find(row=>row.id==='palace').extraLosses,1);
 const missing=fixtureResultFromEA(fixture,{...game,players:{}},'auto',true);
 assert.equal(missing.secondsPlayed,undefined);
 assert.deepEqual(points(draftWith(missing)),{night:3,palace:0});
});
