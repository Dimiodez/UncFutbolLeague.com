export function clubSearch(host,search,onSelect){
 host.innerHTML='<form><label>Find an EA club<input name="query" minlength="2" maxlength="80" required autocomplete="off" placeholder="In-game team name"></label><button class="button button-secondary" type="submit">Search clubs</button></form><p role="status" aria-live="polite"></p><div data-results></div>';
 const form=host.querySelector('form'),note=host.querySelector('[role=status]'),results=host.querySelector('[data-results]');
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;note.textContent='Searching EA clubs…';results.replaceChildren();
  try{
   const data=await search(form.elements.query.value);
   note.textContent=data.clubs.length?'Choose your in-game club.':'No matching clubs found. Try the exact in-game name.';
   for(const club of data.clubs){
    const row=document.createElement('div'),label=document.createElement('span'),link=document.createElement('button');
    row.className='search-result';label.textContent=club.name+' · EA '+club.id;link.type='button';
    link.className='button button-secondary';link.textContent='Link club';
    link.onclick=async()=>{
     link.disabled=true;
     try{await onSelect(club);note.textContent='Selected '+club.name+' · EA '+club.id;}
     catch(error){note.textContent=error.message;}
     finally{link.disabled=false;}
    };
    row.append(label,link);results.append(row);
   }
  }catch(error){note.textContent=error.message;}
  finally{button.disabled=false;}
 };
}
