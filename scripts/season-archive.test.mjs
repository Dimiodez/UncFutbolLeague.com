import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir=new URL('../assets/archives/season-2/',import.meta.url);
const get=file=>JSON.parse(fs.readFileSync(new URL(file+'.json',dir)));
for(const [division,count,teams,entries] of [['6v6',90,10,412],['10v10',56,8,453]]){
 test(division+' has one score and report for each final, and standings reconcile to the scores',()=>{
  const {matches,standings}=get(division);
  assert.equal(matches.length,count);assert.equal(new Set(matches.map(m=>m.id)).size,count);
  assert.equal(standings.length,teams);
  for(const {name,values} of standings){
   const results=matches.filter(m=>m.home===name||m.away===name).map(m=>m.home===name?[m.hs,m.as]:[m.as,m.hs]);
   const wins=results.filter(([a,b])=>a>b).length,draws=results.filter(([a,b])=>a===b).length;
   const gf=results.reduce((n,r)=>n+r[0],0),ga=results.reduce((n,r)=>n+r[1],0);
   assert.deepEqual(values,[results.length,wins,draws,results.length-wins-draws,gf,ga,gf-ga,3*wins+draws]);
  }
  for(const m of matches){
   const report=get(division+'-round-'+m.round)[m.id];
   assert.ok(report&&Array.isArray(report.home)&&Array.isArray(report.away));
   for(const player of [...report.home,...report.away])assert.equal(player.length,report.columns.length+2);
  }
  const stats=get(division+'-stats');assert.equal(Object.keys(stats.teams).length,6);assert.equal(Object.keys(stats.players).length,7);
  assert.equal(Object.values(stats.players).reduce((n,b)=>n+b.rows.length,0),entries);
 });
}
