import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {ACCESS_SCHEMA} from '../functions/_lib/team-access.js';
import {teamReadinessApi} from '../functions/_lib/team-readiness.js';
import {matchTeamReadiness} from '../league-suite-assets/league-team-readiness.js';

test('readiness scopes applications, honors overrides, and excludes invite secrets',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 try{
  sqlite.exec(`CREATE TABLE users(discord_id TEXT PRIMARY KEY,display_name TEXT,status TEXT);
   CREATE TABLE member_teams(id TEXT,name TEXT,manager_id TEXT,ea_club_id TEXT,ea_verified_at TEXT);
   CREATE TABLE member_team_leagues(id TEXT PRIMARY KEY,registration_settings TEXT);
   INSERT INTO member_team_leagues VALUES('ufl-6v6-20261015','{}'),('ufl-10v10-20261020','{}');
   CREATE TABLE member_team_applications(team_id TEXT,league_id TEXT,status TEXT);
   CREATE TABLE league_roster_memberships(season TEXT,division TEXT,team_key TEXT,player_id TEXT);
   CREATE TABLE league_player_aliases(alias_id TEXT);
   CREATE TABLE league_players(id TEXT PRIMARY KEY);
   INSERT INTO league_players VALUES('player');
   INSERT INTO users VALUES('m1','Legacy manager','active'),('m2','New manager','active'),('m3','Inactive account','disabled'),('p1','Linked roster player','active'),('p2','New invite player','active');
   INSERT INTO member_teams VALUES('current','Sample Applicants','m1','7101','verified'),('other','Different league','m2','7102',NULL);
   INSERT INTO member_team_applications VALUES('current','ufl-6v6-20261015','pending'),('other','ufl-10v10-20261020','pending');
   INSERT INTO league_roster_memberships VALUES('2','6v6','ROM','player'),('2','6v6','ROM','alias'),('2','10v10','ROM','wrong-division');
   INSERT INTO league_player_aliases VALUES('alias');`);
  for(const schema of ACCESS_SCHEMA)sqlite.exec(schema);
  sqlite.exec(`INSERT INTO team_hub_managers(season,division,team_key,discord_id,assigned_by) VALUES('2','6v6','ROM','m1','owner');
   INSERT INTO team_access_memberships(team_id,user_id,role,active,assigned_by) VALUES('6v6:ROM','m1','manager',0,'owner'),('6v6:ROM','m2','manager',1,'owner'),('6v6:ROM','m3','manager',1,'owner'),('6v6:ROM','p1','player',1,'owner'),('6v6:ROM','p2','player',1,'owner');
   INSERT INTO team_hub_accounts(discord_id,player_id,assigned_by) VALUES('p1','player','owner');`);
  sqlite.prepare("INSERT INTO team_access_invites(id,token_hash,team_id,created_by,expires_at) VALUES('invite','protected-hash','6v6:ROM','m2',?)").run(Date.now()+60000);
  const DB={prepare:sql=>({bind:(...args)=>({all:async()=>({results:sqlite.prepare(sql).all(...args)})})})};
  const response=await teamReadinessApi(new Request('https://site.test/api/league-suite/team-readiness?league=ufl-6v6-20261015'),{DB});
  assert.equal(response.status,200);
  const data=await response.json();
  const roma=matchTeamReadiness(data.teams,{name:'Roma'});
  assert.deepEqual(roma.managers,['New manager']);
  assert.equal(roma.roster,2);
  assert.equal(roma.invite,'active');
  assert.equal(matchTeamReadiness(data.teams,{remoteTeamId:'current',name:'Old team name'}).pending,1);
  assert.equal(data.teams.some(team=>team.remoteId==='other'),false);
  assert.doesNotMatch(JSON.stringify(data),/protected-hash/);
  assert.equal((await teamReadinessApi(new Request('https://site.test/api/league-suite/team-readiness',{method:'POST'}),{DB})).status,405);
 }finally{sqlite.close();}
});
