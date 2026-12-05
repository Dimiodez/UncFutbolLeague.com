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

test('the manual search labels off-night candidates and only passes selectable records to review', async t => {
  const handlers=new Map(),recordHandlers=new Map(),status={};
  const node=()=>({children:[],dataset:{},append(...items){this.children.push(...items);}});
  const fields={querySelector:()=>({})};
  const records={...node(),replaceChildren(){this.children=[];},addEventListener(name,handler){recordHandlers.set(name,handler);}};
  const elements={button:{addEventListener(name,handler){handlers.set(name,handler);}},
    '[role="status"]':status,fieldset:fields,'[data-ea-records]':records};
  const previousDocument=globalThis.document;
  t.after(()=>{globalThis.document=previousDocument;});
  globalThis.document={createElement:tag=>tag==='section'?{querySelector:key=>elements[key]}:node()};
  const fixture={id:'f1',home:{id:'h',eaClubId:'20'},away:{id:'a',eaClubId:'33'}};
  const offNight={matchId:'44',reviewKey:'44:demo',homeScore:2,awayScore:1,timestamp:1796184000000,outsideLeagueNight:true,playerCounts:[2,2]};
  const used={...offNight,matchId:'45',reviewKey:'45:demo',usedBy:'f2'};
  const selections=[];
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({feedsChecked:2,candidates:[offNight,used]}));
  installLeagueNightPicker({fixture,leagueId:'shared-league',card:{addEventListener(){}},form:{before(){}},
    choose(...selection){selections.push(selection);}});
  await handlers.get('click')();
  const [,init]=fetch.mock.calls[0].arguments;
  assert.deepEqual(JSON.parse(init.body),{id:'shared-league',fixtureId:'f1',operation:'check-match-history'});
  assert.match(status.textContent,/Confirm the play date/);
  const [availableRecord,usedRecord]=records.children;
  assert.match(availableRecord.children[1].children[1].textContent,/different match night/);
  assert.equal(usedRecord.children[0].disabled,true);
  const choose=recordHandlers.get('change');
  choose({target:{value:used.reviewKey}});
  choose({target:{value:offNight.reviewKey}});
  assert.deepEqual(selections,[[offNight,true]]);
});
