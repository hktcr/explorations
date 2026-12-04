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
  // Existing published essays are background, not new thematic editions.
  const background = Object.freeze({
    "ai-stod":[["ai-in-education/", "The Architect and the Crutch: How Generative AI Is Reshaping Human Learning"]],
    "ai-forbud":[["school-digitalisation/", "The Screen Was Not the Strategy"]],
    "ai-metakog":[["ai-in-education/", "The Architect and the Crutch: How Generative AI Is Reshaping Human Learning"]],
    "ai-kalltillit":[["hugging-face-incident/", "The Message Board Outside the Test"]],
    "ai-energi":[["ai-environmental-impact/", "The Invisible Appetite: What Generative AI Really Costs the Planet"]],
    "ai-kontroll":[["ai-life-consciousness-system/", "The System That Says “I”"],["hugging-face-incident/", "The Message Board Outside the Test"]]
  });
  const calendar = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit"});
  function dayKey(at) { return calendar.format(at); }
  function nextMidnight(now) {
    const day = dayKey(now);
    let low = now, high = now + 27 * 60 * 60 * 1000;
    while (high - low > 1) {
      const t = Math.floor((high + low) / 2);
      if (dayKey(t) === day) low = t; else high = t;
    }
    return high;
  }
  const storageKey = "explorations-theme-read-v1";
  const safePath = /^vetenskaplig-briefing\/tema-([a-z0-9-]+?)(?:-\d{4}-w(?:0[1-9]|[1-4]\d|5[0-3]))?\/(?:index\.html)?$/;
  function themeForBriefing(slug) {
    const id = safePath.exec(`vetenskaplig-briefing/${slug}/`)?.[1];
    return themes.find(([themeId]) => themeId === id);
  }
  function prepareSearch(engine) {
    const alternateNames = {
      "ai-forbud": "AI förbjuds i skolan",
      "ai-energi": "Energianvändning för AI och LLM"
    };
    return engine.prepare({schemaVersion:1, articles:themes.map(([slug,title,excerpt]) => ({
      slug,title,excerpt,language:"sv",references:[],
      blocks:[{kind:"body",text:excerpt}, ...(alternateNames[slug] ? [{kind:"heading",text:alternateNames[slug]}] : [])]
    }))});
  }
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
  function isUnread(theme, read, now=Date.now()) {
    return theme.date > Math.max(0, Number(read?.[theme.id]) || 0) && theme.date <= now && dayKey(theme.date) === dayKey(now);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {collect,isUnread,dayKey,nextMidnight,themeForBriefing,prepareSearch};
  if (typeof document === "undefined") return;
  window.ExplorationsThemes = Object.freeze({themeForBriefing,prepareSearch});
  const src = document.currentScript?.src;
  if (!src) return;
  const base = new URL("../", src);
  const badge = document.getElementById("portalThemeCount");
  const button = document.getElementById("portalThemes");
  const cards = document.getElementById("themeCards");
  const status = document.getElementById("themeStatus");
  if (!button && !cards) return;
  const dateFormat = new Intl.DateTimeFormat("sv-SE", {dateStyle:"long",timeStyle:"short",timeZone:"Europe/Stockholm"});
  let last = null, pending = false, remembered = {}, renderedDay = "", midnightTimer;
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
    const now=Date.now(), read=state();
    renderedDay=dayKey(now);
    const count=last.filter(t => isUnread(t,read,now)).length;
    if (badge && button) {
      badge.textContent=String(count);
      badge.hidden=count===0;
      badge.setAttribute("aria-label", `${count} uppdaterade temarapporter i dag`);
      button.toggleAttribute("data-unread",count>0);
    }
    if (!cards) return;
    status.textContent=count===1 ? "1 oläst temauppdatering i dag."
      : count ? `${count} olästa temauppdateringar i dag.`
      : "Inga olästa temauppdateringar i dag.";
    const openCards = new Set([...cards.querySelectorAll("details[open]")].map(x => x.closest("article").id));
    const activeId=document.activeElement?.id;
    const fragment = document.createDocumentFragment();
    for (const t of last) {
      const article=el("article",null,"theme-card"); article.id=t.id;
      article.toggleAttribute("data-unread",isUnread(t,read,now));
      if (isUnread(t,read,now)) article.append(el("span","Uppdaterad","theme-state"));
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
      const reading=background[t.id];
      if (reading?.length) {
        const heading=el("p","Publicerad bakgrundsläsning","theme-background-label");
        const list=el("ul",null,"theme-background");
        for (const [path,title] of reading) {
          const li=el("li"), link=el("a",title);
          link.href=new URL(path,base).href;
          link.id="bakgrund-"+t.id+"-"+list.children.length;
          li.append(link); list.append(li);
        }
        article.append(heading,list);
      }
      fragment.append(article);
    }
    const firstRender = !cards.childElementCount;
    cards.replaceChildren(fragment);
    if (firstRender && last.some(theme => location.hash === "#"+theme.id)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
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
      if (changed || renderedDay!==dayKey(Date.now()) || status?.hasAttribute("data-delayed")) render();
      status?.removeAttribute("data-delayed");
    } catch {
      if (status) {status.setAttribute("data-delayed","");status.textContent=last?"Kunde inte uppdatera listan. Visar senast tillgängliga uppgifter.":"Kunde inte hämta rapporterna. Provar igen om en minut.";}
    } finally {pending=false;}
  }
  function scheduleMidnight() {
    clearTimeout(midnightTimer);
    const now=Date.now();
    midnightTimer=setTimeout(() => {
      if (renderedDay!==dayKey(Date.now())) render();
      refresh();
      scheduleMidnight();
    }, Math.max(1,nextMidnight(now)-now));
  }
  function wake() { render(); refresh(); scheduleMidnight(); }
  document.addEventListener("visibilitychange",() => {if (document.visibilityState==="visible") wake();});
  window.addEventListener("pageshow",wake);
  window.addEventListener("focus",() => {if(renderedDay!==dayKey(Date.now())) wake();});
  window.addEventListener("storage",e=>{if(e.key===storageKey||e.key===null)render();});
  setInterval(refresh,60000);
  scheduleMidnight();
  refresh();
})();
