import {getSession,json,sameOrigin,sha256} from '../../_lib/auth.js';
import {consumeRateLimit} from '../../_lib/rate-limit.js';
import {boardSeason,boardTeams} from '../../_lib/season-registration-board.js';
import {applicationUrl} from '../../_lib/registration-sources.js';
import {rosterMoveError} from '../../_lib/season-roster-policy.js';
import {roleFor} from '../../_lib/team-access.js';

// Already-issued board links retain their original approval requirement.
export async function onRequest({request,env}){
 if(request.method!=='POST')return json({error:'Method not allowed.'},405);
 if(!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 const raw=await request.text();if(raw.length>1024)return json({error:'Invalid request.'},400);
 let input;try{input=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
 if(typeof input?.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.token))return json({error:'Invalid registration link.'},400);
 const db=env.LEAGUE_SUITE_DB;
 const limit=await consumeRateLimit(env,{scope:'registration-board-link',subject:request.headers.get('CF-Connecting-IP')||'preview',limit:60});
 if(!limit.success)return json({error:'Please wait before checking another link.'},429);
 const hash=await sha256(input.token);
 const row=await db.prepare(`SELECT b.id,b.expires,t.id AS team FROM preview_registration_boards b LEFT JOIN preview_team_requests t ON t.board_id=b.id AND t.player_hash=? AND t.status='approved' WHERE b.token_hash=? OR t.id IS NOT NULL LIMIT 1`).bind(hash,hash).first();
 if(!row||row.expires<=Date.now())return json({error:'This invitation was replaced or expired.'},404);
 const scoped={DB:db,PUBLIC_DB:env.DB},season=await boardSeason(scoped,row.id);
 if(!season)return json({preview:true});
 if(!row.team)return json({applyUrl:applicationUrl('board:'+row.id)});
 const team=(await boardTeams(scoped,season)).find(t=>t.remoteTeamId===row.team||(t.kind==='member'&&t.key===row.team));
 if(!team)return json({error:'Ask league staff to add this team to the shared season first.'},409);
 const actor=await getSession(request,env),user=actor?.discord_id;
 const alreadyJoined=!!user&&!!await roleFor(env.DB,user,team);
 const previous=user&&await db.prepare('SELECT team_id,status FROM preview_player_requests WHERE board_id=? AND user_id=?').bind(row.id,user).first();
 const joinMessage=previous?'Your previous request is on file. Ask league staff to review your registration.':rosterMoveError(team,'signing');
 if(input.action==='check')return json({team:{id:team.id,name:team.name,division:team.division,season:team.season},expiresAt:row.expires,authenticated:!!user,accountId:user||null,alreadyJoined,joinMessage});
 if(input.action!=='join'||!user||input.accountId!==user)return json({error:'Sign in and confirm your account before requesting to join.'},403);
 if(alreadyJoined||joinMessage)return json({error:joinMessage||'You already belong to this team.'},409);
 const inserted=await db.prepare(`INSERT OR IGNORE INTO preview_player_requests(team_id,board_id,user_id,display_name,ea_name)
  SELECT t.id,t.board_id,?,?,'' FROM preview_team_requests t JOIN preview_registration_boards b ON b.id=t.board_id WHERE t.id=? AND t.player_hash=? AND t.status='approved' AND b.expires>?`).bind(user,actor.display_name||actor.username,row.team,hash,Date.now()).run();
 return inserted.meta.changes?json({requested:true}):json({error:'Your request or invitation changed. Refresh to check it.'},409);
}
