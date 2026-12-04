(() => {
  "use strict";
  const themes = Object.freeze([
    ["ai-stod", "AI-stöd till lärare", "Vad AI-stöd betyder för undervisningen, lärarnas arbete och elevernas lärande."],
    ["ai-forbud", "AI-förbud och begränsningar i skolan", "Vilka regler införs, hur tillämpas de och vilka följder är belagda?"],
    ["ai-metakog", "AI och metakognition", "Hur människor och AI-system bedömer sin egen förståelse, träffsäkerhet och osäkerhet."],
    ["ai-kalltillit", "AI, källkritik och källtillit", "Hur vi granskar belägg, väljer källor och avgör när ett svar är värt att lita på."],
    ["ai-energi", "Generativ AI och energi", "El till träning, användning och datacenter. Mätningar hålls isär från uppskattningar."],
    ["ai-kontroll", "Intelligens och mänsklig kontroll av AI", "Vad modeller klarar och vad som krävs för att människor ska kunna granska, ingripa och behålla kontrollen."]
  ]);
  const storageKey = "explorations-theme-read-v1";
  const safePath = /^vetenskaplig-briefing\/tema-([a-z0-9-]+?)(?:-\d{4}-w(?:0[1-9]|[1-4]\d|5[0-3]))?\/(?:index\.html)?$/;
  function collect(feed, now=Date.now()) {
    if (!feed || feed.version !== 1 || !Array.isArray(feed.titles)) throw new Error("Ogiltigt publiceringsindex");
    return themes.map(([id,title,summary]) => {
      const byPath = new Map();
      for (const row of feed.titles) {
        if (!row || row.format !== "Vetenskaplig briefing" || typeof row.href !== "string" ||
          safePath.exec(row.href)?.[1] !== id || typeof row.title !== "string" || !row.title.trim()) continue;
        const published = Date.parse(row.published);
        if (!Number.isFinite(published) || published > now) continue;
        const revised = Date.parse(row.updated);
        const date = Number.isFinite(revised) && revised >= published && revised <= now ? revised : published;
        const path = row.href.replace(/index\.html$/, "");
        if (!byPath.has(path) || byPath.get(path).date < date) byPath.set(path, {path,date,title:row.title});
      }
      const entries = Array.from(byPath.values()).sort((a,b) => b.date-a.date || a.path.localeCompare(b.path));
      return {id,title,summary,entries,date:entries[0]?.date ?? 0};
    }).sort((a,b) => b.date-a.date);
  }
  function isUnread(theme, read) { return theme.date > Math.max(0, Number(read?.[theme.id]) || 0); }
  if (typeof module !== "undefined" && module.exports) module.exports = {collect,isUnread};
  if (typeof document === "undefined") return;
  const src = document.currentScript?.src;
  if (!src) return;
  const base = new URL("../", src);
  const badge = document.getElementById("portalThemeCount");
  const button = document.getElementById("portalThemes");
  const cards = document.getElementById("themeCards");
  const status = document.getElementById("themeStatus");
  if (!button && !cards) return;
  const dateFormat = new Intl.DateTimeFormat("sv-SE", {dateStyle:"long",timeStyle:"short",timeZone:"Europe/Stockholm"});
  let last = null, pending = false, remembered = {};
  function state() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || "{}");
      if (value && typeof value === "object" && !Array.isArray(value)) remembered=value;
    } catch {}
    return remembered;
  }
  function mark(id,date) {
    const read=state();
    read[id] = Math.max(Number(read[id]) || 0,date);
    try { localStorage.setItem(storageKey,JSON.stringify(read)); } catch {}
  }
  function el(tag,text,className) {
    const x=document.createElement(tag);
    if (text) x.textContent=text;
    if (className) x.className=className;
    return x;
  }
  function when(date) {
    const t=el("time",dateFormat.format(date)); t.dateTime=new Date(date).toISOString(); return t;
  }
  function render() {
    if (!last) return;
    const read=state();
    const count=last.filter(t => isUnread(t,read)).length;
    if (badge && button) {
      badge.textContent=String(count);
      badge.hidden=count===0;
      badge.setAttribute("aria-label", `${count} uppdaterade temarapporter`);
      button.toggleAttribute("data-unread",count>0);
    }
    if (!cards) return;
    status.textContent=count===1 ? "1 rapport har uppdaterats sedan du läste den på den här enheten."
      : count ? `${count} rapporter har uppdaterats sedan du läste dem på den här enheten.`
      : "Inga olästa uppdateringar på den här enheten.";
    const openCards = new Set([...cards.querySelectorAll("details[open]")].map(x => x.closest("article").id));
    const activeId=document.activeElement?.id;
    const fragment = document.createDocumentFragment();
    for (const t of last) {
      const article=el("article",null,"theme-card"); article.id=t.id;
      article.toggleAttribute("data-unread",isUnread(t,read));
      if (isUnread(t,read)) article.append(el("span","Uppdaterad","theme-state"));
      article.append(el("h2",t.title),el("p",t.summary));
      if (t.entries.length) {
        const [latest,...older]=t.entries;
        const stamp=el("p",null,"theme-small"); stamp.append("Senast uppdaterad: ",when(latest.date)); article.append(stamp);
        const link=el("a",latest.title,"theme-open");
        link.href=new URL(latest.path,base).href;
        link.id="las-"+t.id;
        link.addEventListener("click",()=>mark(t.id,latest.date));
        article.append(link);
        if (older.length) {
          const details=el("details"); details.open=openCards.has(t.id);
          const title = el("summary",`Tidigare utgåvor (${older.length})`); title.id="arkiv-"+t.id;
          details.append(title);
          const list=el("ol",null,"theme-history");
          for (const row of older) {
            const item=el("li"), a=el("a");
            a.href=new URL(row.path,base).href; a.append(el("span",row.title),when(row.date));
            a.id="hist-"+row.path.replace(/\//g,"-");
            item.append(a); list.append(item);
          }
          details.append(list); article.append(details);
        }
      } else {
        article.append(el("p","Ingen utgåva publicerad här ännu.","theme-small"));
      }
      fragment.append(article);
    }
    cards.replaceChildren(fragment);
    if (activeId && activeId !== "themeCards") document.getElementById(activeId)?.focus({preventScroll:true});
  }
  async function refresh() {
    if (pending || document.visibilityState === "hidden") return;
    pending=true;
    try {
      const u=new URL("portal-senaste.json",base);
      u.searchParams.set("t",String(Math.floor(Date.now()/60000)));
      const response=await fetch(u,{cache:"no-store"});
      if (!response.ok) throw new Error("Publiceringsindex otillgängligt");
      const next=collect(await response.json());
      const changed=JSON.stringify(last)!==JSON.stringify(next);
      last=next;
      if (changed || status?.hasAttribute("data-delayed")) render();
      status?.removeAttribute("data-delayed");
    } catch {
      if (status) {status.setAttribute("data-delayed","");status.textContent=last?"Kunde inte uppdatera listan. Visar senast tillgängliga uppgifter.":"Kunde inte hämta rapporterna. Provar igen om en minut.";}
    } finally {pending=false;}
  }
  document.addEventListener("visibilitychange",() => {if (document.visibilityState==="visible"){render();refresh();}});
  window.addEventListener("pageshow",() => {render();refresh();});
  window.addEventListener("storage",e=>{if(e.key===storageKey||e.key===null)render();});
  setInterval(refresh,60000);
  refresh();
})();
