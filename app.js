const routes = {
  home: '/', rules: '/rules', teams: '/teams', schedules: '/schedules',
  standings: '/standings', users: '/users', pickems: '/pickems', func: '/func', arcade: '/arcade', wheel: '/wheel', contact: '/contact', privacy: '/privacy', account: '/account', admin: '/admin', ufb: '/ufb',
  utility: '/utility', fun: '/fun', league: '/league', sound: '/sound', coaching: '/coaching'
};

const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');

const virtualArena = {
  '6v6': {
    series: 'https://ufl.virtualarena.app/competition-series/1/seasons/2',
    schedule: 'https://ufl.virtualarena.app/competitions/1/seasons/2/matches',
    standings: 'https://ufl.virtualarena.app/competitions/1/seasons/2/standings',
    teams: 'https://ufl.virtualarena.app/competitions/1/seasons/2/teams',
    stats: 'https://ufl.virtualarena.app/competitions/1/seasons/2/stats'
  },
  '10v10': {
    series: 'https://ufl.virtualarena.app/competitions/3/seasons/5',
    schedule: 'https://ufl.virtualarena.app/competitions/3/seasons/5/matches',
    standings: 'https://ufl.virtualarena.app/competitions/3/seasons/5/standings',
    teams: 'https://ufl.virtualarena.app/competitions/3/seasons/5/teams',
    stats: 'https://ufl.virtualarena.app/competitions/3/seasons/5/stats'
  },
  '6v6Season1': {
    schedule: 'https://ufl.virtualarena.app/competitions/1/seasons/1/matches',
    standings: 'https://ufl.virtualarena.app/competitions/1/seasons/1/standings',
    teams: 'https://ufl.virtualarena.app/competitions/1/seasons/1/teams'
  }
};

const leagueSeasons = window.UFL_SEASONS || {...window.UFL_SEASON_BRIEFS, 's1-6v6': window.UFL_SEASON };
const leagueSeasonOptions = [
  { id: '2', label: 'Season 2', game: 'FC27', current: true, divisions: { '6v6': 's2-6v6', '10v10': 's2-10v10' } },
  { id: '1', label: 'Season 1', game: 'FC26', archived: true, divisions: { '6v6': 's1-6v6' } }
];
const selectedLeagueSeason = params => leagueSeasonOptions.find(option => option.id === params.get('season')) || leagueSeasonOptions[0];
const leagueSeasonFor = (division, seasonId = '2') => leagueSeasons[leagueSeasonOptions.find(option => option.id === seasonId)?.divisions?.[division]];
const leagueTeam = (key, season) => season?.teams?.[key] || [key, ''];
const signed = value => Number(value) > 0 ? `+${value}` : String(value);

function leagueSeasonTabs(path, selected, viewKey, viewValue) {
  return `<nav class="tabs league-season-tabs" aria-label="League season">${leagueSeasonOptions.map(option => `<a class="tab league-season-tab ${option.id===selected?'active':''}" href="${path}?season=${option.id}&${viewKey}=${encodeURIComponent(viewValue)}" data-link ${option.id===selected?'aria-current="page"':''}><strong>${option.label}</strong><small>${option.game} · ${option.archived?'Archive':'Current'}</small></a>`).join('')}</nav>`;
}

function leagueDivisionTabs(path, selectedSeason, active, includeHouse = false) {
  const choices = (includeHouse ? Object.entries(divisions) : Object.entries(divisions).filter(([key]) => key !== 'house')).filter(([key])=>selectedSeason!=='1'||key==='6v6'||key==='house');
  const viewKey = path === '/schedules' ? 'type' : 'division';
  return `<nav class="tabs league-division-tabs" aria-label="League division">${choices.map(([key,value]) => `<a class="tab ${key===active?'active':''}" href="${path}?season=${selectedSeason}&${viewKey}=${key}" data-link ${key===active?'aria-current="page"':''}>${value.title.replace(' Teams','')}</a>`).join('')}</nav>`;
}

const divisions = {
  '6v6': { title: '6v6 Teams', intro: 'Fast, technical, and just chaotic enough. Meet the squads playing standard Clubs with six human outfield players and AI filling the remaining positions.' },
  '10v10': { title: '10v10 Teams', intro: 'Full-pitch tactics, organized squads, and ninety virtual minutes to settle it.' },
  house: { title: 'House Teams', intro: 'The home of drop-ins, community nights, and players looking for their next squad.' }
};

const scheduleTypes = {
  '6v6': ['6v6 League Schedule','Standard Clubs with six human outfield players, AI teammates, and an AI goalkeeper.'],
  '10v10': ['10v10 League Schedule','Full-squad fixtures and matchweek results.'],
  events: ['Community Events Schedule','Community nights, special events, and one-off competitions.'],
  'league-cup': ['League Cup Schedule','The knockout road to silverware.'],
  byot: ['BYOT Tournaments','Bring your own squad and chase the recurring BYOT crown.']
};

const locations = [
  'grilling by the touchline', 'somewhere on the beach', 'lost in the mountains',
  'ankle-deep in the swamp', 'arguing with VAR', 'warming up since 4 PM',
  'at the back post—unmarked', 'checking the transfer market', 'on a tactical smoke break',
  'telling the kids how FIFA 12 did it', 'icing both knees', 'parked in the box',
  'explaining offside to someone who did not ask', 'waiting for one more to join the lobby',
  'checking the couch cushions for skill points', 'blaming input delay',
  'pretending that was a driven pass', 'by the corner flag catching his breath',
  'changing formation for the fifth time', 'requesting more stoppage time',
  'reading the patch notes two seasons late', 'calling next goal wins',
  'holding sprint since 2013', 'yelling man on to an empty room',
  'practicing green-timed finishes in warmups', 'in party chat saying just one more',
  'checking whether the keeper moved', 'drawing tactics on a napkin',
  'waiting for the captain to ready up', 'asking the concession stand for orange slices',
  'measuring the grass for a better excuse', 'looking for the Pro Clubs invite',
  'explaining that chemistry no longer works that way',
  'celebrating before the ball crossed the line', 'still loading into the lobby',
  'managing a hamstring from the recliner', 'insisting the pass was meant for someone else'
];

function pageHero(kicker, title, copy) {
  return `<section class="page-hero"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p>${copy}</p></div></section>`;
}

function emptyState(title, copy, action = '') {
  return `<div class="empty-state"><img src="/assets/ufl-mark.webp" alt=""><h2>${title}</h2><p>${copy}</p>${action}</div>`;
}

function houseTeamsContent() {
  return `<div class="house-team-callout"><span class="section-kicker">Open pickup nights</span><h2>Free to join. Pickup games almost every night.</h2><p>Choose a house, meet the community, and jump in whenever a lobby opens.</p></div><div class="house-team-grid"><article class="card house-team-card"><img class="house-team-logo" src="/assets/fc-sandy-bums.png" alt="FC Sandy Bums crest" loading="lazy" decoding="async"><span class="season-chip season-chip-live">House Team</span><h2>FC Sandy Bums</h2><p>Sun, sand, questionable tan lines, and football played with the confidence of an Unc holding a beverage.</p><a href="/teams/house/fc-sandy-bums" data-link>View results and players →</a></article><article class="card house-team-card"><img class="house-team-logo" src="/assets/fc-mountains.png" alt="FC Mountains crest" loading="lazy" decoding="async"><span class="season-chip season-chip-live">House Team</span><h2>FC Mountains</h2><p>Higher elevation, lower oxygen, and absolutely no excuse for losing your runner at the back post.</p><a href="/teams/house/fc-mountains" data-link>View results and players →</a></article></div>`;
}

const houseClubNames={'fc-sandy-bums':'FC Sandy Bums','fc-mountains':'FC Mountains'};
function houseClubPage(clubName){
  return pageHero('House teams · FC27', clubName, 'Results and player statistics from games recorded by our FC27 tracker.') +
    `<section class="section house-club-history"><a href="/teams?division=house" data-link>← All house teams</a><div class="house-club-toolbar"><label for="house-club-month">Month (Central time)</label><select id="house-club-month"><option value="all">All recorded games</option></select><button type="button" class="button button-secondary" id="house-club-check">Check for new matches</button><span id="house-club-sync" aria-live="polite">Loading club history…</span></div><p id="house-club-check-result" class="house-club-note" role="status"></p><div id="house-club-content" aria-live="polite"></div></section>`;
}

const sandyBumsColumns=[['latest_name','Player'],['appearances','Apps'],['goals','Goals'],['assists','Assists'],['average_rating','Avg rating']];
const sandyBumsSort={key:'appearances',direction:'desc'};
const sandyBumsNameOrder=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});

function sortedSandyBumsPlayers(players){
  const {key,direction}=sandyBumsSort;
  return [...players].sort((left,right)=>{
    if(key==='average_rating'&&(left.average_rating===null||right.average_rating===null)){
      if(left.average_rating===null&&right.average_rating!==null)return 1;
      if(right.average_rating===null&&left.average_rating!==null)return -1;
    }
    const comparison=key==='latest_name'
      ? sandyBumsNameOrder.compare(left.latest_name,right.latest_name)
      : Number(left[key])-Number(right[key]);
    return (direction==='asc'?comparison:-comparison)||sandyBumsNameOrder.compare(left.latest_name,right.latest_name);
  });
}

function sandyBumsPlayerRows(players){
  return sortedSandyBumsPlayers(players).map(player=>`<tr><th scope="row">${escapeHtml(player.latest_name)}</th><td>${Number(player.appearances)||0}</td><td>${Number(player.goals)||0}</td><td>${Number(player.assists)||0}</td><td>${player.average_rating===null?'—':Number(player.average_rating).toFixed(2)}</td></tr>`).join('');
}

function sandyBumsPlayerHead(){
  return sandyBumsColumns.map(([key,label])=>{
    const active=sandyBumsSort.key===key;
    const next=active?(sandyBumsSort.direction==='desc'?'asc':'desc'):(key==='latest_name'?'asc':'desc');
    return `<th scope="col" aria-sort="${active?(sandyBumsSort.direction==='asc'?'ascending':'descending'):'none'}"><button type="button" data-house-sort="${key}" aria-label="Sort by ${label}, ${next==='asc'?'ascending':'descending'}">${label}<span aria-hidden="true">${active?(sandyBumsSort.direction==='asc'?'↑':'↓'):'↕'}</span></button></th>`;
  }).join('');
}

function houseMatchDetails(match){
  if(!match.details)return '<p>Detailed stats have not been archived for this game yet.</p>';
  const columns=[[0,'Position'],[1,'Rating'],[2,'Goals'],[3,'Shots'],[4,'Assists'],[9,'Passes'],[10,'Tackles'],[11,'Interceptions'],[13,'Saves']];
  return `${match.details.partial?'<p>Only the original saved stats are available for this older game.</p>':''}${match.details.clubs.map(club=>{
    const players=club.players||[];
    const available=columns.filter(([index])=>players.some(player=>player.stats?.[index]!=null&&player.stats[index]!=='—'));
    return `<section class="house-match-sheet"><h3>${escapeHtml(club.name)}</h3>${players.length?`<p>${players.length} human players · ★ EA Man of the Match</p><div class="table-wrap" role="region" tabindex="0" aria-label="${escapeHtml(club.name)} match stats"><table><thead><tr><th scope="col">Player</th>${available.map(([,label])=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${players.map(player=>`<tr><th scope="row">${player.motm?'★ ':''}${escapeHtml(player.name)}</th>${available.map(([index])=>`<td>${escapeHtml(player.stats?.[index]??'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p>No human player stats were returned for this team.</p>'}</section>`;
  }).join('')}<p class="house-club-note">Passes: completed / attempted. Tackles: won / attempted. A 3.0 match rating is excluded from monthly averages; other stats still count.</p>`;
}

async function hydrateHouseClub(slug,month='all',fresh=false){
  const clubName=houseClubNames[slug];
  if(!clubName)return;
  const container=document.querySelector('#house-club-content');
  if(!container)return;
  const selector=document.querySelector('#house-club-month');
  const status=document.querySelector('#house-club-sync');
  const check=document.querySelector('#house-club-check');
  check.onclick=async()=>{
    const result=document.querySelector('#house-club-check-result');
    check.disabled=true;check.textContent='Checking EA…';
    result.textContent='Checking for new games. This may take a few seconds…';
    try{
      const response=await fetch(`/api/house-clubs/${slug}`,{method:'POST'});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||'The check could not be completed.');
      await hydrateHouseClub(slug,selector.value,true);
      result.textContent=payload.message;
    }catch(error){result.textContent=error.message||'Could not check for new matches. Please try again shortly.';}
    finally{check.disabled=false;check.textContent='Check for new matches';}
  };
  container.innerHTML='<p>Loading results and player stats…</p>';
  try{
    const response=await fetch(`/api/house-clubs/${slug}?month=${encodeURIComponent(month)}&details=2${fresh?`&fresh=${Date.now()}`:''}`);
    if(!response.ok)throw new Error('Club history unavailable');
    const data=await response.json();
    if(document.querySelector('#house-club-content')!==container||selector.value!==month)return;
    selector.innerHTML='<option value="all">All recorded games</option>'+data.months.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${value}-01T12:00:00Z`)))}</option>`).join('');
    selector.value=month;
    selector.onchange=()=>hydrateHouseClub(slug,selector.value);
    status.textContent=data.lastSyncedAt?`Last checked ${new Date(data.lastSyncedAt).toLocaleString()}${data.syncDelayed?' · Feed delayed':''}`:'First sync pending';
    const players=data.players;
    const matches=[...data.matches].sort((left,right)=>new Date(right.played_at)-new Date(left.played_at)).slice(0,5).map(match=>`<li><details class="house-match-details" data-match-id="${escapeHtml(match.match_id)}"><summary><time datetime="${new Date(match.played_at).toISOString()}">${escapeHtml(new Date(match.played_at).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}))}</time><strong>${escapeHtml(clubName)} ${Number(match.goals_for)}–${Number(match.goals_against)} ${escapeHtml(match.opponent_name)}</strong><span class="house-match-hint">View full match stats</span></summary><div class="house-match-report">${match.details?houseMatchDetails(match):'<p>Open this result to load its saved match stats.</p>'}</div></details></li>`).join('');
    container.innerHTML=`<p class="house-club-note">Tracking began when this archive was enabled. Earlier games may not be included; players remain listed after leaving the club.</p><div class="house-club-grid"><section><h2>Players</h2>${players.length?`<div class="table-wrap house-club-player-scroll" role="region" aria-label="${escapeHtml(clubName)} player statistics" tabindex="0"><table><thead><tr>${sandyBumsPlayerHead()}</tr></thead><tbody>${sandyBumsPlayerRows(players)}</tbody></table></div>${players.length>20?'<p class="house-club-scroll-hint">Scroll within the player table to see more.</p>':''}`:'<p>No players recorded yet.</p>'}</section><section><h2>Most recent 5 matches</h2>${matches?`<ol class="house-club-results">${matches}</ol>`:'<p>No games recorded for this month yet.</p>'}</section></div>`;
    container.querySelectorAll('.house-match-details').forEach(card=>card.addEventListener('toggle',async()=>{
      if(!card.open||card.dataset.loaded||card.dataset.loading)return;
      const report=card.querySelector('.house-match-report');
      card.dataset.loading='true';
      try{
        const response=await fetch(`/api/house-clubs/${slug}?match=${encodeURIComponent(card.dataset.matchId)}&details=2`);
        if(!response.ok)throw new Error('Match unavailable');
        const payload=await response.json();
        const selected=payload.matches?.find(match=>String(match.match_id)===card.dataset.matchId);
        if(!selected?.details)throw new Error('Match details unavailable');
        report.innerHTML=houseMatchDetails(selected);
        card.dataset.loaded='true';
      }catch{
        if(!report.querySelector('table'))report.innerHTML='<p>We could not load this match right now. Close and reopen it to retry.</p>';
      }finally{delete card.dataset.loading;}
    }));
    container.querySelector('thead')?.addEventListener('click',event=>{
      const key=event.target.closest('[data-house-sort]')?.dataset.houseSort;
      if(!key)return;
      if(sandyBumsSort.key===key)sandyBumsSort.direction=sandyBumsSort.direction==='asc'?'desc':'asc';
      else{sandyBumsSort.key=key;sandyBumsSort.direction=key==='latest_name'?'asc':'desc';}
      container.querySelector('thead tr').innerHTML=sandyBumsPlayerHead();
      container.querySelector('tbody').innerHTML=sandyBumsPlayerRows(players);
      container.querySelector('.house-club-player-scroll').scrollTop=0;
      container.querySelector(`[data-house-sort="${key}"]`)?.focus();
    });
  }catch{
    if(document.querySelector('#house-club-content')!==container)return;
    status.textContent='History temporarily unavailable';
    container.innerHTML='<p>We could not load FC Sandy Bums history right now. Please try again shortly.</p>';
  }
}

function homePage() {
  return `<section class="hero home-hero"><div class="hero-inner"><div><p class="eyebrow">UNC Futbol League · FC27</p><h1>Football for <em>the seasoned.</em></h1><p class="hero-copy">Your competitions, your club, your next match.</p></div><div class="button-row"><a class="button button-primary" href="/season" data-link>Competitions</a><a class="button button-secondary" href="/contact" data-link data-home-join>Join UFL</a></div></div></section>
  ${homeOverviewPage()}
  ${featuredClubSection(new Date(),true)}
  <section class="section home-explore" aria-labelledby="home-explore-title"><h2 id="home-explore-title">Around the clubhouse</h2><nav aria-label="Explore more UFL"><a href="/fun" data-link><strong>Fun</strong><span>Pick’ems, player cards and arcade</span></a><a href="/utility" data-link><strong>Utility</strong><span>Wheels, drafts and brackets</span></a><a href="/coaching" data-link><strong>Coaching</strong><span>Guides and community playbooks</span></a><a href="/teams?division=house" data-link><strong>House teams</strong><span>Community clubs and pickup football</span></a></nav></section>`;
}


const hubCard = ({mark,title,copy,href,label,status='',native=false}) => `<a class="hub-card" href="${href}" ${native?'':'data-link'}><span class="hub-card-mark">${mark}</span><div>${status?`<span class="season-chip season-chip-live">${status}</span>`:''}<h2>${title}</h2><p>${copy}</p><strong>${label} <i aria-hidden="true">→</i></strong></div></a>`;

function utilityHubPage() {
  return pageHero('UFL · Utility', 'Make game night easy', 'Useful tools for sorting teams, settling debates and running custom competition formats.') +
    `<section class="section hub-section"><div class="hub-intro"><span class="hub-letter">U</span><div><span class="section-kicker">Utility</span><h2>Less setup.<br>More football.</h2><p class="section-intro">Open a tool and get the group moving. Everything here is designed to work quickly on desktop or mobile.</p></div></div><div class="hub-card-grid">${[
      {mark:'W',title:'Unc Wheel',copy:'Build player pools, randomize teams and let the wheel handle the decision nobody wants to make.',href:'/wheel',label:'Open the wheel'},
      {mark:'C',title:'Coaching',copy:'Read community guides, share your know-how and leave a heart for a helpful playbook.',href:'/coaching',label:'Enter the coaching room'},
      {mark:'A',title:'Aggregate BYOT',copy:'Set four squads, manage ten-player rosters and track the complete multi-format aggregate bracket.',href:'/wheel/aggregate-byot',label:'Build a bracket'}
    ].map(hubCard).join('')}</div></section>`;
}

function funPage() {
  return pageHero('UFL · Fun', 'The clubhouse playground', 'Create, predict and compete when the final whistle is not the end of the night.') +
    `<section class="section hub-section"><div class="hub-intro"><span class="hub-letter">F</span><div><span class="section-kicker">Fun</span><h2>Built for bragging rights.</h2><p class="section-intro">Make a player card, call the next result or climb an arcade leaderboard. Serious prizes are not required.</p></div></div><div class="hub-card-grid">${[
      {mark:'FC',title:'FUNC Card Studio',copy:'Create a Futbol Unc Novelty Card with your portrait, club, position and custom attributes.',href:'/func',label:'Create a card'},
      {mark:'P',title:'Pick’ems',copy:'Predict matchweek results, save picks to your Discord account and chase the season leaderboard.',href:'/pickems',label:'Make your picks',status:'Season 2'},
      {mark:'AR',title:'UFL Arcade',copy:'Play Cleat, Loosey Goosey, Sandy Uppy and Mountain Mayhem. Put your best run on the community boards.',href:'/arcade',label:'Enter the arcade'},
      {mark:'♫',title:'Sound',copy:'YouTube playlists and albums for the warm-up, the lobby and the nostalgia.',href:'/sound',label:'Explore Sound',status:'Coming soon'}
    ].map(hubCard).join('')}</div></section>`;
}

function leaguePage() { return uflSeasonPage(); }

function rulesPage() {
  const rules = [
    ['Community rules', [
      'To maintain the casual nature of our league, participation in other leagues (especially money leagues) is discouraged, but not a deal breaker. We are prioritizing a fun, casual environment for all our members. (League exemption being the MPL.)',
      '<strong>No assholes.</strong> This community is intended to be lighthearted and fun for everyone involved. We will be operating on a 3-strike policy. Once you have exhausted your 3 strikes, you will be banned from participating in the league. Please be respectful with your fellow players.'
    ]],
    ['Match days & times', [
      '<strong>Schedule:</strong> Matches will be played on Tuesdays and Thursdays.',
      '<strong>Kickoff Times:</strong> Games start at 11:00 PM Eastern. <span class="rule-update">Season 2 update: kickoff will move up to 10:00 PM Eastern.</span>',
      '<strong>Format:</strong> Each matchup consists of playing one opponent per night.'
    ]],
    ['Matchplay & gameplay restrictions', [
      'To ensure games stay high-scoring, fun, and free of sweaty exploits, the following in-game rules are strictly enforced:',
      '<strong>AI Goalkeepers only.</strong> Absolutely no human-controlled goalkeepers. Human keepers are entirely too overpowered and ruin the flow. We want to see goals, beautiful build-up play, and clinical finishes—let the AI do its job.',
      '<strong>No Goalie Blocking / Griefing:</strong> You are not allowed to obstruct, run into, or block the AI goalkeeper to prevent them from throwing or “kicking” the ball away. Let them play out.',
      '<strong>Free Kicks and Corner Etiquette:</strong> When the opponent has a free kick near the box, do not manually park players on the goal line behind the wall to block the shot. Trust your wall and your AI keeper. Attackers are not allowed to block the goalie on corners or free kicks.',
      '<strong>Anti-Sweat / No Time Wasting:</strong> We are all here to play the game, not watch the clock. Holding the ball in the corner flag to shield it and waste time at the end of a half or match is strictly prohibited. Play the game properly until the final whistle.',
      '<strong>Lag Outs:</strong> If a player disconnects within the first 10 match minutes, the match may be restarted unless a clear goal has already been scored.'
    ]],
    ['Attendance, grace periods & rescheduling', [
      '<strong>Grace Period:</strong> Teams will have a 10-minute grace period from the scheduled start time.',
      '<strong>Forfeits:</strong> After 10 minutes, a failure to show results in an auto-forfeit, and the opposing team receives a 3–0 win and 3 points.',
      '<strong>Rescheduling:</strong> Teams may request a reschedule with at least 2 hours’ notice. This may be declined by the opposing team, which would result in a forfeit for the team requesting a reschedule.'
    ]],
    ['Roster requirements & limits', [
      '<strong>Roster Limits:</strong> 6 Players Max Per Team. To ensure everyone gets decent touches, solid playtime, and squads remain manageable, rosters are capped at a maximum of 6 players per team.',
      '<strong>Minimum Player Count:</strong> Each team must have at least 3 players rostered to play.',
      '<strong>Discord Requirement:</strong> All rostered players must be in the Discord server.',
      '<strong>Roster Submission:</strong> Teams must post their full roster in the designated channel.'
    ]],
    ['The UFL code of conduct — don’t be a dickhead', [
      'We are all adults with jobs, families, and limited free time. This league is an escape, not a Pro-Clubs World Cup qualifier.',
      '<strong>Banter vs. Toxicity:</strong> Friendly trash talk and banter are highly encouraged—it’s half the fun. However, zero tolerance for genuine abuse, ridiculing, or bashing out opponents.',
      '<strong>Keep it Casual:</strong> If someone makes a mistake, missclicks, or misses an open net, laugh it off. Don’t sweat your teammates or berate the opposition.',
      '<strong>The Golden Rule:</strong> Keep it fun, keep it respectful, and don’t be a dickhead. Persistent toxicity will result in a swift boot from the league.'
    ]]
  ];
  return pageHero('Rules & information','League rules','Play some good fútbol, have a laugh, and enjoy the downtime. These rules keep the vibes immaculate and the games flowing.') +
    `<section class="section"><div class="rule-list">${rules.map(([heading,items],i)=>`<details class="rule" ${i===0?'open':''}><summary>${heading}</summary><ul>${items.map(item=>`<li>${item}</li>`).join('')}</ul></details>`).join('')}</div><aside class="notice commissioner-note"><strong>Commissioner’s note:</strong> These rules are in place so we can actually enjoy our evenings. Show up, play hard, laugh at the EA jank, and let’s have a good season.</aside></section>`;
}

function teamsPage(params) {
  const division = Object.hasOwn(divisions, params.get('division')) ? params.get('division') : '6v6';
  const selectedSeason = selectedLeagueSeason(params);
  const data = divisions[division];
  const seasonNavigation = leagueSeasonTabs('/teams', selectedSeason.id, 'division', division);
  const divisionNavigation = leagueDivisionTabs('/teams', selectedSeason.id, division, true);
  const navigation = `<div class="league-tab-stack">${seasonNavigation}${divisionNavigation}</div>`;
  if (division === 'house') {
    const content = selectedSeason.id === '2'
      ? houseTeamsContent()
      : emptyState('House teams were not part of Season 1', 'House teams are a Season 2 community program, so there is no Season 1 roster to archive.');
    return pageHero(`UFL ${selectedSeason.label}${selectedSeason.archived?' archive':''}`, 'House Teams', data.intro) + `<section class="section">${navigation}<div class="status-row"><span class="season-chip ${selectedSeason.current?'season-chip-live':''}">${selectedSeason.game} · ${selectedSeason.archived?'Archived':`UFL ${selectedSeason.label}`}</span></div>${content}</section>`;
  }
  const sourceSeason = leagueSeasonFor(division, selectedSeason.id);
  const clubContext = typeof leagueViewContext==='function'?leagueViewContext(params):null;
  const season = sourceSeason&&clubContext?{...sourceSeason,teamDetails:sourceSeason.teamDetails?.map(team=>({...team,logo:leagueClubVisual(clubContext.clubAliases?.[team.key]||team.key,clubContext.season).logo||team.logo}))}:sourceSeason;
  const cards = season?.teamDetails?.map(team => `<a class="league-team-card" href="${escapeHtml(team.url)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(team.logo)}" alt="${escapeHtml(team.name)} crest" loading="lazy"><div><span>${escapeHtml(team.abbreviation)}</span><h2>${escapeHtml(team.name)}</h2><p>${team.stats.wins ?? 0}W · ${team.stats.draws ?? 0}D · ${team.stats.losses ?? 0}L${team.rosterSize!==null?` · ${team.rosterSize} players`:''}</p></div><b>View team ↗</b></a>`).join('');
  const sourceGroup = selectedSeason.id === '1' ? (division === '6v6' ? virtualArena['6v6Season1'] : null) : virtualArena[division];
  const source = sourceGroup?.teams;
  const unavailable = selectedSeason.archived && !selectedSeason.divisions[division];
  const empty = unavailable
    ? emptyState(`${division} was not contested in ${selectedSeason.label}`, `There is no official ${division} team archive for ${selectedSeason.label}.`)
    : emptyState(selectedSeason.archived ? `${selectedSeason.label} archive unavailable` : `${selectedSeason.label} registration in progress`, selectedSeason.archived ? 'The archived team list is temporarily unavailable.' : `The ${division} club list is ready and will fill automatically as teams register on Virtual Arena.`, source?`<a class="button button-secondary" href="${source}" target="_blank" rel="noopener noreferrer">Open Virtual Arena ↗</a>`:'');
  return pageHero(`UFL ${selectedSeason.label}${selectedSeason.archived?' archive':''}`,data.title,data.intro) + `<section class="section">${navigation}<div class="status-row"><span class="season-chip ${selectedSeason.current?'season-chip-live':''}">${selectedSeason.game} · ${selectedSeason.archived?'Archived':`UFL ${selectedSeason.label}`}</span></div><p class="sync-note">Synced from Virtual Arena${season?.syncedAt?` · ${new Date(season.syncedAt).toLocaleString()}`:''}</p>${cards?`<div class="league-team-grid">${cards}</div>`:empty}</section>`;
}

function defaultScheduleWeek(weeks,now=Date.now(),showLatestIfPast=true){
  if(!weeks?.length)return null;
  return [...weeks].sort((a,b)=>(a.scheduledAt||Infinity)-(b.scheduledAt||Infinity)).find(week=>{
    if(week.datePending)return false;
    const ends=Math.max(Number(week.scheduledAt)||0,...(week.rounds||[]).map(round=>Number(round.scheduledAt)||0));
    return ends>0&&ends*1000+7200000>=now;
  })||(showLatestIfPast?weeks.at(-1):null);
}

const calendarRequests = new Map();
async function fetchCalendarUpdate(key) {
  try {
    const response = await fetch('/api/league/approved?competition=' + key, {cache:'no-store',signal:AbortSignal.timeout(10000)});
    if (!response.ok) return false;
    const season = await response.json();
    if (!season.calendarRevision || season.calendarRevision <= (leagueSeasons[key]?.calendarRevision || 0) || !Array.isArray(season.weeks)) return false;
    leagueSeasons[key] = season;
    return true;
  } catch { return false; }
}
async function refreshMatchdayCalendar(path, params) {
  if(params.get('season')==='1'||window.UFL_SEASON_BRIEFS)return;
  const division = path === '/schedules' ? params.get('type') || '6v6' :
    path.startsWith('/competitions/') ? path.split('/').at(-1) : params.get('division') || '6v6';
  const keys = path === '/' || path === '/totw' || path === '/tots' ? ['s2-6v6', 's2-10v10'] :
    (path === '/schedules' || path.startsWith('/competitions/') || path.startsWith('/clubs/')) && ['6v6', '10v10'].includes(division) ? ['s2-' + division] : [];
  const url = location.pathname + location.search;
  const updates = await Promise.all(keys.map(key => {
    if (!calendarRequests.has(key)) calendarRequests.set(key, fetchCalendarUpdate(key).finally(() => calendarRequests.delete(key)));
    return calendarRequests.get(key);
  }));
  if (updates.some(Boolean) && url === location.pathname + location.search) render(false);
}

function scheduleMatchState(match,season,now=Date.now()){
 if(Number.isFinite(match[3])&&Number.isFinite(match[4]))return 'played';
 if(season.resultOverrides?.[String(match[0])]?.kind==='review')return 'missing';
 return Number(match[5])>0&&Number(match[5])*1000+7200000<now?'missing':'upcoming';
}
function scheduleDateLabel(week){
 return Number(week.scheduledAt)>0?new Intl.DateTimeFormat('en-US',{timeZone:window.UFLTime?.zone?.()||'America/New_York',month:'short',day:'numeric'}).format(new Date(week.scheduledAt*1000)):week.date||'Date pending';
}
function bindScheduleAgenda(){
 const host=document.querySelector('[data-schedule-agenda-key]');if(!host)return;
 const save=()=>{schedulesPage.openState??=new Map();schedulesPage.openState.set(host.dataset.scheduleAgendaKey,new Set([...host.querySelectorAll('.schedule-week[open]')].map(d=>d.id.replace('matchday-',''))));};
 host.querySelectorAll('.schedule-week').forEach(d=>d.addEventListener('toggle',save));
}
function schedulesPage(params,showNav=true) {
  const requestedType=params.get('type');
  if(!requestedType){
    const destinations=[
      ['6V6','6v6 League','Weekly fixtures and results, organized by matchday.','/schedules?season=current&type=6v6'],
      ['10V10','10v10 League','Official full-squad fixtures and results.','/schedules?season=current&type=10v10'],
      ['INTL','Internationals','National team fixtures across the international breaks.','/internationals/schedules'],
      ['CE','Community Events','Community nights and special formats.','/schedules/community-events'],
      ['LC','League Cup','Official cup fixtures and knockout rounds.','/schedules/league-cup'],
      ['BY','BYOT Tournaments','Recurring bring-your-own-team competitions.','/schedules/byot-tournaments']
    ];
    return pageHero('Match centre','Schedules','Every league, cup, community event, and BYOT tournament in one place.')+'<section class="section"><div class="schedule-hub">'+destinations.map(([label,title,copy,href])=>'<a class="card schedule-hub-card" href="'+href+'"'+(href.startsWith('/internationals/')?'':' data-link')+'><span class="num">'+label+'</span><h2>'+title+'</h2><p>'+copy+'</p><strong>Open schedule →</strong></a>').join('')+'</div></section>';
  }
  const type=requestedType==='10v10'?'10v10':'6v6',data=scheduleTypes[type],selectedSeason=selectedLeagueSeason(params);
  const context=leagueViewContext(new URLSearchParams({season:selectedSeason.id,division:type})),season=context.season;
  const allWeeks=season?.weeks||[],requestedDay=params.get('matchday'),status=['missing','played','upcoming'].includes(params.get('status'))?params.get('status'):'',showAll=requestedDay==='all';
  const current=allWeeks.find(week=>String(week.week)===requestedDay)||defaultScheduleWeek(allWeeks);
  const team=Object.hasOwn(season?.teams||{},params.get('team'))?params.get('team'):'';
  const clubLink=key=>'<a href="'+leagueViewLink('/clubs/'+encodeURIComponent(key),context)+'" data-link>'+escapeHtml(leagueTeam(key,season)[0])+'</a>';
  const agendaKey=new URLSearchParams({season:selectedSeason.id,type,matchday:requestedDay||'',team:team||'',status}).toString(),remembered=schedulesPage.openState?.get(agendaKey);
  const destination=day=>'/schedules?'+new URLSearchParams({season:selectedSeason.id,type,matchday:String(day),...(team?{team}:{}),...(status?{status}:{})});
  const currentIndex=allWeeks.indexOf(current);
  const navigation=showNav?leagueViewNavigation('/schedules',context):'';
  const missingCount=allWeeks.reduce((n,w)=>n+w.matches.filter(m=>(!team||m[1]===team||m[2]===team)&&scheduleMatchState(m,season)==='missing').length,0);
  const filterLink=(mode,day='all')=>'/schedules?'+new URLSearchParams({season:selectedSeason.id,type,matchday:day,...(team?{team}:{}),...(mode?{status:mode}:{})});
  const dateShortcuts = allWeeks.filter(week => !status || week.matches.some(match =>
    (!team || match[1] === team || match[2] === team) && scheduleMatchState(match, season) === status
  )).map(week => {
    const href = destination(week.week) + '#matchday-' + week.week;
    const selected = !showAll && week === current;
    return '<a href="' + escapeHtml(href) + '" data-link' + (selected ? ' aria-current="true"' : '') +
      '><strong>' + escapeHtml(scheduleDateLabel(week)) + '</strong><span>Matchday ' + week.week + '</span></a>';
  }).join('');
  const shortcuts=allWeeks.length?'<div class="schedule-quick-actions"><a class="button button-secondary" href="'+filterLink('','')+'" data-link>Current / next matchday</a><a class="button button-secondary" href="'+filterLink('missing')+'" data-link>Missing results ('+missingCount+')</a><a class="button button-secondary" href="'+filterLink('')+'" data-link>All matchdays</a></div><nav class="schedule-date-shortcuts" aria-label="Schedule dates">'+dateShortcuts+'</nav>':'';
  const controls=allWeeks.length?'<details class="schedule-filter-panel" '+(team||status?'open':'')+'><summary>Filter by team, matchday or result</summary><form class="matchday-controls" action="/schedules" method="get" aria-label="Find fixtures"><input type="hidden" name="season" value="'+selectedSeason.id+'"><input type="hidden" name="type" value="'+type+'"><label>Matchday<select name="matchday" id="schedule-matchday">'+allWeeks.map(week=>'<option value="'+week.week+'" '+(!showAll&&week===current?'selected':'')+'>Matchday '+week.week+' · '+escapeHtml(week.datePending?week.date:window.UFLTime?.format(week.scheduledAt*1000)||week.date||'Date pending')+'</option>').join('')+'<option value="all" '+(showAll?'selected':'')+'>Whole season</option></select></label><label>Team<select name="team" id="schedule-team"><option value="">All teams</option>'+Object.entries(season.teams).sort((a,b)=>a[1][0].localeCompare(b[1][0])).map(([key,value])=>'<option value="'+escapeHtml(key)+'" '+(team===key?'selected':'')+'>'+escapeHtml(value[0])+'</option>').join('')+'</select></label><label>Results<select name="status"><option value="">All matches</option>'+[['missing','Missing / needs review'],['played','Completed'],['upcoming','Upcoming / in progress']].map(([key,label])=>'<option value="'+key+'" '+(status===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label><button class="button button-primary" type="submit">View matches</button></form><nav class="matchday-paging" aria-label="Matchday navigation">'+(!showAll&&currentIndex>0?'<a class="button button-secondary" href="'+destination(allWeeks[currentIndex-1].week)+'" data-link>← Previous</a>':'<span></span>')+'<a href="/schedules?season='+selectedSeason.id+'&type='+type+'" data-link>Jump to today / next matchday</a>'+(!showAll&&currentIndex<allWeeks.length-1?'<a class="button button-secondary" href="'+destination(allWeeks[currentIndex+1].week)+'" data-link>Next →</a>':'<span></span>')+'</nav></details>':'';
  const weeks=allWeeks.map(week=>{
    const matches=week.matches.filter(m=>(!team||m[1]===team||m[2]===team)&&(!status||scheduleMatchState(m,season)===status)),byes=status?[]:(week.byes||[]).filter(bye=>!team||bye.team===team);
    if(status&&!matches.length)return '';
    const complete=matches.filter(m=>scheduleMatchState(m,season)==='played').length,missing=matches.filter(m=>scheduleMatchState(m,season)==='missing').length,upcoming=matches.length-complete-missing;
    const opened=remembered?remembered.has(String(week.week)):status==='missing'||(!showAll&&week===current);
    const rows=matches.map(([id,home,away,homeScore,awayScore,kickoff,round],index)=>{
      const played=Number.isFinite(homeScore)&&Number.isFinite(awayScore),date=week.datePending?week.date:window.UFLTime?.format(kickoff*1000)||week.rounds?.find(r=>r.scheduledAt===kickoff)?.date||week.date;
      const label=round?'Round '+round:'Match '+(index+1),result=played?homeScore+'–'+awayScore+' · '+(season.resultOverrides?.[String(id)]?.kind==='forfeit'?'Forfeit':season.resultOverrides?.[String(id)]?.kind==='ea-recovery'?'EA result':'Final'):season.resultOverrides?.[String(id)]?.kind==='review'?'Awaiting score confirmation':scheduleMatchState([id,home,away,homeScore,awayScore,kickoff],season)==='missing'?'Awaiting result':'Upcoming';
      return {table:'<tr><td><strong>'+label+'</strong><br><small>'+escapeHtml(date)+'</small></td><td>'+clubLink(home)+'</td><td>'+clubLink(away)+'</td><td><a class="result-link '+(played?'final':'upcoming')+'" href="https://ufl.virtualarena.app/matches/'+id+'" target="_blank" rel="noopener noreferrer">'+result+' ↗</a></td></tr>',
      card:'<article class="mobile-fixture"><header><strong>'+label+'</strong><span>'+escapeHtml(date)+'</span></header><div class="mobile-fixture-clubs"><div><small>Home</small>'+clubLink(home)+'</div><span aria-hidden="true">vs</span><div><small>Away</small>'+clubLink(away)+'</div></div><a class="result-link '+(played?'final':'upcoming')+'" href="https://ufl.virtualarena.app/matches/'+id+'" target="_blank" rel="noopener noreferrer">'+result+' · Match details ↗</a></article>'};
    });
    const byeTable=byes.map(bye=>'<tr class="schedule-bye"><td><strong>Round '+bye.round+'</strong><br><small>'+escapeHtml(bye.date)+'</small></td><td>'+clubLink(bye.team)+'</td><td>BYE</td><td>No match this round</td></tr>').join('');
    const byeCards=byes.map(bye=>'<article class="mobile-fixture schedule-bye"><header><strong>Round '+bye.round+'</strong><span>'+escapeHtml(bye.date)+'</span></header><div>'+clubLink(bye.team)+'</div><p>BYE · No match this round</p></article>').join('');
    const changeNote=week.calendarOverride&&week.scheduleReason?'<p class="sync-note">'+escapeHtml(week.scheduleReason)+'</p>':'';
    return '<details class="schedule-week" id="matchday-'+week.week+'" '+(opened?'open':'')+'><summary class="schedule-week-head"><span class="section-kicker">Matchday</span><h2 id="matchday-title-'+week.week+'">Matchday '+week.week+'</h2><p>'+escapeHtml(week.rounds?.map(r=>'Round '+r.round+' · '+(week.datePending?week.date:window.UFLTime?.format(r.scheduledAt*1000)||r.date)).join(' / ')||week.date)+'</p><small class="schedule-day-counts">'+complete+' final · '+missing+' missing · '+upcoming+' upcoming'+(byes.length?' · '+byes.length+' BYEs':'')+'</small></summary>'+changeNote+(rows.length||byes.length?'<div class="schedule-desktop-table table-wrap"><table><caption class="sr-only">Matchday '+week.week+' fixtures and results</caption><thead><tr><th>Round / kickoff</th><th>Home</th><th>Away</th><th>Result</th></tr></thead><tbody>'+rows.map(r=>r.table).join('')+byeTable+'</tbody></table></div><div class="schedule-mobile-matches">'+rows.map(r=>r.card).join('')+byeCards+'</div>':'<p class="matchday-empty">No fixtures for this team on this matchday. Try another matchday or select All teams.</p>')+'</details>';
  }).join('');
  const unavailable=selectedSeason.archived&&!selectedSeason.divisions[type];
  const empty=emptyState(unavailable?type+' was not contested in '+selectedSeason.label:'No published fixtures yet',unavailable?'There is no official schedule for this division and season.':'Fixtures will appear as Virtual Arena publishes them.');
  return pageHero('UFL '+selectedSeason.label+(selectedSeason.archived?' archive':''),data[0],data[1])+'<section class="section matchday-page" data-schedule-agenda-key="'+escapeHtml(agendaKey)+'">'+navigation+'<p class="sync-note">Official fixtures and results · synced from Virtual Arena. Two rounds per matchday; a BYE means no game in that round. Times use your display timezone preference; each kickoff includes its zone.</p>'+shortcuts+controls+'<div class="schedule-weeks">'+(weeks||(status?emptyState('No '+(status==='missing'?'missing results':status==='played'?'completed results':'upcoming matches'),'Choose another filter or matchday.'):empty))+'</div></section>';
}

function scheduleLandingTabs(active, seasonId = '2') {
  return `<div class="tabs schedule-tabs league-division-tabs"><a class="tab ${active==='6v6'?'active':''}" href="/schedules?season=${seasonId}&type=6v6" data-link>6v6</a><a class="tab ${active==='10v10'?'active':''}" href="/schedules?season=${seasonId}&type=10v10" data-link>10v10</a><a class="tab ${active==='events'?'active':''}" href="/schedules/community-events" data-link>Community Events</a><a class="tab ${active==='league-cup'?'active':''}" href="/schedules/league-cup" data-link>League Cup</a><a class="tab ${active==='byot'?'active':''}" href="/schedules/byot-tournaments" data-link>BYOT Tournaments</a></div>`;
}

function communityEventsPage() {
  return pageHero('Community calendar','Community Events Schedule','Draft nights, random squads, special formats, and the sort of ideas that sound even better after kickoff.') +
    `<section class="section schedule-landing">${scheduleLandingTabs('events')}<div id="published-events" data-destination="community-events">${emptyState('Checking the cookout calendar','Loading published community events…')}</div></section>`;
}

function leagueCupPage() {
  return pageHero('Road to silverware','League Cup Schedule','One bracket, no league-table excuses, and a trophy somebody will mention for the next five years.') +
    `<section class="section schedule-landing">${scheduleLandingTabs('league-cup')}<div id="published-events" data-destination="league-cup">${emptyState('Checking the engraver','Loading the published cup draw…')}</div></section>`;
}

function byotBuilder() {
  return `<section class="byot-builder" id="byot-builder" hidden><div class="byot-builder-head"><div><span class="section-kicker">Owner / admin tools</span><h2>Create the next BYOT tournament</h2><p>Set the field, groups, bracket and local kickoff time, then publish it directly to this schedule.</p></div><span class="season-chip season-chip-live">Protected</span></div><div class="byot-presets" aria-label="Reusable tournament configurations"><div><span class="section-kicker">Quick setup</span><strong>Reusable configurations</strong></div><button class="byot-preset" type="button" data-byot-preset="groups-8"><b>8 teams</b><span>2 groups of 4 · top 2 advance · semifinals</span></button><button class="byot-preset" type="button" data-byot-preset="league-12"><b>12 teams</b><span>4 league games · top 6 direct · next 4 play in</span></button></div><form id="byot-form"><div class="byot-fields"><label>Tournament name<input name="title" value="BYOT Tournament" maxlength="120" required></label><label>Date and kickoff<input name="startsAt" type="datetime-local" required></label><label>Team count<select name="teamCount"><option>4</option><option>6</option><option selected>8</option><option>9</option><option>12</option><option>15</option><option>16</option></select></label><label>Group count<select name="groupCount"><option value="1">1 · League phase</option><option>2</option><option>3</option><option>4</option><option>5</option></select></label><label>Format<select name="format"><option value="groups">Groups + knockout</option><option value="league">League phase + knockout</option><option value="knockout">Straight knockout</option></select></label><label>Advance per group<select name="qualifiers"><option>1</option><option selected>2</option></select></label><label>League games per team<select name="leagueGames"></select></label><label>League qualification<select name="qualificationPlan"></select></label></div><p class="byot-format-help">Group format supports balanced groups of two to four. League phase puts everyone in one table with the same guaranteed game count; the top teams qualify directly, the next teams enter seeded play-ins, and every available split produces a clean knockout bracket.</p><label class="byot-team-label">Team names <small>One per line. The list automatically follows the selected team count.</small><textarea name="teams" rows="8" placeholder="Pistoleros CF&#10;UFL Lyon&#10;Team 3&#10;Team 4" required></textarea></label><div class="button-row"><button class="button button-primary" type="submit">Save + publish BYOT →</button><button class="button button-secondary" type="button" id="byot-preview">Preview format</button></div><p class="byot-message" id="byot-message" aria-live="polite"></p><div id="byot-preview-board"></div></form></section>`;
}

const completedByotDefaults = [
  {id:'season-2-aggregate-preseason',title:'Finger Poppers FC win the Aggregate BYOT crown',eventDate:'2026-09-29',lifecycleStatus:'completed',champion:'Finger Poppers FC',finalist:'Swamp City FC',championScore:4,finalistScore:1,roster:['Luis','Bravo','John','LoTech','Klee','Cam','London','Bigs','DirtBradley','Ripp'],kicker:'Season 2 Preseason · Aggregate BYOT',image:'/assets/finger-poppers-fc-aggregate-champions.png',imageAlt:'Finger Poppers FC celebrating the Season 2 Aggregate BYOT Preseason Cup championship',imageKind:'photo',resultCopy:'Finger Poppers FC defeated Swamp City FC 4–1 to become the first Aggregate BYOT Preseason Cup champions of UFL Season 2.'},
  {id:'inaugural',title:'Pistoleros CF lift the first crown',eventDate:'2026-09-04',lifecycleStatus:'completed',champion:'Pistoleros CF',finalist:'UFL Lyon',championScore:5,finalistScore:2,roster:['Dez','Gucci','Dloww','Luis'],kicker:'Inaugural BYOT Tournament',image:'/assets/pistoleros-cf-byot-champions.png',imageAlt:'Pistoleros CF celebrating their inaugural 4v4 BYOT championship',imageKind:'photo'}
];

function completedByot(record=completedByotDefaults[0], editable=false) {
  const defaults=completedByotDefaults.find(item=>item.id===record.id)||record,item={...defaults,...record},date=new Date(`${item.eventDate}T12:00:00`),shortDate=date.toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'}),longDate=date.toLocaleDateString([],{month:'long',day:'numeric',year:'numeric'});
  const editorId=`byot-history-${item.id}`;
  const editor=editable?`<div class="byot-history-tools"><button class="tab" type="button" data-toggle-byot-history aria-expanded="false" aria-controls="${escapeHtml(editorId)}">Edit result</button></div><form class="byot-history-editor" id="${escapeHtml(editorId)}" data-byot-history="${escapeHtml(item.id)}" hidden><h3>Edit completed-event details</h3><div><label>Display title<input name="title" value="${escapeHtml(item.title)}" required></label><label>Date<input name="eventDate" type="date" value="${escapeHtml(item.eventDate)}" required></label><label>Status<select name="lifecycleStatus">${['upcoming','live','completed','archived'].map(status=>`<option value="${status}" ${status===item.lifecycleStatus?'selected':''}>${status}</option>`).join('')}</select></label><label>Champion<input name="champion" value="${escapeHtml(item.champion)}" required></label><label>Champion score<input name="championScore" type="number" min="0" max="99" value="${escapeHtml(item.championScore)}" required></label><label>Finalist<input name="finalist" value="${escapeHtml(item.finalist)}" required></label><label>Finalist score<input name="finalistScore" type="number" min="0" max="99" value="${escapeHtml(item.finalistScore)}" required></label><label>Winning roster<input name="roster" value="${escapeHtml((item.roster||[]).join(', '))}"></label></div><div class="button-row"><button class="button button-primary" type="submit">Save event details</button><button class="button button-secondary" type="button" data-cancel-byot-history>Cancel</button><span data-byot-history-message aria-live="polite"></span></div></form>`:'';
  const detail=`${item.resultCopy?`<p>${escapeHtml(item.resultCopy)}</p>`:''}${(item.roster||[]).length?`<p><strong>Winning roster:</strong> ${item.roster.map(escapeHtml).join(' · ')}</p>`:''}`;
  return `<details class="published-event byot-inaugural" data-published-event="${escapeHtml(item.id)}" open><summary class="published-event-head"><div><span class="section-kicker">${escapeHtml(item.kicker||'BYOT Tournament')}</span><h2>${escapeHtml(item.title)}</h2><strong class="event-winner">🏆 Champion: ${escapeHtml(item.champion)}</strong></div><div><span class="season-chip event-status-${escapeHtml(item.lifecycleStatus)}">${escapeHtml(item.lifecycleStatus)}</span><span class="season-chip season-chip-live">${escapeHtml(shortDate)}</span><i aria-hidden="true"></i></div></summary><div class="published-event-body">${eventShareTools({id:item.id,snapshot:{series:'byot'}},new URLSearchParams(window.location.search).get('event')===item.id)}<div class="byot-champion byot-champion-${escapeHtml(item.imageKind||'crest')}"><img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.imageAlt||`${item.champion} champions`)}" loading="lazy" decoding="async"><div><span class="section-kicker">Final · ${escapeHtml(longDate)}</span><h3>${escapeHtml(item.champion)} <b>${escapeHtml(item.championScore)}–${escapeHtml(item.finalistScore)}</b> ${escapeHtml(item.finalist)}</h3>${detail}</div></div>${editor}</div></details>`;
}

function byotTournamentsPage() {
  return pageHero('Recurring tournament series','BYOT Tournaments','Bring your own team, choose the format, and play from group stage to trophy night.') +
    `<section class="section schedule-landing">${scheduleLandingTabs('byot')}<div class="byot-series-intro"><div><span class="section-kicker">Bring Your Own Team</span><h2>Your squad. Your format. One champion.</h2></div><p>Published draws, local kickoff times, live brackets and completed champions all stay together here.</p></div><details class="byot-manage" hidden><summary>Manage · Create a BYOT tournament</summary>${byotBuilder()}</details><div id="byot-events"><div class="published-event-list">${completedByotDefaults.map(item=>completedByot(item)).join('')}</div></div></section>`;
}

const makeAggregateSeries = (id,home,away) => ({id,home,away,sideWinners:{one:'',three:'',six:''},tenHome:'',tenAway:'',goldenWinner:''});
const makeDefaultAggregateByotState = () => {
  const teams=Array.from({length:4},(_,index)=>`Team ${index+1}`);
  return {teams,rosters:Array.from({length:4},(_,teamIndex)=>Array.from({length:10},(_,playerIndex)=>`Player ${teamIndex*10+playerIndex+1}`)),semis:[makeAggregateSeries('semi-1',teams[0],teams[3]),makeAggregateSeries('semi-2',teams[1],teams[2])],final:null};
};
let aggregateByotState = makeDefaultAggregateByotState();

function aggregateSeriesScore(series) {
  return {home:Object.values(series.sideWinners).filter(value=>value==='home').length+(Number(series.tenHome)||0),away:Object.values(series.sideWinners).filter(value=>value==='away').length+(Number(series.tenAway)||0)};
}

function aggregateSeriesComplete(series) {
  return Object.values(series.sideWinners).every(Boolean)&&series.tenHome!==''&&series.tenAway!=='';
}

function aggregateSeriesWinner(series) {
  const score=aggregateSeriesScore(series);
  if(!aggregateSeriesComplete(series)) return '';
  if(score.home===score.away) return series.goldenWinner==='home'?series.home:series.goldenWinner==='away'?series.away:'';
  return score.home>score.away?series.home:series.away;
}

function aggregateSeriesCard(series,title) {
  const score=aggregateSeriesScore(series),advancing=aggregateSeriesWinner(series),tie=aggregateSeriesComplete(series)&&score.home===score.away;
  const sideLabels={one:'1v1',three:'3v3',six:'6v6'};
  return `<article class="aggregate-series-card" data-aggregate-series="${escapeHtml(series.id)}"><header><div><span class="section-kicker">${escapeHtml(title)}</span><h3>${escapeHtml(series.home)} <i>vs</i> ${escapeHtml(series.away)}</h3></div><strong class="${advancing?'aggregate-complete':'aggregate-pending'}">${advancing?`${escapeHtml(advancing)} advances`:tie?'Golden goal required':'In progress'}</strong></header><div class="aggregate-side-events">${Object.entries(sideLabels).map(([side,label])=>`<div><b>${label}</b><button class="${series.sideWinners[side]==='home'?'selected':''}" type="button" data-aggregate-side="${side}" data-winner="home">${escapeHtml(series.home)}</button><button class="${series.sideWinners[side]==='away'?'selected':''}" type="button" data-aggregate-side="${side}" data-winner="away">${escapeHtml(series.away)}</button><small>Winner +1</small></div>`).join('')}</div><div class="aggregate-ten-score"><b>10v10 final</b><label>${escapeHtml(series.home)}<input aria-label="${escapeHtml(series.home)} 10v10 score" inputmode="numeric" maxlength="2" value="${escapeHtml(series.tenHome)}" data-aggregate-score="home"></label><i>–</i><label><input aria-label="${escapeHtml(series.away)} 10v10 score" inputmode="numeric" maxlength="2" value="${escapeHtml(series.tenAway)}" data-aggregate-score="away">${escapeHtml(series.away)}</label></div><div class="aggregate-total"><span>Aggregate</span><strong>${escapeHtml(series.home)} ${score.home}–${score.away} ${escapeHtml(series.away)}</strong>${tie?`<div class="aggregate-golden"><span>Golden goal winner</span><button class="${series.goldenWinner==='home'?'selected':''}" type="button" data-aggregate-golden="home">${escapeHtml(series.home)}</button><button class="${series.goldenWinner==='away'?'selected':''}" type="button" data-aggregate-golden="away">${escapeHtml(series.away)}</button></div>`:''}</div></article>`;
}

function aggregateByotPage() {
  const embedded = new URLSearchParams(window.location.search).get('embed') === '1';
  const rosters=aggregateByotState.teams.map((team,teamIndex)=>`<article><label class="aggregate-team-name"><span>Team name</span><input aria-label="Team ${teamIndex+1} name" value="${escapeHtml(team)}" data-aggregate-team="${teamIndex}"></label><div class="aggregate-player-list">${aggregateByotState.rosters[teamIndex].map((name,index)=>`<label><span>${String(index+1).padStart(2,'0')}</span><input aria-label="Team ${teamIndex+1} player ${index+1}" value="${escapeHtml(name)}" data-aggregate-player="${teamIndex}:${index}"></label>`).join('')}</div><small>1 to 1v1 · 3 to 3v3 · 6 to 6v6 · all return for 10v10</small></article>`).join('');
  return (embedded?'':pageHero('Unc Wheel · game-night tools','Aggregate BYOT','A custom four-match knockout format—not an official end-of-season tournament.'))+`<section class="section aggregate-byot-page">${embedded?'':'<a class="button button-secondary" href="/wheel" data-link>← Back to Unc Wheel</a>'}<div class="aggregate-intro"><div><span class="section-kicker">Four-team pilot</span><h2>40 players. Four games per matchup. One aggregate winner.</h2></div><button class="button button-secondary" type="button" id="aggregate-reset">Reset bracket</button></div><div class="aggregate-rules"><span><b>1</b> 1v1, 3v3 and 6v6 wins are each worth one goal.</span><span><b>2</b> Every 10v10 goal counts directly.</span><span><b>3</b> A level aggregate creates a golden-goal match.</span></div><div class="aggregate-rosters"><header><span class="section-kicker">Four squads</span><strong>10 players per team · 40 total</strong></header>${rosters}</div><div id="aggregate-byot-board"></div></section>`;
}

function findAggregateSeries(id) {
  return [...aggregateByotState.semis,aggregateByotState.final].find(series=>series?.id===id);
}

function renameAggregateTeam(index,name) {
  const previous=aggregateByotState.teams[index];
  aggregateByotState.teams[index]=name;
  [...aggregateByotState.semis,aggregateByotState.final].filter(Boolean).forEach(series=>{if(series.home===previous) series.home=name;if(series.away===previous) series.away=name;});
}

function renderAggregateByotBoard() {
  const root=document.querySelector('#aggregate-byot-board');
  if(!root) return;
  const finalists=aggregateByotState.semis.map(aggregateSeriesWinner);
  root.innerHTML=`<div class="aggregate-bracket"><div class="aggregate-round"><h3>Semifinals</h3>${aggregateByotState.semis.map((series,index)=>aggregateSeriesCard(series,`Semifinal ${index+1}`)).join('')}</div><div class="aggregate-round aggregate-final"><h3>Final</h3>${aggregateByotState.final?aggregateSeriesCard(aggregateByotState.final,'Aggregate BYOT Final'):`<div class="aggregate-final-placeholder"><p>Complete both semifinal aggregates to reveal the final.</p><button class="button button-primary" type="button" id="aggregate-create-final" ${finalists.every(Boolean)?'':'disabled'}>Create final</button></div>`}</div></div>`;
  root.querySelectorAll('[data-aggregate-side]').forEach(button=>button.addEventListener('click',()=>{const series=findAggregateSeries(button.closest('[data-aggregate-series]').dataset.aggregateSeries);series.sideWinners[button.dataset.aggregateSide]=button.dataset.winner;renderAggregateByotBoard();}));
  root.querySelectorAll('[data-aggregate-score]').forEach(input=>input.addEventListener('input',()=>{const series=findAggregateSeries(input.closest('[data-aggregate-series]').dataset.aggregateSeries);series[input.dataset.aggregateScore==='home'?'tenHome':'tenAway']=input.value.replace(/\D/g,'');renderAggregateByotBoard();}));
  root.querySelectorAll('[data-aggregate-golden]').forEach(button=>button.addEventListener('click',()=>{const series=findAggregateSeries(button.closest('[data-aggregate-series]').dataset.aggregateSeries);series.goldenWinner=button.dataset.aggregateGolden;renderAggregateByotBoard();}));
  root.querySelector('#aggregate-create-final')?.addEventListener('click',()=>{if(finalists.every(Boolean)){aggregateByotState.final=makeAggregateSeries('final',finalists[0],finalists[1]);renderAggregateByotBoard();}});
}

function eventMatches(snapshot) {
  if (snapshot?.kind === 'draw') return [];
  const groupFixtures = snapshot?.groupStage?.fixtures || [];
  const groupRounds = [...new Set(groupFixtures.map(match => match.groupIndex))].flatMap(index =>
    UFLTournaments.fixtureRounds(groupFixtures.filter(match => match.groupIndex === index), snapshot.groupStage.groups?.[index])
      .map(round=>({ ...round, label:'Group '+String.fromCharCode(65+index)+' · Round '+round.number }))
  ).sort((a,b)=>a.number-b.number);
  const leagueRounds = UFLTournaments.fixtureRounds(snapshot?.leagueSnapshot?.fixtures || [],snapshot?.names)
    .map(round=>({ ...round, label:'League · Round '+round.number }));
  const playIns = [...(snapshot?.leagueSnapshot?.playoffs||[]),...(snapshot?.qualifyingPlayoffs||[])];
  const bracket = (snapshot?.rounds || []).flatMap((round, index, rounds) => round.map(match => ({
    ...match, label: index === rounds.length - 1 ? 'Final' : 'Knockout · Round '+(index+1)
  })));
  return [
    ...[...groupRounds,...leagueRounds].flatMap(round=>round.matches.map(match=>({...match,label:round.label}))),
    ...playIns.map(match=>({...match,label:'Qualification playoff'})),
    ...bracket,
  ];
}

function eventWinner(snapshot) {
  const rounds = snapshot?.rounds || [];
  return rounds.length ? rounds[rounds.length - 1]?.[0]?.winner : null;
}

function eventSchedulePath(event) {
  if (event?.snapshot?.series === 'byot' || event?.id === 'inaugural') return '/schedules/byot-tournaments';
  return event?.destination === 'league-cup' ? '/schedules/league-cup' : '/schedules/community-events';
}

function eventSharePath(event) {
  return `${eventSchedulePath(event)}?event=${encodeURIComponent(event.id)}`;
}

function eventShareTools(event, includeAll=false) {
  return `<div class="event-share-tools"><button class="tab" type="button" data-share-event="${escapeHtml(eventSharePath(event))}">Copy tournament link</button>${includeAll?`<a class="tab" href="${eventSchedulePath(event)}" data-link>View all tournaments</a>`:''}</div>`;
}

function requestedEvent(items) {
  const requested = new URLSearchParams(window.location.search).get('event');
  if (!requested) return { events: items, focused: false };
  const match = items.find(item => item.id === requested);
  return match ? { events: [match], focused: true } : { events: items, focused: false };
}

function wireEventShareButtons(root=document) {
  root.querySelectorAll('[data-share-event]').forEach(button=>{
    if(button.dataset.shareBound) return;
    button.dataset.shareBound='true';
    button.addEventListener('click',async()=>{
    const url=new URL(button.dataset.shareEvent,window.location.origin).href;
    try { await navigator.clipboard.writeText(url); button.textContent='Link copied'; }
    catch { window.prompt('Copy this tournament link:',url); }
    });
  });
}

function publicGroupTable(group, fixtures) {
  const rows = new Map(group.map(name => [name, { name, played: 0, difference: 0, points: 0 }]));
  fixtures.forEach(match => {
    if (match.homeScore === '' || match.awayScore === '') return;
    const home = rows.get(match.home), away = rows.get(match.away);
    if (!home || !away) return;
    const hs = Number(match.homeScore), as = Number(match.awayScore);
    home.played++; away.played++; home.difference += hs-as; away.difference += as-hs;
    if (hs === as) { home.points++; away.points++; } else if (hs > as) home.points += 3; else away.points += 3;
  });
  return [...rows.values()].sort((a,b) => b.points-a.points || b.difference-a.difference || a.name.localeCompare(b.name));
}

function publicLeagueTable(names, fixtures) {
  const rows = new Map((names || []).filter(Boolean).map(name => [name,{name,played:0,won:0,drawn:0,lost:0,difference:0,points:0}]));
  (fixtures || []).forEach(match=>{
    if(match.homeScore==='' || match.awayScore==='' || match.homeScore==null || match.awayScore==null) return;
    const home=rows.get(match.home),away=rows.get(match.away); if(!home||!away) return;
    const hs=Number(match.homeScore),as=Number(match.awayScore); home.played++; away.played++; home.difference+=hs-as; away.difference+=as-hs;
    if(hs===as){home.drawn++;away.drawn++;home.points++;away.points++;}else if(hs>as){home.won++;away.lost++;home.points+=3;}else{away.won++;home.lost++;away.points+=3;}
  });
  return [...rows.values()].sort((a,b)=>b.points-a.points||b.difference-a.difference||a.name.localeCompare(b.name));
}

function publicGroupFixtures(group,index,doubleRound=false) {
  return UFLTournaments.attachRounds(group.flatMap((home,homeIndex)=>group.slice(homeIndex+1).flatMap((away,awayIndex)=>{
    const first={id:`public-g${index}-${homeIndex}-${awayIndex}-1`,groupIndex:index,home,away,homeScore:'',awayScore:''};
    return doubleRound?[first,{...first,id:`${first.id}-2`,home:away,away:home}]:[first];
  })),group);
}

function editableScore(match, editable, compact=false) {
  const value = side => match[`${side}Score`] ?? '';
  if (!editable) return compact
    ? `<b class="event-inline-score event-inline-score-readonly"><span>${value('home') !== '' ? escapeHtml(String(value('home'))) : '–'}</span><em>–</em><span>${value('away') !== '' ? escapeHtml(String(value('away'))) : '–'}</span></b>`
    : `<b>${value('home') !== '' ? `${escapeHtml(String(value('home')))}–${escapeHtml(String(value('away')))}` : 'TBD'}</b>`;
  const disabled=!match.home||!match.away||match.home==='TBD'||match.away==='TBD'?' disabled':'';
  const fields=`<input data-event-score data-match-id="${escapeHtml(match.id)}" data-score-side="home" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" aria-label="${escapeHtml(match.home||'Home')} score" value="${escapeHtml(value('home'))}"${disabled}><span>–</span><input data-event-score data-match-id="${escapeHtml(match.id)}" data-score-side="away" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" aria-label="${escapeHtml(match.away||'Away')} score" value="${escapeHtml(value('away'))}"${disabled}>`;
  return compact ? `<b class="event-inline-score">${fields}</b>` : `<b class="event-bracket-score">${fields}</b>`;
}

function normalizedScoreInput(value) {
  const digits=String(value??'').replace(/\D/g,'').slice(0,2);
  return digits===''?'':Math.max(0,Math.min(99,Number(digits)));
}

function publicMatch(match, label, editable=false, bracketSlot=false) {
  const content=`<div class="event-bracket-match"><small>${escapeHtml(label)}</small><span class="${match.winner === match.home ? 'winner' : ''}" title="${escapeHtml(match.home || 'TBD')}">${escapeHtml(match.home || 'TBD')}</span>${editableScore(match,editable)}<span class="${match.winner === match.away ? 'winner' : ''}" title="${escapeHtml(match.away || 'TBD')}">${escapeHtml(match.away || 'TBD')}</span></div>`;
  return bracketSlot?`<div class="event-bracket-slot">${content}</div>`:content;
}

function eventFixtureRounds(matches, names, editable, rowClass) {
  const rounds = UFLTournaments.fixtureRounds(matches, names);
  const next = rounds.find(round => round.scored < round.matches.length)?.number ?? rounds[0]?.number;
  return '<div class="event-fixture-rounds">'+rounds.map(round => `<details class="event-fixture-round" ${editable || round.number === next ? 'open' : ''}><summary><strong>Round ${round.number}</strong><span>${round.scored} of ${round.matches.length} scored</span></summary><div class="${rowClass}">${round.matches.map(match=>`<div><span title="${escapeHtml(match.home)}">${escapeHtml(match.home)}</span>${editableScore(match,editable,true)}<span title="${escapeHtml(match.away)}">${escapeHtml(match.away)}</span></div>`).join('')}</div>${round.byes.length ? `<p class="event-round-byes">Bye: ${escapeHtml(round.byes.join(', '))}</p>` : ''}</details>`).join('')+'</div>';
}

function eventBoard(snapshot, editable=false) {
  if (snapshot?.kind === 'draw') {
    return `<div class="event-roster-grid">${(snapshot.session?.teams || []).map(team => `<article><h3>${escapeHtml(team.name)}</h3><p>${(team.playerIds || []).map(id => snapshot.session.players.find(player => player.id === id)?.name).filter(Boolean).map(escapeHtml).join(' · ') || 'Roster pending'}</p></article>`).join('')}</div>`;
  }
  const columns = [];
  const roundColumns = [];
  let leagueColumn = '';
  let qualificationColumn = '';
  let groups = snapshot?.groupStage?.groups || snapshot?.groupSetup || [];
  if(snapshot?.format==='groups' && !groups.length && snapshot?.names?.length) {
    const count=Math.max(2,Number(snapshot.groupCount)||2); groups=Array.from({length:count},()=>[]);
    snapshot.names.filter(Boolean).forEach((name,index)=>groups[index%count].push(name));
  }
  groups.forEach((group, index) => {
    const savedFixtures = (snapshot.groupStage?.fixtures || []).filter(match => match.groupIndex === index);
    const fixtures = savedFixtures.length ? savedFixtures : publicGroupFixtures(group,index,Boolean(snapshot.doubleElimination));
    const table = publicGroupTable(group, fixtures);
    columns.push(`<section class="event-stage-column group-column"><h3>Group ${String.fromCharCode(65+index)}</h3><div class="event-group-table"><div class="event-table-head"><b>#</b><strong>Team</strong><span>P</span><span>GD</span><span>Pts</span></div>${table.map((row, place) => `<div><b>${place+1}</b><strong>${escapeHtml(row.name)}</strong><span>${row.played}</span><span>${row.difference > 0 ? '+' : ''}${row.difference}</span><span>${row.points}</span></div>`).join('')}</div><h4>Matches</h4>${eventFixtureRounds(fixtures,group,editable,'event-group-matches')}</section>`);
  });
  if(snapshot?.qualifyingPlayoffs?.length) qualificationColumn=`<section class="event-stage-column knockout-column qualification-column"><h3>Final qualifiers</h3><div class="event-stage-matches">${snapshot.qualifyingPlayoffs.map(match=>publicMatch(match,'Play-in',editable)).join('')}</div><div class="event-stage-placeholder compact-placeholder"><p>Lowest qualifying seeds play for the remaining bracket places.</p></div></section>`;
  if(snapshot?.format==='league' && snapshot?.leagueSnapshot) {
    const league=snapshot.leagueSnapshot,table=publicLeagueTable(snapshot.names,league.fixtures);
    leagueColumn=`<section class="event-stage-column event-league-column"><h3>League standings</h3><div class="event-league-table"><div class="event-table-head"><b>#</b><strong>Team</strong><span>P</span><span>W</span><span>D</span><span>L</span><span>GD</span><span>Pts</span></div>${table.map((row,index)=>`<div class="${index<league.directPlaces?'direct':index<league.directPlaces+league.playoffPlaces?'playoff':''}"><b>${index+1}</b><strong title="${escapeHtml(row.name)}">${escapeHtml(row.name)}</strong><span>${row.played}</span><span>${row.won}</span><span>${row.drawn}</span><span>${row.lost}</span><span>${row.difference>0?'+':''}${row.difference}</span><b>${row.points}</b></div>`).join('')}</div><div class="qualification-key"><span>Top ${league.directPlaces} direct</span><span>Next ${league.playoffPlaces} to playoff</span></div><h4>League matches</h4>${eventFixtureRounds(league.fixtures||[],snapshot.names,editable,'event-league-fixtures')}</section>`;
    qualificationColumn=`<section class="event-stage-column knockout-column qualification-column"><h3>Qualification playoffs</h3>${league.playoffs?.length?`<div class="event-stage-matches">${league.playoffs.map(match=>publicMatch(match,'Playoff',editable)).join('')}</div>`:`<div class="event-stage-placeholder"><strong>${league.playoffPlaces||0} playoff places</strong><p>Matchups appear when the league phase is complete.</p></div>`}</section>`;
  }
  (snapshot?.rounds || []).forEach((round, index, rounds) => {
    const remaining = rounds.length-index;
    const title = remaining === 1 ? 'Final' : remaining === 2 ? 'Semifinals' : remaining === 3 ? 'Quarterfinals' : `KO round ${index+1}`;
    const roundColumn=`<section class="event-stage-column knockout-column event-round-${index + 1} event-round-size-${round.length}"><h3>${title}</h3><div class="event-stage-matches">${round.map(match => publicMatch(match, title, editable, true)).join('')}</div></section>`;
    roundColumns.push(roundColumn);
  });
  if((snapshot?.format==='groups'||snapshot?.format==='league') && !(snapshot?.rounds||[]).length) columns.push(`<section class="event-stage-column knockout-column"><h3>Knockout bracket</h3><div class="event-stage-placeholder"><strong>Awaiting qualifiers</strong><p>The bracket will appear here automatically when it is created in the event builder.</p></div></section>`);
  const winner = eventWinner(snapshot);
  const champion=roundColumns.length?`<aside class="event-champion-panel"><small>Match centre</small><h3>Winner</h3><div><span>🏆</span><strong>${escapeHtml(winner||'To be decided')}</strong></div></aside>`:'';
  const bracketFlow=roundColumns.length?`<div class="event-knockout-flow"><div class="event-opening-stack">${roundColumns[0]}${qualificationColumn}</div>${roundColumns.length>2?roundColumns.slice(1,-1).join(''):''}<div class="event-final-stack">${roundColumns.length>1?roundColumns.at(-1):''}${champion}</div></div>`:'';
  if(snapshot?.format==='league') return `<div class="event-tournament-board event-board-league">${leagueColumn}${bracketFlow}</div>`;
  return `<div class="event-tournament-board">${columns.join('')}${bracketFlow?`<div class="event-knockout-flow-wide">${bracketFlow}</div>`:''}</div>`;
}

function allCompetitionMatches(snapshot) {
  return [
    ...(snapshot?.groupStage?.fixtures||[]),
    ...(snapshot?.leagueSnapshot?.fixtures||[]),
    ...(snapshot?.leagueSnapshot?.playoffs||[]),
    ...(snapshot?.qualifyingPlayoffs||[]),
    ...(snapshot?.rounds||[]).flat()
  ];
}

function assignCompetitionMatch(match,home,away) {
  if(match.home!==home||match.away!==away) Object.assign(match,{home,away,homeScore:'',awayScore:'',winner:''});
}

function decideCompetitionMatch(match) {
  if(match.homeScore===''||match.awayScore===''||Number(match.homeScore)===Number(match.awayScore)) return void (match.winner='');
  match.winner=Number(match.homeScore)>Number(match.awayScore)?match.home:match.away;
}

function recalculateCompetition(snapshot) {
  let qualifiers=null;
  if(snapshot?.format==='league'&&snapshot.leagueSnapshot) {
    const league=snapshot.leagueSnapshot,table=publicLeagueTable(snapshot.names,league.fixtures);
    league.playoffs.forEach((match,index)=>{
      assignCompetitionMatch(match,table[league.directPlaces+index]?.name||'TBD',table[league.directPlaces+league.playoffPlaces-1-index]?.name||'TBD');
      decideCompetitionMatch(match);
    });
    qualifiers=[...table.slice(0,league.directPlaces).map(row=>row.name),...league.playoffs.map(match=>match.winner||'TBD')];
  } else if(snapshot?.format==='groups'&&snapshot.groupStage) {
    const ranked=(snapshot.groupStage.groups||snapshot.groupSetup||[]).flatMap((group,groupIndex)=>publicGroupTable(group,snapshot.groupStage.fixtures.filter(match=>match.groupIndex===groupIndex)).slice(0,snapshot.qualifiers).map((row,rank)=>({...row,rank})));
    ranked.sort((a,b)=>a.rank-b.rank||b.points-a.points||b.difference-a.difference||a.name.localeCompare(b.name));
    const bracketSize=snapshot.rounds?.[0]?.length*2||0,playIns=snapshot.qualifyingPlayoffs||[],directCount=Math.max(0,bracketSize-playIns.length);
    playIns.forEach((match,index)=>{
      const pool=ranked.slice(directCount);
      assignCompetitionMatch(match,pool[index]?.name||'TBD',pool[pool.length-1-index]?.name||'TBD');
      decideCompetitionMatch(match);
    });
    qualifiers=[...ranked.slice(0,directCount).map(row=>row.name),...playIns.map(match=>match.winner||'TBD')];
  }
  const firstRound=snapshot.rounds?.[0]||[];
  if(qualifiers) firstRound.forEach((match,index)=>assignCompetitionMatch(match,qualifiers[index]||'TBD',qualifiers[qualifiers.length-1-index]||'TBD'));
  firstRound.forEach(decideCompetitionMatch);
  for(let roundIndex=1;roundIndex<(snapshot.rounds||[]).length;roundIndex++) snapshot.rounds[roundIndex].forEach((match,index)=>{
    const previous=snapshot.rounds[roundIndex-1];
    assignCompetitionMatch(match,previous[index*2]?.winner||'TBD',previous[index*2+1]?.winner||'TBD');
    decideCompetitionMatch(match);
  });
}

async function hydratePublishedEvents() {
  const root = document.querySelector('#published-events');
  if (!root) return;
  try {
    const [response,session] = await Promise.all([fetch(`/api/events?destination=${root.dataset.destination}`),getAuthState()]);
    if (!response.ok) throw new Error();
    const data = await response.json();
    const visibleEvents = root.dataset.destination === 'community-events' ? data.events.filter(item=>item.snapshot?.series!=='byot') : data.events;
    if (!visibleEvents.length) return void (root.innerHTML = emptyState(root.dataset.destination === 'league-cup' ? 'The bracket is still at the engraver' : 'The cookout calendar is warming up', 'No event has been published here yet.'));
    const mayEdit=session.authenticated&&['owner','admin'].includes(session.user?.role);
    const paint=()=>{
      const view=requestedEvent(visibleEvents);
      root.innerHTML = `<div class="published-event-list">${view.events.map(item => {
        const winner = eventWinner(item.snapshot);
        const date = item.startsAt ? window.UFLTime?.format(item.startsAt)||new Date(item.startsAt).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : 'Time to be announced';
        const controls=mayEdit?`<div class="event-results-actions"><button class="button button-primary" type="button" data-save-event-results="${escapeHtml(item.id)}">Save live results</button><span data-event-results-message="${escapeHtml(item.id)}" aria-live="polite">Enter scores above; tables and winners recalculate automatically.</span></div>`:'';
        return `<details class="published-event" data-published-event="${escapeHtml(item.id)}" open><summary class="published-event-head"><div><span class="section-kicker">${escapeHtml(item.format.replaceAll('-', ' '))}</span><h2>${escapeHtml(item.title)}</h2>${winner ? `<strong class="event-winner">🏆 Winner: ${escapeHtml(winner)}</strong>` : ''}</div><div><span class="season-chip event-status-${escapeHtml(item.lifecycleStatus)}">${escapeHtml(item.lifecycleStatus)}</span><span class="season-chip season-chip-live">${escapeHtml(date)}</span><i aria-hidden="true"></i></div></summary><div class="published-event-body">${eventShareTools(item,view.focused)}${eventBoard(item.snapshot,mayEdit)}${controls}</div></details>`;
      }).join('')}</div>`;
      wireEventShareButtons(root);
      root.querySelectorAll('[data-event-score]').forEach(input=>input.addEventListener('change',()=>{
        const item=visibleEvents.find(event=>event.id===input.closest('[data-published-event]')?.dataset.publishedEvent);
        const match=allCompetitionMatches(item?.snapshot).find(candidate=>candidate.id===input.dataset.matchId);
        if(!match)return;
        match[`${input.dataset.scoreSide}Score`]=normalizedScoreInput(input.value);
        recalculateCompetition(item.snapshot);
        paint();
      }));
      root.querySelectorAll('[data-save-event-results]').forEach(button=>button.addEventListener('click',async()=>{
        const item=visibleEvents.find(event=>event.id===button.dataset.saveEventResults),message=root.querySelector(`[data-event-results-message="${button.dataset.saveEventResults}"]`);
        button.disabled=true;if(message)message.textContent='Saving results…';
        const save=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,title:item.title,destination:item.destination,format:item.format,startsAt:item.startsAt,status:'published',snapshot:item.snapshot})});
        if(save.ok){if(message)message.textContent='Live results saved.';button.disabled=false;}else{const result=await save.json().catch(()=>({}));if(message)message.textContent=result.error||'Unable to save results.';button.disabled=false;}
      }));
    };
    paint();
  } catch { root.innerHTML = emptyState('Schedule temporarily unavailable','The published event list could not be loaded. Please try again shortly.'); }
}

function balancedLeagueFixtures(names,gamesPerTeam) {
  return UFLTournaments.leagueFixtures(names,gamesPerTeam,(home,away)=>({
    id:`byot-league-${Math.min(home,away)}-${Math.max(home,away)}`,home:names[home],away:names[away],homeScore:'',awayScore:''
  }));
}

function makeByotSnapshot(form) {
  const count = Number(form.elements.teamCount.value);
  const names = form.elements.teams.value.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);
  if (names.length !== count) throw new Error(`Enter exactly ${count} team names.`);
  const format = form.elements.format.value;
  if(format==='league') {
    const [directPlaces,playoffPlaces]=form.elements.qualificationPlan.value.split(':').map(Number);
    const gamesPerTeam=Number(form.elements.leagueGames.value);
    const bracketSize=directPlaces+playoffPlaces/2;
    if(!directPlaces||playoffPlaces<0||directPlaces+playoffPlaces>count||(bracketSize&(bracketSize-1))) throw new Error('Choose a valid league qualification split.');
    if(!gamesPerTeam||gamesPerTeam>=count||(count*gamesPerTeam)%2) throw new Error('Choose a valid guaranteed game count.');
    const fixtures=balancedLeagueFixtures(names,gamesPerTeam),playoffs=Array.from({length:playoffPlaces/2},(_,index)=>({id:`byot-league-playoff-${index}`,home:`League seed ${directPlaces+1+index}`,away:`League seed ${directPlaces+playoffPlaces-index}`,homeScore:'',awayScore:'',winner:''}));
    const rounds=[];
    for(let matchCount=bracketSize/2,roundIndex=0;matchCount>=1;matchCount/=2,roundIndex++) rounds.push(Array.from({length:matchCount},(_,index)=>({id:`byot-ko-${roundIndex}-${index}`,home:'TBD',away:'TBD',homeScore:'',awayScore:'',winner:''})));
    return {series:'byot',kind:'competition',format:'league',names,groupCount:1,gamesPerTeam,leagueSnapshot:{fixtures,directPlaces,playoffPlaces,playoffs},qualifyingPlayoffs:[],rounds};
  }
  const groupCount = Math.min(Number(form.elements.groupCount.value), Math.max(1, Math.floor(count/2)));
  const groupSetup = Array.from({length:groupCount},()=>[]);
  names.forEach((name,index)=>groupSetup[index%groupCount].push(name));
  if (format === 'groups' && groupSetup.some(group=>group.length<2)) throw new Error('Each group needs at least two teams. Reduce the group count.');
  if (format === 'groups' && count % groupCount !== 0) throw new Error('Choose a group count that divides the teams evenly.');
  if (format === 'groups' && groupSetup.some(group=>group.length>4)) throw new Error('BYOT groups support two to four teams each.');
  if (format === 'knockout' && (count & (count-1))) throw new Error('Straight knockout requires 4, 8, or 16 teams.');
  const fixtures = format === 'groups' ? groupSetup.flatMap((group,index)=>publicGroupFixtures(group,index)) : [];
  const qualifiers = format === 'groups' ? Math.min(Number(form.elements.qualifiers.value), Math.min(...groupSetup.map(group=>group.length))) : count;
  const qualifiedCount = format === 'groups' ? groupCount*qualifiers : count;
  const bracketSize = 2 ** Math.floor(Math.log2(qualifiedCount));
  const playInCount = qualifiedCount-bracketSize;
  const qualifyingPlayoffs = Array.from({length:playInCount},(_,index)=>({id:`byot-play-in-${index}`,home:'Best placed qualifier',away:'Best placed qualifier',homeScore:'',awayScore:'',winner:''}));
  const rounds=[];
  for(let matchCount=Math.floor(bracketSize/2),roundIndex=0;matchCount>=1;matchCount=Math.floor(matchCount/2),roundIndex++) rounds.push(Array.from({length:matchCount},(_,index)=>({id:`byot-ko-${roundIndex}-${index}`,home:roundIndex===0&&format==='knockout'?names[index*2]:'TBD',away:roundIndex===0&&format==='knockout'?names[index*2+1]:'TBD',homeScore:'',awayScore:'',winner:''})));
  return {series:'byot',kind:'competition',format:format==='groups'?'groups':'knockout',names,groupCount,qualifiers,groupSetup:format==='groups'?groupSetup:[],groupStage:format==='groups'?{groups:groupSetup,fixtures}:undefined,qualifyingPlayoffs,rounds};
}

async function hydrateByotPage() {
  const eventsRoot=document.querySelector('#byot-events');
  if(!eventsRoot) return;
  const state=await getAuthState(),mayEdit=state.authenticated&&['owner','admin'].includes(state.user.role);
  let history=completedByotDefaults;
  let events=[];
  try {
    const [response,historyResponse]=await Promise.all([fetch('/api/events?destination=community-events'),fetch('/api/byot-history')]),data=await response.json(),historyData=await historyResponse.json();
    events=response.ok?data.events.filter(event=>event.snapshot?.series==='byot'):[];
    if(historyResponse.ok&&historyData.records?.length) history=completedByotDefaults.map(defaults=>({...defaults,...(historyData.records.find(record=>record.id===defaults.id)||{})}));
    const resultControls=item=>mayEdit?`<div class="event-results-actions"><button class="button button-primary" type="button" data-save-event-results="${escapeHtml(item.id)}">Save live results</button><button class="button button-secondary danger-action" type="button" data-delete-byot-event="${escapeHtml(item.id)}">Delete event</button><span data-event-results-message aria-live="polite">Enter scores above; tables and winners recalculate automatically.</span></div>`:'';
    const requested=new URLSearchParams(window.location.search).get('event'),view=requestedEvent(events);
    const historyIds=new Set(history.map(item=>item.id)),showHistory=!requested||historyIds.has(requested);
    const cards=(historyIds.has(requested)?[]:view.events).map(item=>{const date=item.startsAt?window.UFLTime?.format(item.startsAt)||new Date(item.startsAt).toLocaleString([],{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'Time to be announced';return `<details class="published-event" data-published-event="${escapeHtml(item.id)}" open><summary class="published-event-head"><div><span class="section-kicker">BYOT Tournament</span><h2>${escapeHtml(item.title)}</h2></div><div><span class="season-chip event-status-${escapeHtml(item.lifecycleStatus)}">${escapeHtml(item.lifecycleStatus)}</span><span class="season-chip season-chip-live">${escapeHtml(date)}</span><i aria-hidden="true"></i></div></summary><div class="published-event-body">${eventShareTools(item,view.focused)}${eventBoard(item.snapshot,mayEdit)}${resultControls(item)}</div></details>`;}).join('');
    const historyCards=showHistory?history.filter(item=>!requested||item.id===requested).map(item=>completedByot(item,mayEdit)).join(''):'';
    eventsRoot.innerHTML=`<div class="published-event-list">${cards}${historyCards}</div>`;
    wireEventShareButtons(eventsRoot);
    const wireCard=(card,item)=>{
      card.querySelectorAll('[data-event-score]').forEach(input=>input.addEventListener('change',()=>{
        const match=allCompetitionMatches(item.snapshot).find(candidate=>candidate.id===input.dataset.matchId);if(!match)return;
        match[`${input.dataset.scoreSide}Score`]=normalizedScoreInput(input.value);
        recalculateCompetition(item.snapshot);
        const body=card.querySelector('.published-event-body');body.innerHTML=`${eventShareTools(item,Boolean(new URLSearchParams(window.location.search).get('event')))}${eventBoard(item.snapshot,true)}${resultControls(item)}`;wireCard(card,item);
      }));
      wireEventShareButtons(card);
      card.querySelector('[data-save-event-results]')?.addEventListener('click',async event=>{
        const button=event.currentTarget,message=card.querySelector('[data-event-results-message]');button.disabled=true;message.textContent='Saving results…';
        const save=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,title:item.title,destination:item.destination,format:item.format,startsAt:item.startsAt,status:'published',snapshot:item.snapshot})});
        if(save.ok)message.textContent='Live results saved.';else{const result=await save.json().catch(()=>({}));message.textContent=result.error||'Unable to save results.';}button.disabled=false;
      });
      card.querySelector('[data-delete-byot-event]')?.addEventListener('click',async event=>{
        if(!window.confirm(`Delete ${item.title}? This permanently removes the published event and all of its saved results.`))return;
        const button=event.currentTarget,message=card.querySelector('[data-event-results-message]');button.disabled=true;message.textContent='Deleting event…';
        const response=await fetch(`/api/admin/events?id=${encodeURIComponent(item.id)}`,{method:'DELETE',credentials:'same-origin'});
        if(response.ok){history.replaceState({},'',eventSchedulePath(item));render();}else{const result=await response.json().catch(()=>({}));message.textContent=result.error||'Unable to delete this event.';button.disabled=false;}
      });
    };
    events.forEach(item=>{const card=eventsRoot.querySelector(`[data-published-event="${item.id}"]`);if(card)wireCard(card,item);});
  } catch { eventsRoot.innerHTML=`<div class="published-event-list">${history.map(item=>completedByot(item,mayEdit)).join('')}</div>`; }
  wireEventShareButtons(eventsRoot);

  document.querySelectorAll('[data-toggle-byot-history]').forEach(button=>button.addEventListener('click',()=>{const form=button.closest('.published-event-body').querySelector('[data-byot-history]'),opening=form.hidden;form.hidden=!opening;button.setAttribute('aria-expanded',String(opening));button.textContent=opening?'Close editor':'Edit result';if(opening)form.querySelector('input')?.focus();}));
  document.querySelectorAll('[data-cancel-byot-history]').forEach(button=>button.addEventListener('click',()=>{const form=button.closest('[data-byot-history]'),toggle=form.closest('.published-event-body').querySelector('[data-toggle-byot-history]');form.reset();form.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.textContent='Edit result';}));
  document.querySelectorAll('[data-byot-history]').forEach(historyForm=>historyForm.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type="submit"]'),message=form.querySelector('[data-byot-history-message]');button.disabled=true;message.textContent='Saving…';const payload={id:form.dataset.byotHistory,title:form.elements.title.value,eventDate:form.elements.eventDate.value,lifecycleStatus:form.elements.lifecycleStatus.value,champion:form.elements.champion.value,championScore:Number(form.elements.championScore.value),finalist:form.elements.finalist.value,finalistScore:Number(form.elements.finalistScore.value),roster:form.elements.roster.value.split(',').map(name=>name.trim()).filter(Boolean)};try{const response=await fetch('/api/byot-history',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),result=await response.json().catch(()=>({}));if(!response.ok) throw new Error(result.error||'Unable to save event details.');message.textContent='Saved.';window.setTimeout(render,250);}catch(error){message.textContent=error.message;button.disabled=false;}}));

  const builder=document.querySelector('#byot-builder');
  if(!builder || !mayEdit) return;
  builder.hidden=false;
  const manage=builder.closest('.byot-manage');if(manage)manage.hidden=false;
  const form=document.querySelector('#byot-form'),preview=document.querySelector('#byot-preview-board'),message=document.querySelector('#byot-message');
  const syncGroupOptions=()=>{const count=Number(form.elements.teamCount.value),format=form.elements.format.value,isGroups=format==='groups',isLeague=format==='league';[...form.elements.groupCount.options].forEach(option=>{const groups=Number(option.value),size=count/groups;option.disabled=!isGroups||groups===1||!Number.isInteger(size)||size<2||size>4;});if(isGroups&&form.elements.groupCount.selectedOptions[0]?.disabled){const first=[...form.elements.groupCount.options].find(option=>!option.disabled);if(first) form.elements.groupCount.value=first.value;}if(isLeague)form.elements.groupCount.value='1';form.elements.groupCount.disabled=!isGroups;form.elements.qualifiers.disabled=!isGroups;const previousGames=form.elements.leagueGames.value;form.elements.leagueGames.innerHTML=Array.from({length:Math.min(6,count-1)},(_,index)=>index+1).filter(games=>(count*games)%2===0).map(games=>`<option value="${games}" ${String(games)===previousGames||(!previousGames&&games===Math.min(4,count-1))?'selected':''}>${games} guaranteed games</option>`).join('');const previousPlan=form.elements.qualificationPlan.value,plans=[];for(let direct=1;direct<=count;direct++)for(let playoff=0;playoff<=count-direct;playoff+=2){const bracket=direct+playoff/2;if(bracket>=2&&(bracket&(bracket-1))===0)plans.push({direct,playoff,bracket});}plans.sort((a,b)=>Number(b.playoff>0)-Number(a.playoff>0)||b.bracket-a.bracket||b.direct-a.direct);form.elements.qualificationPlan.innerHTML=plans.map((plan,index)=>`<option value="${plan.direct}:${plan.playoff}" ${`${plan.direct}:${plan.playoff}`===previousPlan||(!previousPlan&&index===0)?'selected':''}>Top ${plan.direct} direct${plan.playoff?` · next ${plan.playoff} play in`:''} · ${plan.bracket}-team bracket</option>`).join('');form.elements.leagueGames.disabled=!isLeague;form.elements.qualificationPlan.disabled=!isLeague;};
  form.elements.teamCount.addEventListener('change',syncGroupOptions);form.elements.format.addEventListener('change',syncGroupOptions);syncGroupOptions();
  document.querySelectorAll('[data-byot-preset]').forEach(button=>button.addEventListener('click',()=>{
    const league=button.dataset.byotPreset==='league-12',count=league?12:8;
    form.elements.teamCount.value=String(count);
    form.elements.format.value=league?'league':'groups';
    syncGroupOptions();
    if(league){form.elements.leagueGames.value='4';form.elements.qualificationPlan.value='6:4';}
    else{form.elements.groupCount.value='2';form.elements.qualifiers.value='2';}
    form.elements.teams.value=Array.from({length:count},(_,index)=>`Team ${index+1}`).join('\n');
    document.querySelectorAll('[data-byot-preset]').forEach(item=>item.classList.toggle('active',item===button));
    preview.innerHTML=eventBoard(makeByotSnapshot(form));
    message.textContent=`${league?'12-team league phase':'8-team groups + knockout'} configuration loaded. Replace the placeholder team names, then preview or publish.`;
  }));
  const showPreview=()=>{try{preview.innerHTML=eventBoard(makeByotSnapshot(form));message.textContent='';}catch(error){message.textContent=error.message;}};
  document.querySelector('#byot-preview')?.addEventListener('click',showPreview);
  form.addEventListener('submit',async event=>{event.preventDefault();message.textContent='Publishing…';const button=form.querySelector('[type="submit"]');button.disabled=true;try{const snapshot=makeByotSnapshot(form);const startsAt=new Date(form.elements.startsAt.value).toISOString();const response=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({title:form.elements.title.value.trim(),destination:'community-events',format:'byot',startsAt,status:'published',snapshot})});const result=await response.json().catch(()=>({}));if(!response.ok) throw new Error(result.error||'Unable to publish this tournament.');message.textContent='Published. Refreshing the BYOT schedule…';window.setTimeout(render,300);}catch(error){message.textContent=error.message;button.disabled=false;}});
}

function homeMatchdayCard({label, title, week, fixturesUrl, pickemsUrl, pickemsLabel, nativeFixtures=false, now}) {
  const startsAt = week?.scheduledAt * 1000;
  const kickoff = week?.datePending ? week.date : week ? window.UFLTime?.format(startsAt) || week.date || new Date(startsAt).toLocaleString([], {
    month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
  }) : '';
  const details = week ? `<p>${escapeHtml(kickoff)} · ${week.matches.length} fixtures</p>` : '';
  const deadline = week ? `<p class="home-pickem-deadline">Pick’ems ${week.datePending ? 'awaiting confirmed date' : startsAt > now ? 'lock ' + escapeHtml(kickoff) : 'closed for this matchday'}</p>` : '';
  return `<article class="home-event-card home-matchweek-card">
    <span class="season-chip season-chip-live">${escapeHtml(label)}</span>
    <h3>${escapeHtml(title)}</h3>
    ${details}
    <a href="${escapeHtml(fixturesUrl)}"${nativeFixtures ? '' : ' data-link'}>View fixtures →</a>
    ${deadline}
    <a href="${escapeHtml(pickemsUrl)}" data-link>Open ${escapeHtml(pickemsLabel)} Pick’ems →</a>
  </article>`;
}

async function hydrateHomeCalendar() {
  const root = document.querySelector('#home-calendar .home-calendar-grid');
  if (!root) return;
  const now = Date.now();
  const leagueCards = ['6v6','10v10'].map(division => {
    const week = defaultScheduleWeek(leagueSeasonFor(division)?.weeks, now);
    if (!week) return '';
    return homeMatchdayCard({
      label: division + ' · Season 2', title: 'Matchday ' + week.week, week,
      fixturesUrl: '/schedules?season=2&type=' + division + '&matchday=' + week.week,
      pickemsUrl: '/pickems?division=' + division + '&matchday=' + week.week,
      pickemsLabel: division, now,
    });
  }).join('');
  const internationalCard = week => homeMatchdayCard({
    label:'Internationals · Season 1', title:week ? 'Matchday ' + week.week : 'UFL Intercontinental Cup',
    week, fixturesUrl:'/internationals/schedules', nativeFixtures:true, pickemsLabel:'Internationals',
    pickemsUrl:'/pickems?competition=s1-internationals' + (week ? '&matchday=' + week.week : ''), now,
  });
  root.innerHTML = leagueCards + internationalCard();
  const [international, calendar] = await Promise.allSettled([
    fetch('/api/pickems/internationals').then(response => response.ok ? response.json() : {}),
    fetch('/api/events?calendar=1').then(response => response.ok ? response.json() : {}),
  ]);
  if (!root.isConnected) return;
  const weeks = international.status === 'fulfilled' ? international.value.weeks : null;
  const week = Array.isArray(weeks) ? defaultScheduleWeek(weeks, now, false) : null;
  const events = calendar.status === 'fulfilled' && Array.isArray(calendar.value.events) ? calendar.value.events : [];
  const eventCards = events.map(event => {
    const byot=event.snapshot?.series==='byot',label=byot?'BYOT Tournament':event.destination==='league-cup'?'League Cup':'Community Event';
    return `<a class="home-event-card" href="${escapeHtml(eventSharePath(event))}" data-link><span class="season-chip event-status-${escapeHtml(event.lifecycleStatus)}">${escapeHtml(event.lifecycleStatus)}</span><h3>${escapeHtml(event.title)}</h3><p>${event.startsAt?window.UFLTime?.format(event.startsAt)||new Date(event.startsAt).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'Time to be announced'}</p><small>${label} →</small></a>`;
  }).join('');
  root.innerHTML = leagueCards + internationalCard(week) + eventCards;
}

function standingsPage(params) {
  const division = params.get('division') === '10v10' ? '10v10' : '6v6';
  const selectedSeason = selectedLeagueSeason(params);
  const unavailable = selectedSeason.archived && !selectedSeason.divisions[division];
  const hero = pageHero(`UFL ${selectedSeason.label}${selectedSeason.archived?' archive':''}`,'Standings',selectedSeason.archived ? 'Completed tables preserved as league history.' : 'Separate 6v6 and 10v10 tables, both part of the same official UFL season.');
  const navigation = `<div class="league-tab-stack">${leagueSeasonTabs('/standings',selectedSeason.id,'division',division)}${leagueDivisionTabs('/standings',selectedSeason.id,division)}</div>`;
  const season = leagueSeasonFor(division, selectedSeason.id);
  const source = selectedSeason.id === '1' ? (division === '6v6' ? virtualArena['6v6Season1'] : null) : virtualArena[division];
  const rows = season?.standings?.map(([key,played,wins,draws,losses,gf,ga,gd,points], index) => { const [name,logo]=leagueTeam(key,season); const teamCell=source?.standings?`<a class="table-team" href="${source.standings}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(logo)}" alt="" loading="lazy"><strong>${escapeHtml(name)}</strong></a>`:`<span class="table-team"><img src="${escapeHtml(logo)}" alt="" loading="lazy"><strong>${escapeHtml(name)}</strong></span>`; return `<tr><td><strong>${index+1}</strong></td><td>${teamCell}</td><td>${played}</td><td>${wins}</td><td>${draws}</td><td>${losses}</td><td>${signed(gd)}</td><td><strong>${points}</strong></td></tr>`; }).join('');
  const action = source?.standings ? `<a class="button button-secondary" href="${source.standings}" target="_blank" rel="noopener noreferrer">Open Virtual Arena ↗</a>` : '';
  const table = rows
    ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Club</th><th>Played</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : unavailable ? emptyState(`${division} was not contested in ${selectedSeason.label}`, `There is no official ${division} table for ${selectedSeason.label}.`) : emptyState(selectedSeason.archived ? `${selectedSeason.label} archive unavailable` : `${selectedSeason.label} table ready`, selectedSeason.archived ? 'The archived table is temporarily unavailable.' : `The ${division} standings will populate automatically as clubs register and results are posted.`, action);
  return hero + `<section class="section">${navigation}<div class="status-row"><span class="season-chip ${selectedSeason.current?'season-chip-live':''}">${division} · ${selectedSeason.game} · ${selectedSeason.archived?'Archived':selectedSeason.label}</span></div><p class="sync-note">Official table · synced from Virtual Arena${season?.syncedAt?` · ${new Date(season.syncedAt).toLocaleString()}`:''}</p>${table}</section>`;
}

function utilityPage(kind) {
  return pageHero('Call your shot','UFL Pick’ems','Predict the fixtures, collect points, and earn group-chat immunity for approximately one week.') + `<section class="section"><div class="utility-frame">${emptyState('Touchline connection next','The real Simple and Detailed Pick’ems were located in Touchline. Its server and member data will be connected here in the backend deployment phase.')}</div></section>`;
}

function usersPage() {
  return pageHero('The clubhouse','UFL Users','Everyone who has joined the site, with their chosen Discord nickname and any official league title.') +
    `<section class="section"><div class="users-directory-head"><div><span class="section-kicker">Member directory</span><h2>Meet the Uncs</h2></div><p>Titles are assigned by league staff in the protected Admin clubhouse.</p></div><div id="users-directory" class="users-directory"><p class="admin-empty">Loading the clubhouse roster…</p></div></section>`;
}

async function hydrateUsersDirectory() {
  const root=document.querySelector('#users-directory');
  if(!root) return;
  try {
    const response=await fetch('/api/users'),data=await response.json();
    if(!response.ok) throw new Error();
    if(!data.users.length) return void(root.innerHTML=emptyState('The clubhouse is quiet','No users have signed up yet.'));
    root.innerHTML=data.users.map(user=>{const avatar=user.avatarUrl?`<img src="${escapeHtml(user.avatarUrl)}" alt="" loading="lazy">`:'<span class="user-directory-avatar">UFL</span>';const team=memberTitleBadges(user);return `<article class="user-directory-card">${avatar}<div><small>League nickname</small><h3>${escapeHtml(user.displayName)}</h3><div class="profile-chips"><span class="season-chip ${user.role==='owner'||user.role==='admin'?'season-chip-live':'season-chip-upcoming'}">${escapeHtml(user.role)}</span>${team}</div></div></article>`;}).join('');
  } catch { root.innerHTML=emptyState('Directory temporarily unavailable','The clubhouse roster could not be loaded. Please try again shortly.'); }
}

function arcadePage(){return '<section class="section arcade-hub"><span class="section-kicker">The clubhouse</span><h2>Arcade</h2><p class="section-intro">Pick a game. Rep your club. Beat your best.</p><div class="arcade-grid"><a class="card arcade-game-card" href="/arcade/cleat" data-link><img src="/assets/cleat-arcade.png" alt="Cleat pixel-art game cover" width="1536" height="1024"><span class="season-chip season-chip-live">13 levels · Soccer breakout</span><h3>Cleat Arcade</h3><p>Break through defenders, dodge the buses, and beat the keeper. One cleat. Three lives.</p><strong>Play Cleat Arcade →</strong></a><a class="card arcade-game-card" href="/arcade/loosey-goosey" data-link><img src="/assets/goose-mode-arcade.png" alt="Goose Mode: Loosey Goosey pixel-art game cover" width="1536" height="1024"><span class="season-chip season-chip-live">Endless runner · Goose Mode</span><h3>Loosey Goosey</h3><p>Jump, glide, and honk your way to kickoff. Fuel up on Goose Mode and leave the opposition behind.</p><strong>Play Loosey Goosey →</strong></a><a class="card arcade-game-card" href="/arcade/sandy-uppy" data-link><img src="/assets/sandy-uppy-arcade.png" alt="Sandy Uppy pixel-art beach soccer game cover" width="1536" height="1024"><span class="season-chip season-chip-live">Endless beach · Keep-ups</span><h3>Sandy Uppy</h3><p>Keep the ball off the sand, tackle castle builders, and watch the skies for a Goose Mode lifeline.</p><strong>Play Sandy Uppy →</strong></a></div></section>';}
function arcadeCreatorCredits(html, creators = {'Cleat Arcade':'Dimiodez','Loosey Goosey':'Dimiodez','Sandy Uppy':'Dimiodez','Mountain Mayhem':'Dimiodez'}) {
  return html.replace(/<h3>([^<]+)<\/h3>/g, (heading, title) => creators[title] ? `${heading}<span class="arcade-creator">by ${escapeHtml(creators[title])}</span>` : heading);
}
function mountainArcadePage() {
  const card = '<a class="card arcade-game-card" href="/arcade/mountain-mayhem" data-link><img src="/mountain-app/assets/mountain-mayhem-cover-v1.png" alt="Mountain Mayhem pixel-art cover: the referee chases Schwein through flying soccer balls and salmon" width="1536" height="1024"><span class="season-chip season-chip-live">10 levels · Mountain chase</span><h3>Mountain Mayhem</h3><p>Chase Schwein to the summit. Dodge soccer balls, salmon, Bruce, and Bizzie—and deliver the red card.</p><strong>Play Mountain Mayhem →</strong></a>';
  const invitation = '<aside class="arcade-create-callout" aria-label="Community game submissions"><div><span class="section-kicker">Made by the community</span><h3>Your idea could be next.</h3><p>Pitch a game or share something you have built for the UFL Arcade.</p></div><a class="button button-primary" href="/arcade/submit" data-link>Want to add your own game?</a></aside>';
  return arcadeCreatorCredits(arcadePage().replace('</div></section>', `${card}</div>${invitation}</section>`));
}

function arcadeSubmissionPage() {
  return `<section class="section arcade-submissions">
    <a class="arcade-back-link" href="/arcade" data-link>Back to Arcade</a>
    <span class="section-kicker">Community creators</span>
    <h2>Want to add your own game?</h2>
    <p class="section-intro">Have an idea or a game ready to share? Message <strong>@dimio11 on Discord</strong>. You do not need to be a developer to get involved.</p>
    <div class="arcade-submission-grid">
      <article class="card"><span class="section-kicker">Pitch an idea</span><h3>Tell me what you want to play</h3>
        <p>Send @dimio11 a short description of your idea, how it would play, and what would make it fun for the UFL community. Sketches, examples, or a quick mockup are welcome.</p>
        <p>Dimiodez may be able to help turn it into a game, depending on the idea and available time. A suggestion is welcome, but it is not a promise that it will be built.</p>
      </article>
      <article class="card"><span class="section-kicker">Build your own</span><h3>Create it, then share it</h3>
        <p>Use the tools you enjoy. Codex can help with coding, and GitHub is a useful place to keep and share your project. Neither is required.</p>
        <p>Make a browser-playable game with clear controls. Aim for desktop and mobile support, and keep the first version self-contained without its own login, payments, or tracking.</p>
        <p>Send @dimio11 a GitHub repository link or a source-code ZIP. Include the project files, not the hidden .git folder. If the repository is private, arrange reviewer access first.</p>
      </article>
    </div>
    <article class="card arcade-submission-checklist"><span class="section-kicker">New to making games?</span><h3>Getting started with Codex and GitHub</h3>
      <ol class="arcade-start-steps">
        <li><strong>Start small.</strong> Pick one simple game idea, its controls, and how a run ends. Decide what players will try to beat: a score, a time, or a survival record.</li>
        <li><strong>Create a GitHub repository.</strong> Use a separate repository for your game so its source code, assets, and change history stay together. A private repository is fine; arrange access with @dimio11 when you submit. Never put secrets in it, even if it is private.</li>
        <li><strong>Open a local copy in Codex.</strong> Clone or download your repository to your computer, then open that project folder in Codex. GitHub Desktop is an optional way to clone, commit, and push without using terminal commands.</li>
        <li><strong>Build a playable first version.</strong> Describe your idea to Codex and ask it to work in that repository. Start with movement, scoring, restart, and clear instructions. Ask for a README explaining how to run and build the game. Add artwork and polish after the basic game works.</li>
        <li><strong>Playtest and improve.</strong> Follow the README to run it locally. Check keyboard or mouse controls, touch controls on a phone, scoring, game over, and restarting. Ask Codex to help fix problems one at a time.</li>
        <li><strong>Save your progress to GitHub.</strong> Review your changes, commit them with a short description, and push them to your repository after each useful milestone. Saving files on your computer does not automatically back them up to GitHub. Keep source files and required assets; leave out secrets, dependency folders such as node_modules, and temporary files.</li>
        <li><strong>Send it for review.</strong> Message @dimio11 with your repository link, a preview if you have one, and the checklist below. If the repository is private, give the reviewer access. A source-code ZIP is an alternative, but GitHub is preferred for keeping updates organized.</li>
      </ol>
      <p><strong>A starter prompt you can give Codex:</strong></p>
      <blockquote class="arcade-starter-prompt">Help me build a small browser game in this repository using HTML, CSS, and JavaScript. My idea is [describe your game]. Include desktop and touch controls, a score or timer, game-over and restart screens, and a README with local run instructions. Keep it self-contained without accounts, payments, tracking, or secrets. Start with a playable prototype and explain how I can test it and commit and push my changes to GitHub.</blockquote>
      <p>You do not have to use Codex, and no experience is required to send a game idea. Other development tools are welcome too.</p>
    </article>
    <aside class="arcade-leaderboard-note"><span class="section-kicker">A little friendly competition</span><h3>Give players a reason to come back</h3>
      <p>Most arcade games should have a leaderboard: it keeps them fun, engaging, and just a little competitive. Think about a clear personal best—highest score, fastest time, or longest survival—and explain how it is earned.</p>
      <p>You do not need to build a separate account system. We can review how an approved game could connect to UFL's existing login and leaderboards. Scores will need validation before they count on an official board.</p>
    </aside>
    <article class="card arcade-submission-checklist"><span class="section-kicker">Before you send it</span><h3>Your submission checklist</h3>
      <ul>
        <li>Game title, a short description, and the creator name you want credited.</li>
        <li>A repository link or source-code ZIP, plus instructions for running and building the game.</li>
        <li>A playable preview if available, controls, and any known bugs or device limitations.</li>
        <li>A cover image or screenshot, and credits and permission details for artwork, music, fonts, and other assets.</li>
        <li>Your leaderboard idea and an explanation of scoring or win conditions.</li>
      </ul>
      <p>Do not include passwords, API keys, tokens, or other private information.</p>
    </article>
    <div class="arcade-review-note"><h3>Review first. Publish after approval.</h3><p>Every submission is reviewed and tested before publishing, including security, asset permissions, performance, controls, and mobile usability. Changes may be requested, and submission does not guarantee publication. Approved games will show their creator credit in the Arcade.</p><p><strong>Ready? Send your idea or submission to @dimio11 on Discord.</strong></p></div>
  </section>`;
}

function arcadeGamePage(){return '<section class="integrated-app arcade-host" aria-label="Cleat Arcade"><iframe class="integrated-app-frame" src="/arcade-app/" title="Cleat Arcade soccer game" scrolling="no"></iframe></section>';}
function wheelPage() {
  return `<section class="integrated-app" aria-label="Unc Wheel United"><iframe class="integrated-app-frame" src="/wheel-app/?v=20261107-ocr1" title="Unc Wheel United application" scrolling="no"></iframe></section>`;
}

function funcPage() {
  return `<section class="integrated-app func-host" aria-label="FUNC Card Studio"><iframe class="integrated-app-frame" src="/func-app/?v=20260910-func-only2" title="FUNC Card Studio" scrolling="yes"></iframe></section>`;
}

function pickemsPage(showNav=true) {
  const requested = new URLSearchParams(location.search);
  const options = new URLSearchParams({
    v: '20261110-pickems-club-rosters',
    matchday: requested.get('matchday') || '',
  });
  if (requested.get('competition') === 's1-internationals') {
    options.set('competition', 's1-internationals');
  } else {
    options.set('division', requested.get('division') === '10v10' ? '10v10' : '6v6');
    options.set('season', nativeSeasonToken(requested.get('season')) || (requested.get('season') === '1' ? '1' : '2'));
  }
  const contextNav=!showNav?'':requested.get('competition')==='s1-internationals'?'<header class="competition-context"><div class="competition-context-heading"><strong>UFL Internationals</strong><small>FC27 · International calendar</small></div><nav class="competition-context-tabs" aria-label="Internationals sections">'+[['/internationals','Overview'],['/internationals/teams','Nations'],['/internationals/standings','Standings'],['/internationals/schedules','Schedule'],['/internationals/results','Results'],['/internationals/stats','Stats'],['/internationals/totw','TOTW'],['/pickems?competition=s1-internationals','Pick’ems']].map(([href,label])=>'<a href="'+href+'" '+(label==='Pick’ems'?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav></header>':nativeSeasonToken(requested.get('season'))?workerMatchdayNav(options.get('division'),'/pickems'):leagueViewNavigation('/pickems',leagueViewContext(requested));
  return `${contextNav?`<section class="section competition-picks-context">${contextNav}</section>`:''}<section class="integrated-app pickems-host" aria-label="UFL Pick’ems"><iframe class="integrated-app-frame" src="/pickems-app/?${escapeHtml(options)}" title="UFL Pick’ems application" scrolling="no"></iframe></section>`;

}

function contactPage() {
 return pageHero('Get in the game','Request a Discord invite','UFL lives online. Discord is our clubhouse, match lobby, transfer desk, and questionable pundit studio.')+'<section class="section contact-grid"><div class="contact-panel"><span class="section-kicker">The clubhouse</span><h2>Come meet the Uncs</h2><p>Want to play, bring a club, or try a house pickup? Request an invite from league staff. Invites are reviewed while the community grows.</p><ol class="invite-steps"><li>Open Discord. If you do not share a server with us, go to <strong>Friends → Add Friend</strong>.</li><li>Copy one of the usernames below and send a friend request.</li><li>Once you can message them, introduce yourself: your EA name, platform, preferred format (6v6, 10v10 or house pickup), and usual availability.</li></ol><div class="invite-contacts"><div><strong>@dimio11</strong><button type="button" class="button button-secondary" data-copy-discord="dimio11">Copy dimio11</button></div><div><strong>@luuuiiisss7</strong><button type="button" class="button button-secondary" data-copy-discord="luuuiiisss7">Copy luuuiiisss7</button></div></div><p id="invite-copy-status" role="status" aria-live="polite"></p><p class="sync-note">A request is not an automatic registration. Staff will help you with the next step.</p><div class="vibes-note"><span>Community standard</span><strong>Vibes come first.</strong><p>Competitive football is the point, but good people and a welcoming clubhouse are the priority as UFL grows.</p></div></div><div class="card"><span class="num">?</span><h3>Already a member?</h3><p>Use the same contacts for league help or to check a missing team-hub link.</p><a class="button button-secondary" href="/account" data-link>Open your account</a><p><strong>League location:</strong><br><span id="contact-location">Wherever the Wi-Fi reaches.</span></p><button class="tab" id="contact-reroll">Relocate Unc</button></div></section>';
}

function privacyPage() {
  return pageHero('Member data', 'Privacy & account information', 'A plain-language summary of what UFL stores, why it is needed, and how to request removal.') +
    `<section class="section"><article class="card"><span class="section-kicker">Community coaching</span><h2>Your guides & hearts</h2><p>Coaching guides, hooks and cover images are public when you publish them, with your Discord display name credited as the author. UFL stores your submissions and member-linked hearts to support editing and prevent duplicate reactions; only the total number of hearts is shown publicly. You can edit or remove your own guides. Owners and admins can hide inappropriate posts. Removed content and moderation records may be retained for recovery, safety or integrity; contact the league for a permanent removal request.</p></article></section>` +
    `<section class="section"><article class="card"><span class="section-kicker">Login protection</span><h2>Human verification</h2><p>Before Discord sign-in, UFL uses Cloudflare Turnstile to help prevent automated abuse. Cloudflare processes browser and connection signals to perform this check. UFL validates the resulting short-lived token on the server; it is not your Discord password. See <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Cloudflare’s privacy policy</a>.</p></article></section>` +
    `<section class="section privacy-grid"><article class="card"><span class="section-kicker">Discord sign-in</span><h2>What we store</h2><p>When you sign in, UFL stores your Discord user ID, username, display name, avatar URL, account role, and login timestamps. We do not request your email, Discord messages, server list, password, or Discord access token.</p></article><article class="card"><span class="section-kicker">Pick’ems</span><h2>Competition data</h2><p>Your submitted picks, tiebreakers, scores, and leaderboard placement are stored so the competition works across devices. Your display name and avatar may appear publicly in the member directory or leaderboard.</p></article><article class="card"><span class="section-kicker">Local tools</span><h2>On your device</h2><p>Wheel settings and saved FUNC creations may use your browser’s local storage or IndexedDB. Uploaded FUNC portraits remain on your device unless you download the finished card; UFL does not upload those portraits to its server.</p></article><article class="card"><span class="section-kicker">Your choice</span><h2>Removal requests</h2><p>To request account removal or correction, message <strong>Dimio11</strong> on the UFL Discord. UFL will delete or anonymize your member information where reasonably possible while retaining limited integrity or security records when necessary.</p><a href="/contact" data-link>Contact the league →</a></article></section>`;
}

function accountPage() {
  return pageHero('Member access','Discord account','Sign in with Discord to save your Pick’ems, access your team hub, and share coaching guides.') +
    `<section class="section auth-section"><div class="auth-card" id="account-root"><p>Checking your UFL session…</p></div></section>`;
}

function adminPage() {
  return pageHero('League operations','Admin clubhouse','Registered members and league permissions, protected by Discord identity.') +
    `<section class="section auth-section"><div class="auth-card admin-card" id="admin-root"><p>Verifying administrator access…</p></div></section>`;
}

function ufbPage() {
  const examples=command=>command.examples?.length?`<section class="ufb-examples" aria-label="Usage examples for ${escapeHtml(command.name)}"><h4>${command.status==='Planned'?'Reserved syntax — not available yet':'Usage examples'}</h4>${command.examples.map(example=>`<pre><code>${escapeHtml(example)}</code></pre>`).join('')}</section>`:'';
  const preview=command=>command.preview?.src?`<figure class="ufb-preview"><a href="${escapeHtml(command.preview.src)}" target="_blank" rel="noopener"><img src="${escapeHtml(command.preview.src)}" alt="${escapeHtml(command.preview.alt||'Example command output')}" loading="lazy" decoding="async"></a>${command.preview.caption?`<figcaption>${escapeHtml(command.preview.caption)} <span>Open full size ↗</span></figcaption>`:''}</figure>`:'';
  const hiddenTitles=new Set(['Draft nights','Cups & BYOT','Recruiting & free agents']);
  const workshopCommands=new Set(['/sign','/release','/setup channel']);
  const visibleDocs=(window.UFB_DOCS||[]).filter(group=>!hiddenTitles.has(group.title)).map(group=>({...group,commands:group.commands.filter(command=>!workshopCommands.has(command.name))})).map(group=>group.title==='Upcoming features'?{...group,commands:[
    {name:'Draft nights',status:'Workshop',description:'Draft pools, captain controls, exclusive player selection and squad recaps are preserved for continued development but are not currently published in Discord.',examples:[],options:[]},
    {name:'Cups & BYOT',status:'Workshop',description:'Cup registration, brackets, delegated organizers, result confirmation and BYOT formats are preserved for continued development but are not currently published on the bot or website.',examples:[],options:[]},
    {name:'Free agents & player signing',status:'Workshop',description:'Free-agent listings, club recruiting, player signing and release are preserved in the development workspace but are not published in the live bot.',examples:[],options:[]},
    ...group.commands
  ]}:group);
  const groups=visibleDocs.map(group=>`<details class="ufb-category"><summary>${escapeHtml(group.title)}</summary><p>${escapeHtml(group.description)}</p>${group.commands.map(command=>`<article class="ufb-command"><div><code>${escapeHtml(command.name)}</code><span class="season-chip">${escapeHtml(command.status||'Available')}</span></div><p>${escapeHtml(command.description)}</p>${command.options?.length?`<small>Options: ${command.options.map(o=>escapeHtml(o.name)+(o.required?' (required)':' (optional)')).join(' · ')}</small>`:''}${examples(command)}${preview(command)}</article>`).join('')}</details>`).join('');
  return pageHero('UFL · Discord operations','Unc Futból Bot','The official command guide for league teams, players and FC27 match reporting.')+`<section class="section ufb-reference"><div class="card"><h2>Command reference</h2><p>Use these slash commands in Discord. The examples are templates: replace names and channels with your own. Select leagues and teams from Discord’s suggestions. Required options must be filled in; optional ones can be left out.</p><p>Register and link clubs for EA match reporting. Use /setup panel for owner/administrator settings. Free-agent listings, club recruiting, player signing and release are kept in the development workspace and are not live bot commands.</p><p>Official 6v6 and 10v10 are both UFL Season 2. Virtual Arena uses season ID 2 for 6v6 and competition 3 / season ID 5 for 10v10; both sync into separate website data feeds. Each Discord server still chooses which of those feeds to link to its own leagues. Open /ufb for private button-based navigation.</p><p class="sync-note">EA FC 27 club search, recent matches, separate two-team game sheets and automatic match monitoring are connected for testing. /schedule remains league fixtures; /rsvp handles separate attendance events. Cups, BYOT competitions, draft nights and recruiting remain in the workshop for later development. Guide updated September 29, 2026.</p></div>${groups}</section>`;
}

let authRequest, authRequestExpiry=0;
function getAuthState() {
  if(authRequest&&Date.now()<authRequestExpiry)return authRequest;
  authRequestExpiry=Infinity;
  authRequest=fetch('/api/auth/session',{credentials:'same-origin',headers:{accept:'application/json'},signal:AbortSignal.timeout(10000)})
    .then(async response=>{
      if(!response.ok)throw Error('Session unavailable');
      const state=await response.json();
      authRequestExpiry=Date.now()+30000;
      return state;
    }).catch(()=>{
      authRequest=null;
      return {authenticated:false, unavailable:true, user:null};
    });
  return authRequest;
}

function userCard(user) {
  const avatar = user.avatarUrl ? `<img class="discord-avatar" src="${escapeHtml(user.avatarUrl)}" alt="">` : '<span class="discord-avatar avatar-fallback">UFL</span>';
  const teamTitle = memberTitleBadges(user,'season-chip member-team-title');
  return `<div class="account-profile">${avatar}<div><div class="profile-chips"><span class="season-chip season-chip-live">${escapeHtml(user.role)}</span>${teamTitle}</div><h2>${escapeHtml(user.displayName)}</h2><p>@${escapeHtml(user.username)}</p></div></div>`;
}

let adminTitleTeams=[];
function memberTeamTitlesFor(user){
 return Array.isArray(user.teamTitles)&&user.teamTitles.length?user.teamTitles:user.teamTitle&&user.teamName?[{title:user.teamTitle,teamName:user.teamName,teamId:'legacy:'+user.teamName,division:''}]:[];
}
function memberTitleBadges(user,classes='member-title-badge'){
 return memberTeamTitlesFor(user).map(t=>'<span class="'+classes+'">'+escapeHtml(t.title==='captain'?'manager':t.title)+' · '+escapeHtml(t.teamName)+(t.division?' · '+escapeHtml(t.division==='house'?'House':t.division):'')+'</span>').join('');
}
function teamTitleControls(user) {
 return '<div class="member-title-controls" data-team-assignment-user="'+escapeHtml(user.id)+'">Team access loading…</div>';
}

function adminMemberRow(user, canManageRoles) {
  const avatar = user.avatarUrl ? `<img class="discord-avatar" src="${escapeHtml(user.avatarUrl)}" alt="">` : '<span class="discord-avatar avatar-fallback">UFL</span>';
  const titleBadge = '';
  const roleControl = canManageRoles && user.role !== 'owner'
    ? `<button class="tab" data-role-user="${escapeHtml(user.id)}" data-next-role="${user.role==='admin'?'member':'admin'}">${user.role==='admin'?'Remove admin':'Make admin'}</button>`
    : `<span class="owner-only-note">${user.role==='owner'?'Configured owner':'Owner controls admin access'}</span>`;
  return `<article class="member-row">${avatar}<div class="member-identity"><strong>${escapeHtml(user.displayName)}</strong><small>@${escapeHtml(user.username)} · ${escapeHtml(user.status)}</small>${titleBadge}</div><span class="member-role">${escapeHtml(user.role)}</span><div class="member-admin-action">${roleControl}</div>${teamTitleControls(user)}</article>`;
}

function localDateTimeValue(value) {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime()-date.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,16);
}

function controlRoomBody(event) {
  if(!event) return '<div class="admin-empty control-room-empty"><h3>No published tournament selected</h3><p>Publish a competition first, then it will appear here for live-night operation.</p></div>';
  const matches=eventMatches(event.snapshot),complete=matches.filter(match=>match.homeScore!==''&&match.awayScore!==''&&match.homeScore!=null&&match.awayScore!=null),ready=matches.filter(match=>!complete.includes(match)&&match.home&&match.away&&match.home!=='TBD'&&match.away!=='TBD'),winner=eventWinner(event.snapshot);
  return `<div data-control-room-body><div class="control-room-heading"><div><span class="section-kicker">Tournament Control Room</span><h2>${escapeHtml(event.title)}</h2><p>Enter results once, recalculate the competition, and publish the same board spectators see.</p></div>${eventShareTools(event)}</div><div class="control-room-metrics"><article><small>Event status</small><strong>${escapeHtml(event.lifecycleStatus||'upcoming')}</strong></article><article><small>Matches completed</small><strong>${complete.length} / ${matches.length}</strong></article><article><small>Ready to play</small><strong>${ready.length}</strong></article><article><small>Winner</small><strong>${escapeHtml(winner||'To be decided')}</strong></article></div><div class="control-room-queue"><div><span class="section-kicker">Now / next</span><h3>Playable match queue</h3></div>${ready.length?`<div>${ready.slice(0,4).map(match=>`<article><small>${escapeHtml(match.label||'Tournament match')}</small><strong title="${escapeHtml(match.home)}">${escapeHtml(match.home)}</strong><span>vs</span><strong title="${escapeHtml(match.away)}">${escapeHtml(match.away)}</strong></article>`).join('')}</div>`:'<p>Enter or complete earlier results to unlock the next matches.</p>'}</div>${eventBoard(event.snapshot,true)}<div class="control-room-actions"><button class="button button-primary" type="button" data-control-save="${escapeHtml(event.id)}">Save live results</button><label>Public status<select data-control-lifecycle>${['upcoming','live','completed','archived'].map(status=>`<option value="${status}" ${status===(event.lifecycleStatus||'upcoming')?'selected':''}>${status[0].toUpperCase()+status.slice(1)}</option>`).join('')}</select></label><button class="button button-secondary" type="button" data-control-status="${escapeHtml(event.id)}">Update status</button><span data-control-message aria-live="polite">Changes remain private until you save.</span></div></div>`;
}

function adminControlRoom(events,selectedId) {
  const published=events.filter(event=>event.status==='published');
  const selected=published.find(event=>event.id===selectedId)||published.find(event=>event.lifecycleStatus==='live')||published[0];
  return `<div class="control-room-selector"><label>Operating tournament<select data-control-event>${published.length?published.map(event=>`<option value="${escapeHtml(event.id)}" ${event===selected?'selected':''}>${escapeHtml(event.title)} · ${escapeHtml(event.lifecycleStatus||'upcoming')}</option>`).join(''):'<option>No published tournaments</option>'}</select></label></div>${controlRoomBody(selected)}`;
}

function adminCompetitionCard(event) {
  const lifecycle = event.lifecycleStatus || 'upcoming';
  return `<article class="admin-event-card" data-admin-event="${escapeHtml(event.id)}"><div class="admin-event-heading"><div><span class="season-chip ${lifecycle==='live'?'season-chip-live':'season-chip-upcoming'}">${escapeHtml(event.status==='draft'?'draft':lifecycle)}</span><h3>${escapeHtml(event.title)}</h3></div><small>${escapeHtml(event.format)} · ${escapeHtml(event.destination)}</small></div><div class="admin-event-fields"><label>Title<input data-event-title value="${escapeHtml(event.title)}"></label><label>Date and kickoff<input data-event-start type="datetime-local" value="${localDateTimeValue(event.startsAt)}"></label><label>Publish to<select data-event-destination><option value="community-events" ${event.destination==='community-events'?'selected':''}>Community Events</option><option value="league-cup" ${event.destination==='league-cup'?'selected':''}>League Cup</option></select></label><label>Event status<select data-event-lifecycle ${event.status==='draft'?'disabled':''}>${['upcoming','live','completed','archived'].map(status=>`<option value="${status}" ${lifecycle===status?'selected':''}>${status[0].toUpperCase()+status.slice(1)}</option>`).join('')}</select></label></div><div class="admin-event-actions"><button class="tab" data-event-save>Save changes</button><button class="tab" data-event-status ${event.status==='draft'?'disabled':''}>Update status</button><button class="tab" data-event-publish>${event.status==='published'?'Unpublish':'Publish'}</button><button class="tab" data-event-duplicate>Duplicate</button>${event.status==='published'?`<a class="tab" href="/admin?tab=control-room&amp;event=${encodeURIComponent(event.id)}" data-link>Open control room</a><button class="tab" type="button" data-share-event="${escapeHtml(eventSharePath(event))}">Copy public link</button>`:''}<button class="tab danger-action" data-event-delete>Delete</button></div></article>`;
}

function adminChat(messages) {
  return `<div class="admin-chat-log">${messages.length?messages.map(message=>`<article><div><strong>${escapeHtml(message.displayName)}</strong><span>${escapeHtml(message.role)}</span><time>${new Date(message.createdAt+'Z').toLocaleString()}</time></div><p>${escapeHtml(message.message)}</p></article>`).join(''):'<p class="admin-empty">No staff messages yet.</p>'}</div><form class="admin-chat-form" id="admin-chat-form"><textarea maxlength="1000" required placeholder="Message the admin team…" aria-label="Admin chat message"></textarea><button class="button button-primary" type="submit">Send message</button></form>`;
}

function adminAudit(entries) {
  return `<div class="admin-audit-list">${entries.length?entries.map(entry=>`<article><strong>${escapeHtml(entry.actorName || 'System')}</strong><span>${escapeHtml(entry.action.replaceAll('_',' '))}${entry.targetName?` · ${escapeHtml(entry.targetName)}`:''}</span><time>${new Date(entry.createdAt+'Z').toLocaleString()}</time></article>`).join(''):'<p class="admin-empty">No recorded actions yet.</p>'}</div>`;
}

function adminEaMatchCenter(data) {
  const channelId=String(data?.channelId||'1520080337806299181');
  const clubs=Array.isArray(data?.clubs)?data.clubs:[];
  const status=data?.connection==='connected'?'Connected':data?.connection==='unavailable'?'Unavailable':'Waiting for bot';
  const statusClass=data?.connection==='connected'?'season-chip-live':'season-chip-upcoming';
  const clubList=clubs.length?`<div class="ea-club-grid">${clubs.map(club=>`<button type="button" class="ea-club-card" data-ea-club="${escapeHtml(club.id)}"><span>${escapeHtml(club.league||'Linked club')}</span><strong>${escapeHtml(club.name)}</strong><small>${escapeHtml(club.eaClubName||club.name)} · ${escapeHtml(club.platform)}</small><b>Open recent matches →</b></button>`).join('')}</div>`:`<div class="ea-awaiting-state"><span class="section-kicker">Connection reserved</span><h3>Waiting for UFB in the Discord channel</h3><p>Once the bot is present and its private Worker binding is connected, clubs linked with <code>/linkclub</code> will appear here automatically.</p><dl><div><dt>Discord channel</dt><dd><code>${escapeHtml(channelId)}</code></dd></div><div><dt>Website path</dt><dd><code>/admin?tab=ea-matches</code></dd></div></dl></div>`;
  return `<div class="admin-section-heading"><div><h2>EA Match Center</h2><p>Owner/admin recovery tools for recent EA league and playoff results when Virtual Arena needs manual entry.</p></div><span class="season-chip ${statusClass}">${status}</span></div><div class="ea-match-notice"><strong>Post-match data</strong><span>EA results may be delayed. Selecting a club never confirms a result as an official UFL fixture.</span></div>${clubList}<div id="ea-match-results" class="ea-match-results" aria-live="polite"></div>`;
}

function eaMatchPlayerRow(player) {
  const stats=Array.isArray(player.stats)?player.stats:[];
  // The old bridge returned four fields. Never interpret its assists as shots.
  const indices=stats.length===4?[0,1,2,null,3,null,null,null,null]:[0,1,2,3,4,9,10,11,13];
  return `<tr><td><strong>${player.motm?'<span title="Man of the Match">★</span> ':''}${escapeHtml(player.name||'Player')}</strong></td><td>${escapeHtml(player.club||'')}</td>${indices.map(index=>`<td>${escapeHtml(index===null?'—':stats[index]??'—')}</td>`).join('')}</tr>`;
}

function adminEaMatchResults(payload) {
  const matches=Array.isArray(payload?.matches)?payload.matches:[];
  const clubName=payload?.club?.name||'Linked club';
  const partial=payload?.partial?'<p class="ea-match-notice">One EA match feed is unavailable. These results may be incomplete.</p>':'';
  if(!matches.length)return `${partial}<div class="ea-awaiting-state"><h3>No recent matches returned</h3><p>EA may still be processing the result, or this club has not played a league or playoff match recently.</p></div>`;
  return `${partial}<div class="ea-results-heading"><div><span class="section-kicker">Recent EA results</span><h3>${escapeHtml(clubName)}</h3></div><small>${matches.length} match${matches.length===1?'':'es'} · newest first</small></div><div class="ea-match-list">${matches.map(match=>{
    const clubs=Array.isArray(match.clubs)?match.clubs:[],home=clubs[0]||{},away=clubs[1]||{},played=Number(match.playedAt);
    const players=clubs.flatMap(club=>(Array.isArray(club.players)?club.players:[]).filter(player=>player?.human!==false).map(player=>({...player,club:club.name})));
    const table=players.length?`<div class="table-wrap" role="region" aria-label="Match player statistics" tabindex="0"><table class="ea-player-table"><caption>UFB match-sheet stats · ★ Man of the Match · — not supplied by EA</caption><thead><tr><th scope="col">Player</th><th scope="col">Club</th><th scope="col">Pos</th><th scope="col">Rating</th><th scope="col">Goals</th><th scope="col">Shots</th><th scope="col">Assists</th><th scope="col">Passes <small>completed / attempted</small></th><th scope="col">Tackles <small>won / attempted</small></th><th scope="col">Interceptions</th><th scope="col">Saves</th></tr></thead><tbody>${players.map(eaMatchPlayerRow).join('')}</tbody></table></div>`:'<p class="admin-empty">EA did not return human-player rows for this match.</p>';
    return `<article class="ea-match-card"><header><span>${escapeHtml(match.type||'EA club match')}</span><time>${Number.isFinite(played)?new Date(played).toLocaleString():'Time unavailable'}</time></header><div class="ea-scoreline"><strong>${escapeHtml(home.name||'Club A')}</strong><b>${Number.isFinite(Number(home.score))?Number(home.score):'–'}–${Number.isFinite(Number(away.score))?Number(away.score):'–'}</b><strong>${escapeHtml(away.name||'Club B')}</strong></div><small class="ea-match-id">EA match ID · ${escapeHtml(match.id||'unavailable')}</small>${table}</article>`;
  }).join('')}</div>`;
}

async function hydrateAccount() {
  const state = await getAuthState();
  if(state.unavailable){
    const root=document.querySelector('#account-root, #admin-root');
    if(root&&!root.querySelector('form, #logout-button, .admin-tabs')){
      root.innerHTML='<p role="status">Account details could not be loaded. Please try again.</p><button type="button" class="button button-secondary">Try again</button>';
      root.querySelector('button').onclick=hydrateAccount;
    }
    return;
  }
  const nav = document.querySelector('#account-nav');
  if (nav) nav.textContent = state.authenticated ? state.user.displayName : 'Sign in';
  const mayAdmin = state.authenticated && ['owner','admin'].includes(state.user.role);
  let suiteAllowed=false;const leagueMenu=document.querySelector('[data-nav-hub="league"] .nav-menu');
  document.querySelectorAll('[data-league-suite-link]').forEach(link=>link.remove());
  const suiteEntry=document.querySelector('[data-league-suite-entry]');if(suiteEntry){suiteEntry.hidden=true;suiteEntry.replaceChildren();}
  if(mayAdmin&&leagueMenu){try{const r=await fetch('/api/league-suite/access',{cache:'no-store'}),access=await r.json();if(r.ok&&access.allowed){suiteAllowed=window.UFLUX?.syncLeagueSuiteMenu(state,true)===true;
    if(suiteAllowed&&suiteEntry?.isConnected){suiteEntry.innerHTML='<a class="card" href="/league-suite"><div><span class="section-kicker">Private league management</span><h2>League Suite</h2><p>Open your leagues, manage fixtures and review automatic EA test results.</p></div><strong class="button button-primary">Open League Suite →</strong></a>';suiteEntry.hidden=false;}
  }}catch{}}
  suiteAllowed=Boolean(document.querySelector('[data-league-suite-link]'));
  let adminNav = document.querySelector('#admin-nav');
  if (mayAdmin && !adminNav && nav) {
    nav.insertAdjacentHTML('beforebegin','<a href="/admin" data-link id="admin-nav">Admin</a>');
    adminNav = document.querySelector('#admin-nav');
  } else if (!mayAdmin) adminNav?.remove();
  adminNav?.classList.toggle('active', window.location.pathname === '/admin');
  const homeHub=document.querySelector('[data-home-team-hub]');if(homeHub)homeHub.hidden=!state.authenticated;
  window.UFLUX?.syncAccountMenu?.(state); window.UFLUX?.session?.(state); const accountRoot = document.querySelector('#account-root');
  if (accountRoot) {
    if(window.UFLUX?.completeLoginReturn(state))return;
    if (!state.configured) accountRoot.innerHTML = `<h2>Discord login setup</h2><p>The secure login code is ready. Connect the Cloudflare database and Discord application secrets to activate registration.</p>`;
    else if (!state.authenticated) accountRoot.innerHTML = `<h2>Join with Discord</h2><p>We request only your Discord ID, username, display name, and avatar. We do not request your email or messages. If you enter Pick’ems, your display name and avatar may appear on the public leaderboard.</p><p class="privacy-note">By continuing, you acknowledge the <a href="/privacy" data-link>UFL privacy notice</a>.</p><a class="button discord-button" href="/api/auth/discord">Continue with Discord →</a>`;
    else accountRoot.innerHTML = `${userCard(state.user)}<p class="button-row"><a class="button button-primary" href="/my-teams">My teams →</a></p><div class="button-row">${['owner','admin'].includes(state.user.role)?'<a class="button button-primary" href="/admin" data-link>Open admin clubhouse →</a>':''}<button class="button button-secondary" id="logout-button" type="button">Sign out</button></div>`;
  }
  if(suiteAllowed)accountRoot?.insertAdjacentHTML('beforeend','<p><a class="button button-primary" href="/league-suite">League Suite · Test leagues & EA results →</a></p>');
  document.querySelector('#logout-button')?.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.assign('/account');
  });
  const adminRoot = document.querySelector('#admin-root');
  if (!adminRoot) return;
  if (!state.configured) return void (adminRoot.innerHTML = '<h2>Backend setup required</h2><p>Connect Discord OAuth and the UFL database before using the admin clubhouse.</p>');
  if (!state.authenticated) return void (adminRoot.innerHTML = `<h2>Sign in required</h2><a class="button discord-button" href="/account?returnTo=${encodeURIComponent(location.pathname+location.search+location.hash)}">Continue with Discord →</a>`);
  if (!['owner','admin'].includes(state.user.role)) return void (adminRoot.innerHTML = '<h2>Administrator access required</h2><p>Your account is registered, but it does not have permission to open this page.</p>');
  const [membersResponse,eventsResponse,chatResponse,auditResponse,eaClubsResponse] = await Promise.all([
    fetch('/api/admin/users',{credentials:'same-origin'}),fetch('/api/admin/events',{credentials:'same-origin'}),
    fetch('/api/admin/chat',{credentials:'same-origin'}),fetch('/api/admin/audit',{credentials:'same-origin'}),
    fetch('/api/admin/ea-clubs',{credentials:'same-origin'})
  ]);
  if (!membersResponse.ok) return void (adminRoot.innerHTML = '<h2>Unable to load the admin panel</h2><p>Please sign in again or try later.</p>');
  const data = await membersResponse.json();
  adminTitleTeams=Array.isArray(data.teamTitleTeams)?data.teamTitleTeams:[];
  const events = eventsResponse.ok ? (await eventsResponse.json()).events : [];
  const messages = chatResponse.ok ? (await chatResponse.json()).messages : [];
  const audit = auditResponse.ok ? (await auditResponse.json()).entries : [];
  const eaClubs = await eaClubsResponse.json().catch(()=>({connection:'unavailable',channelId:'1520080337806299181',clubs:[]}));
  const adminParams=new URLSearchParams(window.location.search),requestedAdminTab=adminParams.get('tab'),allowedAdminTabs=new Set(['competitions','control-room','ea-matches','members','chat','audit']),activeAdminTab=allowedAdminTabs.has(requestedAdminTab)?requestedAdminTab:'competitions',selectedControlEvent=adminParams.get('event');
  const active=tab=>activeAdminTab===tab?' active':'';
  adminRoot.innerHTML = `<div class="admin-heading"><div><p class="eyebrow">Admin control panel</p><h2>League operations</h2><p class="admin-note">Assign registered members to teams here. Managers can edit and invite players; players can view their team hub. Teams can have multiple managers, and managers can manage multiple teams. Only the Owner can appoint administrators.</p></div><span class="season-chip season-chip-live">${escapeHtml(state.user.role)}</span></div><div class="admin-tabs" role="tablist"><button class="tab${active('competitions')}" data-admin-tab="competitions">Competitions</button><button class="tab${active('control-room')}" data-admin-tab="control-room">Tournament Control Room</button><button class="tab${active('ea-matches')}" data-admin-tab="ea-matches">EA Match Center</button><button class="tab${active('members')}" data-admin-tab="members">Members (${data.users.length})</button><button class="tab${active('chat')}" data-admin-tab="chat">Staff chat</button><button class="tab${active('audit')}" data-admin-tab="audit">Audit history</button></div><section class="admin-panel${active('competitions')}" data-admin-panel="competitions"><div class="admin-section-heading"><div><h2>Competition manager</h2><p>Draft, publish, update status, duplicate, archive, or remove events and cups.</p></div><a class="button button-primary" href="/wheel" data-link>Create in Unc Wheel →</a></div><div class="admin-event-list">${events.length?events.map(adminCompetitionCard).join(''):'<p class="admin-empty">No saved competitions yet.</p>'}</div></section><section class="admin-panel${active('control-room')}" data-admin-panel="control-room" id="control-room-panel">${adminControlRoom(events,selectedControlEvent)}</section><section class="admin-panel${active('ea-matches')}" data-admin-panel="ea-matches">${adminEaMatchCenter(eaClubs)}</section><section class="admin-panel${active('members')}" data-admin-panel="members"><div class="member-list">${data.users.map(user => adminMemberRow(user,data.canManageRoles)).join('')}</div></section><section class="admin-panel${active('chat')}" data-admin-panel="chat"><div class="admin-section-heading"><div><h2>Staff chat</h2><p>Private to owners and administrators.</p></div><button class="tab" id="refresh-admin-chat">Refresh</button></div>${adminChat(messages)}</section><section class="admin-panel${active('audit')}" data-admin-panel="audit"><div class="admin-section-heading"><div><h2>Audit history</h2><p>The latest protected administrative actions.</p></div></div>${adminAudit(audit)}</section>`;
  allowedAdminTabs.add('players');
  adminRoot.insertAdjacentHTML('afterbegin','<p><a class="button button-secondary" href="/my-teams">Teams · Create, assign managers & review applications →</a></p>');
  if(suiteAllowed)adminRoot.insertAdjacentHTML('afterbegin','<p><a class="button button-primary" href="/league-suite">League Suite · Test leagues & EA results →</a></p>');
  adminRoot.querySelector('.admin-tabs').insertAdjacentHTML('beforeend',`<button class="tab${requestedAdminTab==='players'?' active':''}" data-admin-tab="players">Players & rosters</button>`);
  adminRoot.insertAdjacentHTML('beforeend',`<section class="admin-panel${requestedAdminTab==='players'?' active':''}" data-admin-panel="players" id="admin-players-root"></section>`);
  if(requestedAdminTab==='players'){adminRoot.querySelector('[data-admin-tab="competitions"]').classList.remove('active');adminRoot.querySelector('[data-admin-panel="competitions"]').classList.remove('active');}
  hydrateAdminPlayers(adminRoot.querySelector('#admin-players-root'));
  wireEventShareButtons(adminRoot);
  document.querySelectorAll('[data-admin-tab]').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('[data-admin-tab]').forEach(tab=>tab.classList.toggle('active',tab===button));
    document.querySelectorAll('[data-admin-panel]').forEach(panel=>panel.classList.toggle('active',panel.dataset.adminPanel===button.dataset.adminTab));
    const url=new URL(window.location.href);url.searchParams.set('tab',button.dataset.adminTab);url.searchParams.delete('event');history.replaceState({},'',url);
  }));
  document.querySelectorAll('[data-ea-club]').forEach(button=>button.addEventListener('click',async()=>{
    const results=document.querySelector('#ea-match-results');
    document.querySelectorAll('[data-ea-club]').forEach(clubButton=>clubButton.classList.toggle('active',clubButton===button));
    button.disabled=true;results.innerHTML='<p class="admin-empty">Loading recent EA matches…</p>';
    const response=await fetch(`/api/admin/ea-clubs/${encodeURIComponent(button.dataset.eaClub)}/matches`,{credentials:'same-origin'}),payload=await response.json().catch(()=>({error:'Unable to read the match response.'}));
    results.innerHTML=response.ok?adminEaMatchResults(payload):`<div class="ea-awaiting-state"><h3>Recent matches unavailable</h3><p>${escapeHtml(payload.error||'Please try again later.')}</p></div>`;
    button.disabled=false;
  }));
  const wireControlRoom=()=>{
    const panel=document.querySelector('#control-room-panel');if(!panel)return;
    wireEventShareButtons(panel);
    const selector=panel.querySelector('[data-control-event]');
    selector?.addEventListener('change',()=>{
      const url=new URL(window.location.href);url.searchParams.set('tab','control-room');url.searchParams.set('event',selector.value);history.replaceState({},'',url);
      panel.innerHTML=adminControlRoom(events,selector.value);wireControlRoom();
    });
    const selectedId=selector?.value,item=events.find(event=>event.id===selectedId);
    panel.querySelectorAll('[data-event-score]').forEach(input=>input.addEventListener('change',()=>{
      const match=allCompetitionMatches(item?.snapshot).find(candidate=>candidate.id===input.dataset.matchId);if(!match)return;
      match[`${input.dataset.scoreSide}Score`]=normalizedScoreInput(input.value);
      recalculateCompetition(item.snapshot);panel.innerHTML=adminControlRoom(events,item.id);wireControlRoom();
      panel.querySelector('[data-control-message]').textContent='Unsaved result changes. Review the board, then save live results.';
    }));
    panel.querySelector('[data-control-save]')?.addEventListener('click',async event=>{
      const button=event.currentTarget,message=panel.querySelector('[data-control-message]');button.disabled=true;message.textContent='Saving live results…';
      const response=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,title:item.title,destination:item.destination,format:item.format,startsAt:item.startsAt,status:'published',snapshot:item.snapshot})});
      if(response.ok)message.textContent='Live results saved. The public tournament board is up to date.';else{const result=await response.json().catch(()=>({}));message.textContent=result.error||'Unable to save live results.';}button.disabled=false;
    });
    panel.querySelector('[data-control-status]')?.addEventListener('click',async event=>{
      const button=event.currentTarget,message=panel.querySelector('[data-control-message]'),status=panel.querySelector('[data-control-lifecycle]').value;button.disabled=true;message.textContent='Updating public status…';
      const response=await fetch('/api/admin/event-status',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,status})});
      if(response.ok){item.lifecycleStatus=status;panel.innerHTML=adminControlRoom(events,item.id);wireControlRoom();panel.querySelector('[data-control-message]').textContent='Public tournament status updated.';}else{const result=await response.json().catch(()=>({}));message.textContent=result.error||'Unable to update status.';button.disabled=false;}
    });
  };
  wireControlRoom();
  document.querySelectorAll('[data-role-user]').forEach(button => button.addEventListener('click', async () => {
    button.disabled = true;
    const update = await fetch('/api/admin/role', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ discordId: button.dataset.roleUser, role: button.dataset.nextRole }) });
    if (update.ok) hydrateAccount(); else button.disabled = false;
  }));
  import('/team-membership-ui.js?v=20261129-team-mobile').then(module=>module.installTeamAssignments(adminRoot)).catch(()=>{adminRoot.querySelectorAll('[data-team-assignment-user]').forEach(el=>el.textContent='Team assignment controls could not load. Refresh to retry.');});
  const eventPayload = (card,event,overrides={}) => ({
    id:event.id,title:card.querySelector('[data-event-title]').value.trim(),
    startsAt:card.querySelector('[data-event-start]').value ? new Date(card.querySelector('[data-event-start]').value).toISOString() : null,
    destination:card.querySelector('[data-event-destination]').value,format:event.format,status:event.status,snapshot:event.snapshot,...overrides
  });
  document.querySelectorAll('[data-admin-event]').forEach(card => {
    const event = events.find(item=>item.id===card.dataset.adminEvent);
    card.querySelector('[data-event-save]')?.addEventListener('click',async buttonEvent=>{
      const button=buttonEvent.currentTarget; button.disabled=true;
      const response=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(eventPayload(card,event))});
      if(response.ok) hydrateAccount(); else button.disabled=false;
    });
    card.querySelector('[data-event-status]')?.addEventListener('click',async buttonEvent=>{
      const button=buttonEvent.currentTarget; button.disabled=true;
      const status=card.querySelector('[data-event-lifecycle]').value;
      const response=await fetch('/api/admin/event-status',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({id:event.id,status})});
      if(response.ok) hydrateAccount(); else button.disabled=false;
    });
    card.querySelector('[data-event-publish]')?.addEventListener('click',async buttonEvent=>{
      const action=event.status==='published'?'unpublish':'publish';
      if(!window.confirm(`${action[0].toUpperCase()+action.slice(1)} ${event.title}?`)) return;
      const button=buttonEvent.currentTarget; button.disabled=true;
      const response=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(eventPayload(card,event,{status:event.status==='published'?'draft':'published'}))});
      if(response.ok) hydrateAccount(); else button.disabled=false;
    });
    card.querySelector('[data-event-duplicate]')?.addEventListener('click',async buttonEvent=>{
      const title=window.prompt('Name for the duplicated draft:',`${event.title} copy`);
      if(!title?.trim()) return;
      const button=buttonEvent.currentTarget; button.disabled=true;
      const duplicate=eventPayload(card,event,{id:undefined,title:title.trim(),status:'draft'}); delete duplicate.id;
      const response=await fetch('/api/admin/events',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(duplicate)});
      if(response.ok) hydrateAccount(); else button.disabled=false;
    });
    card.querySelector('[data-event-delete]')?.addEventListener('click',async ()=>{
      if(!window.confirm(`Permanently delete ${event.title}? This cannot be undone.`)) return;
      const response=await fetch(`/api/admin/events?id=${encodeURIComponent(event.id)}`,{method:'DELETE',credentials:'same-origin'});
      if(response.ok) hydrateAccount();
    });
  });
  document.querySelector('#admin-chat-form')?.addEventListener('submit',async submitEvent=>{
    submitEvent.preventDefault();
    const form=submitEvent.currentTarget,textarea=form.querySelector('textarea'),button=form.querySelector('button');
    button.disabled=true;
    const response=await fetch('/api/admin/chat',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({message:textarea.value})});
    if(response.ok) hydrateAccount(); else button.disabled=false;
  });
  document.querySelector('#refresh-admin-chat')?.addEventListener('click',hydrateAccount);
}

const archivedClubData=new Map();
async function loadClubSeason(key){
 const response=await fetch('/pickems-app/seasons/'+key+'.json');
 if(!response.ok)throw Error('Missing season snapshot');
 const saved=await response.json(),brief=window.UFL_SEASON_BRIEFS?.[key];
 if(!brief)return saved;
 const final=await fetch('/assets/archives/season-2/'+brief.division+'.json');
 if(!final.ok)throw Error('Missing final results');
 const season=await final.json(),byMatch=new Map(season.matches.map(m=>[m.id,m]));
 const weeks=saved.weeks.map(w=>({...w,matches:w.matches.map(m=>{
  const match=byMatch.get(m[0]);return match?[...m.slice(0,3),match.hs,match.as,match.kickoff,match.round]:m;
 })}));
 return {...saved,standings:brief.standings,weeks,leaderboards:{...saved.leaderboards,players:{...saved.leaderboards?.players,...brief.leaderboards.players}},status:'archived',resultOverrides:{},ownerOverridesAffectStandings:false};
}

function render(refreshCalendar=true,seasonResolved=false) {
  // Keep the viewport steady while replacing route content. The old DOM can
  // temporarily shorten the page, so capture the position before changing it.
  const scrollPosition = { left: window.scrollX, top: window.scrollY };
  let path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path === '/schedules/aggregate-byot') {
    history.replaceState({}, '', `/wheel/aggregate-byot${window.location.search}${window.location.hash}`);
    path = '/wheel/aggregate-byot';
  }
  const params = new URLSearchParams(window.location.search);
  if(path==='/pickems'&&window.UFLPickemsLocation.normalizeCompetition(params)){
    history.replaceState(history.state,'',path+'?'+params+window.location.hash);
  }
  const currentDivision=(!params.has('season')||params.get('season')==='current')&&currentDomesticRoute(path,params);
  if(currentDivision&&!seasonResolved){resolveDomesticRoute(path,params,currentDivision,()=>render(refreshCalendar,true));return;}
  const competition=domesticCompetitionContext(path,params);
  const pageMain=document.querySelector('main'),main=competitionContentRoot(pageMain,competition);
  const showNav=!competition;
  if(path==='/schedules'&&competition&&!params.has('type'))params.set('type',competition.division);
  const domestic=['6v6','10v10'].includes(params.get('type')||params.get('division')||'6v6');
  const historical=path==='/archives'||((!params.has('season')||params.get('season')==='2')&&domestic&&(['/standings','/stats'].includes(path)||path==='/schedules'&&params.has('type')));
  const legacy=!historical&&path!=='/pickems'&&!nativeSeasonToken(params.get('season'))&&(/^\/(clubs|teams|players|competitions)(\/|$)/.test(path)||['/totw','/tots','/standings','/stats','/schedules','/pickems'].includes(path));
  const divisionKey=params.get('type')||params.get('division')||path.split('/')[2];
  const archiveKeys=params.get('season')==='1'?['s1-6v6']:['/totw','/tots','/pickems'].includes(path)?['s2-6v6','s2-10v10']:['s2-'+(divisionKey==='10v10'?'10v10':'6v6')];
  if(legacy&&window.UFL_SEASON_BRIEFS&&archiveKeys.some(k=>!archivedClubData.has(k)||!leagueSeasons[k]?.weeks?.length)){
   const address=location.href;
   main.innerHTML='<section class="section" role="status">Loading league records…</section>';
   Promise.all(archiveKeys.map(key=>{
    if(!archivedClubData.has(key))archivedClubData.set(key,loadClubSeason(key).then(s=>leagueSeasons[key]=s).catch(e=>{archivedClubData.delete(key);throw e}));
    return archivedClubData.get(key);
   })).then(()=>{
    if(location.href===address){render();window.scrollTo({...scrollPosition,behavior:'instant'});}
   }).catch(()=>{if(location.href===address){main.innerHTML='<section class="section">League records could not be loaded. <button type="button">Try again</button></section>';main.querySelector('button').onclick=()=>location.reload();}});
   return;
  }
  if(refreshCalendar&&!historical&&!nativeSeasonToken(params.get('season')))refreshMatchdayCalendar(path,params);
  document.body.classList.toggle('matchday-route',path==='/schedules'&&['6v6','10v10'].includes(params.get('type')));
  document.body.classList.toggle('aggregate-embed', path === '/wheel/aggregate-byot' && params.get('embed') === '1');
  const hadClubTabFocus = document.activeElement?.matches?.('[aria-label="Club sections"] a');
  const canonicalPath = path === '/' ? '/' : path;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', `https://www.uncfutbolleague.com${canonicalPath}`);
  if(path==='/totw'&&nativeSeasonToken(params.get('season'))&&params.get('award')==='tots')path='/tots';
  if(path==='/help'){
    main.innerHTML=pageHero('UFL support','Help Center','Find instructions for playing, managing a team and running matchnight.')+'<section class="section" data-ufl-help></section>';
    const root=main.querySelector('[data-ufl-help]');
    import('/assets/help/center.js').then(module=>{if(root.isConnected)module.showHelp(root)}).catch(()=>{root.textContent='Help could not load. Refresh the page to retry.';});
  } else if(historical){
    const division=(params.get('type')||params.get('division'))==='10v10'?'10v10':'6v6';
    const view=path==='/stats'?'stats':path==='/schedules'?'results':params.get('view')||'standings';
    const title=competition?({standings:'Standings',stats:'Player & team stats',results:'Schedule & results'})[view]:'Season 2 · '+division;
    main.innerHTML=(view==='stats'
      ?'<header class="section stats-page-heading"><p class="section-kicker">UFL Season 2 · '+division+'</p><h1 class="competition-page-title">Archived stats</h1></header>'
      :pageHero('UFL · Season archives',title,'Final league records from Virtual Arena.'))+
      '<section class="section'+(view==='stats'?' stats-page-content':'')+'" data-season-archive></section>';
    const root=main.querySelector('[data-season-archive]');
    import('/assets/archives/season-archive.js?v=stats-category-tabs').then(module=>{if(root.isConnected)module.showArchive(root,division,view,params,!!competition)}).catch(()=>{if(root.isConnected)root.innerHTML='<p>Archive unavailable. <a href="">Reload archive</a></p>';});
  } else if(nativeSeasonToken(params.get('season'))&&(/^\/competitions\/(6v6|10v10)$/.test(path)||/^\/(clubs|players)(\/|$)/.test(path)||['/teams','/standings','/stats'].includes(path)||path==='/schedules'&&params.has('match'))){
    const division=competition?.division||(params.get('division')==='10v10'?'10v10':'6v6');
    const view=path.startsWith('/competitions/')?'overview':path==='/teams'?'clubs':path==='/schedules'?'match':path.slice(1);
    main.innerHTML='<section class="section competition-overview" data-published-competition aria-live="polite">Loading competition…</section>';
    showPublishedCompetition(main.firstElementChild,division,view,params,null,showNav);
  } else if (path==='/motm'||nativeSeasonToken(params.get('season'))&&['/standings','/stats','/totw','/tots','/schedules'].includes(path)){
    const division=(params.get('division')||params.get('type'))==='10v10'?'10v10':'6v6';
    main.innerHTML=workerMatchdayPage(division,path,showNav);
    hydrateWorkerMatchday(main.querySelector('[data-worker-matchday]'),division,path,params);
  } else if (path === routes.arcade) main.innerHTML = mountainArcadePage();
  else if (path === routes.sound) main.innerHTML = window.soundPage();
  else if (path === '/totw' || path === '/tots') { if(path === '/tots')params.set('award','tots'); main.innerHTML = window.UFLAwards.page(params,showNav); }
  else if (path === routes.coaching || path.startsWith('/coaching/')) main.innerHTML = window.coachingPage();
  else if (path === '/arcade/submit') main.innerHTML = arcadeSubmissionPage();
  else if (path === '/arcade/mountain-mayhem') main.innerHTML = '<section class="integrated-app arcade-host" aria-label="Mountain Mayhem"><iframe class="integrated-app-frame" src="/mountain-app/" title="Mountain Mayhem mountain chase game" scrolling="no"></iframe></section>';
  else if (path === routes.utility) main.innerHTML = utilityHubPage();
  else if (path === routes.fun) main.innerHTML = funPage();
  else if (path === routes.league) main.innerHTML = leaguePage();
  else if (path === '/season') main.innerHTML = uflSeasonPage();
  else if (/^\/competitions\/(6v6|10v10)$/.test(path)) main.innerHTML = competitionOverviewPage(path.split('/').pop(), params,showNav);
  else if (path === '/arcade/loosey-goosey') main.innerHTML = '<section class="integrated-app arcade-host" aria-label="Loosey Goosey"><iframe class="integrated-app-frame" src="/goose-app/" title="Loosey Goosey soccer runner" scrolling="no"></iframe></section>';
  else if (path === '/arcade/sandy-uppy') main.innerHTML = '<section class="integrated-app arcade-host" aria-label="Sandy Uppy"><iframe class="integrated-app-frame" src="/sandy-app/" title="Sandy Uppy beach soccer game" scrolling="no"></iframe></section>';
  else if (path === '/arcade/cleat') main.innerHTML = arcadeGamePage();
  else if (path === routes.rules) main.innerHTML = rulesPage();
  else if (path === routes.teams || path === '/clubs') main.innerHTML = leagueClubsPage(params,showNav);
  else if (path === '/teams/house/fc-sandy-bums' || path === '/teams/house/fc-mountains') main.innerHTML = houseClubTrackerPage(path.split('/').pop());
  else if (path.startsWith('/clubs/')) main.innerHTML = leagueClubProfile(decodeURIComponent(path.slice(7)),params,showNav);
  else if (path === '/players') main.innerHTML = leaguePlayersPage(params,showNav);
  else if (path.startsWith('/players/')) main.innerHTML = leaguePlayerProfile(path.slice(9),params,showNav);
  else if (path === '/stats') {
    main.innerHTML=leagueStatsPage(params,showNav);
    hydrateLegacyLeagueStats(main.querySelector('[data-legacy-league-stats]'),params);
  }
  else if (path === '/schedules/community-events') main.innerHTML = communityEventsPage();
  else if (path === '/schedules/league-cup') main.innerHTML = leagueCupPage();
  else if (path === '/schedules/byot-tournaments') main.innerHTML = byotTournamentsPage();
  else if (path === routes.schedules) main.innerHTML = schedulesPage(params,showNav);
  else if (path === routes.standings) main.innerHTML = leagueStandingsPage(params,showNav);
  else if (path === routes.users) main.innerHTML = usersPage();
  else if (path === routes.pickems) main.innerHTML = pickemsPage(showNav);
  else if (path === routes.func) main.innerHTML = funcPage();
  else if (path === routes.wheel) main.innerHTML = wheelPage();
  else if (path === '/wheel/aggregate-byot') main.innerHTML = aggregateByotPage();
  else if (path === routes.contact) main.innerHTML = contactPage();
  else if (path === routes.privacy) main.innerHTML = privacyPage();
  else if (path === routes.account) main.innerHTML = accountPage();
  else if (path === routes.ufb) main.innerHTML = ufbPage();
  else if (path === routes.admin) main.innerHTML = adminPage();
  else if(path==='/') main.innerHTML = homePage(); else main.innerHTML=pageHero('Page not found','This page is off the pitch.','The address may have changed. Use the navigation above or return to a hub.')+'<section class="section"><a class="button button-primary" href="/" data-link>Back to Home</a> <a class="button button-secondary" href="/league" data-link>League hub</a></section>';
  document.querySelectorAll('.nav-actions > a').forEach(a => a.classList.toggle('active', new URL(a.href).pathname === path));
  document.querySelectorAll('.nav-group-link').forEach(a => a.classList.toggle('active', path === new URL(a.href).pathname || path.startsWith(`${new URL(a.href).pathname}/`)));
  const activeHub = path === '/utility' || path.startsWith('/wheel') || path === '/coaching' || path.startsWith('/coaching/') ? 'utility' : path === '/fun' || path === '/sound' || path === '/func' || path === '/pickems' || path.startsWith('/arcade') ? 'fun' : path === '/league' || path === '/season' || path === '/archives' || path.startsWith('/competitions/') || ['/teams','/clubs','/players','/stats','/standings'].includes(path) || path.startsWith('/clubs/') || path.startsWith('/players/') || path.startsWith('/schedules') || path === '/totw' || path === '/tots' || path === '/motm' ? 'league' : '';
  document.querySelectorAll('[data-nav-hub]').forEach(group => group.classList.toggle('active', group.dataset.navHub === activeHub));
  if (path === '/arcade' || (path.startsWith('/arcade/') && path !== '/arcade/submit')) {
    const returnTo = encodeURIComponent(path + window.location.search);
    main.insertAdjacentHTML('afterbegin', '<p class="arcade-signup-note"><a href="/account?returnTo=' + returnTo +
      '" data-link>Sign up or sign in with Discord</a> before playing to add your personal best to the leaderboard.</p>');
  }
  bindDynamicActions();
  if(path === routes.sound)window.hydrateSound();
  if(!nativeSeasonToken(params.get('season'))&&(path === '/totw' || path === '/tots'))window.hydrateLeagueAwards();
  if(path === routes.coaching || path.startsWith('/coaching/'))window.hydrateCoaching();
  else window.disposeCoaching?.();
  if(typeof bindSandyTrackerPreview==='function')bindSandyTrackerPreview();
  if(!historical)bindLeagueExplorer();
  if(typeof hydrateLeagueRosters==='function')hydrateLeagueRosters();
  if(typeof hydratePlayerPhotos==='function')hydratePlayerPhotos();
  if(typeof hydrateTeamMedia==='function')hydrateTeamMedia();
  hydrateAccount();
  hydratePublishedEvents();
  if(path==='/season'||path==='/league')hydrateUflSeasonPage();
  hydrateHomeOverview();
  if(path.startsWith('/competitions/'))hydrateCompetitionOverview();
  hydrateByotPage();
  renderAggregateByotBoard();
  hydrateUsersDirectory();
  hydrateHomeCalendar();
  window.scrollTo({ ...scrollPosition, behavior: 'instant' });
  window.UFLUX?.afterRender(pageMain);
  if (hadClubTabFocus && document.activeElement === document.body) {
    main.querySelector('[aria-label="Club sections"] [aria-current="page"]')?.focus({preventScroll: true});
  }
}

window.addEventListener?.('ufl-timezone-change',()=>{if(location.pathname==='/'||location.pathname==='/schedules'||location.pathname.startsWith('/competitions/'))render();});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)refreshMatchdayCalendar(location.pathname.replace(/\/$/,'')||'/',new URLSearchParams(location.search));
});

function randomLocation() { return locations[Math.floor(Math.random() * locations.length)]; }
function setLocation() {
  const location = randomLocation();
  const footer = document.querySelector('#unc-location');
  const contact = document.querySelector('#contact-location');
  if (footer) footer.textContent = location;
  if (contact) contact.textContent = `Currently ${location}.`;
}
function bindDynamicActions() {
  bindScheduleAgenda();
  document.querySelectorAll('[data-copy-discord]').forEach(button=>button.addEventListener('click',async()=>{
    const status=document.querySelector('#invite-copy-status'),name=button.dataset.copyDiscord;
    try{await navigator.clipboard.writeText(name);status.textContent='Copied '+name+'. Paste it into Discord → Friends → Add Friend.';}
    catch{status.textContent='Could not copy automatically. Select and copy this username: '+name;}
  }));
  document.querySelector('#aggregate-reset')?.addEventListener('click',()=>{aggregateByotState=makeDefaultAggregateByotState();render();});
  document.querySelectorAll('[data-aggregate-team]').forEach(input=>input.addEventListener('input',()=>{renameAggregateTeam(Number(input.dataset.aggregateTeam),input.value);renderAggregateByotBoard();}));
  document.querySelectorAll('[data-aggregate-player]').forEach(input=>input.addEventListener('input',()=>{const [teamIndex,playerIndex]=input.dataset.aggregatePlayer.split(':').map(Number);aggregateByotState.rosters[teamIndex][playerIndex]=input.value;}));
  document.querySelectorAll('.integrated-app-frame').forEach(appFrame => {
    const syncAppTheme = () => {
      try { appFrame.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.theme; }
      catch { /* Same-origin production build; retain its default if unavailable. */ }
    };
    const fitApp = () => {
      try {
        const doc = appFrame.contentDocument;
        syncAppTheme();
        const height = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
        appFrame.style.height = `${height}px`;
        appFrame.closest('.integrated-app')?.style.setProperty('height', `${height}px`);
        doc.documentElement.style.overflow = 'hidden';
        doc.body.style.overflow = 'hidden';
      } catch { /* Same-origin production build; retain fallback height if unavailable. */ }
    };
    appFrame.addEventListener('load', () => {
      fitApp();
      const observer = new ResizeObserver(fitApp);
      const frameRoot = appFrame.contentDocument?.documentElement;
      if (frameRoot) observer.observe(frameRoot);
      window.setTimeout(fitApp, 250);
      window.setTimeout(fitApp, 1000);
    });
  });
  document.querySelector('#contact-reroll')?.addEventListener('click', setLocation);
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[data-link]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
  event.preventDefault();
  history.pushState({}, '', link.href);
  document.querySelector('.main-nav').classList.remove('open');
  render();
});
window.addEventListener('popstate', render);
window.addEventListener('message', event => {
  if (event.origin !== location.origin || location.pathname.replace(/\/$/,'') !== '/pickems') return;
  const frame = document.querySelector('.pickems-host iframe');
  if (!frame || event.source !== frame.contentWindow || event.data?.type !== 'ufl-pickems-navigation') return;
  const {competition, currentDivision, matchday} = event.data;
  const params = ['6v6','10v10'].includes(currentDivision)
    ? new URLSearchParams({season:'current',division:currentDivision})
    : window.UFLPickemsLocation.competitionParams(competition);
  if (!params) return;
  if (Number.isSafeInteger(matchday) && matchday > 0) params.set('matchday',matchday);
  const next = '/pickems?' + params;
  if (next === location.pathname + location.search) return;
  history.replaceState({...history.state,uflScroll:{left:scrollX,top:scrollY}},'',location.href);
  history.pushState({},'',next);
  if (!matchday) {
    render();
    document.querySelector('.pickems-host iframe')?.focus({preventScroll:true});
  }
});
document.querySelector('.menu-button').addEventListener('click', event => {
  const nav = document.querySelector('.main-nav');
  const open = nav.classList.toggle('open');
  event.currentTarget.setAttribute('aria-expanded', open);
});
document.querySelectorAll('.nav-group').forEach(group => {
  const button = group.querySelector(':scope > button');
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-group.open').forEach(other => { if (other !== group) {other.classList.remove('open');other.querySelector(':scope > button')?.setAttribute('aria-expanded','false');} });
    const open = group.classList.toggle('open');
    button.setAttribute('aria-expanded', open);
  });
  group.addEventListener('mouseleave', () => {
    // A tap-open mobile menu stays open until a choice, another menu, or Escape.
    if (window.matchMedia('(max-width: 1240px)').matches) return;
    group.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
    button.blur();
  });
});
document.querySelector('#reroll-location').addEventListener('click', setLocation);
function setTheme(theme) {
  const validTheme = ['classic','dark','vintage'].includes(theme) ? theme : 'dark';
  document.documentElement.dataset.theme = validTheme;
  localStorage.setItem('ufl-theme', validTheme);
  document.querySelectorAll('[data-theme-choice]').forEach(button => {
    const selected = button.dataset.themeChoice === validTheme;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', selected);
  });
  document.querySelectorAll('.integrated-app-frame').forEach(frame => {
    if (frame.contentDocument) frame.contentDocument.documentElement.dataset.theme = validTheme;
  });
}
document.querySelectorAll('[data-theme-choice]').forEach(button => button.addEventListener('click', () => setTheme(button.dataset.themeChoice)));
setTheme(document.documentElement.dataset.theme);
setLocation();
render();

