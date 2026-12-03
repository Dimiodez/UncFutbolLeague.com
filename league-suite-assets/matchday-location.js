const matchday = '/league-suite/matchday';
const statuses = new Set(['attention','scheduled','awaiting','collected','review','accepted','published','difference','mapping']);

export function readMatchdayLocation(params) {
  return {
    id:params.get('league'),
    date:params.get('date'),
    status:statuses.has(params.get('status')) ? params.get('status') : '',
    search:params.get('q') || '',
  };
}

export function matchdayLocation({id,date,status,search}) {
  const params = new URLSearchParams();
  if(id) params.set('league',id);
  if(date !== null && date !== undefined) params.set('date',date);
  if(statuses.has(status)) params.set('status',status);
  if(search) params.set('q',search);
  const query = params.toString();
  return query ? matchday+'?'+query : matchday;
}

export function matchdayReviewLink(href, state, fixtureId) {
  if(typeof href !== 'string' || !href.startsWith('/league-suite?')) return '#';
  const params = new URL(href,'https://www.uncfutbolleague.com').searchParams;
  params.set('from','matchday');
  if(state.date !== null && state.date !== undefined) params.set('matchdayDate',state.date);
  if(statuses.has(state.status)) params.set('matchdayStatus',state.status);
  if(state.search) params.set('matchdaySearch',state.search);
  params.set('matchdayFixture',fixtureId);
  return '/league-suite?'+params;
}

export function matchdayReturn(params) {
  if(params.get('from') !== 'matchday') return null;
  return matchdayLocation({
    id:params.get('league'),
    date:params.get('matchdayDate'),
    status:params.get('matchdayStatus'),
    search:params.get('matchdaySearch'),
  });
}

export function matchingEditableWeek(weeks, date, timeZone='America/New_York') {
  if(!date) return null;
  const formatter = new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const matching = weeks.filter(day=>{
    if(!Number.isFinite(day.scheduledAt))return day.date===date;
    const offsets=day.rounds?.map(round=>round.offset) || [0];
    return offsets.some(offset=>formatter.format((day.scheduledAt+offset)*1000)===date);
  });
  return matching.length === 1 ? matching[0].week : null;
}
