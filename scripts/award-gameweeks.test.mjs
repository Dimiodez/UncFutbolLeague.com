import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {awardGameweeks} from '../league-suite-assets/league-award-gameweeks.js';
import {awardLeagueKey,defaultAwardBoard,rankAwardCandidates,awardBoardKey,awardSlots} from '../league-suite-assets/league-awards-model.js';
import {validatePublication,publicationIdentity} from '../league-suite-assets/league-awards-publication.js';
import {acceptedAppearances} from '../league-suite-assets/league-results.js';
import {confirmPublicAward,publicLeagueAwards} from '../functions/_lib/public-league-awards.js';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';
import {eaTrialSettings} from '../league-suite-runtime/league-ea-trial.js';

const settings={id:'fixture-test',league:'Fixture test',season:'Season 2',format:'6v6',startDate:'2026-10-15',timeZone:'America/Chicago'};
const board=defaultAwardBoard(settings);
const kickoff=Date.parse('2026-12-04T03:00:00Z');
const fixtures=[{id:'round-11',vaMatchId:'152',week:6,date:'2026-12-03',startsAt:kickoff},{id:'round-12',vaMatchId:'157',week:6,date:'2026-12-03',startsAt:kickoff+1800000},{id:'another-week',vaMatchId:'162',week:6,date:'2026-12-03',startsAt:kickoff+3600000}];
const season={weeks:[{week:6,matches:[[152],[157]],scheduledAt:kickoff/1000},{week:7,matches:[[1000000162]],scheduledAt:kickoff/1000},{week:9,matches:[[182]],scheduledAt:null}]};
const player=(fixtureId,rating,position='ST')=>({status:'accepted',season:settings.season,leagueKey:awardLeagueKey(settings),fixtureId,matchId:fixtureId,timestamp:kickoff,playerId:'p1',name:'Player One',teamId:'a',teamName:'Club A',position,rating});
const scope={season:settings.season,leagueKey:awardLeagueKey(settings),timeZone:settings.timeZone};

test('gameweeks bind by fixture identity even when two weeks share one night or a match is postponed',()=>{
  const weeks=awardGameweeks({settings,fixtures},season);
  assert.deepEqual(weeks.map(w=>[w.number,w.date,w.fixtures.map(f=>f.id)]),[[6,'2026-12-03',['round-11','round-12']],[7,'2026-12-03',['another-week']],[9,null,[]]]);
  assert.notEqual(awardBoardKey({...board,gameweek:6}),awardBoardKey({...board,gameweek:7}));
  assert.equal(awardBoardKey(board),'week:2026-10-15');
});

test('weekly averages use both scheduled rounds, include appearances at different positions, and isolate weeks and leagues',()=>{
  const records=[player('round-11',8),player('round-12',9,'CM'),player('another-week',10),{...player('round-11',10),leagueKey:'10v10'},
    {...player('round-11',10),status:'pending'},{...player('round-12',10),statsUnderReview:true},player('round-11',8)];
  const result=rankAwardCandidates(records,{...scope,board:{...board,gameweek:6},gameweekFixtures:new Set(['round-11','round-12']),slotId:'ST-1'});
  assert.equal(result[0].averageRating,8.5);
  assert.equal(result[0].appearances,2);
  assert.deepEqual(result[0].matchRatings,[{fixtureId:'round-11',rating:8},{fixtureId:'round-12',rating:9}]);
  assert.equal(rankAwardCandidates(records,{...scope,board:{...board,type:'season'}})[0].averageRating,9);
  assert.deepEqual(rankAwardCandidates(records,{...scope,board:{...board,gameweek:9},gameweekFixtures:new Set()}),[]);
});

test('public awards are scoped to approved shared fixtures and recalculate the published ratings',async()=>{
  const siteSeason=JSON.parse(fs.readFileSync(new URL('../pickems-app/seasons/s2-6v6.json',import.meta.url)));
  const official=siteSeason.weeks[0],match=official.matches[0],startsAt=match[5]*1000;
  const settings={...eaTrialSettings(),serverLeagueId:'ufl-6v6-20261015',vaSchedule:{version:1,competitionId:1,seasonId:2,fixtures:[{id:'official',vaMatchId:String(match[0]),week:1,round:1,date:'2026-10-15',startsAt,homeId:'team-1',awayId:'team-2'}]}};
  const draft=buildLeagueSchedule(settings),game=draft.fixtures[0];
  const board={...defaultAwardBoard(settings),gameweek:1,manualPlacement:true};
  const players=awardSlots(board.formation).filter(slot=>slot.position!=='GK').map((slot,index)=>({slot,player:{playerId:'public-'+index,name:'Player '+index,position:'MID',rating:8.25,teamId:game.home.id,teamName:game.home.name}}));
  const saved={...draft,acceptedResults:[{fixtureId:game.id,matchId:'abc',timestamp:game.startsAt,appearances:players.map(row=>row.player)}]};
  assert.ok(acceptedAppearances(saved).every(p=>p.fixtureId==='official'));
  const ready={...board,selections:Object.fromEntries(players.map(({slot,player})=>[slot.id,{id:player.playerId,name:player.name,positions:['MID'],teamId:player.teamId,teamName:player.teamName,appearances:1,averageRating:9.9}]))};
  const stored=[];
  const db={prepare(sql){return {bind:()=>({first:async()=>({draft_json:JSON.stringify(saved)})}),all:async()=>{assert.match(sql,/publicCompetition/);return {results:stored};}};}};
  const env={LEAGUE_SUITE_DB:db,ASSETS:{fetch:async()=>Response.json(siteSeason)}};
  const checked=validatePublication({settings:{...settings,id:'s2-6v6'},board:ready,weekNumber:1});
  const snapshot=await confirmPublicAward(checked,'s2-6v6',env);
  assert.equal(snapshot.board.selections[players[0].slot.id].averageRating,8.25);
  assert.notEqual(publicationIdentity(checked),publicationIdentity(snapshot));
  const seasonBoard=validatePublication({settings:{...settings,id:'s2-6v6'},board:{...ready,type:'season'}});
  const seasonSnapshot=await confirmPublicAward(seasonBoard,'s2-6v6',env);
  assert.equal(seasonSnapshot.weekNumber,null);
  assert.equal(seasonSnapshot.board.selections[players[0].slot.id].averageRating,8.25);
  assert.throws(()=>validatePublication({settings,board:ready,weekNumber:2}),/scheduled gameweek/);
  await assert.rejects(()=>confirmPublicAward(checked,'s2-10v10',env),/linked/);
  stored.push({snapshot:JSON.stringify(snapshot)},{snapshot:JSON.stringify(checked)});
  const response=await publicLeagueAwards(new Request('https://ufl.test/api/league/awards'),env);
  const {publications}=await response.json();
  assert.equal(publications.length,1);
  assert.equal(publications[0].gameweek,1);
  assert.equal(publications[0].players[0].rating,8.25);
  assert.equal(publications[0].players[0].id,undefined);
  assert.equal((await publicLeagueAwards(new Request('https://ufl.test/api/league/awards',{method:'POST'}),env)).status,405);
});
