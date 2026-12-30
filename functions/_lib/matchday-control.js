import {buildLeagueSchedule,fixtureCandidates} from '../../league-suite-runtime/league-engine.js';
import {collectionWindow} from '../../league-suite-runtime/league-collection-window.js';
import {APPROVED_COMPETITIONS,loadApprovedSeason} from './approved-results.js';

const iso=value=>{if(!value)return null;const text=String(value).replace(' ','T'),n=typeof value==='number'?value:Date.parse(text+(!/(?:Z|[+-]\d\d:\d\d)$/.test(text)?'Z':''));return Number.isFinite(n)?new Date(n).toISOString():null;};
const keyName=name=>String(name||'').normalize('NFKD').toLowerCase().replace(/^ufl\s+/,'').replace(/ta6asco/g,'tabasco').replace(/[^a-z0-9]/g,'');
export function publishedFixtures(season){return season.weeks.flatMap(w=>w.matches.map(m=>({id:m[0]>=1000000000?String(m[0]-1000000000):String(m[0]),home:{id:m[1],name:season.teams[m[1]][0]},away:{id:m[2],name:season.teams[m[2]][0]},homeScore:m[3],awayScore:m[4],startsAt:Number(m[5]||w.scheduledAt)*1000,round:m[6]||null})));}
function publicationFor(f,all){
 if(!all)return {available:false,matched:false};
 const id=String(f.vaMatchId||(/^va-intl-(\d+)$/.exec(f.id)?.[1])||'');
 const found=id?all.filter(p=>p.id===id):all.filter(p=>p.startsAt===f.startsAt&&keyName(p.home.name)===keyName(f.home.name)&&keyName(p.away.name)===keyName(f.away.name));
 if(found.length!==1)return {available:true,matched:false};
 const aliases=t=>[t.name,t.eaClubReplacement?.name].filter(Boolean).map(keyName),p=found[0],same=aliases(f.home).includes(keyName(p.home.name))&&aliases(f.away).includes(keyName(p.away.name)),reversed=aliases(f.away).includes(keyName(p.home.name))&&aliases(f.home).includes(keyName(p.away.name));
 if(!same&&!reversed)return {available:true,matched:false,identityMismatch:true};
 const played=Number.isInteger(p.homeScore)&&Number.isInteger(p.awayScore);
 return {available:true,matched:true,played,id:p.id,...(played?{homeScore:reversed?p.awayScore:p.homeScore,awayScore:reversed?p.homeScore:p.awayScore}:{})};
}
const awaitingReasons={
 paused:'Automatic collection is paused.',
 'feed-failed':'The last upstream collection failed. Saved results remain intact.',
 'collector-late':'The collector heartbeat is overdue.',
 'archive-unavailable':'Archive status could not be checked. This is not proof that the match was missed.',
 'missing-result':'No matching archived EA evidence is saved for this fixture.',
 'waiting-for-ea':'Waiting for EA to return the result. The automatic match window is still open.'
};
export function projectMatchdayControl(row,{now=Date.now(),published=null,evidence=[],evidenceAvailable=true}={}){
 const saved=row.draft||JSON.parse(row.draft_json),draft=buildLeagueSchedule(saved.settings),health=typeof row.health==='string'?JSON.parse(row.health):row.health||{},configEntry=Object.entries(APPROVED_COMPETITIONS).find(([,c])=>c.leagueId===row.id),competition=configEntry?.[0]||null,config=configEntry?.[1];
 const accepted=new Map((saved.acceptedResults||[]).map(r=>[r.fixtureId,r])),pending=new Map((saved.pendingResults||[]).map(p=>[p.fixtureId,p])),fixtureIds=new Set(draft.fixtures.map(f=>f.id));
 if(accepted.size!==(saved.acceptedResults||[]).length||[...accepted].some(([id,r])=>!fixtureIds.has(id)||![r.homeScore,r.awayScore].every(n=>Number.isInteger(n)&&n>=0)))throw Error('Invalid accepted fixture records.');
 const lastCheck=iso(row.checked_at),late=!!row.enabled&&(!lastCheck||now-Date.parse(lastCheck)>12*60000),publishedRows=published?publishedFixtures(published):null,windows=new Map();
 for(const f of draft.fixtures)if(!f.datePending&&!windows.has(f.date))windows.set(f.date,collectionWindow(draft,f));
 const failed=health.upstreamStatus==='failed'||!!health.error;
 const fixtures=draft.fixtures.filter(f=>!f.datePending).map(f=>{
  const result=accepted.get(f.id),review=pending.get(f.id),pub=publicationFor(f,publishedRows),window=windows.get(f.date),overdue=now>window.to;
  const candidates=evidenceAvailable?fixtureCandidates(f,evidence,{timeZone:draft.settings.timeZone}).candidates:[];
  const collected=!!candidates.length,conflict=!!result&&pub.played&&(pub.homeScore!==result.homeScore||pub.awayScore!==result.awayScore);
  let stage,reason;
  if(pub.identityMismatch){stage='mapping';reason='The published fixture has different teams. Review the fixture mapping.';}
  else if(conflict){stage='difference';reason='The accepted comparison score differs from the published score. Staff must review; neither score was overwritten.';}
  else if(result&&pub.played){stage='published';reason='Accepted and published scores agree.';}
  else if(review){stage='review';reason=review.staffReviewRequired?'Staff confirmation is required for this result. Automatic collection cannot decide this score.':(review.candidates||[]).length>1?'More than one EA match needs staff review.':'EA score evidence needs staff review before it can count.';}
  else if(result){stage='accepted';reason=!published?'Accepted in the comparison league. The public snapshot could not be verified.':!pub.matched?'Accepted in the comparison league. Match it to a published fixture before comparing.':'Accepted in the comparison league; not yet present in the public results.';}
  else if(pub.played){stage='published';reason='Published on the website. No accepted EA comparison result is saved yet.';}
  else if(collected){stage='collected';reason='EA evidence is archived; acceptance has not completed.';}
  else if(f.startsAt>now){stage='scheduled';reason='Kickoff has not passed.';}
  else stage='awaiting';
  let issue;
  if((stage==='review'&&(review?.candidates||[]).length>1)||(stage==='review'||stage==='collected')&&candidates.length>1)issue='multiple-records';
  if(stage==='awaiting'){
   const missingClubs=[f.home,f.away].filter(team=>!team.eaClubId).map(team=>team.name);
   if(missingClubs.length){issue='missing-club-id';reason='Link the EA club for '+missingClubs.join(' and ')+' before searching for this fixture.';}
   else {
    issue=!row.enabled?'paused':failed?'feed-failed':!evidenceAvailable?'archive-unavailable':late?'collector-late':overdue?'missing-result':'waiting-for-ea';
    reason=awaitingReasons[issue];
   }
  }
  const attention=['review','difference','mapping','collected','accepted'].includes(stage)||stage==='awaiting'&&(overdue||['missing-club-id','feed-failed','collector-late','archive-unavailable'].includes(issue));
  return {id:f.id,date:f.date,round:f.round,startsAt:f.startsAt,home:{id:f.home.id,name:f.home.name},away:{id:f.away.id,name:f.away.name},stage,reason,attention,...(issue?{issue}:{}),
   steps:{scheduled:true,collected:evidenceAvailable?collected:null,review:!!review,accepted:!!result,published:!!pub.played},
   ...(result?{acceptedScore:[result.homeScore,result.awayScore],statsStatus:result.provenance?.kind==='va-score-only'?'unavailable':result.correction?.statsReview?'review':result.appearances?.length?'available':'unavailable'}:{}),
   ...(pub.played?{publishedScore:[pub.homeScore,pub.awayScore]}:{}),
   links:{review:'/league-suite?league='+encodeURIComponent(row.id)+'&section=matches&fixture='+encodeURIComponent(f.id)+'&date='+f.date,accepted:'/league-suite/view?league='+encodeURIComponent(row.id)+'#matches',published:config?.url||null,...(issue==='missing-club-id'?{teamSetup:'/league-suite?league='+encodeURIComponent(row.id)+'&section=teams#team-readiness'}:{})}};
 });
 const dates=[...new Set(fixtures.map(f=>f.date))].sort(),today=new Intl.DateTimeFormat('en-CA',{timeZone:draft.settings.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now),nights=dates.map(date=>{const games=fixtures.filter(f=>f.date===date);return {date,total:games.length,attention:games.filter(f=>f.attention).length,published:games.filter(f=>f.steps.published).length,accepted:games.filter(f=>f.steps.accepted).length};});
 const defaultDate=nights.filter(n=>n.date<=today&&n.attention).at(-1)?.date||nights.find(n=>n.date>=today)?.date||dates.at(-1)||'';
 return {id:row.id,competition,name:config?.name||draft.settings.league,format:draft.settings.format,timeZone:draft.settings.timeZone,revision:row.revision,defaultDate,nights,fixtures,
  summary:{fixtures:fixtures.length,collected:fixtures.filter(f=>f.steps.collected).length,review:fixtures.filter(f=>f.steps.review).length,accepted:accepted.size,published:fixtures.filter(f=>f.steps.published).length,attention:fixtures.filter(f=>f.attention).length},
  collector:{enabled:!!row.enabled,status:!row.enabled?'paused':failed?'failed':late?'late':health.mode==='live'||health.mode==='catchup'?'collecting':'idle',lastCheck,lastFeedCheck:iso(health.lastEAcheck),lastFeedSuccess:iso(health.lastEAsuccess||row.succeeded_at),intervalMinutes:5,evidenceAvailable},
  publication:{available:!!published,source:published?.publication?.source||null,syncedAt:published?.syncedAt||null,url:config?.url||null,feed:competition?'/api/league/approved?competition='+competition:null}};
}
export async function matchdayControlApi(request,env,{now=Date.now(),loadPublished=loadApprovedSeason}={}){
 if(request.method!=='GET')return Response.json({error:'Read-only control center.'},{status:405,headers:{allow:'GET','cache-control':'private, no-store'}});
 try{
  const rows=await env.DB.prepare("SELECT id,draft_json,revision,enabled,checked_at,succeeded_at,health FROM preview_league_results WHERE json_extract(draft_json,'$.archivedAt') IS NULL ORDER BY id").all();
  let archive=[],evidenceAvailable=true;try{archive=(await env.DB.prepare("SELECT league_id,match_id,json_extract(game_json,'$.timestamp') AS stamp,(SELECT json_group_array(key) FROM json_each(game_json,'$.clubs')) AS club_ids FROM preview_ea_match_archive WHERE league_id IN (SELECT id FROM preview_league_results WHERE json_extract(draft_json,'$.archivedAt') IS NULL)").all()).results;}catch{evidenceAvailable=false;}
  const activeIds=new Set(rows.results.map(row=>row.id));
  const publications=new Map(await Promise.all(Object.keys(APPROVED_COMPETITIONS).filter(key=>activeIds.has(APPROVED_COMPETITIONS[key].leagueId)).map(async key=>{try{return [key,await loadPublished(env,key)];}catch{return [key,null];}})));
  const leagues=rows.results.map(row=>{const key=Object.keys(APPROVED_COMPETITIONS).find(k=>APPROVED_COMPETITIONS[k].leagueId===row.id),evidence=archive.filter(r=>r.league_id===row.id).map(r=>({matchId:r.match_id,timestamp:r.stamp,clubs:Object.fromEntries(JSON.parse(r.club_ids||'[]').map(id=>[id,{}]))}));return projectMatchdayControl(row,{now,published:publications.get(key),evidence,evidenceAvailable});});
  return Response.json({schemaVersion:1,generatedAt:new Date(now).toISOString(),leagues},{headers:{'cache-control':'private, no-store'}});
 }catch{return Response.json({error:'Matchday status is temporarily unavailable. Your saved results are unchanged.'},{status:503,headers:{'cache-control':'private, no-store'}});}
}
