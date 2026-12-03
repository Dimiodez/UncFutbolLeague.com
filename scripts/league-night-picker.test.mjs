import test from 'node:test';
import assert from 'node:assert/strict';
import {installLeagueNightPicker} from '../league-suite-assets/league-night-picker.js';

test('the fixture list mounts completed, empty, and pending review cards together', () => {
  const before = {document:globalThis.document,Option:globalThis.Option};
  const mounted=[];
  globalThis.Option=class Option {
    constructor(text,value){Object.assign(this,{text,value});}
  };
  globalThis.document={createElement(){
    const label={},button={},status={},select={value:'',closest:()=>label,addEventListener(){},
      replaceChildren(...options){this.options=options;this.value=options[0]?.value||'';},append(option){this.options.push(option);}};
    const elements={'button':button,'[role="status"]':status,'select':select};
    button.addEventListener=()=>{};
    const panel={querySelector:key=>elements[key],select,label};
    return panel;
  }};
  try {
    const fixture={id:'f1',home:{eaClubId:'20'},away:{eaClubId:'33'}};
    const candidate={matchId:'44',homeScore:0,awayScore:3,timestamp:1796184000000};
    const fixtures=[{accepted:{matchId:'22'},pending:false},{pending:undefined},{pending:{candidates:[candidate]}}];
    for(const data of fixtures)installLeagueNightPicker({fixture,leagueId:'shared-league',card:{addEventListener(){}},
      form:{before:panel=>mounted.push(panel)},choose(){},...data});
    assert.equal(mounted.length,3);
    assert.deepEqual(mounted.map(p=>p.label.hidden),[true,true,false]);
    assert.equal(mounted[2].select.value,'44');
    assert.match(mounted[2].select.options[1].text,/0–3/);
  } finally {Object.assign(globalThis,before);}
});
