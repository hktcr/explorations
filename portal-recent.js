/* Compare absolute instants. The generated <time> labels use Europe/Stockholm. */
(() => {
  const shelf = document.getElementById('recentEditions');
  if (!shelf || shelf.dataset.ready) return;
  shelf.dataset.ready = 'true';
  const day = 24 * 60 * 60 * 1000;
  const list = shelf.querySelector('ul');
  const status = document.getElementById('recentCheck');
  const interval = 15 * 60 * 1000;
  const clock = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Stockholm', dateStyle:'long', timeStyle:'medium' });
  const editorialFormats = new Set(['Essä','Vetenskaplig briefing','Gränsessä']);
  const archivedFormats = new Set(['Timmen','Halvtimmen','Reportage','Nyhetsrapport']);
  const byPath = new Map();
  for (const row of Array.from(list.children)) {
    if (editorialFormats.has(row.dataset.format)) byPath.set(row.querySelector('a').getAttribute('href'), row);
    else row.remove();
  }
  const count = document.getElementById('recentCount');
  const todayShelf = document.getElementById('todayPublications');
  const stockholmDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Stockholm', year:'numeric', month:'2-digit', day:'2-digit'});
  const todayLinks = new Map();
  const todayMenu = document.getElementById('portalToday');
  const todayButton = document.getElementById('portalTodayButton');
  const todayCount = document.getElementById('todayCount');
  const todayEmpty = document.getElementById('todayPublicationsEmpty');
  const todayDelayed = document.getElementById('todayPublicationsDelayed');
  if (todayMenu && todayButton) {
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !todayMenu.open || !todayMenu.contains(document.activeElement)) return;
      todayMenu.open = false;
      todayButton.focus({preventScroll:true});
      event.preventDefault();
    });
    document.addEventListener('pointerdown', event => {
      if (todayMenu.open && !todayMenu.contains(event.target)) todayMenu.open = false;
    });
  }
  function refreshToday(items, now) {
    if (!todayShelf) return;
    const date = stockholmDate.format(now);
    const list = todayShelf.querySelector('ul');
    const active = document.activeElement;
    const itemsToday = items.filter(item => Number.isFinite(item.published) && item.published <= now && stockholmDate.format(item.published) === date)
      .sort((a,b) => b.published - a.published || b.order - a.order);
    const live = new Set();
    let cursor = list.firstElementChild;
    for (const item of itemsToday) {
      const source = item.row.querySelector('a');
      const href = source.getAttribute('href');
      live.add(href);
      let row = todayLinks.get(href);
      if (!row) {
        row = document.createElement('li');
        row.append(document.createElement('a'));
        row.firstChild.href = href;
        todayLinks.set(href,row);
      }
      if (row.firstChild.textContent !== source.textContent) row.firstChild.textContent = source.textContent;
      if (cursor !== row) list.insertBefore(row,cursor);
      cursor = row.nextElementSibling;
    }
    for (const [href,row] of todayLinks) if (!live.has(href)) {row.remove();todayLinks.delete(href);}
    const total = String(itemsToday.length);
    if (todayCount && todayCount.textContent !== total) todayCount.textContent = total;
    if (todayEmpty) todayEmpty.hidden = itemsToday.length !== 0;
    if (active && active !== document.body && !document.contains(active) && todayMenu?.open) todayButton?.focus({preventScroll:true});
    if (active && active !== document.activeElement && list.contains(active)) active.focus({preventScroll:true});
  }
  let lastGood = 0;
  let lastAttempt = 0;
  let polling;
  let running = false;
  function readItems() {
    return Array.from(byPath.values(), row => ({
      row, format:row.dataset.format, order:Number(row.dataset.order),
      published:Date.parse(row.dataset.published), updated:Date.parse(row.dataset.updated)
    }));
  }
  function apply(data) {
    if (data?.version !== 1 || !Array.isArray(data.titles) || !data.titles.length) throw Error('Ogiltig titellista');
    const paths = new Set();
    for (const item of data.titles) {
      if (!item || typeof item.href !== 'string' || !/^(?:[a-zA-Z0-9_-]+\/)+(?:[a-zA-Z0-9_-]+\.html)?$/.test(item.href) ||
          paths.has(item.href) || !Number.isInteger(item.order) ||
          !(editorialFormats.has(item.format) || archivedFormats.has(item.format)) ||
          typeof item.title !== 'string' || !item.title.trim() || typeof item.metadata !== 'string' ||
          ![item.published,item.updated].every(t => t === '' || (typeof t === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(t) && Number.isFinite(Date.parse(t))))) throw Error('Ogiltig titel');
      paths.add(item.href);
    }
    const lead = data.latestBriefing;
    const briefing = lead && data.titles.find(item => item.href === lead.href && item.format === 'Vetenskaplig briefing');
    if (lead != null && (!briefing || !['updated','published'].includes(lead.kind) ||
        lead.at !== briefing[lead.kind] || typeof lead.dateLabel !== 'string' || Boolean(lead.at) !== Boolean(lead.dateLabel))) {
      throw Error('Ogiltigt tidskvitto för briefing');
    }
    const editorialPaths = new Set();
    for (const item of data.titles) {
      if (!editorialFormats.has(item.format)) continue;
      editorialPaths.add(item.href);
      let row = byPath.get(item.href);
      if (!row) {
        row = document.createElement('li');
        const link = document.createElement('a');
        link.setAttribute('href', item.href);
        row.append(link, document.createElement('small'));
        byPath.set(item.href, row);
        list.append(row);
      }
      for (const field of ['published','updated','order','format']) row.dataset[field] = item[field];
      const link = row.querySelector('a'), meta = row.querySelector('small');
      if (link.textContent !== item.title) link.textContent = item.title;
      const label = item.format + ' · ' + item.metadata;
      if (meta.textContent !== label) meta.textContent = label;
    }
    for (const [path,row] of byPath) {
      if (editorialPaths.has(path)) continue;
      if (row.contains(document.activeElement)) document.getElementById('recentHeading').focus({preventScroll:true});
      row.remove(); byPath.delete(path);
    }
    if (lead !== undefined) updateBriefingRow(briefing, lead);
    refresh();
  }
  function updateBriefingRow(item, lead) {
    const latest = document.querySelector('dl.portal-latest');
    let row = latest.querySelector('[data-latest="briefing"]');
    if (!item) {
      if (row?.contains(document.activeElement)) document.getElementById('recentHeading').focus({preventScroll:true});
      row?.remove();
      return;
    }
    if (!row) {
      row = document.createElement('div');
      row.className = 'portal-latest-row';
      row.dataset.latest = 'briefing';
      const term = document.createElement('dt');
      term.textContent = 'Senaste briefingen';
      const value = document.createElement('dd');
      value.append(document.createElement('a'), document.createElement('small'));
      row.append(term, value);
      latest.append(row);
    }
    const link = row.querySelector('dd a');
    if (link.getAttribute('href') !== item.href) link.setAttribute('href', item.href);
    if (link.textContent !== item.title) link.textContent = item.title;
    const meta = row.querySelector('small');
    const label = lead.kind === 'updated' ? 'Uppdaterad' : 'Publicerad';
    if (lead.at) {
      if (meta.querySelector('time')?.dateTime === lead.at && meta.textContent === label + ' ' + lead.dateLabel) return;
      const time = document.createElement('time');
      time.dateTime = lead.at;
      time.textContent = lead.dateLabel;
      meta.replaceChildren(label + ' ', time);
    } else {
      meta.textContent = lead.kind === 'updated' ? 'Tid för sakuppdatering verifieras' : 'Publiceringstid verifieras';
    }
  }
  function schedule() {
    clearTimeout(polling);
    if (document.hidden || running) return;
    const now = Date.now();
    const quarter = Math.floor(now / interval) * interval;
    polling = setTimeout(check, lastAttempt < quarter ? 0 : quarter + interval - now);
  }
  async function check() {
    if (document.hidden || running) return;
    running = true;
    lastAttempt = Date.now();
    try {
      const response = await fetch('portal-senaste.json', {cache:'no-cache', signal:AbortSignal.timeout(20000)});
      if (!response.ok) throw Error('Hämtningen misslyckades');
      apply(await response.json());
      lastGood = Date.now();
      if (todayDelayed) todayDelayed.hidden = true;
      status.textContent = 'Senast kontrollerad ' + clock.format(lastGood) + '.';
    } catch {
      if (todayDelayed) todayDelayed.hidden = false;
      status.textContent = (lastGood ? 'Senast kontrollerad ' + clock.format(lastGood) + '. ' : '') + 'Kontrollen är fördröjd.';
    } finally {
      running = false;
      schedule();
    }
  }
  let timer;
  function refresh() {
    const now = Date.now();
    const items = readItems();
    refreshToday(items,now);
    const focused = document.activeElement;
    clearTimeout(timer);
    // A pending receipt can identify the latest edition, but cannot qualify it for colour.
    const latest = new Map();
    const score = item => Number.isFinite(item.published) ? item.published : Infinity;
    const eligible = items.filter(item => !(item.published > now));
    for (const item of eligible) {
      if (item.order < 0) continue;
      const prev = latest.get(item.format);
      if (!prev || score(item) > score(prev) || (score(item) === score(prev) && item.order > prev.order)) {
        latest.set(item.format, item);
      }
    }
    let next = Infinity;
    const recent = time => time <= now && now - time < day;
    const visible = [];
    for (const item of items) {
      for (const time of [item.published, item.updated]) {
        if (time > now) next = Math.min(next, time);
        if (recent(time)) next = Math.min(next, time + day);
      }
      const fresh = recent(item.published);
      const revised = recent(item.updated);
      const show = fresh || revised || latest.get(item.format) === item || (!Number.isFinite(item.published) && item.order >= 0) || item.row.contains(focused);
      item.row.hidden = !show;
      item.row.classList.toggle('recent-publication', fresh);
      if (show) visible.push(item);
    }
    const activity = item => Math.max(item.published <= now ? item.published : 0, item.updated <= now ? item.updated : 0);
    visible.sort((a, b) => activity(b) - activity(a) || b.order - a.order);
    // Keep links and focus stable when the chronological order changes.
    const list = shelf.querySelector('ul');
    let cursor = list.firstElementChild;
    for (const item of visible) {
      if (cursor !== item.row) list.insertBefore(item.row, cursor);
      cursor = item.row.nextElementSibling;
    }
    if (focused && focused !== document.activeElement && list.contains(focused)) focused.focus({preventScroll:true});
    shelf.hidden = !visible.length;
    const freshCount = visible.filter(item => recent(item.published)).length;
    count.textContent = freshCount ? freshCount + ' senaste dygnet' : 'Senaste per format';
    for (const [selector, formats] of [
      ['[data-latest="essa"]', ['Essä']]
    ]) {
      const slot = document.querySelector(selector);
      const entry = visible.find(item => formats.includes(item.format));
      if (!entry || !slot) continue;
      const link = slot.querySelector('dd a');
      if (!link) continue;
      const source = entry.row.querySelector('a');
      const path = source.getAttribute('href');
      const changed = link.getAttribute('href') !== path;
      if (changed) link.setAttribute('href', path);
      const titleText = link.lastChild;
      if (titleText?.nodeType === Node.TEXT_NODE && titleText.data !== source.textContent) titleText.data = source.textContent;
      const meta = slot.querySelector('dd small');
      if (meta && (changed || meta.dataset.dynamic === 'true')) {
        meta.dataset.dynamic = 'true';
        meta.textContent = entry.row.querySelector('small').textContent;
      }
    }
    if (Number.isFinite(next)) timer = setTimeout(refresh, Math.min(next - now, 2147483647));
  }
  refresh();
  schedule();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
    schedule();
  });
  window.addEventListener('pageshow', () => { refresh(); schedule(); });
  list.addEventListener('focusout', () => queueMicrotask(refresh));
})();
