import {zonedTimestamp} from './league-engine.js';
import {matchingEditableWeek} from './matchday-location.js';

const endpoint = '/api/league-suite/matchday-calendar';
const zone = 'America/New_York';
const easternDate = new Intl.DateTimeFormat('en-US', {timeZone:zone, weekday:'short', month:'short', day:'numeric', year:'numeric'});
const easternTime = new Intl.DateTimeFormat('en-US', {timeZone:zone, hour:'numeric', minute:'2-digit', timeZoneName:'short'});
const weekday = (seconds) => easternDate.format(seconds * 1000);
const kickoffTime = (seconds) => easternTime.format(seconds * 1000);

export function proposedKickoff(date, time, now = Date.now()) {
  if (!date || !time) return {seconds:null, error:''};
  try {
    const stamp = zonedTimestamp(date, time, zone);
    if (stamp <= now || stamp > now + 366 * 86400000) return {seconds:null, error:'Choose a future kickoff within the next year.'};
    return {seconds:stamp / 1000, error:''};
  } catch (error) {
    return {seconds:null, error:error.message};
  }
}

export function mountMatchdayCalendar(host, {context = () => ({}), onPublished = () => {}} = {}) {
  const panel = document.createElement('section');
  panel.className = 'mc-reschedule';
  panel.id = 'reschedule';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'mc-calendar-title');
  panel.innerHTML = `<header class="mc-calendar-head">
    <div><h2 id="mc-calendar-title" tabindex="-1">Edit public schedule</h2><p>Move a 6v6 or 10v10 matchday, add its rounds to another night, or postpone it.</p></div>
    <button type="button" class="mc-calendar-quiet" data-calendar-close>Close editor</button>
  </header>
  <form>
    <div class="mc-calendar-grid">
      <div class="mc-calendar-fields">
        <div class="mc-calendar-selection">
          <label>Competition<select name="competition" class="mc-calendar-competition"><option value="s2-6v6">6v6</option><option value="s2-10v10">10v10</option></select></label>
          <label>Matchday<select name="week" required disabled><option value="">Choose a matchday</option></select></label>
        </div>
        <p data-calendar-load-status role="status"></p>
        <button type="button" class="mc-calendar-quiet" data-calendar-retry hidden>Reload matchdays</button>
        <div data-calendar-change hidden>
          <label>Change type<select class="mc-calendar-modes" name="mode"><option value="move">Move this matchnight</option><option value="add">Add rounds to another night</option><option value="postpone">Postpone · date to be confirmed</option></select></label>
          <p data-calendar-add-note hidden>Choose a kickoff after the games already scheduled that night.</p>
          <fieldset class="mc-calendar-datetime"><legend>New first kickoff <small>Eastern Time</small></legend>
            <label>Date<input name="date" type="date" required aria-describedby="mc-calendar-date-error"></label>
            <label>Time<input name="time" type="time" required aria-describedby="mc-calendar-date-error"></label>
            <p id="mc-calendar-date-error" data-calendar-date-error></p>
          </fieldset>
          <label>Reason shown to players<input name="reason" maxlength="180" required placeholder="e.g. Holiday weekend" aria-describedby="mc-calendar-reason-help"></label>
          <small id="mc-calendar-reason-help">This appears on the public schedule.</small>
        </div>
      </div>
      <aside class="mc-calendar-preview" aria-labelledby="mc-calendar-preview-title" hidden>
        <h3 id="mc-calendar-preview-title" data-calendar-preview-title></h3>
        <p data-calendar-count></p>
        <dl class="mc-calendar-comparison">
          <div><dt>Current schedule</dt><dd data-calendar-current></dd></div>
          <div><dt>After publishing</dt><dd data-calendar-next></dd></div>
          <div class="mc-calendar-pickems"><dt>Pick’ems</dt><dd data-calendar-deadline></dd></div>
        </dl>
        <details class="mc-calendar-fixtures"><summary data-calendar-fixture-label>View fixtures</summary><div data-calendar-fixtures></div></details>
      </aside>
    </div>
    <footer class="mc-calendar-footer" hidden>
      <p>Publishes to the UFL schedule and Pick’ems. Update Virtual Arena separately.</p>
      <button type="submit" class="mc-calendar-primary" disabled>Publish schedule change</button>
    </footer>
    <div class="mc-calendar-feedback" hidden tabindex="-1">
      <p data-calendar-status role="status"></p><a data-calendar-view hidden>View public schedule →</a>
    </div>
  </form>`;
  const intro = host.querySelector('.mc-actions');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'mc-calendar-primary';
  trigger.textContent = 'Edit public schedule';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', panel.id);
  intro?.prepend(trigger);
  const nav = host.parentElement.querySelector('.workshop-nav');
  (nav || host).after(panel);

  const find = (selector) => panel.querySelector(selector);
  const form = find('form');
  const fields = form.elements;
  const loadStatus = find('[data-calendar-load-status]');
  const retry = find('[data-calendar-retry]');
  const dateGroup = find('.mc-calendar-datetime');
  const preview = find('.mc-calendar-preview');
  const footer = find('.mc-calendar-footer');
  const submit = find('[type="submit"]');
  const feedback = find('.mc-calendar-feedback');
  const status = find('[data-calendar-status]');
  const view = find('[data-calendar-view]');
  let snapshot = null;
  let requestId = 0;
  let saving = false;
  let ready = false;
  let requested = {};

  const selected = () => snapshot?.weeks.find(day => day.week === Number(fields.week.value));
  const url = () => endpoint + '?competition=' + encodeURIComponent(fields.competition.value);
  const report = (message, kind) => {
    status.textContent = message;
    feedback.dataset.kind = kind || '';
    feedback.hidden = !message;
    view.hidden = true;
  };

  function datesFor(day, seconds) {
    if (seconds === null) return 'Date to be confirmed';
    const times = day.rounds.map(round => `R${round.number} · ${kickoffTime(seconds + round.offset)}`);
    const days = new Set(day.rounds.map(round => weekday(seconds + round.offset)));
    return days.size === 1 ? `${weekday(seconds)} · ${times.join(' / ')}` :
      day.rounds.map(round => `R${round.number} · ${weekday(seconds + round.offset)}, ${kickoffTime(seconds + round.offset)}`).join(' / ');
  }

  function renderFixtures(day) {
    find('.mc-calendar-fixtures').open = false;
    find('[data-calendar-fixture-label]').textContent = `View all ${day.fixtureCount} fixtures`;
    find('[data-calendar-fixtures]').replaceChildren(...day.rounds.map(round => {
      const group = document.createElement('div');
      const title = document.createElement('h4');
      title.textContent = `Round ${round.number}`;
      const list = document.createElement('ul');
      for (const [home, away] of round.fixtures) {
        const fixture = document.createElement('li');
        fixture.textContent = `${home} vs ${away}`;
        list.append(fixture);
      }
      group.append(title, list);
      return group;
    }));
  }

  function render() {
    const day = selected();
    const postpone = fields.mode.value === 'postpone';
    const date = postpone ? {seconds:null,error:''} : proposedKickoff(fields.date.value, fields.time.value);
    find('[data-calendar-change]').hidden = preview.hidden = footer.hidden = !day;
    find('[data-calendar-add-note]').hidden = fields.mode.value !== 'add';
    dateGroup.hidden = postpone;
    dateGroup.disabled = postpone || saving;
    find('[data-calendar-date-error]').textContent = date.error;
    for (const field of [fields.date, fields.time]) field.setAttribute('aria-invalid', String(Boolean(date.error)));
    ready = Boolean(day && (postpone || date.seconds !== null) && fields.reason.value.trim());
    submit.disabled = saving || !ready;
    submit.textContent = saving ? 'Publishing…' : postpone ? 'Publish postponement' : 'Publish schedule change';
    if (!day) return;
    find('[data-calendar-preview-title]').textContent = `${fields.competition.value.slice(3)} · Matchday ${day.week}`;
    find('[data-calendar-count]').textContent = `${day.fixtureCount} fixtures · ${day.roundCount} rounds`;
    find('[data-calendar-current]').textContent = datesFor(day, day.scheduledAt);
    find('[data-calendar-next]').textContent = postpone || date.seconds !== null ? datesFor(day, date.seconds) : 'Choose a new kickoff';
    find('[data-calendar-deadline]').textContent = day.votingLocked ? 'Voting already closed and will stay closed.' :
      postpone ? 'Voting pauses until a new date is set.' : date.seconds !== null ? `Voting locks at ${weekday(date.seconds)}, ${kickoffTime(date.seconds)}.` :
        'Voting locks at the first new kickoff.';
  }

  async function load({week, date, timeZone, preserveFeedback = false} = {}) {
    const request = ++requestId;
    snapshot = null;
    fields.week.disabled = true;
    fields.week.replaceChildren(new Option('Loading matchdays…', ''));
    loadStatus.textContent = '';
    retry.hidden = true;
    if (!preserveFeedback) report('');
    render();
    try {
      const response = await fetch(url(), {cache:'no-store', signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (request !== requestId) return;
      snapshot = data;
      const weeks = data.weeks.map(day => new Option(day.scheduledAt ? `Matchday ${day.week} · ${new Date(day.scheduledAt*1000).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:zone})}` : `Matchday ${day.week} · Date TBC`, day.week));
      fields.week.replaceChildren(new Option(weeks.length ? 'Choose a matchday' : 'No editable matchdays', ''), ...weeks);
      fields.week.disabled = !weeks.length;
      week ||= matchingEditableWeek(data.weeks,date,timeZone);
      if (week && weeks.some(option => Number(option.value) === week)) fields.week.value = String(week);
      if (selected()) renderFixtures(selected());
      if (!weeks.length) loadStatus.textContent = 'Matchdays are editable until a result is recorded.';
      else if (date && !selected()) loadStatus.textContent = 'Choose the matchday to edit. This date has several editable matchdays or none.';
    } catch {
      if (request !== requestId) return;
      fields.week.replaceChildren(new Option('Matchdays unavailable', ''));
      loadStatus.textContent = 'Could not load matchdays. You can retry here.';
      retry.hidden = false;
    }
    render();
  }

  function openEditor() {
    if (!panel.hidden) return;
    requested = context();
    if (['s2-6v6','s2-10v10'].includes(requested.competition)) fields.competition.value = requested.competition;
    fields.date.value = fields.time.value = fields.reason.value = '';
    fields.mode.value = 'move';
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    find('h2').focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
    load({date:requested.date,timeZone:requested.timeZone});
  }
  trigger.addEventListener('click', () => {
    if (panel.hidden) history.replaceState(history.state, '', '#reschedule');
    openEditor();
    if (!panel.hidden) panel.scrollIntoView({block:'start'});
  });
  find('[data-calendar-close]').addEventListener('click', () => {
    if (saving) return;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (location.hash === '#reschedule') history.replaceState(history.state, '', location.pathname + location.search);
    trigger.focus();
  });
  retry.addEventListener('click', () => load({date:requested.date,timeZone:requested.timeZone}));
  form.addEventListener('change', (event) => {
    if (event.target.name === 'competition') {
      fields.date.value = fields.time.value = '';
      requested = {};
      load();
      return;
    }
    if (event.target.name === 'week') {
      fields.date.value = fields.time.value = '';
      if (selected()) renderFixtures(selected());
    }
    if (!saving) report('');
    render();
  });
  form.addEventListener('input', (event) => {
    if (!['date','time','reason'].includes(event.target.name)) return;
    if (!saving) report('');
    render();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const day = selected();
    if (!day || !ready || saving) return;
    const division = fields.competition.value.slice(3);
    const body = JSON.stringify({revision:snapshot.revision, week:day.week, identity:day.identity,
      mode:fields.mode.value === 'postpone' ? 'postpone' : 'move', date:fields.date.value, time:fields.time.value, reason:fields.reason.value});
    saving = true;
    for (const selector of ['.mc-calendar-competition','.mc-calendar-modes','[name="week"]','[name="reason"]','[data-calendar-close]']) find(selector).disabled = true;
    render();
    report('Publishing schedule change…', 'progress');
    try {
      const response = await fetch(url(), {method:'POST', headers:{'content-type':'application/json'}, body});
      const result = await response.json();
      if (!response.ok) {
        report(result.error || 'Could not publish the change.', 'error');
        if (result.code === 'stale_calendar') await load({preserveFeedback:true});
        return;
      }
      report(`Matchday ${result.week} updated. ${result.date}.`, 'success');
      view.href = `/schedules?season=2&type=${division}&matchday=${result.week}`;
      view.hidden = false;
      fields.date.value = fields.time.value = fields.reason.value = '';
      await load({week:result.week,preserveFeedback:true});
      onPublished();
    } catch {
      report('Could not confirm the change. Your entries are still here. Check the current schedule before retrying.', 'error');
      await load({week:day.week,preserveFeedback:true});
    } finally {
      saving = false;
      for (const selector of ['.mc-calendar-competition','.mc-calendar-modes','[name="reason"]','[data-calendar-close]']) find(selector).disabled = false;
      fields.week.disabled = !snapshot?.weeks.length;
      render();
      feedback.focus();
    }
  });
  if (location.hash === '#reschedule') openEditor();
  window.addEventListener('hashchange',()=>{if(location.hash==='#reschedule')openEditor();});
  return {trigger,isOpen:()=>!panel.hidden};
}
