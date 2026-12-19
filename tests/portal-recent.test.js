const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');

test('rolling publications, verified refresh at each quarter-hour, focus and last good data',async()=>{
  const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://example.org/explorations/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window;
  try {
    let now=Date.parse('2026-10-25T02:30:00Z'), hidden=false, calls=0, fulfill;
    const tasks=new Map();
    let id=0;
    w.Date.now=()=>now;
    w.setTimeout=(fn,delay)=>{tasks.set(++id,{fn,delay});return id;};
    w.clearTimeout=id=>tasks.delete(id);
    Object.defineProperty(w.document,'hidden',{get:()=>hidden});
    const poll=()=>{const [id,t]=[...tasks].find(([,v])=>v.fn.name==='check');tasks.delete(id);return t.fn();};
    w.fetch=(_url,opts)=>{assert.equal(opts.cache,'no-cache');calls++;return new Promise(resolve=>{fulfill=resolve;});};
    const make=(path,age,format='Vetenskaplig briefing')=>({href:path+'/index.html',format,title:path,order:1,published:new Date(now-age).toISOString(),updated:'',metadata:'Publicerad'});
    const day=86400000;
    const records=[make('just-in',day-1),make('boundary',day),make('outside',day+1),make('legacy-news',1000,'Nyhetsrapport'),make('legacy-chronicle',1000,'Timmen'),make('old-essay',day*3,'Essä'),make('future',-day),{...make('revised',day*5),updated:new Date(now-1000).toISOString()}];
    const data=()=>({ok:true,json:async()=>({version:1,titles:records})});
    w.eval(fs.readFileSync('portal-recent.js','utf8'));
    const first=poll();w.dispatchEvent(new w.Event('pageshow'));
    assert.equal(calls,1);
    fulfill(data());await first;
    const doc=w.document, rows=()=>[...doc.querySelectorAll('#recentEditions li:not([hidden])')];
    assert.deepEqual(rows().map(r=>r.querySelector('a').textContent),['revised','just-in','old-essay']);
    assert.equal(doc.querySelector('#recentEditions a[href*="legacy-"]'),null);
    assert.equal(doc.querySelector('#todayPublications a[href*="legacy-"]'),null);
    assert.deepEqual(rows().filter(r=>r.classList.contains('recent-publication')).map(r=>r.firstChild.textContent),['just-in']);
    assert.equal([...tasks.values()].find(t=>t.fn.name==='check').delay, 900000);
    const text=doc.getElementById('recentCheck').textContent;
    assert.match(text,/25 oktober 2026.*03:30:00/);
    const focus=rows()[1].querySelector('a');focus.focus();now++;
    w.dispatchEvent(new w.Event('pageshow'));assert.ok(!focus.parentNode.classList.contains('recent-publication'));
    hidden=true;doc.dispatchEvent(new w.Event('visibilitychange'));
    assert.ok(![...tasks.values()].some(t=>t.fn.name==='check'));
    now+=910000;hidden=false;doc.dispatchEvent(new w.Event('visibilitychange'));
    assert.equal([...tasks.values()].find(t=>t.fn.name==='check').delay,0);
    const err=poll();fulfill({ok:false});await err;
    assert.match(doc.getElementById('recentCheck').textContent,/fördröjd/);
    assert.ok(doc.getElementById('recentCheck').textContent.startsWith(text));assert.equal(doc.activeElement,focus);
    records.unshift(make('new-title',0));const next=poll();fulfill(data());await next;
    assert.equal(rows()[0].firstChild.textContent,'new-title');assert.equal(doc.activeElement,focus);
    assert.ok(!doc.getElementById('recentCheck').textContent.includes('fördröjd'));
  } finally {w.close();}
});

test('a verified refresh updates the retained briefing row on the same permanent article link', async () => {
  const dom = new JSDOM(fs.readFileSync('index.html','utf8'), {runScripts:'outside-only',pretendToBeVisual:true});
  const w = dom.window, doc = w.document;
  try {
    const data = JSON.parse(fs.readFileSync('portal-senaste.json','utf8'));
    const lead = data.latestBriefing;
    const post = data.titles.find(item => item.href === lead.href);
    const row = doc.querySelector('dl.portal-latest > [data-latest="briefing"]');
    const link = row.querySelector('dd a');
    link.focus();
    post.updated = lead.at = '2026-12-19T03:10:00Z';
    lead.kind = 'updated';
    lead.dateLabel = '19 december 2026 kl. 04.10';
    w.fetch = async () => ({ok:true,json:async()=>data});
    w.eval(fs.readFileSync('portal-recent.js','utf8'));
    for (let i=0;i<20 && row.querySelector('time')?.dateTime!==lead.at;i++) await new Promise(resolve=>w.setTimeout(resolve,20));
    assert.equal(row.querySelector('small').textContent, 'Uppdaterad 19 december 2026 kl. 04.10');
    assert.equal(row.querySelector('time').dateTime, lead.at);
    assert.equal(doc.activeElement,link);
    assert.equal(doc.querySelectorAll('dl.portal-latest > div').length,2);
  } finally { w.close(); }
});

test('the homepage lists only today’s new publications, as titles in Swedish calendar time',()=>{
  const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://example.org/explorations/',runScripts:'outside-only',pretendToBeVisual:true});
  try {
    const {window:w}=dom;
    const doc=w.document;
    let now=Date.parse('2026-12-01T04:30:00Z');
    w.Date.now=()=>now;
    w.fetch=async()=>({ok:false});
    doc.querySelector('#recentEditions ul').innerHTML=[
      ['2026-11-30T22:59:59Z','','Föregående svensk dag'],
      ['2026-11-30T23:00:00Z','','Första i dag'],
      ['2026-12-01T04:10:00Z','','Andra i dag'],
      ['2026-11-29T04:10:00Z','2026-12-01T03:10:00Z','Bara uppdaterad'],
      ['2026-12-01T05:10:00Z','','Framtida tid'],
      ['','','Obekräftad publikation']
    ].map(([p,u,title],i)=>'<li data-format="Essä" data-published="'+p+'" data-updated="'+u+'" data-order="'+i+'"><a href="artikel-'+i+'/index.html">'+title+'</a><small>Inte synlig i dagens lista</small></li>').join('');
    w.eval(fs.readFileSync('portal-recent.js','utf8'));
    const shelf=doc.getElementById('todayPublications'), titles=()=>[...shelf.querySelectorAll('li')].map(e=>e.textContent);
    assert.deepEqual(titles(),['Andra i dag','Första i dag']);
    const toggle=doc.getElementById('portalToday');
    assert.equal(toggle.open,false);
    assert.equal(doc.querySelector('#portalSources').nextElementSibling,toggle);
    assert.equal(doc.getElementById('portalThemes'),null);
    assert.equal(doc.getElementById('todayCount').textContent,'2');
    const button=doc.getElementById('portalTodayButton');
    button.click(); assert.equal(toggle.open,true);
    shelf.querySelector('a').focus();
    doc.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    assert.equal(toggle.open,false); assert.equal(doc.activeElement,button);
    assert.equal(shelf.querySelectorAll('li a').length,2);
    now=Date.parse('2026-12-01T23:01:00Z');
    w.dispatchEvent(new w.Event('pageshow'));
    assert.equal(doc.getElementById('todayCount').textContent,'0');
    assert.equal(doc.getElementById('todayPublicationsEmpty').hidden,false);
    assert.deepEqual(titles(),[]);
  } finally {dom.window.close();}
});
