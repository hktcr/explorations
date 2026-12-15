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
function draw() {
  const isNew = unreadEdition(last, read());
  if (chip) chip.hidden = !isNew;
  if (container) container.classList.toggle('news-unread',isNew);
  if (slot) {
    if (!last) {
      slot.textContent = 'Ingen utgåva har publicerats ännu.';
      return;
    }
    const a = document.createElement('a');
    a.href = new URL(last.path,base).href;
    a.textContent = last.title;
    slot.replaceChildren(a);
  }
}
async function refresh() {
  try {
    const response = await fetch(new URL('manifest.json',base),{cache:'no-store'});
    if (!response.ok) return;
    const m = await response.json();
    if (m?.version !== 1) return;
    if (m.latest === null) last = null;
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
addEventListener('storage',draw);
document.addEventListener('visibilitychange',() => {if(!document.hidden) refresh();});
if(container) setInterval(()=>{if(!document.hidden) refresh();},60000);
