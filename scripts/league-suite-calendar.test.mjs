import test from 'node:test';import assert from 'node:assert/strict';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';
import {eaTrialSettings} from '../league-suite-runtime/league-ea-trial.js';
import {eaTenTrialSettings} from '../league-suite-runtime/league-ea-ten-trial.js';
import {importVaSchedule,mergeSharedTestDraft,VA_TEST_SOURCES} from '../league-suite-runtime/league-va-schedule.js';
import {activeCollectionFixtures} from '../league-suite-runtime/league-collection-window.js';
import {collectionPlan} from '../league-suite-runtime/league-collection-policy.js';
test('private suite vendored runtime opens full future VA calendar for both tests without importing scores',()=>{
 for(const settings of [eaTrialSettings(),eaTenTrialSettings()]){
  const draft=buildLeagueSchedule(settings),source=VA_TEST_SOURCES[settings.trialSchedule],dates=[],matches=[];let id=9000;
  for(const offset of [0,604800000])for(const r of [1,2]){
   const games=draft.fixtures.filter(f=>f.round===r),round_id=dates.length+1;dates.push({round_id,round_name:`Round ${round_id}`,scheduled_at:(games[0].startsAt+offset)/1000});
   matches.push({'':games.map(f=>({id:id++,competition_season_round_id:round_id,participant_home:{name:f.home.name},participant_away:{name:f.away.name},participant_home_score:9,participant_away_score:0}))});
  }
  const shared=importVaSchedule(draft,{competition:{id:source.competitionId},season:{id:source.seasonId},schedule:{dates,matches}});
  const browser=mergeSharedTestDraft(draft,shared),restored=buildLeagueSchedule(JSON.parse(JSON.stringify(browser.settings)));
  assert.equal(restored.fixtures.length,draft.fixtures.length*2);assert.equal(shared.acceptedResults.length,0);
  assert.deepEqual(restored.fixtures.slice(0,draft.fixtures.length).map(f=>f.id).sort(),draft.fixtures.map(f=>f.id).sort());
  assert.equal(activeCollectionFixtures(restored,restored.nights[1].fixtures[0].startsAt-15*60000).length,draft.fixtures.length);
 }
});

test('UFL kickoff corrections survive provider refresh and keep date-TBC matches out of collection',()=>{
 const draft=buildLeagueSchedule(eaTrialSettings()),source=VA_TEST_SOURCES[draft.settings.trialSchedule];
 const first=draft.fixtures[0],second=draft.fixtures.find(f=>f.round===2);
 const make=(f,id,round)=>({id,competition_season_round_id:round,participant_home:{name:f.home.name},participant_away:{name:f.away.name}});
 const props={competition:{id:source.competitionId},season:{id:source.seasonId},schedule:{dates:[
  {round_id:1,round_name:'Round 1',scheduled_at:first.startsAt/1000},{round_id:2,round_name:'Round 2',scheduled_at:second.startsAt/1000},
 ],matches:[{'':[make(first,9901,1)]},{'':[make(second,9902,2)]}]}};
 const initial=importVaSchedule(draft,props),correctedAt=first.startsAt+7*86400000;
 const state={...initial,settings:{...initial.settings,vaSchedule:{...initial.settings.vaSchedule,uflKickoffs:{9901:correctedAt,9902:null}}}};
 const refreshed=importVaSchedule(state,props);
 assert.equal(refreshed.settings.vaSchedule.uflKickoffs['9901'],correctedAt);
 assert.equal(refreshed.fixtures.find(f=>f.vaMatchId==='9901').startsAt,correctedAt);
 assert.equal(refreshed.fixtures.find(f=>f.vaMatchId==='9902').datePending,true);
 assert.equal(activeCollectionFixtures(refreshed,first.startsAt).length,0);
 assert.deepEqual(activeCollectionFixtures(refreshed,correctedAt).map(f=>f.vaMatchId),['9901']);
 assert.ok(collectionPlan(refreshed,{},correctedAt+24*3600000).fixtures.every(f=>f.vaMatchId==='9901'));
});
