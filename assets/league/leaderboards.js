const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const textLink = (text, href, attrs = '') => href
  ? '<a href="' + escape(href) + '"' + attrs + '>' + escape(text) + '</a>'
  : escape(text);

export function numericRankings(players, metrics, formatRow, formatValue) {
  return Object.entries(metrics).map(([key, label]) => ({
    key,
    label,
    rows: players.filter(player => Number.isFinite(player[key]))
      .sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name))
      .map((player, index) => ({
        ...formatRow(player),
        rank: index + 1,
        value: formatValue(player[key], key)
      }))
  }));
}

function boardMarkup(board, {limit, href, navAttrs, detail, subject}) {
  const total = board.rows.length;
  const rows = detail ? board.rows : board.rows.slice(0, limit);
  const fullLink = href && total > limit && !detail
    ? textLink('View all ' + total + ' →', href, navAttrs + ' aria-label="View all ' + total + ' rankings for ' + escape(board.label) + '"')
    : board.sourceHref ? textLink('Official rankings ↗', board.sourceHref, ' target="_blank" rel="noopener noreferrer" aria-label="Official rankings for ' + escape(board.label) + ' (opens a new tab)"') : '';
  const footer = fullLink ? '<footer>' + fullLink + '</footer>' : '';

  return '<article class="rankings-board" id="stats-' + escape(board.key) + '"><header class="rankings-board-header"><h3>' + escape(board.label) + '</h3>' +
    (rows.length ? '<span>' + (detail ? total + (total === 1 ? ' entry' : ' entries') : total > limit ? 'Top ' + limit : total + (total === 1 ? ' entry' : ' entries')) + '</span>' : '') + '</header>' +
    (rows.length ? '<ol class="rankings-rows" role="list" aria-label="' + escape(board.label) + ' rankings">' + rows.map(row => {
      const meta = [textLink(row.team, row.teamHref, navAttrs), board.key !== 'apps' && row.played != null ? escape(row.played) + ' ' + (row.played === 1 ? 'app' : 'apps') : ''].filter(Boolean).join(' · ');
      return '<li><span class="rankings-position">' + escape(row.rank) + '</span><div class="rankings-name"><strong>' + textLink(row.name, row.href, navAttrs) + '</strong>' +
        (meta ? '<small>' + meta + '</small>' : '') + '</div><b class="rankings-value">' + escape(row.value ?? '—') + '</b></li>';
    }).join('') + '</ol>' : '<p class="rankings-empty">No recorded ' + escape(subject) + ' for this category yet.</p>') + footer + '</article>';
}

export function renderLeaderboards(boards, {
  selected, href, overviewHref, limit = 10, title = 'Leaderboards',
  description = '', hideTitle = false, overviewLabel = 'Stats overview', navAttrs = ' data-link', subject = 'stats', showCategoryNav = true
} = {}) {
  const current = boards.find(board => board.key === selected);
  const populated = boards.filter(board => board.rows.length);
  const categories = showCategoryNav && href && overviewHref
    ? '<nav class="rankings-categories" aria-label="Stats categories">' +
      textLink(overviewLabel, overviewHref, navAttrs + (!current ? ' aria-current="page"' : '')) +
      boards.map(board => textLink(board.label, href(board.key), navAttrs + (current === board ? ' aria-current="page"' : ''))).join('') +
      '</nav>' : '';
  const header = '<header class="rankings-heading"><div><h2' + (hideTitle ? ' class="rankings-hidden-title"' : '') + '>' + escape(title) + '</h2>' +
    (description && !current ? '<p>' + escape(description) + '</p>' : '') + '</div>' +
    (overviewHref && !categories ? textLink(current ? '← ' + overviewLabel : overviewLabel + ' →', overviewHref, navAttrs) : '') + '</header>';
  if (current) {
    return '<section class="rankings rankings-detail">' + header + categories +
      boardMarkup(current, {detail:true, navAttrs, subject}) + '</section>';
  }
  if (!populated.length) {
    return '<section class="rankings">' + header + categories + '<p class="rankings-empty">Rankings will appear when ' +
      escape(subject) + ' are available.</p></section>';
  }
  return '<section class="rankings">' + header + categories + '<div class="rankings-grid">' +
    populated.map(board => boardMarkup(board, {limit, href:href?.(board.key), navAttrs, subject})).join('') + '</div></section>';
}
