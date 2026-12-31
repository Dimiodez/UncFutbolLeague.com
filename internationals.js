(() => {
 const view = document.querySelector('#international-section');
 const nav = document.querySelector('.intl-tabs');
 if (!view || !nav) return;

 const sectionType = 'application/vnd.ufl.international-section+json';
 const status = document.querySelector('#international-tab-status');
 const tabs = [...nav.querySelectorAll('[data-international-tab]')];
 let current = new URL(location.href);
 let navigation;

 async function changeSection(url, {push = false, restore = null, fromContent = false} = {}) {
  navigation?.abort();
  if (url.pathname === current.pathname && url.search === current.search) {
   view.removeAttribute('aria-busy');
   if (restore) scrollTo(restore);
   return;
  }

  const pending = navigation = new AbortController();
  view.setAttribute('aria-busy', 'true');
  try {
   const response = await fetch(url, {headers:{accept:sectionType}, mode:'same-origin', signal:pending.signal});
   if (!response.ok || !response.headers.get('content-type')?.startsWith(sectionType)) throw Error('International section unavailable');
   const {title, section, html} = await response.json();
   if (pending.signal.aborted) return;

   if (push) {
    history.replaceState({...history.state, uflScroll:{left:scrollX, top:scrollY}}, '', location.href);
    history.pushState({}, '', url);
   }
   current = url;
   view.innerHTML = html;
   document.title = title;
   const active = tabs.find(tab => tab.dataset.internationalTab === section);
   for (const tab of tabs) {
    if (tab === active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
   }
   document.querySelector('#league-nav-international a[href="/internationals"]')
    ?.setAttribute('aria-current', section === 'overview' ? 'page' : 'location');
   if (nav.contains(document.activeElement)) active?.focus({preventScroll:true});
   window.UFLUX?.scrollCompetitionTabs(view.closest('main'));
   if (restore) scrollTo(restore);
   else if (fromContent) {
    const heading = view.querySelector('h1');
    if (heading) {
     heading.tabIndex = -1;
     heading.focus({preventScroll:true});
    }
    view.scrollIntoView({block:'start',behavior:'instant'});
   }
   status.textContent = view.querySelector('h1')?.textContent.trim() || title;
  } catch {
   if (!pending.signal.aborted) {
    if (push) location.assign(url);
    else location.reload();
   }
  } finally {
   if (navigation === pending) {
    navigation = null;
    view.removeAttribute('aria-busy');
   }
  }
 }

 view.closest('main').addEventListener('click', event => {
  const link = event.target.closest('[data-international-tab], [data-international-link]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin) return;
  event.preventDefault();
  changeSection(url, {push:true,fromContent:view.contains(link)});
 });
 window.addEventListener('popstate', event => {
  const url = new URL(location.href);
  changeSection(url, {restore:event.state?.uflScroll || null});
 });

 async function save(body, button) {
  button.disabled = true;
  try {
   const response = await fetch('/api/internationals',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
   const data = await response.json();
   if (!response.ok) throw Error(data.error || 'Could not save the roster.');
   location.reload();
  } catch (error) {
   const rosterStatus = view.querySelector('#intl-admin-status');
   if (rosterStatus) rosterStatus.textContent = error.message;
   else alert(error.message);
   button.disabled = false;
  }
 }
 view.addEventListener('submit', event => {
  const form = event.target;
  if (form.id !== 'intl-add-player') return;
  event.preventDefault();
  const data = new FormData(form);
  save({action:'addRoster',teamId:data.get('teamId'),playerId:data.get('playerId'),name:data.get('name')}, form.querySelector('button'));
 });
 view.addEventListener('click', event => {
  const button = event.target.closest('[data-remove-roster]');
  if (button && confirm('Remove this player from the national roster? Their profile and club memberships will remain saved.')) {
   save({action:'deactivateRoster',rosterId:button.dataset.removeRoster}, button);
  }
 });
})();
