import test from 'node:test';
import assert from 'node:assert/strict';
import {installLeagueNightPicker} from '../league-suite-assets/league-night-picker.js';

test('the fixture list mounts completed, empty, and pending review cards together', () => {
  const before = {document:globalThis.document};
  const mounted=[];
  const node=()=>({children:[],dataset:{},addEventListener(){},
    replaceChildren(){this.children=[];},append(...items){this.children.push(...items);}});
  globalThis.document={createElement(tag){
    if(tag!=='section')return node();
    const legend=node(),fields={querySelector:()=>legend},records=node();
    const elements={'button':node(),'[role="status"]':node(),'fieldset':fields,'[data-ea-records]':records};
    return {querySelector:key=>elements[key],fields,records};
  }};
  try {
    const fixture={id:'f1',home:{id:'h',eaClubId:'20'},away:{id:'a',eaClubId:'33'}};
    const candidate={matchId:'44',homeScore:0,awayScore:3,timestamp:1796184000000,playerCounts:[2,0]};
    const fixtures=[{accepted:{matchId:'22'},pending:false},{pending:undefined},{pending:{candidates:[candidate]}}];
    for(const data of fixtures)installLeagueNightPicker({fixture,leagueId:'shared-league',card:{addEventListener(){}},
      form:{before:panel=>mounted.push(panel)},choose(){},...data});
    assert.equal(mounted.length,3);
    assert.deepEqual(mounted.map(p=>p.fields.hidden),[true,true,false]);
    const [radio,info,stats]=mounted[2].records.children[0].children;
    assert.equal(radio.value,'44');
    assert.equal(radio.checked,true);
    assert.equal(info.children[0].textContent,'0–3');
    assert.equal(stats.textContent,'One team’s stats');
  } finally {Object.assign(globalThis,before);}
});
