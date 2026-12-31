import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';import vm from 'node:vm';
import {onRequest as assignments} from '../functions/api/team-memberships.js';
import {onRequest as invites} from '../functions/api/team-invites.js';
import {liveTeamHub} from '../functions/_lib/team-hub.js';
import {teamRegistrationApi,TEAM_REGISTRATION_SCHEMA} from '../functions/_lib/team-registration.js';
import {ensureTeamAccess,accessTeams,roleFor} from '../functions/_lib/team-access.js';
import {sha256} from '../functions/_lib/auth.js';
import {newTactic} from '../team-tactics-model.js';
import {isPublicFile} from './publication.mjs';
import {seasonPlanningApi} from '../functions/_lib/season-planning.js';
import {importSeasonTeams} from '../league-suite-assets/league-team-import.js';
import {createLeagueDraft} from '../league-suite-assets/league-engine.js';
import {dashboardAction} from '../league-suite-runtime/functions/_lib/preview-dashboard.js';
const origin='https://site.test';
async function setup(){
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync(new URL('../migrations/0001_auth.sql',import.meta.url),'utf8'));
 sql.exec(`CREATE TABLE league_players(id TEXT PRIMARY KEY,discord_name TEXT);CREATE TABLE league_player_aliases(alias_id TEXT PRIMARY KEY,canonical_id TEXT);CREATE TABLE league_roster_memberships(player_id TEXT,season TEXT,division TEXT,team_key TEXT,profile_id TEXT,metadata_json TEXT DEFAULT '{}',PRIMARY KEY(player_id,season,division));CREATE TABLE international_teams(id TEXT PRIMARY KEY,name TEXT);INSERT INTO international_teams VALUES('ARG','UFL Argentina');`);
 for(const [id,role] of [['owner','owner'],['admin','admin'],['manager','member'],['second','member'],['player','member'],['other','member'],['third','member'],['blocked','member']]){sql.prepare('INSERT INTO users(discord_id,username,display_name,role,status) VALUES(?,?,?,?,?)').run(id,id,id,role,id==='blocked'?'suspended':'active');sql.prepare("INSERT INTO sessions(id_hash,discord_id,expires_at) VALUES(?,?,'2099-01-01')").run(await sha256(id),id);}
 const DB={prepare(text){return {sql:text,args:[],bind(...args){this.args=args;return this;},async first(){return sql.prepare(text).get(...this.args)||null;},async all(){return {results:sql.prepare(text).all(...this.args)};},async run(){return {meta:{changes:Number(sql.prepare(text).run(...this.args).changes)}};}};},async batch(statements){sql.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 const env={DB,OWNER_DISCORD_ID:'owner'};await ensureTeamAccess(DB);
 const call=async(endpoint,user,body,query='',from=origin)=>{const request=new Request(origin+'/api/test'+query,{method:body?'POST':'GET',headers:{origin:from,cookie:'__Host-ufl_session='+(user||'none')},...(body?{body:JSON.stringify({accountId:user,...body})}:{})});const r=endpoint===liveTeamHub?await endpoint(request,env):await endpoint({request,env});return {status:r.status,...await r.json()};};
 const save=async(userId,items,actor='admin',revision)=>{if(revision===undefined)revision=(await call(assignments,actor,null,'?user='+userId)).revision;return call(assignments,actor,{userId,revision,assignments:items});};
 const grant=(userId,teamId='6v6:ROM',role='manager')=>save(userId,[{teamId,role}]);
 const create=async(user='manager',teamId='6v6:ROM')=>{const r=await call(invites,user,{action:'create',teamId});assert.equal(r.status,200,JSON.stringify(r));return {...r,token:new URL(r.url).searchParams.get('invite')};};
 const join=(user,link)=>call(invites,user,{action:'join',invite:link.token});
 return {sql,DB,env,call,save,grant,create,join};
}
test('real assignments support multiple managers and multiple teams without global role escalation',async()=>{
 const s=await setup();assert.equal((await s.grant('manager')).status,200);assert.equal((await s.grant('second')).status,200);
 const teams=[{teamId:'6v6:ROM',role:'manager'},{teamId:'10v10:NSH',role:'manager'},{teamId:'international:ARG',role:'manager'}];assert.equal((await s.save('manager',teams)).status,200);
 for(const team of teams){const hub=await s.call(liveTeamHub,'manager',null,'?team='+encodeURIComponent(team.teamId));assert.equal(hub.status,200);assert.equal(hub.team.canEdit,true);}
 assert.equal((await s.call(liveTeamHub,'second',null,'?team=6v6:ROM')).team.canEdit,true);
 assert.equal(s.sql.prepare("SELECT role FROM users WHERE discord_id='manager'").get().role,'member');
 assert.equal((await s.call(assignments,'manager')).status,403);assert.equal((await s.call(liveTeamHub,'manager',null,'?team=6v6:LA')).status,403);s.sql.close();
});
test('players can read registered squads and saved playbooks but cannot save or create signup links',async()=>{
 const s=await setup();await s.grant('manager');await s.grant('player','6v6:ROM','player');
 const book={version:1,boards:[newTactic('Private plan','attack')]};book.boards[0].slots[0].playerId='account:player';
 assert.equal((await s.call(liveTeamHub,'manager',{teamId:'6v6:ROM',revision:0,playbook:book},'?team=6v6:ROM')).status,200);
 const view=await s.call(liveTeamHub,'player',null,'?team=6v6:ROM');assert.equal(view.team.canEdit,false);assert.deepEqual(view.playbook,book);assert(view.roster.some(p=>p.id==='account:player'));
 assert.equal((await s.call(liveTeamHub,'player',{teamId:'6v6:ROM',revision:1,playbook:book},'?team=6v6:ROM')).status,403);
 assert.equal((await s.call(invites,'player',{action:'create',teamId:'6v6:ROM'})).status,403);s.sql.close();
});
test('signup links survive authentication, register the actual signed-in user as player and are idempotent',async()=>{
 const s=await setup();await s.grant('manager');const link=await s.create();
 const preview=await s.call(invites,null,null,'?invite='+link.token);assert.equal(preview.status,200);assert.equal(preview.authenticated,false);assert.equal(preview.team.id,'6v6:ROM');assert.equal(s.sql.prepare("SELECT COUNT(*) n FROM team_access_memberships WHERE user_id='player'").get().n,0);
 assert.equal((await s.join(null,link)).status,401);assert.equal((await s.join('blocked',link)).status,401);
 const joined=await s.call(invites,'player',{action:'join',invite:link.token,role:'manager',userId:'other'});assert.equal(joined.status,200);assert.equal(joined.hubUrl,'/team-hub?team=6v6%3AROM');
 assert.equal((await s.call(liveTeamHub,'player',null,'?team=6v6:ROM')).team.canEdit,false);assert.equal((await s.call(liveTeamHub,'other',null,'?team=6v6:ROM')).status,403);
 assert.equal((await s.join('player',link)).alreadyJoined,true);assert.equal(s.sql.prepare("SELECT COUNT(*) n FROM team_access_audit WHERE action='join-team-link'").get().n,1);
 const stored=s.sql.prepare('SELECT token_hash FROM team_access_invites').get().token_hash;assert.notEqual(stored,link.token);assert(!s.sql.prepare('SELECT details FROM team_access_audit').all().some(r=>r.details.includes(link.token)));s.sql.close();
});
test('revoked, replaced, expired and former-manager links cannot register players',async()=>{
 const s=await setup();await s.grant('manager');const old=await s.create(),next=await s.create();assert.equal((await s.join('player',old)).status,404);
 assert.equal((await s.call(invites,'second',{action:'revoke',teamId:'6v6:ROM',id:next.id})).status,403);
 await s.call(invites,'manager',{action:'revoke',teamId:'6v6:ROM',id:next.id});assert.equal((await s.join('player',next)).status,404);
 const expired=await s.create();s.sql.prepare('UPDATE team_access_invites SET expires_at=0 WHERE id=?').run(expired.id);assert.equal((await s.join('player',expired)).status,404);
 const removed=await s.create();await s.save('manager',[]);assert.equal((await s.join('player',removed)).status,404);assert.equal((await s.call(liveTeamHub,'manager',null,'?team=6v6:ROM')).status,403);s.sql.close();
});
test('removing a player revokes hub access and an old link cannot undo the staff removal',async()=>{
 const s=await setup();await s.grant('manager');const link=await s.create();await s.join('player',link);await s.save('player',[]);
 assert.equal((await s.call(liveTeamHub,'player',null,'?team=6v6:ROM')).status,403);assert.equal((await s.join('player',link)).status,409);
 await s.grant('player','6v6:ROM','player');assert.equal((await s.call(liveTeamHub,'player',null,'?team=6v6:ROM')).status,200);s.sql.close();
});
test('signup cannot put players on opposing teams in one competition, but supports other competitions',async()=>{
 const s=await setup();await s.grant('manager');await s.grant('second','6v6:LA');const roma=await s.create(),la=await s.create('second','6v6:LA');await s.join('player',roma);
 assert.equal((await s.join('player',la)).status,409);assert.equal((await s.save('player',[{teamId:'6v6:ROM',role:'player'},{teamId:'6v6:LA',role:'player'}])).status,409);
 assert.equal((await s.save('player',[{teamId:'6v6:ROM',role:'player'},{teamId:'10v10:NSH',role:'player'}])).status,200);s.sql.close();
});
test('legacy manager access is preserved until explicitly revoked, and cosmetic titles never grant access',async()=>{
 const s=await setup();s.sql.prepare("INSERT INTO team_hub_managers VALUES('2','6v6','ROM','manager','owner',CURRENT_TIMESTAMP)").run();
 assert.equal((await s.call(assignments,'admin',null,'?user=manager')).assignments.length,1);assert.equal((await s.call(liveTeamHub,'manager',null,'?team=6v6:ROM')).status,200);
 await s.save('manager',[]);assert.equal((await s.call(liveTeamHub,'manager',null,'?team=6v6:ROM')).status,403);
 assert.equal((await s.call(liveTeamHub,'admin',null,'?team=6v6:ROM')).status,403);assert.equal((await s.call(liveTeamHub,'owner',null,'?team=6v6:ROM')).team.canEdit,false);s.sql.close();
});
test('assignment writes reject CSRF, stale revisions, mismatched accounts, invalid roles and duplicate teams',async()=>{
 const s=await setup();await s.grant('manager');assert.equal((await s.save('manager',[],'admin',0)).status,409);
 assert.equal((await s.call(assignments,'admin',{userId:'manager',revision:1,assignments:[]},'', 'https://evil.test')).status,403);
 assert.equal((await s.call(assignments,'admin',{userId:'manager',accountId:'owner',revision:1,assignments:[]})).status,409);
 for(const a of [[{teamId:'6v6:ROM',role:'admin'}],[{teamId:'fake',role:'manager'}],[{teamId:'6v6:ROM',role:'manager'},{teamId:'6v6:ROM',role:'player'}]])assert.equal((await s.save('manager',a)).status,400);
 assert.equal((await s.call(invites,'manager',{action:'create',teamId:'6v6:ROM'},'', 'https://evil.test')).status,403);s.sql.close();
});
test('future accepted teams reuse the same manager/player permissions and auto-registration flow',async()=>{
 const s=await setup();await s.DB.batch(TEAM_REGISTRATION_SCHEMA.map(sql=>s.DB.prepare(sql)));
 s.sql.prepare("INSERT INTO member_teams(id,name,name_key,manager_id,created_by) VALUES('future','Future FC','future','manager','owner')").run();
 s.sql.prepare("INSERT INTO member_team_leagues VALUES('s3','Season Three','3','6v6',1,?, 'owner')").run(JSON.stringify({maxTeamSize:3}));
 s.sql.prepare("INSERT INTO member_team_applications(team_id,league_id,ea_club_id,status) VALUES('future','s3','123','approved')").run();s.sql.prepare("INSERT INTO member_team_hubs(team_id,created_by) VALUES('future','owner')").run();
 await s.grant('second','member:future');const link=await s.create('second','member:future');assert.equal((await s.join('player',link)).status,200);
 const viewer=await s.call(liveTeamHub,'player',null,'?team=member:future');assert.equal(viewer.team.canEdit,false);assert(viewer.roster.some(p=>p.id==='account:player'));
 const book={version:1,boards:[newTactic('Future plan','attack')]};assert.equal((await s.call(liveTeamHub,'second',{teamId:'member:future',revision:0,playbook:book},'?team=member:future')).status,200);
 const request=new Request(origin+'/api/my-teams',{headers:{cookie:'__Host-ufl_session=second'}});assert.equal((await(await teamRegistrationApi(request,s.env)).json()).teams[0].id,'future');
 assert.equal((await s.call(liveTeamHub,'player',{teamId:'member:future',revision:1,playbook:book},'?team=member:future')).status,403);s.sql.close();
});
test('known roster limits are enforced atomically and failed signups create no membership audit',async()=>{
 const s=await setup();s.sql.exec('CREATE TABLE preview_league_results(id TEXT,draft_json TEXT)');s.sql.prepare('INSERT INTO preview_league_results VALUES(?,?)').run('test',JSON.stringify({settings:{season:'Season 2',format:'6v6',maxTeamSize:1}}));s.env.LEAGUE_SUITE_DB=s.DB;
 await s.grant('manager');const link=await s.create();assert.equal((await s.join('player',link)).status,409,'manager occupies the configured single slot');assert.equal(s.sql.prepare("SELECT COUNT(*) n FROM team_access_audit WHERE action='join-team-link'").get().n,0);s.sql.close();
});
test('international and house hubs retain shared saves and player view restrictions',async()=>{
 const s=await setup();for(const teamId of ['international:ARG','house:fc-sandy-bums']){await s.grant('manager',teamId);await s.grant('player',teamId,'player');const book={version:1,boards:[newTactic('Plan','attack')]};const body={teamId,revision:0,playbook:book};assert.equal((await s.call(liveTeamHub,'manager',body,'?team='+teamId)).status,200);assert.equal((await s.call(liveTeamHub,'manager',{...body,revision:1},'?team='+teamId)).status,200);assert.equal((await s.call(liveTeamHub,'player',{...body,revision:2},'?team='+teamId)).status,403);}s.sql.close();
});
test('signup page, login return and publication include the complete join path without unsafe redirects',async()=>{
 const source=fs.readFileSync(new URL('../navigation-ux.js',import.meta.url),'utf8'),start=source.indexOf(' const returnRoutes'),end=source.indexOf(' const matchdayFragment');const context=vm.createContext({URL});vm.runInContext(source.slice(start,end)+'globalThis.safeReturn=safeReturn;',context);assert.equal(context.safeReturn('/join-team?invite=abc'),'/join-team?invite=abc');assert.equal(context.safeReturn('//evil.test/join-team'),null);
 assert.equal(isPublicFile('team-signup.js'),true);assert.equal(isPublicFile('team-membership-ui.js'),true);
 const ui=fs.readFileSync(new URL('../team-membership-ui.js',import.meta.url),'utf8');assert(!ui.includes('Captain'));assert(ui.includes('Manager · edit & invite'));assert(ui.includes('Player · view'));
 const {onRequest}=await import('../functions/join-team.js');
 const {onRequest:middleware}=await import('../functions/_middleware.js');
 const pageContext={
  request:new Request(origin+'/join-team?invite=secret'),
  env:{ASSETS:{fetch:async()=>new Response(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'))}}
 };
 const page=await middleware({...pageContext,next:()=>onRequest(pageContext)});
 assert.equal(page.status,200);
 assert.match(page.headers.get('referrer-policy'),/no-referrer/);
 const html=await page.text();
 assert.match(html,/data-join-team-root/);
 assert.match(html,/data-standalone-navigation="true"/,'shared mobile navigation must initialize');
 assert.match(html,/navigation-ux\.js\?v=/,'mobile menu behavior must be loaded');
 assert.match(html,/fonts\.googleapis\.com\/css2\?family=Barlow/,'shared brand fonts must be loaded');
 assert.match(html,/<footer class="site-footer">/,'shared support links must remain available');
 const head=await onRequest({...pageContext,request:new Request(origin+'/join-team',{method:'HEAD'})});
 assert.equal(head.status,200);assert.equal(await head.text(),'');
});

test('imported season teams start empty, count assigned managers once, and admit only fresh player joins',async()=>{
 const s=await setup();
 try{
  s.env.LEAGUE_SUITE_DB=s.DB;
  s.sql.exec(fs.readFileSync('migrations/202612_shared_season_planning.sql','utf8'));
  s.sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT)');
  const settings={season:'UFL Season 3',league:'UFL 6v6',format:'6v6',size:6,maxTeamSize:8,weekday:4,spacingMinutes:30,startDate:'2027-01-21',time:'21:00',timeZone:'America/New_York',teams:[]};
  const source={...settings,season:'Season 2',startDate:'2026-10-15',teams:[{id:'team-6',name:'UFL Roma',eaClubId:'77',managerDiscordId:'other',players:['third']}]};
  const draft=importSeasonTeams(createLeagueDraft(settings),source,['team-6']);
  const key=crypto.randomUUID();draft.settings.teams[0].seasonTeamKey=key;
  const saved=await seasonPlanningApi(new Request(origin+'/api/season-planning',{method:'POST',headers:{origin},body:JSON.stringify({action:'league',seasonId:'season-3',id:'new-six',revision:0,draft})}),{DB:s.DB,SUITE_ACTOR:{role:'admin',discord_id:'admin'}});
  assert.equal(saved.status,200,await saved.clone().text());
  const id='season:new-six:'+key;
  const catalog=await s.call(assignments,'admin',null,'?league=new-six');
  assert.deepEqual(catalog.teams.map(t=>t.id),[id]);assert.deepEqual(catalog.members,[]);
  assert.equal((await s.grant('manager',id)).status,200);assert.equal((await s.grant('second',id)).status,200);
  const hub=actor=>s.call(liveTeamHub,actor,null,'?team='+encodeURIComponent(id));
  assert.deepEqual((await hub('manager')).roster.map(p=>[p.id,p.membershipRole]),[['account:manager','manager'],['account:second','manager']]);
  assert.equal((await hub('other')).status,403);assert.equal((await hub('third')).status,403);
  const signup=await s.create('manager',id);
  assert.equal((await s.join(null,signup)).status,401);assert.equal((await s.join('player',signup)).status,200);
  const view=await hub('player');assert.equal(view.team.canEdit,false);assert.deepEqual(view.roster.map(p=>p.id).sort(),['account:manager','account:player','account:second']);
  assert.equal((await hub('second')).team.canEdit,true);
  assert.equal((await s.join('player',signup)).alreadyJoined,true);
  assert.equal((await s.call(assignments,'admin',null,'?league=new-six')).members.length,3);
  const blocked=await dashboardAction(new Request(origin,{method:'POST'}),{DB:s.DB},{role:'admin'},{action:'rollover',includeRoster:true},new URL(origin));
  assert.equal(blocked.status,410);
 }finally{s.sql.close();}
});

test('season signup, move windows, roster floors and series rollover use the saved policy',async()=>{
 const s=await setup();try{
  s.env.LEAGUE_SUITE_DB=s.DB;
  s.sql.exec(fs.readFileSync('migrations/202612_shared_season_planning.sql','utf8'));
  s.sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER)');
  const key=crypto.randomUUID(),teamId='season:new-six:'+key;
  const roster={min:2,max:6,signing:'window',managerRelease:'window',selfRelease:'window'};
  const settings={league:'Sixes',season:'UFL Season 3',format:'6v6',size:6,maxTeamSize:6,competitionRules:{roster},teams:[{id:'team-1',seasonTeamKey:key,name:'One'}],weekday:4,time:'21:00',spacingMinutes:30,timeZone:'America/New_York',startDate:'2020-01-02'};
  const draft={...createLeagueDraft(settings)};
  const call=async body=>{const res=await seasonPlanningApi(new Request(origin,{method:'POST',headers:{origin},body:JSON.stringify(body)}),{DB:s.DB,PUBLIC_DB:s.DB,SUITE_ACTOR:{role:'admin',discord_id:'admin'}});return {status:res.status,...await res.json()};};
  const save=revision=>call({action:'league',id:'new-six',seasonId:'season-3',revision,draft});
  assert.equal((await save(0)).status,200);
  assert.equal((await s.grant('manager',teamId)).status,200);
  const link=await s.create('manager',teamId);draft.registrationOpen=false;
  assert.match((await save(1)).error,/requires 2/);
  assert.equal((await s.join('player',link)).status,200);
  assert.equal((await save(1)).status,200);
  assert.match((await s.join('other',link)).error,/signings are closed/);
  const release=(actor,userId)=>s.call(invites,actor,{action:'release',teamId,userId});
  assert.match((await release('manager','player')).error,/releases are closed/);
  assert.match((await release('player','player')).error,/releases are closed/);
  draft.settings.windows=[{type:'transfer',from:'2020-01-02',to:'2099-12-31',name:'Transfers'}];
  assert.equal((await save(2)).status,200);
  assert.equal((await s.join('other',link)).status,200);
  assert.equal((await release('other','player')).status,403);
  assert.equal((await release('other','other')).status,200);
  assert.match((await release('manager','player')).error,/minimum roster/);
  assert.equal((await s.join('other',link)).status,200);
  assert.equal((await release('manager','other')).status,200);
  const series=(action,revision)=>call({action,id:'new-six',revision});
  const defaults=await series('series-defaults',0);
  assert.equal(defaults.status,200);assert.equal(defaults.defaults.competitionRules.roster.min,2);assert.equal(defaults.defaults.teams,undefined);assert.equal(defaults.defaults.windows,undefined);
  assert.equal((await series('series-activate',0)).status,409);
  assert.equal((await series('series-activate',1)).status,200);
  const tens=createLeagueDraft({...settings,league:'Tens',format:'10v10',size:10,maxTeamSize:14,competitionRules:{roster:{...roster,min:6,max:14}},teams:[]});
  assert.equal((await call({action:'league',id:'new-ten',revision:0,seasonId:'season-3',draft:tens})).status,200);
  assert.equal((await call({action:'series-activate',id:'new-ten',revision:0})).status,200);
  const {onRequestGet}=await import('../functions/api/league/active-seasons.js');
  const directory=async()=> (await (await onRequestGet({env:s.env,request:new Request(origin)})).json()).seasons.map(s=>s.series).sort();
  assert.deepEqual(await directory(),['10v10','6v6']);
  const read=async()=>await (await onRequestGet({env:s.env,request:new Request(origin+'/?series=6v6')})).json();
  assert.deepEqual((await read()).seasons[0].clubs,['One']);
  assert.equal((await series('series-clear',2)).status,200);assert.deepEqual((await read()).seasons,[]);assert.deepEqual(await directory(),['10v10']);
 }finally{s.sql.close();}
});


test('team applications and older approved signup requests feed the same shared season roster',async()=>{
 const s=await setup();
 try{
  const {previewRegistrationApi,ensureRegistrationSchema}=await import('../league-suite-runtime/functions/_lib/preview-registration.js');
  const {onRequestGet:directory}=await import('../functions/api/league/active-seasons.js');
  s.env.LEAGUE_SUITE_DB=s.DB;
  s.sql.exec(fs.readFileSync('migrations/202612_shared_season_planning.sql','utf8'));
  s.sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER)');
  await ensureRegistrationSchema(s.DB);
  const board='b'.repeat(24),token='m'.repeat(43),playerToken='p'.repeat(43),key='old-team',leagueId='six',settings={league:'New sixes',season:'UFL Season 3',format:'6v6',size:6,maxTeamSize:8,competitionRules:{roster:{min:1,max:8,signing:'window',managerRelease:'always',selfRelease:'always'}},teams:[{id:'team-1',remoteTeamId:key,name:'Rovers'}],inviteBoardId:board,weekday:4,time:'21:00',spacingMinutes:30,timeZone:'America/New_York',startDate:'2027-01-07'};
  const draft=createLeagueDraft(settings);
  const scoped={DB:s.DB,PUBLIC_DB:s.DB,SUITE_ACTOR:{role:'admin',discord_id:'admin'}};
  const post=body=>new Request(origin,{method:'POST',headers:{origin},body:JSON.stringify(body)});
  const save=body=>seasonPlanningApi(post(body),scoped);
  s.sql.prepare('INSERT INTO preview_registration_boards VALUES(?,?,?,?,?,?)').run(board,'admin',JSON.stringify(settings),1,Date.now()+86400000,await sha256(token));
  s.sql.prepare("INSERT INTO preview_team_requests(id,board_id,manager_id,manager_name,name,name_key,ea_id,status,player_hash) VALUES(?,?,?,?,?,?,?,'approved',?)").run(key,board,'manager','Manager','Rovers','rovers','123',await sha256(playerToken));
  assert.equal((await save({action:'league',id:leagueId,revision:0,seasonId:'season-3',draft})).status,200);
  assert.equal((await save({action:'series-activate',id:leagueId,revision:0})).status,200);
  const active=async()=> (await (await directory({env:s.env,request:new Request(origin+'/?series=6v6')})).json()).seasons[0];
  assert.equal((await active()).registration,false);
  const register=body=>teamRegistrationApi(new Request(origin,{method:'POST',headers:{origin,cookie:'__Host-ufl_session=admin'},body:JSON.stringify({accountId:'admin',...body})}),s.env);
  assert.equal((await register({action:'league',open:true,leagueId:'board:'+board})).status,200);
  assert.equal((await active()).registration,true);
  const legacy=body=>previewRegistrationApi(post(body),scoped);
  const oldLink=await (await previewRegistrationApi(new Request(origin+'/?token='+token),scoped)).json();
  assert.equal(oldLink.applyUrl,(await active()).applyUrl);
  assert.equal((await legacy({action:'team',token})).status,409);
  const {onRequest:oldRegistration}=await import('../functions/api/league/registration-link.js');
  const resolveLink=async(token,action,user)=>oldRegistration({request:new Request(origin,{method:'POST',headers:{origin,cookie:'__Host-ufl_session='+user},body:JSON.stringify({token,action,accountId:user})}),env:s.env});
  assert.equal((await (await resolveLink(token,'check','manager')).json()).applyUrl,oldLink.applyUrl);
  assert.equal((await (await resolveLink(playerToken,'join','other')).json()).requested,true);
  assert.equal((await resolveLink(playerToken,'join','other')).status,409);
  for(const user of ['player'])s.sql.prepare("INSERT INTO preview_player_requests(team_id,board_id,user_id,display_name,ea_name,status) VALUES(?,?,?,?,?,'pending')").run(key,board,user,user,user);
  const teamId='season:'+leagueId+':'+key;await s.grant('manager',teamId);
  const {onRequest:direct}=await import('../functions/api/team-requests.js');
  assert((await s.call(direct,'third')).teams.some(t=>t.id===teamId));
  assert.equal((await s.call(direct,'third',{action:'request',teamId})).status,200);
  const [{id:requestId}]=(await s.call(direct,'manager',null,'?team='+encodeURIComponent(teamId))).requests;
  assert.equal((await s.call(direct,'manager',{action:'approve',teamId,id:requestId})).status,200);
  assert((await s.call(assignments,'admin',null,'?league='+leagueId)).members.some(m=>m.name==='third'&&m.role==='player'));
  assert.equal((await s.call(invites,'third',{action:'release',teamId,userId:'third'})).status,200);
  const link=await s.create('manager',teamId);
  assert.equal((await s.join('player',link)).status,200);
  const approve=user=>legacy({action:'approvePlayer',boardId:board,teamId:key,userId:user});
  assert.equal((await approve('player')).status,200);assert.equal((await approve('other')).status,200);assert.equal((await approve('other')).status,200);
  const official=await s.call(assignments,'admin',null,'?league='+leagueId);
  assert.deepEqual(official.members.filter(m=>m.role==='player').map(m=>m.name).sort(),['other','player']);
  const inbox=await (await previewRegistrationApi(new Request(origin+'/?board='+board),scoped)).json();
  assert.deepEqual(inbox.roster.map(p=>p.user_id).sort(),['manager','other','player']);
  const hub=await s.call(liveTeamHub,'other',null,'?team='+teamId);
  assert.equal(hub.team.canEdit,false);assert.deepEqual(hub.roster.map(p=>p.name).sort(),['manager','other','player']);
  assert.equal((await s.call(invites,'other',{action:'release',teamId,userId:'other'})).status,200);
  assert.equal((await approve('other')).status,200);
  assert.equal((await s.call(liveTeamHub,'other',null,'?team='+teamId)).status,403);
  assert.equal((await save({action:'league',id:leagueId,revision:1,seasonId:'season-3',draft:{...draft,registrationOpen:false}})).status,200);
  assert.equal((await active()).registration,false);
 }finally{s.sql.close();}
});

test('direct team requests require approval by an assigned manager and grant the canonical player roster',async()=>{
 const {onRequest:requests}=await import('../functions/api/team-requests.js');
 const s=await setup(),teamId='international:ARG',params='?team='+teamId;
 await s.grant('manager',teamId);
 const change=(who,action,id)=>s.call(requests,who,{action,teamId,id});
 assert.equal((await s.call(requests,null)).status,401);
 assert((await s.call(requests,'player')).teams.some(t=>t.id===teamId));
 assert.equal((await change('player','request')).status,200);
 assert.equal((await change('player','request')).status,200);
 assert.equal((await s.call(liveTeamHub,'player',null,params)).status,403);
 assert.equal((await s.call(requests,'other',null,params)).status,403);
 const inbox=() => s.call(requests,'manager',null,params);
 const [first]=(await inbox()).requests;
 assert.equal((await inbox()).requests.length,1);
 assert.equal((await change('other','approve',first.id)).status,403);
 assert.equal((await change('other','withdraw',first.id)).status,409);
 assert.equal((await change('player','withdraw',first.id)).status,200);
 assert.equal((await change('manager','approve',first.id)).status,409);
 await change('player','request');
 const [next]=(await inbox()).requests;assert.notEqual(next.id,first.id);
 assert.equal((await change('manager','decline',next.id)).status,200);
 assert.equal((await s.call(requests,'player')).teams.find(t=>t.id===teamId).request.status,'declined');
 await change('player','request');const [last]=(await inbox()).requests;
 assert.equal((await change('manager','approve',last.id)).status,200);
 assert.equal((await change('manager','approve',last.id)).status,409);
 const hub=await s.call(liveTeamHub,'player',null,params);assert.equal(hub.status,200);assert.equal(hub.team.canEdit,false);
 assert.equal(s.sql.prepare('SELECT count(*) AS n FROM team_access_player_entries WHERE team_id=? AND user_id=?').get(teamId,'player').n,1);
 assert.equal((await inbox()).requests.length,0);
 await change('other','request');assert.equal((await s.join('other',await s.create('manager',teamId))).status,200);
 assert.equal((await inbox()).requests.length,0);
 s.sql.close();
});
