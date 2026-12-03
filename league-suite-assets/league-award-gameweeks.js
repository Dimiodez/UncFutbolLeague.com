const fixtureKey = id => {
  const value=Number(id);
  return String(value>=1000000000?value-1000000000:value);
};

export function awardCompetition(settings){
  const id=settings.serverLeagueId||settings.trialSchedule;
  if(id==='ufl-6v6-20261015'&&settings.format==='6v6')return 's2-6v6';
  if(id==='ufl-10v10-20261020'&&settings.format==='10v10')return 's2-10v10';
  return null;
}

export function awardGameweeks(draft,season){
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:draft.settings.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  if(season){
    const byProviderId=new Map(draft.fixtures.filter(f=>f.vaMatchId).map(f=>[String(f.vaMatchId),f]));
    return season.weeks.map(day=>{
      const fixtures=day.matches.map(match=>byProviderId.get(fixtureKey(match[0]))).filter(Boolean);
      const rounds=(day.rounds||[]).map(round=>round.round);
      const stamp=day.scheduledAt||day.matches.find(match=>match[5])?.[5];
      return {number:day.week,date:stamp?date.format(stamp*1000):null,rounds,fixtures};
    });
  }
  const weeks=new Map();
  for(const fixture of draft.fixtures){
    const number=fixture.week;
    if(!Number.isInteger(number)||number<1)continue;
    if(!weeks.has(number))weeks.set(number,{number,date:null,rounds:new Set(),fixtures:[]});
    const week=weeks.get(number);
    if(!fixture.datePending)week.date??=fixture.date||date.format(fixture.startsAt);
    if(fixture.round)week.rounds.add(fixture.round);
    week.fixtures.push(fixture);
  }
  return [...weeks.values()].sort((a,b)=>a.number-b.number).map(week=>({...week,rounds:[...week.rounds]}));
}

export function awardGameweekLabel(week){
  const date=week.date?new Date(week.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):'Date TBC';
  return 'Gameweek '+week.number+' · '+date;
}
