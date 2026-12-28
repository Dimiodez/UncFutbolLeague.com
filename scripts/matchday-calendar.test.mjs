import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {matchdayCalendarApi} from '../functions/_lib/matchday-calendar.js';
import {loadApprovedSeason} from '../functions/_lib/approved-results.js';
import {syncPickemMatchesFromAsset} from '../functions/_lib/pickems.js';
import {proposedKickoff} from '../league-suite-assets/matchday-calendar.js';

const key = 's2-6v6';
const season = () => JSON.parse(fs.readFileSync(new URL('../pickems-app/seasons/s2-6v6.json', import.meta.url)));
const api = 'https://ufl.test/api/league-suite/matchday-calendar?competition=' + key;
const clock = Date.parse('2026-12-02T23:00:00Z');
function setup() {
  const sqlite = new DatabaseSync(':memory:');
  const source = season();
  // Exercise an editable week even after the live feed publishes its results.
  for (const match of source.weeks.find(week => week.week === 6).matches) {
    match[3] = null;
    match[4] = null;
  }
  const DB = {
    prepare(sql) {
      let args = [];
      return {bind(...values){args=values;return this;},
        async first(){return sqlite.prepare(sql).get(...args) || null;},
        async run(){return {meta:sqlite.prepare(sql).run(...args)};}};
    },
    async batch(statements){return Promise.all(statements.map(statement=>statement.run()));},
  };
  const env = {DB, ASSETS:{fetch:async()=>Response.json(source)}, SUITE_ACTOR:{role:'admin',discord_id:'staff-test'}};
  const send = (body, now=clock, options={}) => matchdayCalendarApi(new Request(api, body ? {
    method:'POST', headers:{origin:options.origin ?? 'https://ufl.test'}, body:JSON.stringify(body),
  } : undefined), {...env,SUITE_ACTOR:options.actor ?? env.SUITE_ACTOR}, (e,k)=>loadApprovedSeason(e,k,{applyCalendar:false}), now);
  const form = (view, week, fields) => ({revision:view.revision, week, identity:view.weeks.find(d=>d.week===week).identity, reason:'Holiday schedule change', ...fields});
  return {send,form,env,sqlite,source};
}

test('staff can add extra rounds to an existing night without renumbering fixtures or changing other ballots',async()=>{
  const {send,form,env,source}=setup();
  // The live feed may already have finals for both weeks. Only this test edits them.
  for(const day of source.weeks.filter(day=>[8,9].includes(day.week))){
    for(const match of day.matches)match[3]=match[4]=null;
  }
  // Keep the collision case independent of the live date used for Week 8.
  const week8=source.weeks.find(day=>day.week===8);
  week8.scheduledAt=Date.parse('2026-12-18T02:00:00Z')/1000;
  for(const [i,round] of week8.rounds.entries()){
    round.scheduledAt=week8.scheduledAt+i*1800;
    for(const match of week8.matches)if(match[6]===round.round)match[5]=round.scheduledAt;
  }
  const view=await (await send()).json();
  assert.ok(!view.weeks.some(d=>d.week===1));
  const week=view.weeks.find(day=>day.week===9);
  assert.deepEqual(week.rounds.map(round=>[round.number,round.offset,round.fixtures.length]),[[17,0,5],[18,1800,5]]);
  assert.ok(week.rounds.flatMap(round=>round.fixtures).flat().every(team=>team.startsWith('UFL ')));
  const overlap=await send(form(view,9,{mode:'move',date:'2026-12-17',time:'21:30'}));
  assert.equal(overlap.status,409);
  assert.equal((await overlap.json()).code,'kickoff_overlap');
  const response=await send(form(view,9,{mode:'move',date:'2026-12-17',time:'22:00'}));
  assert.equal(response.status,200);
  const live=await loadApprovedSeason(env,key);
  assert.equal(live.calendarRevision,1);
  assert.deepEqual(live.weeks[7],source.weeks[7]);
  const moved=live.weeks[8];
  assert.equal(moved.week,9);
  assert.equal(moved.datePending,false);
  assert.equal(new Date(moved.scheduledAt*1000).toISOString(),'2026-12-18T03:00:00.000Z');
  assert.equal(moved.rounds[1].scheduledAt-moved.scheduledAt,1800);
  assert.deepEqual(moved.matches.map(m=>m.slice(0,5)),source.weeks[8].matches.map(m=>m.slice(0,5)));
  assert.deepEqual(live.standings,source.standings);
  assert.doesNotMatch(JSON.stringify(live),/staff-test/);
  const stale=await send(form(view,8,{mode:'postpone'}));
  assert.equal(stale.status,409);
  assert.equal((await stale.json()).code,'stale_calendar');
});

test('editor previews the exact Eastern kickoff the server will accept across time changes',()=>{
  assert.equal(proposedKickoff('2026-12-17','22:00',clock).seconds,Date.parse('2026-12-18T03:00:00Z')/1000);
  assert.equal(proposedKickoff('2027-03-14','02:30',clock).seconds,null);
  assert.match(proposedKickoff('2027-03-14','02:30',clock).error,/clocks change/);
  assert.match(proposedKickoff('2026-12-01','22:00',clock).error,/future/);
});

test('a last-minute postponement blocks the ballot and moving it later preserves a deadline that already closed',async()=>{
  const {send,form,env,sqlite,source}=setup();
  sqlite.exec(`CREATE TABLE pickem_matches (id INTEGER PRIMARY KEY, week INTEGER, scheduled_at INTEGER,
    home_key TEXT, away_key TEXT, home_score INTEGER, away_score INTEGER, competition_key TEXT, updated_at TEXT);`);
  const old=source.weeks[5].scheduledAt;
  const afterKickoff=(old+60)*1000;
  const view=await (await send(null,afterKickoff)).json();
  assert.equal((await send(form(view,6,{mode:'postpone'}),afterKickoff)).status,200);
  const pending=await syncPickemMatchesFromAsset(new Request(api),env,key);
  assert.ok(pending.fixtures.filter(f=>f.week===6).every(f=>f.datePending));
  const fresh=await (await send(null,afterKickoff)).json();
  assert.equal((await send(form(fresh,6,{mode:'move',date:'2026-12-04',time:'21:00'}),afterKickoff)).status,200);
  const nowScheduled=await syncPickemMatchesFromAsset(new Request(api),env,key);
  assert.ok(nowScheduled.season.weeks[5].scheduledAt>old);
  assert.ok(nowScheduled.fixtures.filter(f=>f.week===6).every(f=>f.scheduledAt===old));
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM pickem_matches WHERE week=6 AND scheduled_at=?').get(old).count,10);
});

test('non-staff, cross-origin writes, stale fixture identities and posted results cannot change the calendar',async()=>{
  const {send,form,source}=setup();
  const view=await (await send()).json();
  const data=form(view,6,{mode:'postpone'});
  assert.equal((await send(data,clock,{actor:{role:'member'}})).status,403);
  assert.equal((await send(data,clock,{origin:'https://elsewhere.test'})).status,403);
  assert.equal((await send({...data,identity:'old-fixtures'})).status,409);
  source.weeks[5].matches[0][3]=1;source.weeks[5].matches[0][4]=0;
  assert.equal((await send(data)).status,409);
  assert.equal((await (await send()).json()).revision,0);
});
