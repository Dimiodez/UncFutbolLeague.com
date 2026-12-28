import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {seasonPlanningApi} from '../functions/_lib/season-planning.js';
import {registrationAllowed} from '../league-suite-runtime/league-engine.js';

test('season planning shares admin edits, keeps imported EA IDs and detects stale changes',async()=>{
const sql=new DatabaseSync(':memory:');
sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY)');
sql.exec(readFileSync('migrations/202612_shared_season_planning.sql','utf8'));
const DB={prepare(query){return {args:[],bind(...args){this.args=args;return this;},async run(){return {meta:sql.prepare(query).run(...this.args)};},async all(){return {results:sql.prepare(query).all(...this.args)};}};},batch(statements){return Promise.all(statements.map(s=>s.all()));}};
const call=(id,body,role='admin',origin='https://ufl.test')=>seasonPlanningApi(new Request('https://ufl.test/api/league-suite/season-planning',{method:body?'POST':'GET',headers:{origin},...(body?{body:JSON.stringify(body)}:{})}),{DB,SUITE_ACTOR:{discord_id:id,role}});

try {
 const season='UFL Season 3';
 const draft={settings:{season,league:'UFL 6v6',format:'6v6',teams:[],weekday:4,spacingMinutes:30,timeZone:'America/New_York',time:'21:00',startDate:'2027-01-21',windows:[{type:'registration',name:'Late registration',from:'2027-01-15',to:'2027-01-24'}]},registrationOpen:true,scheduleGenerated:false};
 const save={action:'league',id:'test-six',seasonId:'season-3',revision:0,draft};
 assert.equal((await (await call('a')).json()).seasons[0].name,season);
 assert.equal((await call('a',save)).status,200);
 const fromSecond=(await (await call('b')).json()).leagues[0];
 assert.equal(fromSecond.revision,1);
 fromSecond.draft.settings.teams.push({id:'team-1',name:'Timbers',eaClubId:'123456'});
 assert.equal((await call('b',{...save,revision:1,draft:fromSecond.draft})).status,200);
 assert.equal((await call('a',{...save,revision:1})).status,409);
 const current=(await (await call('a')).json()).leagues[0];
 assert.equal(current.draft.settings.teams[0].eaClubId,'123456');
 assert.equal(registrationAllowed(current.draft,Date.parse('2027-01-23T10:00Z')),true);
 assert.equal(registrationAllowed(current.draft,Date.parse('2027-01-25T10:00Z')),false);
 assert.equal((await call('a',{...save,id:'other'})).status,409);
 assert.equal((await call('x',save,'member')).status,403);
 assert.equal((await call('a',save,'admin','https://other.test')).status,403);
 assert.equal((await call('b',{action:'season',id:'season-3',revision:1,name:'Third season'},'owner')).status,200);
 assert.equal((await (await call('a')).json()).leagues[0].draft.settings.season,'Third season');
 sql.exec("INSERT INTO preview_league_results VALUES('test-six')");
 current.draft.settings.season='Third season';
 assert.equal((await call('a',{...save,revision:2,draft:current.draft})).status,409);
} finally {sql.close();}
});
