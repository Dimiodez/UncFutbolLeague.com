import {sections} from './topics.js';
import {workspaceExamples} from './workspace-examples.js';
import {screenshots} from './screenshots.js';
function element(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
export function showHelp(root){
 root.classList.add('help-center');
 root.innerHTML='<label>Search help<input type="search" placeholder="Try roster, kickoff or wheel" autocomplete="off"></label><label>Browse by section<select><option value="">All sections</option></select></label><p role="status" aria-live="polite"></p><div data-guides></div>';
 const search=root.querySelector('input'),category=root.querySelector('select'),status=root.querySelector('[role=status]'),guides=root.querySelector('[data-guides]');
 const topics=[];
 for(const [group,entries] of sections){
  category.add(new Option(group,group));
  const block=element('section','');block.append(element('h2',group));guides.append(block);
  for(const [id,title,copy,href,action,picture] of entries){
   const example=workspaceExamples[id];
   const details=document.createElement('details');details.id='help-'+id;
   details.append(element('summary',title),element('p',copy));
   const link=element('a',action+' →');link.href=href;details.append(link);
   if(example){
    const heading=element('h3','Example · '+example.title),steps=document.createElement('ol');
    for(const step of example.steps)steps.append(element('li',step));
    details.append(heading,steps);
   }
   const images=[];
   if(picture)images.push([picture+'.png',picture==='find-results'?'Season archive match report':['team-draws','arcade'].includes(picture)?title:'Example screen for '+title.toLowerCase()]);
   if(example)images.push([example.image+'.webp',example.caption]);
   for(const [file,caption] of screenshots[id]||[]){
    images.push([file.includes('.')?file:file+'.webp',caption]);
   }
   if(images.length)details.addEventListener('toggle',()=>{
    if(!details.open||details.querySelector('figure'))return;
    for(const [file,caption] of images){
     const fig=document.createElement('figure'),img=document.createElement('img'),full=element('a','View full-size screenshot');
     img.src='/assets/help/'+file;img.alt=caption;img.decoding='async';
     full.href=img.src;full.target='_blank';full.rel='noopener';full.setAttribute('aria-label','View full-size screenshot (opens a new tab). '+caption);
     fig.append(img,element('figcaption',caption),full);details.append(fig);
    }
   });
   block.append(details);topics.push({group,block,details,text:[group,title,copy,example?.title,...(example?.steps||[]),...images.map(([,caption])=>caption)].join(' ').toLowerCase()});
  }
 }
 function filter(){
  const terms=search.value.trim().toLowerCase().split(/\s+/);let count=0;
  for(const t of topics){t.details.hidden=!!(category.value&&category.value!==t.group)||!terms.every(word=>t.text.includes(word));if(!t.details.hidden)count++;}
  for(const block of guides.children)block.hidden=!block.querySelector('details:not([hidden])');
  status.textContent=count?(count+' help topics'):'No matching topics. Try another word or choose All sections.';
 }
 const preset={team:'Teams, players and managers',staff:'League Suite and staff'}[new URLSearchParams(location.search).get('section')];
 if(preset)category.value=preset;
 search.oninput=filter;category.onchange=filter;filter();
 const id=location.hash.slice(1),target=topics.find(t=>t.details.id===id);
 if(target){if(category.value&&category.value!==target.group){category.value=target.group;filter();}target.details.open=true;requestAnimationFrame(()=>target.details.scrollIntoView());}
}
