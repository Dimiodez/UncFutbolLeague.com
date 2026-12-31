import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const scheduleSource = fs.readFileSync(new URL('../tournament-rounds.js', import.meta.url), 'utf8');

function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `Missing function ${name}`);
  const bodyStart = source.indexOf('{', start);
  let depth = 0;
  for (let index = bodyStart; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`Unable to extract ${name}`);
}

const names = [
  'publicGroupTable', 'publicLeagueTable', 'publicGroupFixtures',
  'balancedLeagueFixtures', 'makeByotSnapshot', 'allCompetitionMatches',
  'assignCompetitionMatch', 'decideCompetitionMatch', 'recalculateCompetition',
  'eventMatches', 'eventWinner', 'eventSchedulePath', 'eventSharePath', 'controlRoomBody',
  'adminControlRoom', 'normalizedScoreInput'
];
const context = {
  console, URLSearchParams,
  escapeHtml: value => String(value),
  eventShareTools: () => '<share-tools></share-tools>',
  eventBoard: () => '<event-board></event-board>'
};
vm.createContext(context);
vm.runInContext(scheduleSource,context);
vm.runInContext(names.map(extractFunction).join('\n'), context);

function mockForm(values) {
  return { elements: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value: String(value) }])) };
}

const eightNames = Array.from({ length: 8 }, (_, index) => `Team ${index + 1}`).join('\n');
const groups = context.makeByotSnapshot(mockForm({
  teamCount: 8, teams: eightNames, format: 'groups', groupCount: 2,
  qualifiers: 2, leagueGames: 4, qualificationPlan: '4:0'
}));
assert.deepEqual(Array.from(groups.groupStage.groups, group => group.length), [4, 4]);
assert.equal(groups.groupStage.fixtures.length, 12);
assert.deepEqual(Array.from(groups.rounds, round => round.length), [2, 1]);

const twelveNames = Array.from({ length: 12 }, (_, index) => `Club ${index + 1}`).join('\n');
const league = context.makeByotSnapshot(mockForm({
  teamCount: 12, teams: twelveNames, format: 'league', groupCount: 1,
  qualifiers: 2, leagueGames: 4, qualificationPlan: '6:4'
}));
assert.equal(league.leagueSnapshot.fixtures.length, 24);
assert.equal(league.leagueSnapshot.directPlaces, 6);
assert.equal(league.leagueSnapshot.playoffs.length, 2);
assert.deepEqual(Array.from(league.rounds, round => round.length), [4, 2, 1]);

league.leagueSnapshot.fixtures.forEach((match, index) => {
  match.homeScore = index % 3 + 1;
  match.awayScore = 0;
});
context.recalculateCompetition(league);
assert.ok(league.leagueSnapshot.playoffs.every(match => match.home !== 'TBD' && match.away !== 'TBD'));
league.leagueSnapshot.playoffs.forEach(match => { match.homeScore = 2; match.awayScore = 1; });
context.recalculateCompetition(league);
assert.ok(league.rounds[0].every(match => match.home !== 'TBD' && match.away !== 'TBD'));
league.rounds.forEach(round => {
  round.forEach(match => { match.homeScore = 3; match.awayScore = 1; });
  context.recalculateCompetition(league);
});
assert.notEqual(context.eventWinner(league), null);

const renderContext = { escapeHtml: value => String(value) };
vm.createContext(renderContext);
vm.runInContext(scheduleSource,renderContext);
vm.runInContext([
  'eventWinner', 'publicGroupTable', 'publicLeagueTable', 'publicGroupFixtures',
  'editableScore', 'publicMatch', 'eventFixtureRounds', 'eventBoard'
].map(extractFunction).join('\n'), renderContext);
const leagueBoard = renderContext.eventBoard(league, true);
assert.match(leagueBoard, /event-knockout-flow/);
assert.match(leagueBoard, /event-bracket-slot/);
assert.match(leagueBoard, /event-round-size-4/);
assert.ok(leagueBoard.indexOf('Quarterfinals') < leagueBoard.indexOf('Qualification playoffs'));
const groupBoard = renderContext.eventBoard(groups, false);
assert.match(groupBoard, /event-knockout-flow-wide/);
assert.match(groupBoard, /event-bracket-slot/);


const {fixtureRounds}=renderContext.UFLTournaments;
const leagueRounds=fixtureRounds(league.leagueSnapshot.fixtures,league.names);
assert.deepEqual(Array.from(leagueRounds, round=>round.matches.length),[6,6,6,6]);
assert.equal(leagueRounds.every(round=>new Set(round.matches.flatMap(match=>[match.home,match.away])).size===12),true);
assert.match(leagueBoard, /Round 1<\/strong><span>6 of 6 scored/);
const originalIds=league.leagueSnapshot.fixtures.map(match=>match.id).join('|');
const legacy={...league,leagueSnapshot:{...league.leagueSnapshot,fixtures:league.leagueSnapshot.fixtures.map(({round,...match})=>match)}};
const legacyBoard=renderContext.eventBoard(legacy,true);
assert.match(context.controlRoomBody({title:'Test round queue',snapshot:{...legacy,leagueSnapshot:{...legacy.leagueSnapshot,fixtures:legacy.leagueSnapshot.fixtures.map(match=>({...match,homeScore:'',awayScore:''}))}}}),/League · Round 1/);
for(const match of legacy.leagueSnapshot.fixtures)assert.equal(legacyBoard.split('data-match-id="'+match.id+'"').length-1,2);
assert.equal(legacy.leagueSnapshot.fixtures.map(match=>match.id).join('|'),originalIds);
assert.ok(legacy.leagueSnapshot.fixtures.every(match=>match.round===undefined));
assert.match(groupBoard,/Round 3/);

const controlRoom = context.adminControlRoom([{
  id: 'league-12345', title: 'League Night', status: 'published',
  lifecycleStatus: 'live', destination: 'community-events', snapshot: league
}], 'league-12345');
assert.match(controlRoom, /Tournament Control Room/);
assert.match(controlRoom, /Save live results/);
assert.match(controlRoom, /Matches completed/);
assert.equal(context.normalizedScoreInput('12'), 12);
assert.equal(context.normalizedScoreInput('7 goals'), 7);
assert.equal(context.normalizedScoreInput(''), '');

assert.equal(context.eventSharePath({ id: 'abc-12345', snapshot: { series: 'byot' } }), '/schedules/byot-tournaments?event=abc-12345');
assert.equal(context.eventSharePath({ id: 'cup-12345', destination: 'league-cup', snapshot: {} }), '/schedules/league-cup?event=cup-12345');

const styles = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
assert.match(styles, /\.event-league-fixtures\{grid-template-columns:minmax\(0,1fr\)\}/);
assert.match(styles, /\.event-bracket-match\{position:relative;grid-template-columns:minmax\(0,1fr\) auto minmax\(0,1fr\)/);
assert.match(styles, /A true knockout tree/);
assert.match(styles, /justify-content:stretch;overflow:visible/);
assert.match(source, /type="text" inputmode="numeric" pattern="\[0-9\]\*"/);
assert.match(source, /event-inline-score event-inline-score-readonly/);
assert.match(source, /data-delete-byot-event/);
assert.match(source, /method:'DELETE',credentials:'same-origin'/);

const adminEventsApi = fs.readFileSync(new URL('../functions/api/admin/events.js', import.meta.url), 'utf8');
assert.match(adminEventsApi, /\['owner', 'admin'\]\.includes\(actor\.role\)/);
assert.match(adminEventsApi, /export async function onRequestDelete/);
assert.match(adminEventsApi, /if \(!sameOrigin\(request\)\)/);

console.log('Tournament presets, advancement, winner, and share-link tests passed.');
