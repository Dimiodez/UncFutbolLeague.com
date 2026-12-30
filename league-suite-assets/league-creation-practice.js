import {creationTransferWindow} from './league-window-controls.js';
import {installWizard} from './league-workshop-ux.js';
import {installCompetitionFields,readCompetitionRules} from './competition-rule-editor.js';
import {bindMatchnightControls} from './league-matchnight-controls.js';
import {bindTeamRuleControls,readTeamRuleControls} from './team-rule-controls.js';
import {leagueDivisions,createLeagueDraft,registerLeagueTeam,validateScheduleSettings,buildLeagueSchedule} from './league-engine.js';
import {addSchedulePreview} from './draft-schedule-preview.js';

const formats=['6v6','10v10'];
const clubNames=['Harbor Athletic','Northside FC','Riverside','Union Park','Eastgate','Summit City','Kingsbridge','Lakeside','West End','Old Town'];
const key=format=>'ufl-creation-practice-v1-'+format;
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const main=document.querySelector('#workshop-main');
const template=document.querySelector('#league-builder').parentElement.cloneNode(true);
const stylesheet=document.createElement('link');
stylesheet.rel='stylesheet';stylesheet.href='/league-suite-assets/league-creation-practice.css';document.head.append(stylesheet);
document.title='League creation practice · UFL';
document.querySelector('.preview-notice')?.remove();
main.classList.add('creation-practice');
main.innerHTML='<header><a href="/league-suite#competitions">← League Suite</a><h1>League creation practice</h1><p>Run a test season in this browser. Practice clubs, rosters and fixtures stay separate from official competitions.</p></header><section data-screen></section><p role="alert" data-error></p>';
const screen=main.querySelector('[data-screen]'),error=main.querySelector('[data-error]');
const load=format=>JSON.parse(localStorage.getItem(key(format))||'null');
function save(format,league){localStorage.setItem(key(format),JSON.stringify(league));}
function action(fn){return event=>{error.textContent='';try{fn(event);}catch(e){error.textContent=e.message;error.scrollIntoView({block:'nearest'});}};}
function directory(){
 error.textContent='';
 screen.innerHTML='<div class="practice-grid"></div>';
 const grid=screen.firstElementChild;
 for(const format of formats){
  const league=load(format),count=format==='6v6'?10:8;
  const item=document.createElement('article');item.className='card practice-format';
  item.innerHTML='<h2>'+format+'</h2><p>'+(league?escape(league.settings.league)+' · '+league.settings.teams.length+' teams':count+' example clubs available')+'</p><button class="button button-primary">'+(league?'Continue ':'Create ')+format+' practice league</button>';
  item.querySelector('button').onclick=action(()=>league?overview(format):start(format));grid.append(item);
 }
}
function start(format){
 const card=template.cloneNode(true),form=card.querySelector('form'),fields=form.elements;
 screen.replaceChildren(card);card.hidden=false;
 fields.season.value='UFL Season 3';fields.league.value='UFL '+format;
 fields.format.replaceChildren(new Option(format,format,true,true));
 fields.startDate.value=new Date().toLocaleDateString('en-CA',{timeZone:fields.timeZone.value});
 fields.weekday.value=format==='6v6'?'4':'2';
 installCompetitionFields(form,{},true);bindTeamRuleControls(form);bindMatchnightControls(form);
 const wizard=installWizard(form,{onClose:directory,saveHint:'This practice league is saved only in this browser.'});
 card.querySelector('h2').textContent=format+' practice league';
 form.querySelector('[type=submit]').textContent='Create practice league';
 wizard.focus();
 form.addEventListener('submit',action(event=>{
  event.preventDefault();
  const values=readTeamRuleControls(form),competitionRules=readCompetitionRules(form,values.startDate);
  for(const key of ['firstTransferWindow','transferName','transferFrom','transferTo','transferDays','window_signing','window_managerRelease','window_selfRelease'])delete values[key];
  const settings=validateScheduleSettings({...values,competitionRules,windows:creationTransferWindow(form),teams:[]});
  save(format,{settings:createLeagueDraft(settings).settings,rosters:{},stage:'open'});overview(format);
 }));
}
function overview(format){
 const league=load(format);if(!league){directory();return;}
 const {settings,stage,rosters}=league;
 const teams=settings.teams,minimum=settings.competitionRules.roster.min;
 const draft={...createLeagueDraft(settings),registrationOpen:stage==='open'};
 const schedule=stage==='scheduled'?buildLeagueSchedule(settings):null;
 const count=format==='6v6'?10:8;
 const groups=leagueDivisions(settings);
 const rosterSize=team=>(rosters[team.id]||[]).length;
 const registered=teams.reduce((sum,team)=>sum+rosterSize(team),0);
 screen.innerHTML='<button data-back>← Practice leagues</button><article class="card practice-home"><p class="practice-season">'+escape(settings.season)+' · '+format+'</p><h2>'+escape(settings.league)+'</h2><p>'+({open:'Registration open',closed:'Registration closed',scheduled:'Schedule ready'})[stage]+' · '+teams.length+' teams · '+registered+' players'+(schedule?' · '+schedule.fixtures.length+' fixtures':'')+'</p><section data-next-action></section><section data-calendar></section><details data-teams><summary>Registered teams ('+teams.length+')</summary><ul></ul></details><details><summary>League settings</summary><p>Roster '+minimum+'–'+settings.maxTeamSize+' · '+(settings.competitionRules.pointsSystem==='overtime'?'3/2/1/0 points':'3/1/0 points')+' · Forfeit score '+settings.competitionRules.forfeitScore+'–0</p><p>First kickoff '+escape(settings.time)+' · '+escape(settings.timeZone)+'</p></details></article><button data-delete>Delete this practice league</button>';
 screen.querySelector('[data-back]').onclick=directory;
 screen.querySelector('[data-delete]').onclick=action(()=>{if(confirm('Delete the '+format+' practice league saved in this browser?')){localStorage.removeItem(key(format));directory();}});
 const saveLeague=()=>{save(format,league);overview(format);};
 const controls=screen.querySelector('[data-next-action]'),calendar=screen.querySelector('[data-calendar]');
 if(stage==='open'){
  controls.innerHTML='<h3>Team registration</h3><form data-club><label>Team name<input required maxlength="80" name="club"></label><button>Add team</button></form><div class="practice-actions"><button data-samples>Add example clubs</button><button data-rosters>Fill example rosters</button><button class="button button-primary" data-close>Close registration</button></div><p>Preview fixtures with empty rosters. To finish registration, each club needs at least '+minimum+' players.</p>';
  const clubForm=controls.querySelector('[data-club]');
  if(groups.length){
   const label=document.createElement('label'),select=document.createElement('select');
   label.append('Division');select.name='division';
   for(const group of groups)select.add(new Option(group.label,group.id));
   label.append(select);clubForm.querySelector('button').before(label);
  }
  clubForm.onsubmit=action(event=>{event.preventDefault();league.settings=registerLeagueTeam(draft,{name:clubForm.elements.club.value,division:clubForm.elements.division?.value}).settings;saveLeague();});
  const sampleButton=controls.querySelector('[data-samples]');
  const remaining=clubNames.slice(0,count).filter(name=>!teams.some(t=>t.name.toLowerCase()===name.toLowerCase()));
  sampleButton.disabled=!remaining.length;sampleButton.onclick=action(()=>{let next=draft;for(const name of remaining){const bySize=leagueDivisions(next.settings).sort((a,b)=>a.teamIds.length-b.teamIds.length);next=registerLeagueTeam(next,{name,division:bySize[0]?.id});}league.settings=next.settings;saveLeague();});
  const fill=controls.querySelector('[data-rosters]');fill.disabled=!teams.some(team=>rosterSize(team)<minimum);
  fill.onclick=action(()=>{for(const team of teams){const roster=rosters[team.id]||=[];while(roster.length<minimum)roster.push(team.name+' Player '+(roster.length+1));}saveLeague();});
  controls.querySelector('[data-close]').onclick=action(()=>{if(teams.length<3)throw Error('Add at least three clubs before closing registration.');if(teams.some(team=>rosterSize(team)<minimum))throw Error('Fill the rosters to the season minimum before closing registration.');league.stage='closed';saveLeague();});
 }else{
  controls.innerHTML='<div class="practice-actions">'+(schedule?'':'<button data-generate class="button button-primary">Generate fixtures</button>')+'<button data-reopen>Reopen registration</button></div>';
  if(!schedule)controls.querySelector('[data-generate]').onclick=action(()=>{buildLeagueSchedule(settings);league.stage='scheduled';saveLeague();});
  controls.querySelector('[data-reopen]').onclick=action(()=>{if(schedule&&!confirm('Reopen registration and clear these practice fixtures?'))return;league.stage='open';saveLeague();});
 }
 for(const team of teams){
  const row=document.createElement('li');row.textContent=team.name+' · '+rosterSize(team)+' players'+(team.division?' · '+groups.find(group=>group.id===team.division)?.label:'');
  if(rosterSize(team))row.title=rosters[team.id].join(', ');screen.querySelector('[data-teams] ul').append(row);
 }
 if(!schedule){addSchedulePreview(calendar,draft);return;}
 const dates=[...new Set(schedule.fixtures.map(f=>f.date))].sort();
 calendar.innerHTML='<h3>Fixtures</h3><label>Matchnight<select></select></label><div class="practice-fixtures"></div>';
 const select=calendar.querySelector('select');
 for(const [index,date] of dates.entries())select.add(new Option('Matchnight '+(index+1)+' · '+date,date));
 const clock=new Intl.DateTimeFormat('en-US',{timeZone:settings.timeZone,hour:'numeric',minute:'2-digit',timeZoneName:'short'});
 function renderFixtures(){calendar.querySelector('.practice-fixtures').innerHTML=schedule.fixtures.filter(f=>f.date===select.value).map(f=>'<div><time>'+clock.format(f.startsAt)+'</time><strong>'+escape(f.home.name)+' vs '+escape(f.away.name)+'</strong></div>').join('');}
 select.onchange=renderFixtures;renderFixtures();
}
try{directory();}catch(e){error.textContent='Practice storage could not be opened. '+e.message;}
