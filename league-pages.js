/* Clone-only presentation layer. No EA requests or account linking. */
const leagueArtwork = [
  ['BAY','bayern','Munich, Germany','Bavarian ambition, red shirts and a stadium built for big nights.'],
  ['COM','como','Lake Como, Italy','Lakeside football in royal blue, framed by the mountains of Lombardy.'],
  ['GOTH','gotham-city','Gotham City','The Dark Knights bring black-and-gold football to Wayne Memorial Stadium.'],
  ['HAM','hamkam','Hamar, Norway','Green and white, Norwegian roots and a proud Season 1 championship.'],
  ['IB','island-boys','The Caribbean','The Reefsharks bring tropical colour and the spirit of “Rise with the Wave.”'],
  ['JAG','jagiellonia','Białystok, Poland','Red and yellow, Polish roots and a matchday full of character.'],
  ['NL','new-legacy','Manchester, England','A new chapter, an attacking identity and a home at Legacy Stadium.'],
  ['PAL','palermo','Palermo, Sicily','Pink-and-black football with the unmistakable character of Sicily.'],
  ['PUM','pumas-unam','Mexico City, Mexico','University roots, navy and gold, and the iconic Pumas identity.'],
  ['TAB','tabascokids','Villahermosa, Mexico','Red, white and green, with a little extra heat on match night.']
];
// Owner-approved stadium images, scoped to the current division and club.
// Explicitly published team uploads retain precedence over these bundled defaults.
const leagueStadiumPhotos={
  '6v6:ARS':'/assets/league/arsenal-stadium.webp',
  '6v6:club-1790182556439':'/assets/league/rippettes-stadium.webp',
  '10v10:NSH':'/assets/league/night-shift-stadium.webp'
};
// Content-hashed renditions are immutable; originals remain unchanged for recovery.
const leagueStadiumRenditions = {
  "/assets/league/arsenal-stadium.webp": [
    [
      480,
      "/assets/league/stadiums/arsenal-480-2755ab2e9868.webp"
    ],
    [
      640,
      "/assets/league/stadiums/arsenal-640-2f572e14485f.webp"
    ],
    [
      960,
      "/assets/league/stadiums/arsenal-960-5803ef0f79f7.webp"
    ],
    [
      1200,
      "/assets/league/stadiums/arsenal-1200-26cd43810f44.webp"
    ]
  ],
  "/assets/league/rippettes-stadium.webp": [
    [
      480,
      "/assets/league/stadiums/rippettes-480-b01141fece45.webp"
    ],
    [
      640,
      "/assets/league/stadiums/rippettes-640-c227a6824f73.webp"
    ],
    [
      960,
      "/assets/league/stadiums/rippettes-960-60ac0b0e2bdd.webp"
    ],
    [
      1200,
      "/assets/league/stadiums/rippettes-1200-fdcbb599e440.webp"
    ]
  ],
  "/assets/league/night-shift-stadium.webp": [
    [
      480,
      "/assets/league/stadiums/night-shift-480-8ba55d096b47.webp"
    ],
    [
      640,
      "/assets/league/stadiums/night-shift-640-c87b7f042e91.webp"
    ],
    [
      960,
      "/assets/league/stadiums/night-shift-960-8d5c9e517cdc.webp"
    ],
    [
      1200,
      "/assets/league/stadiums/night-shift-1200-6b5814ee0a55.webp"
    ]
  ]
};
function leagueClubArtworkAttributes(image,placement='card') {
  const sources=leagueStadiumRenditions[image];
  const loading=placement==='profile'?'loading="eager" fetchpriority="high"':'loading="lazy"';
  // Never attach bundled renditions to uploaded media or unrelated club artwork.
  if(!sources)return `src="${escapeHtml(image)}" ${loading} decoding="async"`;
  const primary=placement==='card'?sources[0]:sources[sources.length-1];
  // Object-fit:cover can fill a tall desktop column: use the full optimized size there.
  const sizes=placement==='card'?'(max-width: 640px) 92vw, (max-width: 1000px) 45vw, (max-width: 1282px) 30vw, 377px':placement==='featured'?'(max-width: 800px) 92vw, 1200px':'(max-width: 640px) 92vw, 1200px';
  return `src="${escapeHtml(primary[1])}" srcset="${sources.map(([width,url])=>`${escapeHtml(url)} ${width}w`).join(', ')}" sizes="${sizes}" width="1200" height="800" ${loading} decoding="async"`;
}
// Public reference directory snapshot, explicitly limited to Season 1 6v6.
const leaguePlayerReference = [
  ['1790037122937','A_Poon','GOTH','10'],['1790040167969','BIGHIMUP','COM','',true],
  ['1790039653579','Bilal','PUM','30'],['1790039636892','Bradical','PUM','20'],
  ['1790040154536','BravoAnte','COM','25'],['1790037493288','Bruceybistro','HAM','',true],
  ['1790040112875','bRzGabriel98','COM','',true],['1790037129806','Cam','GOTH','15'],
  ['1790040141524','DimiOdez','COM','',true],['1790037114483','DonkeyKongsBong','GOTH','5'],
  ['1790039666683','germanwigends','PUM','35'],['1790039616426','H00bear','PUM','5'],
  ['1790037158112','i_spit_hot_fire','GOTH','30'],['1790037469426','J2theGut22','HAM','',true],
  ['1790037150378','KLee','GOTH','25'],['1790039623256','liz','PUM','10'],
  ['1790040121906','LondonIsRed','COM','',true],['1790037412465','Luuuiiisss7','HAM','',true],
  ['1790039646060','phantom','PUM','25'],['1790040177840','RaengerQuan','COM','',true],
  ['1790037457695','Salmon','HAM','',true],['1790037428289','Schweinslap','HAM','',true],
  ['1790037139988','Tee','GOTH','20'],['1790037441815','thealphabetman','HAM','',true],
  ['1790040132841','Vinicimnj','COM','',true],['1790039630375','zo','PUM','15']
].map(([id,name,club,number,portrait])=>({id,name,club,number,portrait}));

const leagueStatCategories = [
  ['goals','Golden Boot','Goals','Attack','The finishers who turn chances into goals.'],
  ['assists','Playmakers','Assists','Playmaking','The final pass before the celebration.'],
  ['contributions','Total impact','Goals + assists','Playmaking','Scoring and creating, counted together.'],
  ['tackles','Ball winners','Tackles per game','Defense','The players who win possession back.'],
  ['clean-sheets','Shutout specialists','Defender clean sheets','Defense','Keeping the opposition off the scoreboard.'],
  ['rating','MVP race','Average match rating','MVP','Consistency across every match.']
];
const leagueLiveFeeds = new Map();
const leagueLivePending = new Set();
function leagueOfficialSource(context,kind) {
  const competition=context.division==='10v10'?3:1, season=context.selected.id==='1'?1:context.division==='10v10'?5:2;
  return `https://ufl.virtualarena.app/competitions/${competition}/seasons/${season}/${kind}`;
}
function leagueFeedNote(context,kind) {
  if(!context.selected.divisions[context.division])return '<p class="sync-note">This division was not contested in the selected season.</p>';
  const live=context.selected.current&&!context.season?.ownerOverridesAffectStandings?leagueLiveFeeds.get(`${context.division}:${kind}`):null, stamp=live?.syncedAt||context.season?.syncedAt;
  if(window.UFL_SEASON_BRIEFS&&context.selected.id==='2')return '<p class="sync-note"><a href="/archives?division='+context.division+'" data-link>Final Season 2 archive →</a></p>';
  return `<p class="sync-note">${context.archive?'Archived official results':live?'Official VA feed · refreshes every 5 minutes':'Official VA feed · showing the last saved update'}${stamp?` · ${escapeHtml(new Date(stamp).toLocaleString())}`:''}. Updates follow results recorded on Virtual Arena.</p><a class="button button-secondary" href="${leagueOfficialSource(context,kind)}" target="_blank" rel="noopener noreferrer">Open official ${kind} ↗</a>`;
}
function leagueViewContext(params) {
  const selected=selectedLeagueSeason(params);
  const division=params.get('division')==='10v10'?'10v10':'6v6';
  let official=leagueSeasonFor(division,selected.id);
  if(selected.id==='2'&&official){
    const live=leagueLiveFeeds.get(`${division}:standings`), stats=leagueLiveFeeds.get(`${division}:stats`);
    const mapped=!official.ownerOverridesAffectStandings&&live?.standings.map(row=>{const team=official.teamDetails?.find(t=>t.teamId===row.teamId)||official.teamDetails?.find(t=>t.name===row.name);return team?[team.key,...row.stats]:null;});
    official={...official,...(mapped?.length&&mapped.every(Boolean)?{standings:mapped}:{}),...(stats?{leaderboards:stats.leaderboards}:{})};
  }
  const provisional=selected.id==='2'?leagueProvisionalSeasons[division]:null;
  const archive=selected.id==='1'&&division==='6v6';
  const aliases=leagueRosterClubAliases(division,official,provisional);
  const mappedKey=key=>aliases[key]||key;
  // Owner-confirmed rebrand. Keep old bookmarks working without a second team.
  if(provisional&&division==='6v6') aliases['club-1790181832909']='ITA';
  if(provisional&&division==='6v6') aliases['club-1790814116306']='LA';
  const season=provisional?{...official,
    teams:{...Object.fromEntries(provisional.clubs.map(c=>[c.key,[c.name,c.logo]])),...Object.fromEntries(Object.entries(official?.teams||{}).map(([key,team])=>[mappedKey(key),[team[0],team[1]||provisional.clubs.find(c=>c.key===mappedKey(key))?.logo||'/assets/ufl-mark.webp']]))},
    teamDetails:official?.teamDetails?.map(t=>({...t,key:mappedKey(t.key)})),
    standings:official?.standings?.map(([key,...stats])=>[mappedKey(key),...stats]),
    weeks:official?.weeks?.map(week=>({...week,matches:week.matches.map(([id,home,away,...scores])=>[id,mappedKey(home),mappedKey(away),...scores]),byes:week.byes?.map(bye=>({...bye,team:mappedKey(bye.team)}))})),
    provisionalClubs:provisional.clubs}:official;
  const managed=selected.id==='2'&&typeof leagueManagedRosterState!=='undefined'?leagueManagedRosterState.players?.[division]:null;
  const players=(archive?leaguePlayerReference:managed||provisional?.players||[]).map(player=>({...player,portrait:playerPortraitSource(player)}));
  return {selected,division,season,archive,provisional,players,clubAliases:aliases};
}
function leagueViewLink(path, context, extra='') {
  return `${path}?season=${context.selected.id}&division=${context.division}${extra}`;
}
function leagueViewNavigation(path, {selected,division}, native = false) {
  const url=(route,season=selected.id,series=division)=>route+'?'+new URLSearchParams(
    route==='/schedules'?{season,type:series}:{season,division:series});
  const overview='/competitions/'+division;
  const tabs=[[overview,'Overview'],['/clubs','Clubs'],['/players','Players'],['/standings','Standings'],['/schedules','Schedule'],['/stats','Stats'],['/totw','TOTW'],['/pickems','Pick’ems']];
  const seasons=leagueSeasonOptions.filter(s=>s.divisions[division]);
  const current=native?selected:{id:'3',label:'Season 3',game:'FC27'};
  const title=selected.id.startsWith('league_')?selected.label:'UFL '+selected.label;
  return '<header class="competition-context" aria-label="Competition navigation"><div class="competition-context-heading"><div><strong>'+division+' · '+escapeHtml(title)+'</strong><small>'+selected.game+(selected.archived?' · Archive':'')+'</small></div><label>Season<select data-competition-season aria-label="Competition season">'+[current,...seasons].map(s=>'<option value="'+escapeHtml(url(path,s.id))+'" '+(s.id===selected.id?'selected':'')+'>'+escapeHtml(s.label)+' · '+s.game+'</option>').join('')+'</select></label></div><nav class="competition-context-tabs" aria-label="'+division+' competition pages">'+tabs.map(([href,label])=>'<a href="'+escapeHtml(url(href))+'" data-link '+(path===href?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav><details class="competition-switcher"><summary>Switch competition</summary>'+['6v6','10v10'].map(series=>'<a href="'+escapeHtml(url('/competitions/'+series,selected.id==='3'||seasons.some(s=>s.id===selected.id&&s.divisions[series])?selected.id:'current',series))+'" data-link>'+series+'</a>').join('')+'<a href="/internationals">Internationals</a><a href="/league" data-link>All competitions</a></details></header>';
}
function domesticCompetitionContext(path, params) {
  const overview=path.match(/^\/competitions\/(6v6|10v10)$/);
  const division=overview?.[1]||(path==='/schedules'?params.get('type')||params.get('division'):params.get('division'));
  if (params.has('competition')||division&&!['6v6','10v10'].includes(division)||path==='/schedules'&&!division) return null;
  if (!overview&&!/^\/(clubs|players)(\/|$)/.test(path)&&
      !['/teams','/standings','/schedules','/stats','/totw','/tots','/motm','/pickems'].includes(path)) return null;
  if (['/totw','/tots'].includes(path)&&!division&&!nativeSeasonToken(params.get('season'))) return null;
  const token=nativeSeasonToken(params.get('season'))||(path==='/motm'?'3':null);
  const selected=token?{id:token,label:token==='3'?'Season 3':'Current competition',game:'FC27'}:selectedLeagueSeason(params);
  const tab=['/tots','/motm'].includes(path)?'/totw':overview?path:'/'+path.split('/')[1];
  return {division:division||'6v6',selected,tab:tab==='/teams'?'/clubs':tab,native:!!token};
}

function competitionContentRoot(main, context) {
  const section=main.querySelector(':scope > [data-competition-shell]');
  if (!context) {
    if(section)main.replaceChildren();
    return main;
  }
  const {tab,selected,division,native}=context;
  const key=division+':'+selected.id;
  if(section?.dataset.competitionShell===key){
    for(const link of section.querySelectorAll('.competition-context-tabs a')){
      if(new URL(link.href).pathname===tab)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    const picker=section.querySelector('[data-competition-season]');
    const route=new URL(section.querySelector('.competition-context-tabs [aria-current="page"]').href);
    for(const option of picker.options){
      const url=new URL(option.value,route);
      option.value=route.pathname+'?'+new URLSearchParams({...Object.fromEntries(route.searchParams),season:url.searchParams.get('season')});
    }
    return main.querySelector(':scope > [data-competition-content]');
  }
  main.innerHTML='<section class="section competition-navigation-shell" data-competition-shell="'+escapeHtml(key)+'">'+
    leagueViewNavigation(tab,context,native)+'</section><div data-competition-content></div>';
  return main.lastElementChild;
}

function leagueClubVisual(key, season) {
  if(!key)return {name:'Free agent',logo:'/assets/ufl-mark.webp',image:'/assets/ufl-banner.jpg',location:'Player pool',copy:'Available for team assignment.'};
  const [name,logo]=leagueTeam(key,season);
  const current=season?.provisionalClubs?.find(c=>c.key===key);
  const media=season?.uflSeason===2&&typeof leagueTeamMediaState!=='undefined'?leagueTeamMediaState.teams?.[`${season.division}:${key}`]||{}:{};
  const stadium=season?.uflSeason===2?leagueStadiumPhotos[`${season.division}:${key}`]:null;
  const registered=season?.uflSeason===2?season?.teamDetails?.find(c=>c.key===key&&c.registered!==false):null;
  if(registered) return {name,logo:logo||current?.logo||'/assets/ufl-mark.webp',image:stadium||current?.image||registered.cover||'/assets/ufl-banner.jpg',location:'Season 2 · VA registered',copy:'Registered for this division on Virtual Arena. Website player assignments remain staff-managed while official rosters are verified.',officialUrl:registered.url,banner:registered.cover||'',...media};
  if(current) return {name,logo:current.logo,image:stadium||current.image,location:'Season 2 · Provisional club',copy:'Meet the current squad. Club and player listings are from our collaborator’s roster; official VA registration will be linked as clubs register.',...media};
  const artwork=leagueArtwork.find(row=>row[0]===key&&name===leagueTeam(key,leagueSeasons['s1-6v6'])[0]);
  return {name,logo:artwork?`/assets/league/${artwork[1]}-crest.png`:logo,image:artwork?`/assets/league/${artwork[1]}.jpg`:'/assets/ufl-banner.jpg',location:artwork?.[2]||'UFL clubhouse',copy:artwork?.[3]||'Meet the squad. Club artwork and roster details will be added as the season takes shape.'};
}
function leagueClubCard(key,context) {
  const visual=leagueClubVisual(key,context.season);
  const stats=context.season.teamDetails?.find(t=>t.key===key)?.stats;
  const players=context.players.filter(p=>p.club===key).length;
  return `<a class="league-club-tile" href="${leagueViewLink(`/clubs/${encodeURIComponent(key)}`,context)}" data-link><div class="league-club-art"><img ${leagueClubArtworkAttributes(visual.image)} alt="${escapeHtml(visual.name)} club artwork"><span class="league-art-caption">${escapeHtml(visual.location)}</span></div><div class="league-club-body"><img class="league-club-crest" src="${escapeHtml(visual.logo)}" alt="${escapeHtml(visual.name)} crest" loading="lazy"><small>${context.division} · ${context.selected.label}</small><h2>${escapeHtml(visual.name)}</h2><p>${escapeHtml(visual.copy)}</p><div class="league-tile-footer"><span>${stats?.played?`${stats.wins}W · ${stats.draws}D · ${stats.losses}L`:`${players} ${context.archive?'reference':'provisional'} players`}</span><strong>Meet the club →</strong></div></div></a>`;
}
function leagueClubsPage(params,showNav=true) {
  if(params.get('division')==='house') return teamsPage(params);
  const context=leagueViewContext(params);
  const keys=Object.keys(context.season?.teams||{}).sort((a,b)=>leagueTeam(a,context.season)[0].localeCompare(leagueTeam(b,context.season)[0]));
  return pageHero('UFL · League','The clubs','Different colours. Different identities. One league.')+`<section class="section league-explorer">${showNav?leagueViewNavigation('/clubs',context):''}${context.provisional?'<p class="sync-note">Provisional club and player roster from our collaborator · official VA registration will be linked as clubs register.</p>':''}<div class="league-directory-head"><div><span class="section-kicker">Club directory</span><h2>Find your colours.</h2></div><span>${keys.length} clubs</span></div><div class="league-club-tiles">${keys.map(key=>leagueClubCard(key,context)).join('')}</div>${keys.length?'':emptyState(context.selected.archived&&!context.selected.divisions[context.division]?'Season 1 was 6v6 only':'No published clubs yet',context.selected.archived&&!context.selected.divisions[context.division]?'10v10 was not contested in this season. Browse the 6v6 archive or current 10v10 instead.':'Clubs will appear when the official list is available.',`<a href="/clubs?season=1&division=6v6" data-link>Season 1 · 6v6</a> · <a href="/clubs?season=2&division=10v10" data-link>Current 10v10</a>`)}</section>`;
}
function playerLeagueMemberships(player,context){
  if(context.archive)return [{division:context.division,...leagueClubVisual(player.club,context.season)}];
  const identity=playerIdentityKey(player);
  return ['6v6','10v10'].flatMap(division=>{
    const other=leagueViewContext(new URLSearchParams({season:context.selected.id,division}));
    const entries=other.players.filter(candidate=>playerIdentityKey(candidate)===identity);
    // Do not merge ambiguous duplicate names into another person's team.
    const membership=division===context.division?player:entries.length===1?entries[0]:null;
    return membership?.club?[{division,...leagueClubVisual(membership.club,other.season)}]:[];
  });
}
function leaguePlayerCard(player,context) {
  player={...player,portrait:playerPortraitSource(player)};
  const club=leagueClubVisual(player.club,context.season);
  const memberships=playerLeagueMemberships(player,context);
  const logos=memberships.map(team=>`<figure title="${escapeHtml(`${team.division} · ${team.name}`)}"><img src="${escapeHtml(team.logo)}" alt="${escapeHtml(`${team.name} · ${team.division}`)}" loading="lazy">${memberships.length>1?`<figcaption>${team.division}</figcaption>`:''}</figure>`).join('');
  return `<a class="league-player-tile" data-player-card data-search="${escapeHtml((player.name+' '+memberships.map(team=>team.name).join(' ')).toLowerCase())}" href="${leagueViewLink(`/players/${player.id}`,context)}" data-link><div class="league-player-art" data-player-photo-id="${escapeHtml(player.id)}" data-player-photo-identity="${escapeHtml(playerPortraitIdentity(player))}" data-player-photo-name="${escapeHtml(player.name)}">${player.portrait?`<img src="${escapeHtml(typeof player.portrait==='string'?player.portrait:`/assets/league/player-${player.id}.jpg`)}" alt="${escapeHtml(player.name)}" loading="lazy">`:`<span class="league-shirt-number">${player.number?'#'+player.number:'UFL'}</span>`}<span class="league-player-season">S${context.selected.id} · ${context.division}</span></div><div class="league-player-body"><h2>${escapeHtml(player.name)}</h2><p>${escapeHtml(club.name)}</p><div class="league-player-memberships" aria-label="Team memberships">${logos}</div></div></a>`;
}
function leaguePlayersPage(params,showNav=true) {
  const context=leagueViewContext(params),requestedClub=params.get('club')||'',club=context.clubAliases?.[requestedClub]||requestedClub;
  const players=context.players.filter(p=>!club||(club==='free-agent'?!p.club:p.club===club));
  const clubs=Object.keys(context.season?.teams||{});
  return pageHero('UFL · League','The players','The faces behind the clubs. Find a teammate, explore a squad, meet the league.')+`<section class="section league-explorer">${showNav?leagueViewNavigation('/players',context):''}<div class="league-directory-head"><div><span class="section-kicker">Player directory</span><h2>Meet the lineup.</h2></div><label class="league-search">Search players<input id="league-player-search" type="search" placeholder="Player or club name" autocomplete="off"></label></div>${clubs.length?`<p class="sync-note">${context.archive?'Public collaborator directory snapshot · Season 1 reference rosters, not a complete official registration list.':'Provisional Season 2 rosters from our collaborator · VA registration and EA linking pending.'}</p><nav class="league-club-filters" aria-label="Filter players by club"><a class="${!club?'active':''}" href="${leagueViewLink('/players',context)}" data-link>All clubs <b>${context.players.length}</b></a>${clubs.map(key=>`<a class="${club===key?'active':''}" href="${leagueViewLink('/players',context,`&club=${key}`)}" data-link>${escapeHtml(leagueTeam(key,context.season)[0])} <b>${context.players.filter(p=>p.club===key).length}</b></a>`).join('')}</nav>`:''}<p id="league-player-count" aria-live="polite">${players.length} players</p><div class="league-player-grid">${players.map(p=>leaguePlayerCard(p,context)).join('')}</div><p id="league-player-no-results" class="empty-state" hidden>No players match that search.</p>${players.length?'':emptyState(context.archive?'No reference players for this club':'Player registration is coming next',context.archive?'There are no players listed for this club in the collaborator’s archived directory.':'The directory layout is ready. No Season 1 players have been carried into this season.',`<a class="button button-secondary" href="/players?season=1&division=6v6" data-link>Explore Season 1 players →</a>`)}</section>`;
}
function clubDashboardMatches(key,season) {
  return (season.weeks||[]).flatMap(week=>[
    ...week.matches.filter(match=>match[1]===key||match[2]===key).map(match=>{
      const home=match[1]===key;
      return {opponent:home?match[2]:match[1],home,state:scheduleMatchState(match,season),
        for:match[home?3:4],against:match[home?4:3],kickoff:match[5]||week.scheduledAt,
        round:match[6],week:week.week,date:week.date};
    }),
    ...(week.byes||[]).filter(bye=>bye.team===key).map(bye=>({
      state:'bye',kickoff:bye.scheduledAt,round:bye.round,week:week.week,date:week.date
    })),
  ]).sort((a,b)=>(a.kickoff||Infinity)-(b.kickoff||Infinity));
}

function clubMatchRows(matches,context,empty) {
  if(!matches.length)return '<p class="club-dash-empty">'+escapeHtml(empty)+'</p>';
  return '<ul class="club-match-list">'+matches.map(match=>{
    const opponent=match.opponent&&leagueClubVisual(match.opponent,context.season);
    const when=match.kickoff?window.UFLTime?.format?.(match.kickoff*1000)||match.date:match.date;
    const played=match.state==='played';
    const result=played?(match.for>match.against?'W':match.for===match.against?'D':'L'):null;
    const label=played?match.for+'–'+match.against:match.state==='missing'?'Result pending':match.state==='bye'?'Bye':(match.home?'Home':'Away');
    return '<li><div class="club-match-opponent">'+(opponent?'<img src="'+escapeHtml(opponent.logo||'/assets/ufl-mark.webp')+'" alt="" loading="lazy">':'')+
      '<div><small>'+escapeHtml(when||'Kickoff pending')+(match.round?' · Round '+escapeHtml(match.round):'')+'</small>'+
      (opponent?'<a href="'+leagueViewLink('/clubs/'+encodeURIComponent(match.opponent),context)+'" data-link>'+escapeHtml(opponent.name)+'</a>':'<strong>No match this round</strong>')+
      '</div></div><div class="club-match-result">'+(result?'<span data-form="'+result+'" aria-label="'+({W:'Win',D:'Draw',L:'Loss'}[result])+'">'+result+'</span>':'')+'<strong>'+escapeHtml(label)+'</strong></div></li>';
  }).join('')+'</ul>';
}

function clubDashboardTable(key,context) {
  const rows=context.season.standings||[], index=rows.findIndex(row=>row[0]===key);
  if(index<0)return '<p class="club-dash-empty">This club has no published league position yet.</p>';
  const from=Math.max(0,Math.min(index-1,rows.length-3));
  return '<div class="club-table-scroll" tabindex="0" role="region" aria-label="Nearby standings"><table><thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">P</th><th scope="col">W</th><th scope="col">D</th><th scope="col">L</th><th scope="col">GD</th><th scope="col">Pts</th></tr></thead><tbody>'+
    rows.slice(from,from+3).map(([id,p,w,d,l,gf,ga,gd,pts],offset)=>{
      const club=leagueClubVisual(id,context.season);
      return '<tr'+(id===key?' class="club-current-row"':'')+'><td>'+(from+offset+1)+'</td><th scope="row"><a href="'+leagueViewLink('/clubs/'+encodeURIComponent(id),context)+'" data-link>'+escapeHtml(club.name)+'</a></th><td>'+p+'</td><td>'+w+'</td><td>'+d+'</td><td>'+l+'</td><td>'+signed(gd)+'</td><td><strong>'+pts+'</strong></td></tr>';
    }).join('')+'</tbody></table></div>';
}

function clubDashboardLeaders(club,players,context) {
  const boards=context.season.leaderboards?.players||{};
  const leaders=[['goals','Goals'],['assists','Assists'],['goals_and_assists','Goals + assists']].flatMap(([kind,label])=>{
    const first=boards[kind]?.records?.find(row=>row.team?.name===club.name&&row.data?.name&&Number(row.stat)>0);
    if(!first)return [];
    const matches=players.filter(player=>player.name.toLowerCase()===first.data.name.toLowerCase());
    const player=matches.length===1?matches[0]:null;
    return ['<article class="club-leader"><strong>'+escapeHtml(first.stat)+'</strong><span>'+label+'</span><div>'+
      (player?.portrait?'<img src="'+escapeHtml(player.portrait)+'" alt="" loading="lazy">':'')+
      '<b>'+escapeHtml(first.data.name)+'</b></div></article>'];
  });
  return leaders.length?'<div class="club-leaders">'+leaders.join('')+'</div>':'<p class="club-dash-empty">Club leaders will appear when player statistics are published.</p>';
}

function leagueClubProfile(key,params,showNav=true) {
  const context=leagueViewContext(params);
  key=context.clubAliases?.[key]||key;
  if(!context.season?.teams?.[key]) return pageHero('UFL · League','Club not found','This club is not listed in the selected season.')+
    '<section class="section"><a href="'+leagueViewLink('/clubs',context)+'" data-link>Back to clubs →</a></section>';
  const club=leagueClubVisual(key,context.season), players=context.players.filter(player=>player.club===key);
  const record=context.season.standings?.find(row=>row[0]===key);
  const matches=clubDashboardMatches(key,context.season), history=matches.filter(match=>match.state==='played').reverse();
  const calendar=matches.filter(match=>match.state!=='played');
  const next=calendar.find(match=>match.state==='upcoming'&&(!match.kickoff||match.kickoff*1000>=Date.now()-7200000));
  const nextDay=next?calendar.filter(match=>match.week===next.week):[];
  const view=['calendar','history','squad'].includes(params.get('view'))?params.get('view'):'overview';
  const base='/clubs/'+encodeURIComponent(key);
  const viewLink=id=>leagueViewLink(base,context,id==='overview'?'':'&view='+id);
  const schedule='/schedules?'+new URLSearchParams({season:context.selected.id,type:context.division,team:key,matchday:'all'});
  const standings=leagueViewLink('/standings',context);
  const statList=[['Played',record?.[1]],['Wins',record?.[2]],['Draws',record?.[3]],['Losses',record?.[4]],['Points',record?.[8]]];
  if(record?.[1]>0)statList.push(['Win rate',Math.round(record[2]/record[1]*100)+'%']);
  const stats=statList.map(([label,value])=>'<div><strong>'+escapeHtml(value??'—')+'</strong><span>'+label+'</span></div>').join('');
  const squad='<section class="club-dashboard-squad"><div class="club-panel-heading"><h2>Squad</h2><a href="'+leagueViewLink('/players',context,'&club='+encodeURIComponent(key))+'" data-link>Player directory →</a></div>'+
    (players.length?'<div class="league-player-grid">'+players.map(player=>leaguePlayerCard(player,context)).join('')+'</div>':emptyState('Roster to follow','Registered players will appear here as the roster is updated.'))+'</section>';
  const fixturePanel=(title,rows,link,label,empty)=>'<section class="club-dash-panel"><div class="club-panel-heading"><h2>'+title+'</h2><a href="'+link+'" data-link>'+label+' →</a></div>'+clubMatchRows(rows,context,empty)+'</section>';
  const body=view==='calendar'?fixturePanel('Calendar',calendar,schedule,'Full league schedule','No fixtures or byes are published for this club yet.'):
    view==='history'?fixturePanel('Match history',history,schedule,'Full league schedule','This club has no posted results yet.'):
    view==='squad'?squad:
    '<div class="club-dash-grid"><div><section class="club-dash-panel"><div class="club-panel-heading"><h2>Standings</h2><a href="'+standings+'" data-link>Full table →</a></div>'+clubDashboardTable(key,context)+'</section>'+
    '<section class="club-dash-panel"><div class="club-panel-heading"><h2>Season leaders</h2><a href="'+leagueViewLink('/stats',context)+'" data-link>League stats →</a></div>'+clubDashboardLeaders(club,players,context)+'</section></div><div>'+
    fixturePanel('Next matchday',nextDay,viewLink('calendar'),'Club calendar','No upcoming fixtures are posted.')+
    fixturePanel('Recent results',history.slice(0,5),viewLink('history'),'Match history','This club has no posted results yet.')+'</div></div>'+squad;
  const tabs = '<nav class="club-dashboard-tabs" aria-label="Club sections">' +
    [['overview','Overview'],['calendar','Calendar'],['history','History'],['squad','Squad']].map(([id,label]) =>
      '<a href="'+viewLink(id)+'" data-link'+(view===id?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
  const artwork = view === 'overview'
    ? (club.banner?'<img class="club-profile-banner" src="'+escapeHtml(club.banner)+'" alt="" fetchpriority="high">':'') +
      '<img class="league-profile-art" '+leagueClubArtworkAttributes(club.image,'profile')+' alt="'+escapeHtml(club.name)+' stadium or club artwork">' +
      '<div><div class="league-mini-stats">'+stats+'</div></div>'
    : '';
  return '<section class="section league-explorer club-dashboard">'+(showNav?leagueViewNavigation('/clubs',context):'')+
    '<a class="league-back" href="'+leagueViewLink('/clubs',context)+'" data-link>← All clubs</a>'+
    '<article class="league-club-profile club-profile-dashboard" data-club-key="'+escapeHtml(key)+'">'+
    '<header class="club-profile-masthead"><div class="club-profile-identity"><img class="league-profile-crest" src="'+escapeHtml(club.logo||'/assets/ufl-mark.webp')+'" alt="">'+
    '<div><span class="section-kicker">'+escapeHtml(context.selected.label+' · '+context.division)+'</span><h1>'+escapeHtml(club.name)+'</h1><p>'+escapeHtml(club.location)+'</p></div></div></header>'+
    tabs+artwork+'</article>'+body+'</section>';
}

function leaguePlayerProfile(id,params,showNav=true) {
  const context=leagueViewContext(params),alias=!context.archive&&typeof leagueManagedRosterState!=='undefined'?leagueManagedRosterState.aliases?.[id]:null,player=context.players.find(p=>p.id===id)||(alias?context.players.find(p=>p.identity===alias):null);
  if(!player) return pageHero('UFL · League','Player not found','This player is not listed in the selected season.')+`<section class="section"><a href="${leagueViewLink('/players',context)}" data-link>Back to players →</a></section>`;
  const club=leagueClubVisual(player.club,context.season);
  return pageHero(`${context.selected.label} · ${context.division}`,player.name,club.name)+`<section class="section league-explorer">${showNav?leagueViewNavigation('/players',context):''}<a class="league-back" href="${leagueViewLink('/players',context)}" data-link>← All players</a><div class="league-player-profile">${leaguePlayerCard(player,context)}<article class="card"><span class="section-kicker">Player profile · ${context.archive?'archive':'provisional'}</span><h2>${escapeHtml(player.name)}</h2><p>${context.selected.label} ${context.archive?'reference':'provisional'} roster${player.number?` · Shirt #${player.number}`:''}</p><a class="table-team" href="${player.club?leagueViewLink(`/clubs/${player.club}`,context):leagueViewLink('/players',context,'&club=free-agent')}" data-link><img src="${escapeHtml(club.logo)}" alt=""><strong>${escapeHtml(club.name)} →</strong></a><p class="sync-note">EA account linking and individual match statistics are coming soon.</p><a class="button button-secondary" href="${leagueViewLink('/stats',context)}" data-link>Explore stats →</a></article></div></section>`;
}
const confirmedLeagueChampions={'s2-10v10':{key:'TFC',crest:'/assets/league/club-1790121400457-crest.png'}};

function leagueChampionBanner(champion,{title,heading='h2',stats,url,linkLabel}){
  return `<article class="league-champion-panel league-champion-announcement"><div>
    <span class="section-kicker">${escapeHtml(title)}</span>
    <${heading}>Congratulations, ${escapeHtml(champion.name)}!</${heading}>
    ${stats?`<p>${escapeHtml(stats)}</p>`:''}
    <a href="${escapeHtml(url)}" data-link>${escapeHtml(linkLabel)} →</a>
  </div><img class="league-champion-crest" src="${escapeHtml(champion.logo)}" alt="" width="130" height="130"></article>`;
}

function leagueStandingsPage(params,showNav=true) {
  const context=leagueViewContext(params),rows=context.season?.standings||[];
  const confirmed=confirmedLeagueChampions['s'+context.selected.id+'-'+context.division];
  const championKey=confirmed?.key||(context.archive?rows[0]?.[0]:null);
  const record=rows.find(row=>row[0]===championKey);
  const champion=championKey?leagueClubVisual(championKey,context.season):null;
  const titleBanner=confirmed&&champion?leagueChampionBanner({...champion,logo:confirmed.crest},{
    title:'UFL Season 2 · 10v10 champions',
    stats:record?record[8]+' points · '+record[2]+' wins · '+record[1]+' matches':'',
    url:leagueViewLink('/clubs/'+championKey,context),linkLabel:'Meet the champions'
  }):'';
  const table=rows.length?`<div class="table-wrap league-standings-table"><table><caption>${context.selected.label} · ${context.division}${champion?' · Final table':''}</caption><thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">P</th><th scope="col">W</th><th scope="col">D</th><th scope="col">L</th><th scope="col">GF</th><th scope="col">GA</th><th scope="col">GD</th><th scope="col">Pts</th></tr></thead><tbody>${rows.map(([key,p,w,d,l,gf,ga,gd,pts],index)=>{const club=leagueClubVisual(key,context.season);return `<tr ${key===championKey?'class="league-champion-row"':''}><td>${index+1}</td><th scope="row"><a class="table-team" href="${leagueViewLink(`/clubs/${key}`,context)}" data-link><img src="${escapeHtml(club.logo)}" alt="" loading="lazy"><strong>${escapeHtml(club.name)}</strong></a></th><td>${p}</td><td>${w}</td><td>${d}</td><td>${l}</td><td>${gf}</td><td>${ga}</td><td>${signed(gd)}</td><td><strong>${pts}</strong></td></tr>`;}).join('')}</tbody></table></div>`:emptyState('Standings to follow','The table will appear when clubs and results are available for this division.');
  return pageHero('UFL · League','The standings','The title race, the chasing pack and every point in between.')+`<section class="section league-explorer">${showNav?leagueViewNavigation('/standings',context):''}${titleBanner|| (champion?`<article class="league-champion-panel"><img src="${escapeHtml(champion.image)}" alt="" class="league-champion-backdrop"><div><span class="section-kicker">Season ${context.selected.id} champions</span><h2>${escapeHtml(champion.name)}</h2><p>${rows[0][8]} points · ${rows[0][2]} wins · ${rows[0][1]} matches</p><a href="${leagueViewLink(`/clubs/${rows[0][0]}`,context)}" data-link>Meet the champions →</a></div><img class="league-champion-crest" src="${escapeHtml(champion.logo)}" alt="${escapeHtml(champion.name)} crest"></article>`:`<div class="league-directory-head"><div><span class="section-kicker">League table</span><h2>A new title race.</h2></div><span>Official table</span></div>`)}${leagueFeedNote(context,'standings')}${table}<div class="league-directory-head"><div><span class="section-kicker">Season honours</span><h2>More than the table.</h2></div></div><div class="league-honours-grid">${[['League champions',champion?.name||'To be decided'],['Season MVP','Awaiting confirmed award'],['Golden Boot','Awaiting confirmed award']].map(([title,value])=>`<article class="card"><span class="section-kicker">${title}</span><h3>${escapeHtml(value)}</h3></article>`).join('')}</div></section>`;
}
const leagueStatFeedKeys = {goals:'goals',assists:'assists',contributions:'goals_and_assists',tackles:'tackles_per_game','clean-sheets':'defender_cleansheet',rating:'average_match_rating'};
function leagueStatsPage(params,showNav=true) {
  const context=leagueViewContext(params), group=params.get('category')||'All', boards=context.season?.leaderboards?.players||{};
  const records=id=>boards[leagueStatFeedKeys[id]]?.records||[];
  const player=row=>{
    const matches=context.players.filter(p=>p.name.toLowerCase()===String(row.data?.name||'').toLowerCase());
    return matches.length===1?`<a href="${leagueViewLink(`/players/${encodeURIComponent(matches[0].id)}`,context)}" data-link>${escapeHtml(row.data?.name)}</a>`:escapeHtml(row.data?.name||'Player');
  };
  const club=row=>{
    if(!row.team?.name)return '';
    const team=context.season?.teamDetails?.find(t=>t.name===row.team.name);
    return team?`<a href="${leagueViewLink(`/clubs/${encodeURIComponent(team.key)}`,context)}" data-link>${escapeHtml(row.team.name)}</a>`:escapeHtml(row.team.name);
  };
  return pageHero('UFL · League','The numbers game','Goals, creators, ball winners and the season’s standout performers.')+`<section class="section league-explorer">${showNav?leagueViewNavigation('/stats',context):''}${leagueFeedNote(context,'stats')}<div class="league-directory-head"><div><span class="section-kicker">Award watch</span><h2>Who sets the standard?</h2></div><span class="season-chip">Official match statistics</span></div><div class="league-award-watch">${leagueStatCategories.filter(c=>['goals','assists','contributions','rating'].includes(c[0])).map(([id,title,metric,category])=>{const first=records(id)[0],visible=group==='All'||group===category;const href=(visible?'':leagueViewLink('/stats',context,'&category='+category))+'#stats-'+id;return `<a href="${href}" ${visible?'':'data-link'} class="league-award-card"><span>${title}</span><h3>${metric}</h3><strong>${escapeHtml(first?.stat??'—')}</strong><small>${escapeHtml(first?.data?.name||'Awaiting recorded results')}</small></a>`;}).join('')}</div><div class="league-directory-head"><div><span class="section-kicker">Leaderboards</span><h2>Every kind of impact.</h2></div></div><nav class="league-club-filters" aria-label="Statistics category">${[['All','All leaderboards'],['Attack','Attack'],['Playmaking','Playmaking & G+A'],['Defense','Defense & shutouts'],['MVP','MVP']].map(([value,label])=>`<a class="${group===value?'active':''}" href="${leagueViewLink('/stats',context,`&category=${value}`)}" data-link>${label}</a>`).join('')}</nav><div class="league-stats-grid">${leagueStatCategories.filter(c=>group==='All'||c[3]===group).map(([id,title,metric,,copy])=>`<article class="league-stat-board" id="stats-${id}"><header><span class="section-kicker">${title}</span><h2>${metric}</h2><p>${copy}</p><a href="${leagueOfficialSource(context,'stats')}/players/${leagueStatFeedKeys[id]}" target="_blank" rel="noopener noreferrer">Full official leaderboard ↗</a></header><div class="league-stat-columns"><span>Player / club</span><span>${metric}</span></div>${records(id).length?`<ol class="league-stat-records">${records(id).map(row=>`<li><div><strong>${player(row)}</strong><small>${club(row)}${row.played!=null?` · ${escapeHtml(row.played)} appearances`:''}</small></div><b>${escapeHtml(row.stat??'—')}</b></li>`).join('')}</ol>`:`<div class="league-stat-empty"><span aria-hidden="true">—</span><h3>Waiting for the first numbers.</h3><p>No recorded ${metric.toLowerCase()} yet for ${context.selected.label} ${context.division}. Results will appear here as Virtual Arena publishes them.</p></div>`}</article>`).join('')}</div></section>`;
}
let leagueLiveRefreshTimer;
async function refreshPublicScheduleSnapshot(path, overviewDivision) {
  const search=window.location.search, params=new URLSearchParams(search), selected=selectedLeagueSeason(params), division=overviewDivision||params.get('type');
  if(selected.id!=='2'||!['6v6','10v10'].includes(division))return;
  const seasonKey='s2-'+division, key=division+':schedules', previous=leagueLiveFeeds.get(key);
  if(leagueLivePending.has(key))return;
  if(previous&&Date.now()-previous.loadedAt<300000){leagueLiveRefreshTimer=setTimeout(refreshLeagueFeed,300000-(Date.now()-previous.loadedAt));return;}
  leagueLivePending.add(key);
  try {
    const response=await fetch('/api/league/approved?competition='+encodeURIComponent(seasonKey),{cache:'no-store'});
    if(!response.ok)throw Error('Schedule snapshot unavailable');
    const data=await response.json();
    if(data.key!==seasonKey||data.division!==division||data.uflSeason!==2||data.competitionId!==(division==='10v10'?3:1)||data.seasonId!==(division==='10v10'?5:2)||!Array.isArray(data.weeks)||!data.weeks.length||!data.teams)throw Error('Wrong schedule snapshot');
    leagueLiveFeeds.set(key,{loadedAt:Date.now()});
    if(JSON.stringify(leagueSeasons[seasonKey])!==JSON.stringify(data)){
      leagueSeasons[seasonKey]=data;
      if(window.location.pathname===path&&window.location.search===search)render();
    }
  } catch { /* Keep all saved fixtures/results when the public snapshot is unavailable. */ }
  finally {leagueLivePending.delete(key);leagueLiveRefreshTimer=setTimeout(refreshLeagueFeed,300000);}
}
async function refreshLeagueFeed() {
  clearTimeout(leagueLiveRefreshTimer);
  if(window.UFL_SEASON_BRIEFS)return;
  const path=window.location.pathname;
  const overviewDivision = /^\/competitions\/(6v6|10v10)$/.exec(path)?.[1];
  if(path==='/schedules'||overviewDivision)return refreshPublicScheduleSnapshot(path,overviewDivision);
  const clubProfile=path.startsWith('/clubs/');
  if(!clubProfile&&!['/standings','/stats'].includes(path))return;
  const search=window.location.search, params=new URLSearchParams(search), context=leagueViewContext(params);
  if(context.selected.id!=='2')return;
  const kind=clubProfile?'stats':path.slice(1), key=`${context.division}:${kind}`, previous=leagueLiveFeeds.get(key);
  if(leagueLivePending.has(key))return;
  if(previous&&Date.now()-previous.loadedAt<300000){leagueLiveRefreshTimer=setTimeout(refreshLeagueFeed,300000-(Date.now()-previous.loadedAt));return;}
  leagueLivePending.add(key);
  try {
    const response=await fetch(`/api/league/live?division=${context.division}&kind=${kind}`);
    if(!response.ok)throw Error('Feed unavailable');
    const data=await response.json();
    if(data.division!==context.division||data.kind!==kind||data.season!=='2')throw Error('Wrong feed');
    leagueLiveFeeds.set(key,{...data,loadedAt:Date.now()});
    if(window.location.pathname===path&&window.location.search===search)render();
  } catch { /* Preserve the saved table/statistics during provider outages. */ }
  finally {leagueLivePending.delete(key);leagueLiveRefreshTimer=setTimeout(refreshLeagueFeed,300000);}
}
function bindLeagueExplorer() {
  refreshLeagueFeed();
  if(document.querySelector('.league-explorer')) document.querySelector('[data-nav-hub="league"]')?.classList.add('active');
  document.querySelector('#league-player-search')?.addEventListener('input',event=>{
    const term=event.target.value.trim().toLowerCase();
    let count=0;
    document.querySelectorAll('[data-player-card]').forEach(card=>{card.hidden=!card.dataset.search.includes(term);if(!card.hidden)count++;});
    document.querySelector('#league-player-count').textContent=`${count} players${term?' found':''}`;
    document.querySelector('#league-player-no-results').hidden=count>0||!term;
  });
}
