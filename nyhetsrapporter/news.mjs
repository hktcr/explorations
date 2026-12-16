import {getEdition, unreadEdition} from './news-state.mjs';
const container = document.querySelector('#portalNews');
const chip = document.querySelector('#newsUnread');
const report = document.querySelector('main[data-news-id]');
const slot = document.querySelector('#newsLatest');
const base = new URL('./',import.meta.url);
const key = 'explorations.news.read-edition.v1';
let memorySeen = null;
const read = () => { try { return localStorage.getItem(key) || memorySeen; } catch { return memorySeen; } };
const mark = id => { memorySeen = id; try { localStorage.setItem(key,id); } catch {} };
let last;
let ticket = 0;
let preservePending = false;
const originalId = slot?.dataset.edition;
function draw() {
  const isNew = unreadEdition(last, read());
  if (chip) chip.hidden = !isNew;
  if (container) container.classList.toggle('news-unread',isNew);
  if (slot) {
    if (preservePending || (last && slot.dataset.edition === last.id && slot.querySelector('a'))) return;
    if (!last) {
      slot.textContent = 'Ingen utgåva har publicerats ännu.';
      return;
    }
    const a = document.createElement('a');
    a.href = new URL(last.path,base).href;
    a.textContent = last.title;
    slot.dataset.edition = last.id;
    slot.replaceChildren(a);
    // A different issue may have been released while this archive was open.
    // Never pair an old list of headlines with the title of a new edition.
    const block = slot.closest('section');
    for (const child of block?.querySelectorAll('.headlines,.dateline') || []) child.hidden = originalId !== last.id;
  }
}
async function refresh() {
  const requestId = ++ticket;
  try {
    const response = await fetch(new URL('manifest.json',base),{cache:'no-store'});
    if (!response.ok) return;
    const m = await response.json();
    if (requestId !== ticket || m?.version !== 1) return;
    preservePending = slot?.dataset.pending === '1' && Array.isArray(m.editions) && !m.editions.some(e => e.id === originalId);
    if (m.latest === null) { if (m.editions?.length) return; last = null; }
    else {
      const current = getEdition(m);
      if (!current) return;
      last = current;
    }
    if (report && last && report.dataset.newsId === last.id &&
        new URL(last.path,base).pathname === location.pathname.replace(/index\.html$/,'')) mark(last.id);
    draw();
  } catch { /* Bevara det senast lästa publiceringsläget. */ }
}
refresh();
addEventListener('pageshow',refresh);
addEventListener('storage',()=>{if(last !== undefined) draw();});
document.addEventListener('visibilitychange',() => {if(!document.hidden) refresh();});
if(container) setInterval(()=>{if(!document.hidden) refresh();},60000);
