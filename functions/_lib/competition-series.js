import {json} from './auth.js';

export const seriesSchema='CREATE TABLE IF NOT EXISTS suite_competition_series (series TEXT PRIMARY KEY, defaults_json TEXT, active_league TEXT, revision INTEGER NOT NULL DEFAULT 0)';
export async function seriesRows(db){
 try{return (await db.prepare('SELECT series,defaults_json,active_league,revision FROM suite_competition_series').all()).results.map(({defaults_json,...row})=>({...row,defaults:defaults_json?JSON.parse(defaults_json):null}));}
 catch(error){if(String(error).includes('no such table: suite_competition_series'))return [];throw error;}
}
export async function saveSeries(db,input){
 const {id,revision,action}=input;
 const plan=await db.prepare('SELECT payload FROM suite_planning_leagues WHERE id=?').bind(id).first();
 const tracked=await db.prepare('SELECT draft_json FROM preview_league_results WHERE id=?').bind(id).first();
 const data=tracked?.draft_json||plan?.payload;
 if(!data)return json({error:'Save the league for all admins first.'},404);
 const saved=JSON.parse(data);
 if(action==='series-activate'&&saved.archivedAt)return json({error:'Archived leagues are available in Season archives.'},409);
 const s=saved.settings;
 const series=s.competitionKind==='international'||s.internationalSchedule?'international':s.format;
 if(!['6v6','10v10','international'].includes(series))return json({error:'Choose a domestic league or Internationals.'},400);
 const options=Object.fromEntries(['format','size','maxTeamSize','keepersEnabled','weekday','secondWeekday','matchnightCount','time','timeZone','spacingMinutes','repeatWeeks','divisionMode','promotionPlaces'].filter(k=>s[k]!=null).map(k=>[k,s[k]]));
 const {endDate,...rules}=s.competitionRules||{};
 if(rules.pointsSystem==='existing')delete rules.pointsSystem;
 options.competitionRules=rules;
 await db.prepare(seriesSchema).run();
 const column=action==='series-defaults'?'defaults_json':'active_league';
 const value=action==='series-defaults'?JSON.stringify(options):action==='series-clear'?null:id;
 const row=await db.prepare('INSERT INTO suite_competition_series(series,'+column+',revision) SELECT ?,?,1 WHERE (?=0 OR EXISTS(SELECT 1 FROM suite_competition_series WHERE series=? AND revision=?)) AND (EXISTS(SELECT 1 FROM suite_planning_leagues WHERE id=?) OR EXISTS(SELECT 1 FROM preview_league_results WHERE id=?)) ON CONFLICT(series) DO UPDATE SET '+column+'=excluded.'+column+',revision=revision+1 WHERE revision=?'+(action==='series-clear'?' AND active_league=?':'')).bind(series,value,revision,series,revision,id,id,revision,...(action==='series-clear'?[id]:[])).run();
 if(!row.meta.changes)return json({error:'Series settings changed. Reload League Suite and try again.'},409);
 return json({series,revision:revision+1,defaults:options,activeLeague:value});
}
