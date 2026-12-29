import test from 'node:test';
import assert from 'node:assert/strict';
import {internationalPlayerTotals} from '../functions/_lib/international-player-totals.js';

test('a new accepted EA appearance advances the published historical row once across national team changes', () => {
 const player={playerId:'va:52',name:'Historical name',teamId:'USA',teamName:'USA',apps:1,goals:1,assists:0,rating:null,cleanSheets:0};
 const draft={internationalBaseline:{cutover:{fixtureIds:['baseline']},sourcePlayerTotals:[player],playerLinks:[{eaPlayerId:'1234',playerId:'va:52'}]}};
 const fixture={id:'baseline',startsAt:1,status:'played',statsStatus:'available',home:{id:'USA',name:'USA'},away:{id:'ENG',name:'England'},homeScore:1,awayScore:0};
 const a={playerId:'va:52',name:player.name,teamId:'USA',rating:7,goals:1,assists:0,details:{tacklesWon:3}};
 const baseline={...fixture,appearances:[a]};
 assert.deepEqual(internationalPlayerTotals(draft,[baseline]),[player]);
 const future={...fixture,id:'next',startsAt:2,appearances:[{...a,playerId:'1234',teamId:'ENG',assists:1,goals:0,rating:9}]};
 const rows=internationalPlayerTotals(draft,[future,{...future,id:'disputed',statsStatus:'needs-review'},baseline]);
 assert.equal(rows.length,1);
 const {teamName,apps,goals,assists,goalContributions,rating,tacklesPerGame}=rows[0];
 assert.deepEqual([teamName,apps,goals,assists,goalContributions,rating,tacklesPerGame],['England',2,1,1,2,8,3]);
 assert.equal(player.apps,1);
});
