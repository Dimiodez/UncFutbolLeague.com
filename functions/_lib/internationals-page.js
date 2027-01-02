import {internationalData,escape as e} from './internationals.js';
import {internationalContent,internationalSection,SECTIONS} from './internationals-view.js';
import {getSession} from './auth.js';
const SECTION_TYPE='application/vnd.ufl.international-section+json';
const privateHeaders={'cache-control':'private, no-store','vary':'Cookie, Accept'};
export async function internationalPage({request,env}){
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const url=new URL(request.url);
 const parts=url.pathname.replace(/^\/internationals\/?/,'').split('/').filter(Boolean),section=parts[0]||'overview';
 const countryCode=parts[1]||null;
 if(!SECTIONS.includes(section)||(countryCode&&(section!=='teams'||parts.length!==2))||parts.length>2)return new Response('International page not found',{status:404});
 let data,actor;try{[data,actor]=await Promise.all([internationalData(env),getSession(request,env)]);}catch{return new Response('Internationals is temporarily unavailable. Please reload in a moment.',{status:503,headers:{'cache-control':'no-store'}});}
 const country=countryCode?data.teams.find(t=>t.id===countryCode):null;if(countryCode&&!country)return new Response('National team not found',{status:404});
 const manage=!!actor&&['owner','admin'].includes(actor.role);
 const people=manage&&section==='teams'?(await env.DB.prepare('SELECT p.id,p.discord_name FROM league_players p WHERE NOT EXISTS(SELECT 1 FROM league_player_aliases a WHERE a.alias_id=p.id) ORDER BY p.discord_name COLLATE NOCASE').all()).results:[];
 const title=(country?country.name+' · ':section==='overview'?'':section[0].toUpperCase()+section.slice(1)+' · ')+'UFL Internationals';
 if(request.headers.get('accept')===SECTION_TYPE){
  const body=request.method==='HEAD'?null:JSON.stringify({title,section,html:internationalSection(data,section,country,manage,people,url.searchParams)});
  return new Response(body,{headers:{...privateHeaders,'content-type':SECTION_TYPE+'; charset=utf-8'}});
 }
 const shell=await(await env.ASSETS.fetch(new Request(new URL('/',request.url),request))).text();
 let header=shell.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0]||'<header class="site-header"><a href="/">UNC FUTBOL LEAGUE</a></header>';
 let footer=shell.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0]||'';
 footer=footer.replace(/<div class="unc-location"[\s\S]*?<\/div>/,'');
 header=header.replace('class="nav-group nav-split-group nav-hub" data-nav-hub="league"', 'class="nav-group nav-split-group nav-hub active" data-nav-hub="league"')
  .replace('href="/internationals"', 'href="/internationals" aria-current="'+(section==='overview'?'page':'location')+'"');
 if(actor)header=header.replace('id="account-nav">Sign in','id="account-nav">Account');
 const html='<!doctype html><html lang="en" data-theme="dark" data-ufl-surface="site"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#071b36"><title>'+e(title)+'</title><meta name="description" content="UFL Internationals. National squads, international fixtures, results, standings, player stats and TOTW."><meta property="og:title" content="'+e(title)+'"><link rel="stylesheet" href="/styles.css?v=audit-navigation"><link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800;900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/internationals.css?v=stats-rankings"><link rel="stylesheet" href="/assets/league/leaderboards.css?v=stats-category-tabs"><script src="/theme-init.js"></script><script src="/navigation-ux.js?v=mobile-matchday-links" defer></script><script src="/internationals.js?v=stats-rankings" defer></script><link rel="stylesheet" href="/assets/ufl-refinement.css?v=2"></head><body data-standalone-navigation="true"><a class="skip-link" href="#main">Skip to content</a>'+header+'<main id="main" class="internationals-page" tabindex="-1">'+internationalContent(data,section,country,manage,people,url.searchParams)+'</main>'+footer+'</body></html>';
 return new Response(request.method==='HEAD'?null:html,{headers:{...privateHeaders,'content-type':'text/html; charset=utf-8'}});
}
