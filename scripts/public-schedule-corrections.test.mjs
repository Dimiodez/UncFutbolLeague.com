import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {applyPublicScheduleCorrections} from './public-schedule-corrections.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const season=division=>JSON.parse(read('pickems-app/seasons/s2-'+division+'.json'));

test('international breaks retain IDs, scores, rosters, standings and statistics on repeated VA refreshes',()=>{
 for(const division of ['6v6','10v10']){
  const before=season(division),raw=structuredClone(before);
  for(const day of raw.weeks.filter(w=>w.week>=6)){
   day.scheduledAt=day.providerScheduledAt;delete day.datePending;
   for(const round of day.rounds){round.scheduledAt=round.providerScheduledAt;for(const m of day.matches)if(m[6]===round.round)m[5]=round.scheduledAt;}
  }
  const next=applyPublicScheduleCorrections(raw);
  const identities=s=>s.weeks.map(w=>[w.week,w.matches.map(m=>m.slice(0,5))]);
  assert.deepEqual(identities(next),identities(before));
  for(const key of ['teams','teamDetails','standings','leaderboards','resultOverrides'])assert.deepEqual(next[key],before[key]);
  assert.deepEqual(applyPublicScheduleCorrections(next),next);
  assert.deepEqual(next.weeks.slice(0,5),raw.weeks.slice(0,5));
 }
 const ten=season('10v10');
 assert.equal(new Date(ten.weeks[5].scheduledAt*1000).toISOString(),'2026-12-02T03:00:00.000Z');
 assert.equal(new Date(ten.weeks[6].scheduledAt*1000).toISOString(),'2026-12-09T03:00:00.000Z');
 assert.deepEqual(ten.weeks[5].matches.find(m=>m[0]===316).slice(3,5),[1,0]);
 const six=season('6v6');
 const starts=['2026-12-04T02:00:00Z','2026-12-11T02:00:00Z','2026-12-16T03:00:00Z','2026-12-18T03:00:00Z'];
 for(const [i,date] of starts.entries()){
  const week=six.weeks[i+5],start=Date.parse(date)/1000;
  assert.equal(week.scheduledAt,start);
  assert.equal(week.datePending,false);
  assert.deepEqual(week.rounds.map(round=>round.scheduledAt),[start,start+1800]);
  assert.equal(week.matches.length,10);
  assert.ok(week.matches.every(m=>m[5]===week.rounds.find(round=>round.round===m[6]).scheduledAt));
 }
});

test('calendar corrections fail closed if provider fixture or season identities change',()=>{
 const data=season('6v6');data.weeks[5].matches[0][0]=999999;
 assert.throws(()=>applyPublicScheduleCorrections(data),/fixture identity/);
 assert.throws(()=>applyPublicScheduleCorrections({...season('6v6'),seasonId:99}),/competition identity/);
});

test('public schedule lists the rescheduled 6v6 finale with both kickoff slots',()=>{
 const app=read('app.js'),c=vm.createContext({window:{UFLTime:{format:ms=>new Date(ms).toISOString()}},URLSearchParams,console});
 vm.runInContext(read('pickems-app/season-data.js'),c);
 vm.runInContext(app.slice(0,app.indexOf('function homePage()'))+read('league-season2.js')+read('player-portraits.js')+read('league-pages.js')+app.slice(app.indexOf('function defaultScheduleWeek('),app.indexOf('function communityEventsPage(')),c);
 const html=vm.runInContext("schedulesPage(new URLSearchParams('season=2&type=6v6&matchday=9'))",c);
 const final=html.slice(html.indexOf('id="matchday-9"'));
 assert.match(final,/2026-12-18T03:00:00|Dec 17/);assert.doesNotMatch(final,/1970|Dec 24|date to be confirmed/i);
 c.days=season('6v6').weeks;
 assert.equal(vm.runInContext("defaultScheduleWeek(days,Date.parse('2026-12-02T15:00Z')).week",c),6);
 assert.equal(vm.runInContext("defaultScheduleWeek(days,Date.parse('2026-12-22T15:00Z')).week",c),9);
});
