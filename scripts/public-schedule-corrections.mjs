// Owner-confirmed calendar changes. Key by provider rounds, never by a computed date.
// Applying these after every VA refresh prevents stale provider dates undoing a break.
const calendars = {
  's2-10v10': {competitionId:3,seasonId:5,days:[
    [6,81,82,316,323,'2026-12-02T03:00:00Z'],
    [7,83,84,324,331,'2026-12-09T03:00:00Z'],
  ]},
  's2-6v6': {competitionId:1,seasonId:2,days:[
    [6,35,36,152,161,'2026-12-04T02:00:00Z'],
    [7,37,38,162,171,'2026-12-11T02:00:00Z'],
    [8,39,40,172,181,'2026-12-16T03:00:00Z','Owner confirmed the rescheduled penultimate matchnight.'],
    [9,41,42,182,191,'2026-12-18T03:00:00Z','Owner confirmed the final matchnight.'],
  ]},
};
const label = stamp => stamp === null ? 'Holiday break · date to be confirmed' : new Intl.DateTimeFormat('en-US',{
  timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',
}).format(stamp*1000);

export function applyPublicScheduleCorrections(season) {
  const calendar=calendars[season.key]; if(!calendar)return season;
  if(season.competitionId!==calendar.competitionId||season.seasonId!==calendar.seasonId)throw Error('Calendar competition identity mismatch');
  const next=structuredClone(season);
  for(const [week,firstRoundId,lastRoundId,firstId,lastId,date,reason] of calendar.days){
    const day=next.weeks.find(day=>day.week===week);
    if(!day||day.rounds?.length!==2||day.rounds[0].roundId!==firstRoundId||day.rounds[1].roundId!==lastRoundId||
      day.matches.length!==lastId-firstId+1||day.matches.some(m=>m[0]<firstId||m[0]>lastId))throw Error('Calendar fixture identity mismatch');
    const start=date===null?null:Date.parse(date)/1000;
    day.providerScheduledAt ??= day.scheduledAt;
    day.scheduledAt=start;day.date=label(start);day.datePending=start===null;
    day.scheduleReason=reason??(start===null?'Owner confirmed a holiday break; final date to be confirmed.':'Owner confirmed the revised calendar after international breaks.');
    for(const [index,round] of day.rounds.entries()){
      round.providerScheduledAt ??= round.scheduledAt;
      round.scheduledAt=start===null?null:start+index*1800;
      round.date=label(round.scheduledAt);round.datePending=start===null;
      for(const match of day.matches)if(match[6]===round.round)match[5]=round.scheduledAt;
      for(const bye of day.byes||[])if(bye.round===round.round){bye.scheduledAt=round.scheduledAt;bye.date=round.date;}
    }
  }
  return next;
}
