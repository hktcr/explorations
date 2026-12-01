(() => {
  "use strict";

  const root = document.documentElement;
  const toggle = document.getElementById("portalLandscapeToggle");
  const backdrop = document.getElementById("portalLandscape");
  const key = "explorations.portalLandscape";
  const manifest = "portal-landscapes/schedule.json";
  const asset = /^portal-landscapes\/[a-z0-9-]+\.webp$/;
  let requested = false;
  let entries = [];
  let selected = null;
  let loaded = null;
  let revision = 0;
  let timer;

  try { requested = localStorage.getItem(key) === "on"; } catch {}

  function render() {
    const enabled = requested && loaded !== null;
    toggle.hidden = selected === null;
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.setAttribute("aria-label", enabled ? "Visa vanlig portal" : "Visa landskapsbakgrund");
    backdrop.hidden = !enabled;
    root.toggleAttribute("data-portal-landscape", enabled);
  }

  function select() {
    clearTimeout(timer);
    const now = Date.now();
    const scheduled = entries.find(entry => entry.start <= now && now < entry.end);
    const previous = entries.slice().reverse().find(entry => entry.end <= now);
    const fallback = previous && now < previous.end + 86_400_000 ? previous : null;
    const current = scheduled ?? fallback;
    const boundary = scheduled?.end ?? Math.min(
      entries.find(entry => entry.start > now)?.start ?? Infinity,
      fallback ? fallback.end + 86_400_000 : Infinity
    );
    if (Number.isFinite(boundary)) timer = setTimeout(select, Math.min(boundary - now + 30, 300_000));
    const change = ++revision;
    selected = current?.path ?? null;
    if (!current) {
      loaded = null;
      render();
      return;
    }
    render();
    if (!requested || loaded === current.path) {
      return;
    }
    const picture = new Image();
    picture.onload = () => {
      if (change !== revision) return;
      backdrop.style.backgroundImage = 'url("' + current.path + '")';
      loaded = current.path;
      render();
    };
    picture.onerror = () => {
      if (change !== revision) return;
      loaded = null;
      render();
    };
    picture.src = current.path;
  }

  async function refresh() {
    try {
      const response = await fetch(manifest, { cache:"no-store" });
      if (!response.ok) return;
      const payload = await response.json();
      if (!Array.isArray(payload.entries)) return;
      entries = payload.entries.filter(entry => entry && asset.test(entry.path))
        .map(entry => ({ path:entry.path, start:Date.parse(entry.start), end:Date.parse(entry.end) }))
        .filter(entry => entry.start < entry.end)
        .sort((a,b) => a.start - b.start);
      select();
    } catch {}
  }

  toggle.addEventListener("click", () => {
    requested = !requested;
    try { localStorage.setItem(key, requested ? "on" : "off"); } catch {}
    select();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  refresh();
  setInterval(refresh, 300_000);
})();
