// Check newly tracked domestic leagues once on setup, then again before opening night.
export async function checkOpeningFeeds(db,draft,health,now,pull,{preseason=false}={}){
 const s=draft.settings;
 if((!s.collectionEnabled&&!preseason)||s.trialSchedule||s.vaSchedule||s.internationalSchedule)return null;
 const kickoff=Math.min(...draft.fixtures.filter(f=>!f.datePending).map(f=>f.startsAt));
 const manual=Date.parse(health.openingRequestedAt||'')||0;
 if(!preseason&&(!Number.isFinite(kickoff)||now>=kickoff&&!manual))return health.openingCheck||null;
 const milestone=now<kickoff&&now>=kickoff-2*3600000?kickoff-2*3600000:now<kickoff&&now>=kickoff-86400000?kickoff-86400000:0;
 const prior=health.openingCheck,cycle=Math.max(milestone,manual,prior?.cycle||0);
 const clubs=[...new Set(s.teams.map(t=>String(t.eaClubId||'')).filter(id=>/^\d{1,20}$/.test(id)))];
 const results=Object.fromEntries(clubs.filter(id=>prior?.cycle===cycle&&prior.clubs?.[id]).map(id=>[id,prior.clubs[id]]));
 const batch=clubs.filter(id=>!results[id]?.checkedAt).slice(0,4);
 for(const id of batch){
  if(!results[id]){
   await db.prepare('INSERT INTO preview_ea_feed_requests(club_id,requested_until) VALUES(?,?) ON CONFLICT(club_id) DO UPDATE SET requested_until=MAX(requested_until,excluded.requested_until)').bind(id,new Date(now+15*60000).toISOString()).run();
   results[id]={requestedAt:now};
  }else if(now-results[id].requestedAt>=300000){
   // Give the hosted transport a second tick if the first direct attempt failed.
   const feed=await pull(id,'friendly','friendlyMatch');
   if(!feed.available&&!results[id].retried&&now-results[id].requestedAt<12*60000){
    results[id]={...results[id],retried:true};continue;
   }
   results[id]={checkedAt:new Date(now).toISOString(),available:feed.available===true,count:feed.matches.length,source:feed.source||null,fetchedAt:feed.fetchedAt||new Date(now).toISOString()};
  }
 }
 return {cycle,kickoff:Number.isFinite(kickoff)?kickoff:null,clubs:results};
}
