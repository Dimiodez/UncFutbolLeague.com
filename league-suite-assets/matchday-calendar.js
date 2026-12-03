const endpoint = '/api/league-suite/matchday-calendar';

export function mountMatchdayCalendar(host) {
  const panel = document.createElement('details');
  panel.className = 'mc-reschedule';
  panel.id = 'reschedule';
  panel.innerHTML = `<summary>Reschedule a matchday</summary>
    <p>Publish a new date on the UFL schedule and in Pick’ems. You can add a matchday to an existing night by choosing a free kickoff slot.</p>
    <form>
      <div class="mc-reschedule-fields">
        <label>Competition<select name="competition"><option value="s2-6v6">6v6</option><option value="s2-10v10">10v10</option></select></label>
        <label>Matchday<select name="week" required></select></label>
        <label>Change<select name="mode"><option value="move">Set a new kickoff</option><option value="postpone">Postpone · date TBC</option></select></label>
        <label>New date (Eastern)<input name="date" type="date" required></label>
        <label>First kickoff (Eastern)<input name="time" type="time" required></label>
        <label>Reason shown to players<input name="reason" maxlength="180" required placeholder="Example: Holiday schedule change"></label>
      </div>
      <p data-calendar-note></p>
      <div class="mc-actions"><button type="submit" disabled>Publish schedule change</button><button type="button" data-calendar-reload>Reload matchdays</button><a data-calendar-view hidden>View public schedule →</a></div>
      <p data-calendar-status role="status" aria-live="polite"></p>
    </form>`;
  host.after(panel);
  const form = panel.querySelector('form');
  const fields = form.elements;
  const status = panel.querySelector('[data-calendar-status]');
  const note = panel.querySelector('[data-calendar-note]');
  const submit = form.querySelector('[type="submit"]');
  const view = panel.querySelector('[data-calendar-view]');
  let snapshot, requestId = 0, saving = false;

  const selected = () => snapshot?.weeks.find(day => day.week === Number(fields.week.value));
  const url = () => endpoint + '?competition=' + encodeURIComponent(fields.competition.value);
  function updateFields() {
    const day = selected();
    const move = fields.mode.value === 'move';
    for (const field of [fields.date, fields.time]) {
      field.closest('label').hidden = !move;
      field.disabled = !move;
    }
    submit.disabled = !day || saving;
    note.textContent = day ? `${day.fixtureCount} fixtures across ${day.roundCount} rounds move together. ${day.votingLocked ? 'Pick’ems for this matchday have already closed.' : 'Pick’ems will follow the updated kickoff.'}` : '';
  }
  async function load({keepMessage = false, week} = {}) {
    const request = ++requestId;
    snapshot = null;
    fields.week.replaceChildren(new Option('Loading matchdays…', ''));
    if (!keepMessage) status.textContent = '';
    updateFields();
    try {
      const response = await fetch(url(), {cache: 'no-store'});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (request !== requestId) return;
      snapshot = data;
      fields.week.replaceChildren(new Option('Choose a matchday', ''), ...data.weeks.map(day => new Option(`Matchday ${day.week} · ${day.date}`, day.week)));
      if (week) fields.week.value = String(week);
      if (!data.weeks.length) status.textContent = 'No matchdays without recorded results are available.';
    } catch {
      if (request !== requestId) return;
      fields.week.replaceChildren(new Option('Unavailable', ''));
      status.textContent = 'Could not load matchdays. Try Reload matchdays.';
    }
    updateFields();
  }

  panel.addEventListener('toggle', () => { if (panel.open && !snapshot && !saving) load(); });
  fields.competition.addEventListener('change', () => { view.hidden = true; load(); });
  fields.week.addEventListener('change', updateFields);
  fields.mode.addEventListener('change', updateFields);
  panel.querySelector('[data-calendar-reload]').addEventListener('click', () => { if (!saving) load(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const day = selected();
    if (!day || saving) return;
    const destination = url();
    const division = fields.competition.value.slice(3);
    const body = JSON.stringify({revision: snapshot.revision, week: day.week, identity: day.identity,
      mode: fields.mode.value, date: fields.date.value, time: fields.time.value, reason: fields.reason.value});
    saving = true;
    fields.competition.disabled = fields.week.disabled = true;
    updateFields();
    status.textContent = 'Publishing…';
    view.hidden = true;
    try {
      const response = await fetch(destination, {method: 'POST', headers: {'content-type': 'application/json'}, body});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      status.textContent = `Matchday ${result.week} published. ${result.date}.`;
      view.href = `/schedules?season=2&type=${division}&matchday=${result.week}`;
      view.hidden = false;
      fields.reason.value = '';
      await load({keepMessage: true, week: result.week});
    } catch (error) {
      status.textContent = error.message || 'Could not confirm the change. Reload matchdays before retrying.';
    } finally {
      saving = false;
      fields.competition.disabled = fields.week.disabled = false;
      updateFields();
    }
  });
  if (location.hash === '#reschedule') panel.open = true;
}
