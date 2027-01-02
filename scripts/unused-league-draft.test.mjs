import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {deleteLeagueDraft} from '../functions/_lib/delete-league-draft.js';
import {seasonPlanningApi} from '../functions/_lib/season-planning.js';
import {seriesSchema} from '../functions/_lib/competition-series.js';
import {ACCESS_SCHEMA} from '../functions/_lib/team-access.js';

function database(){
 const sql=new DatabaseSync(':memory:');
 const db={prepare(query){return {args:[],bind(...args){this.args=args;return this;},first(){return sql.prepare(query).get(...this.args);},run(){return {meta:sql.prepare(query).run(...this.args)};}};},batch(items){sql.exec('BEGIN');try{const rows=items.map(s=>s.run());sql.exec('COMMIT');return rows;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,db};
}
function setup(){
 const suite=database(),members=database(),input={id:'test-1',name:'Practice',revision:2};
 suite.sql.exec('CREATE TABLE suite_planning_leagues(id PRIMARY KEY,name,season_id,payload,revision,updated_by);CREATE TABLE preview_league_results(id);CREATE TABLE preview_ea_match_archive(league_id);CREATE TABLE preview_award_publications(snapshot);'+seriesSchema);
 members.sql.exec('CREATE TABLE member_team_leagues(id,is_open);CREATE TABLE member_team_applications(league_id);CREATE TABLE users(discord_id PRIMARY KEY);');
 for(const statement of ACCESS_SCHEMA)members.sql.exec(statement);
 const draft={settings:{season:'Season 3',league:'Practice',format:'6v6',teams:[{id:'team-1',name:'Sample'}]}};
 suite.sql.prepare("INSERT INTO suite_planning_leagues VALUES(?,?,'season-3',?,2,'admin')").run(input.id,input.name,JSON.stringify(draft));
 const env={SUITE_ACTOR:{role:'admin',discord_id:'admin'},DB:suite.db,PUBLIC_DB:members.db};
 return {env,input,suite:suite.sql,members:members.sql,del:(change={})=>deleteLeagueDraft(env,{...input,...change})};
}
test('admin can delete a named unused shared draft once, retaining a staff recovery copy',async()=>{
 const {suite,del,env,input}=setup();
 const attempt=(data={},from='https://ufl.test')=>seasonPlanningApi(new Request('https://ufl.test/api/league-suite/season-planning',{method:'POST',headers:{origin:from},body:JSON.stringify({action:'delete-unused-draft',...input,...data})}),env);
 assert.equal((await attempt({revision:1})).status,409);
 assert.equal((await attempt({name:'typo'})).status,409);
 assert.equal((await attempt({},'https://elsewhere.test')).status,403);
 for(const role of ['manager','player'])assert.equal((await seasonPlanningApi(new Request('https://ufl.test'),{...env,SUITE_ACTOR:{role}})).status,403);
 assert.equal((await attempt()).status,200);assert.equal(suite.prepare('SELECT count(*) n FROM suite_planning_leagues').get().n,0);
 assert.equal(suite.prepare('SELECT deleted_by FROM suite_deleted_league_drafts').get().deleted_by,'admin');assert.equal((await del()).status,404);
});
for(const [which,sql] of [
 ['suite',"INSERT INTO preview_league_results VALUES('test-1')"],
 ['suite',"INSERT INTO preview_ea_match_archive VALUES('test-1')"],
 ['suite',"INSERT INTO suite_competition_series(series,active_league) VALUES('6v6','test-1')"],
 ['suite',`INSERT INTO preview_award_publications VALUES('{"leagueKey":"test-1"}')`],
 ['members',"INSERT INTO member_team_applications VALUES('test-1')"],
 ['members',"INSERT INTO member_team_leagues VALUES('test-1',1)"],
 ['members',"INSERT INTO team_access_requests(id,team_id,user_id,status) VALUES('r','season:test-1:k','p','pending')"],
 ['members',"INSERT INTO team_access_memberships(team_id,user_id,role,assigned_by) VALUES('season:test-1:k','p','manager','admin')"],
 ['members',"INSERT INTO team_access_invites(id,token_hash,team_id,created_by,expires_at) VALUES('i','h','season:test-1:k','a',1)"]
]){
 test('delete is blocked by '+sql.split(' ')[2],async()=>{const t=setup();t.members.exec("INSERT INTO users VALUES('p')");t[which].exec(sql);assert.equal((await t.del()).status,409);assert(t.suite.prepare('SELECT id FROM suite_planning_leagues').get());});
}
