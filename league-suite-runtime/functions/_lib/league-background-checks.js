import {checkOpeningFeeds} from './opening-check.js';
import {json} from './auth.js';

const schema=`CREATE TABLE IF NOT EXISTS suite_league_background_checks(
 league_id TEXT PRIMARY KEY REFERENCES suite_planning_leagues(id) ON DELETE CASCADE,
 enabled INTEGER NOT NULL DEFAULT 1, revision INTEGER NOT NULL DEFAULT 1,
 requested_at TEXT, checked_at TEXT, health TEXT
)`;
const untracked='NOT EXISTS(SELECT 1 FROM preview_league_results r WHERE r.id=p.id)';
const native=s=>['6v6','10v10'].includes(s.format)&&!s.trialSchedule&&!s.vaSchedule&&!s.internationalSchedule;

async function rows(db,sql,args=[]){
 try{return (await db.prepare(sql).bind(...args).all()).results;}
 catch(error){
  if(/no such table:.*suite_(league_background_checks|planning_leagues)/.test(String(error)))return [];
  throw error;
 }
}

export async function listBackgroundChecks(db){
 const checks=await rows(db,'SELECT league_id,enabled,checked_at,requested_at,health FROM suite_league_background_checks');
 return checks.map(check=>({...check,health:check.health?JSON.parse(check.health):null}));
}

export async function saveBackgroundCheck(db,id,{operation,enabled},now=Date.now()){
 const plan=await db.prepare('SELECT payload FROM suite_planning_leagues p WHERE p.id=? AND '+untracked).bind(id).first();
 if(!plan||!native(JSON.parse(plan.payload).settings))return json({error:'Choose a saved 6v6 or 10v10 league in setup.'},409);
 const stamp=new Date(now).toISOString();
 await db.prepare(schema).run();
 if(operation==='background-check-now'){
  const since=new Date(now-15*60000).toISOString();
  const update=await db.prepare(`UPDATE suite_league_background_checks SET requested_at=?,revision=revision+1
   WHERE league_id=? AND enabled=1 AND COALESCE(requested_at,'')<=?
    AND EXISTS(SELECT 1 FROM suite_planning_leagues p WHERE p.id=? AND ${untracked})`).bind(stamp,id,since,id).run();
  return update.meta.changes?json({queued:true}):json({error:'Enable background checks first or wait for the check already queued.'},409);
 }
 if(typeof enabled!=='boolean')return json({error:'Choose whether to enable background checks.'},400);
 const update=await db.prepare(`INSERT INTO suite_league_background_checks(league_id,enabled,requested_at)
  SELECT p.id,?,? FROM suite_planning_leagues p WHERE p.id=? AND ${untracked}
  ON CONFLICT(league_id) DO UPDATE SET enabled=excluded.enabled,
   requested_at=CASE WHEN excluded.enabled=1 AND suite_league_background_checks.enabled=0 THEN excluded.requested_at ELSE suite_league_background_checks.requested_at END,
   revision=suite_league_background_checks.revision+1`).bind(enabled?1:0,enabled?stamp:null,id).run();
 return update.meta.changes?json({saved:true,enabled}):json({error:'The league changed. Reload and try again.'},409);
}

export async function runBackgroundChecks(env,now,pullFeed){
 const db=env.DB,format=env.LEAGUE_FORMAT;
 const checks=await rows(db,`SELECT w.*,p.payload FROM suite_league_background_checks w
  JOIN suite_planning_leagues p ON p.id=w.league_id
  WHERE w.enabled=1 AND ${untracked} AND (? IS NULL OR json_extract(p.payload,'$.settings.format')=?)`,[format||null,format||null]);
 const checkedAt=new Date(now).toISOString();
 for(const row of checks){
  let health={};
  try{
   const settings=JSON.parse(row.payload).settings;
   if(!native(settings))continue;
   const prior=row.health?JSON.parse(row.health):{};
   const openingCheck=await checkOpeningFeeds(db,{settings,fixtures:[]},{...prior,openingRequestedAt:row.requested_at},now,pullFeed,{preseason:true});
   health={openingCheck};
  }catch(error){
   health={error:String(error.message)};
   console.error(JSON.stringify({event:'league_background_check_failed',leagueId:row.league_id,error:health.error}));
  }
  await db.prepare(`UPDATE suite_league_background_checks SET checked_at=?,health=?
   WHERE league_id=? AND enabled=1 AND revision=?
    AND EXISTS(SELECT 1 FROM suite_planning_leagues p WHERE p.id=? AND ${untracked})`).bind(checkedAt,JSON.stringify(health),row.league_id,row.revision,row.league_id).run();
 }
}
