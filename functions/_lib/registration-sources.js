import {optionalRows} from './team-access.js';
import {registrationAllowed} from '../../league-suite-runtime/league-engine.js';

export const applicationId=(id,settings)=>settings.inviteBoardId?'board:'+settings.inviteBoardId:id;
export const applicationUrl=id=>'/my-teams?apply='+encodeURIComponent(id)+'#team-applications';
export const sourceOpen=(league,source)=>!!league?.is_open&&!!source?.available&&registrationAllowed({settings:source.settings,registrationOpen:true});

export async function registrationSources(env){
 const db=env.LEAGUE_SUITE_DB;
 if(!db)return [];
 const [plans,tracked,boards]=await Promise.all([
  optionalRows(db,'SELECT id,season_id,payload FROM suite_planning_leagues'),
  optionalRows(db,"SELECT id,json_extract(draft_json,'$.settings') AS settings, json_extract(draft_json,'$.archivedAt') AS archived_at FROM preview_league_results"),
  optionalRows(db,'SELECT id,settings,is_open,expires FROM preview_registration_boards')
 ]);
 const sources=new Map();
 for(const b of boards)sources.set('board:'+b.id,{id:'board:'+b.id,settings:JSON.parse(b.settings),available:!!b.is_open&&b.expires>Date.now()});
 for(const r of tracked)if(!r.archived_at)sources.set(r.id,{id:r.id,settings:JSON.parse(r.settings),available:true});
 for(const p of plans){
  const draft=JSON.parse(p.payload),live=tracked.find(r=>r.id===p.id);
  const settings=live?{...draft.settings,...JSON.parse(live.settings)}:draft.settings;
  const id=applicationId(p.id,settings);
  if(id!==p.id)sources.delete(p.id);
  sources.set(id,{id,settings,seasonId:p.season_id,rosterByLeague:true,available:!live&&draft.registrationOpen&&(!settings.inviteBoardId||!!sources.get(id)?.available)});
 }
 return [...sources.values()].filter(s=>s.settings.competitionKind!=='international'&&!s.settings.internationalSchedule);
}
