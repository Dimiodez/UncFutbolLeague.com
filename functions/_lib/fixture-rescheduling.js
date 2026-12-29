import {json} from './auth.js';
import {buildLeagueSchedule,zonedTimestamp} from '../../league-suite-runtime/league-engine.js';

const dayMs=86400000;
const stale=()=>json({error:'The schedule changed. Reopen the editor and preview again.'},409);

function makeChange(draft,protectedIds,acceptedIds,input,now){
 const {settings,fixtures}=draft,bulk=input.scope==='league';
 if(!bulk&&input.scope!=='fixture')throw Error('Choose one fixture or the remaining league schedule.');
 if(bulk&&(!Number.isInteger(input.days)||!input.days||Math.abs(input.days)>365))throw Error('Enter a shift of 1–365 days earlier or later.');
 const targets=bulk?fixtures.filter(f=>!protectedIds.has(f.id)&&f.startsAt>now):fixtures.filter(f=>f.id===input.fixtureId&&!protectedIds.has(f.id));
 if(!targets.length)throw Error('There are no eligible fixtures for this change.');
 const moves={...settings.fixtureSchedule?.moves},lockedAt={...settings.fixtureSchedule?.lockedAt};
 const time=new Intl.DateTimeFormat('en-GB',{timeZone:settings.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const changes=targets.map(f=>{
  const date=bulk?new Date(Date.parse(f.date+'T12:00:00Z')+input.days*dayMs).toISOString().slice(0,10):String(input.date||'');
  const at=zonedTimestamp(date,bulk?time.format(f.startsAt):String(input.time||''),settings.timeZone);
  if(at<=now)throw Error('Each new kickoff must be in the future.');
  if(at===f.startsAt)throw Error('Choose a different kickoff.');
  moves[f.id]={home:f.home.id,away:f.away.id,at};
  return {id:f.id,home:f.home.name,away:f.away.name,week:f.week,before:f.startsAt,after:at};
 });
 const changed=new Map(changes.map(c=>[c.id,c.after]));
 const teamTimes=new Map(),weeks=new Map();
 for(const f of fixtures){
  const at=changed.get(f.id)??f.startsAt;
  for(const team of [f.home,f.away]){
   if(!teamTimes.has(team.id))teamTimes.set(team.id,[]);
   teamTimes.get(team.id).push({at,id:f.id,name:team.name});
  }
  const w=weeks.get(f.week)||{week:f.week,oldFirst:Infinity,first:Infinity};
  if(acceptedIds.has(f.id))w.hasResult=true;
  w.first=Math.min(w.first,at);w.oldFirst=Math.min(w.oldFirst,f.startsAt);weeks.set(f.week,w);
 }
 for(const times of teamTimes.values()){
  times.sort((a,b)=>a.at-b.at);
  for(let i=1;i<times.length;i++){
   const a=times[i-1],b=times[i];
   if((changed.has(a.id)||changed.has(b.id))&&b.at-a.at<settings.spacingMinutes*60000)throw Error(b.name+' has another game within the league’s kickoff spacing. Choose a free slot.');
  }
 }
 const affected=new Set(changes.map(c=>c.week));
 const deadlines=[...weeks.values()].filter(w=>affected.has(w.week)).map(w=>{
  const old=lockedAt[w.week]||Math.floor(w.oldFirst/1000);
  if(old*1000<=now)lockedAt[w.week]=old;
  return {week:w.week,before:old,after:lockedAt[w.week]||Math.floor(w.first/1000),closed:!!lockedAt[w.week]||!!w.hasResult};
 });
 return {schedule:{moves,lockedAt},changes,deadlines};
}

export async function fixtureScheduleAction(db,input,actor,now=Date.now()){
 const row=await db.prepare(`SELECT p.season_id,p.revision AS plan_revision,p.payload,r.id AS tracked_id,r.revision AS tracked_revision,r.draft_json
  FROM suite_planning_leagues p LEFT JOIN preview_league_results r ON r.id=p.id WHERE p.id=?`).bind(input.id).first();
 if(!row||row.season_id!=='season-3')return json({error:'Choose a shared Season 3 league.'},404);
 const tracked=!!row.tracked_id,source=tracked?'collector':'plan',revision=tracked?row.tracked_revision:row.plan_revision;
 const saved=JSON.parse(tracked?row.draft_json:row.payload),s=saved.settings;
 if(!['6v6','10v10'].includes(s.format)||s.vaSchedule||s.trialSchedule||s.internationalSchedule||(!tracked&&!saved.scheduleGenerated))return json({error:'Generate a domestic league schedule first.'},409);
 const league=buildLeagueSchedule(s),protectedIds=new Set([...(saved.acceptedResults||[]),...(saved.pendingResults||[])].map(r=>r.fixtureId));
 if(input.action==='schedule-read')return json({source,revision,zone:league.settings.timeZone,fixtures:league.fixtures.filter(f=>!protectedIds.has(f.id)).map(f=>({id:f.id,home:f.home.name,away:f.away.name,round:f.round,date:f.date,at:f.startsAt})).sort((a,b)=>a.at-b.at)});
 if(input.source!==source||input.revision!==revision)return stale();
 let change;
 try{change=makeChange(league,protectedIds,new Set((saved.acceptedResults||[]).map(r=>r.fixtureId)),input,now);}catch(e){return json({error:e.message},400);}
 const {schedule,changes,deadlines}=change;
 // Crossing a kickoff between preview and publish can change the bulk scope or freeze a ballot.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([input.id,source,revision,changes,deadlines])));
 const confirmation=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
 if(input.action==='schedule-preview')return json({changes,deadlines,confirmation,revision});
 if(input.action!=='schedule-publish'||input.confirmation!==confirmation)return stale();
 const patch=JSON.stringify(schedule);
 const write=tracked?db.prepare("UPDATE preview_league_results SET draft_json=json_set(draft_json,'$.settings.fixtureSchedule',json(?)),revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?").bind(patch,input.id,revision):
  db.prepare("UPDATE suite_planning_leagues SET payload=json_set(payload,'$.settings.fixtureSchedule',json(?)),updated_by=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM preview_league_results WHERE id=?)").bind(patch,actor.discord_id,input.id,revision,input.id);
 const result=await write.run();
 return result.meta.changes?json({published:true,count:changes.length,revision:revision+1}):stale();
}
