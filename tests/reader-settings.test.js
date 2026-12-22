const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const articlePaths = [...index.matchAll(/href="([^"/]+)\/index\.html"/g)]
  .map(match => path.join(root, match[1], "index.html"));
const runtime = fs.readFileSync(path.join(root, "reader-settings.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "reader-settings.css"), "utf8");

test("alla publicerade essäer laddar exakt ett gemensamt läslager", () => {
  assert.ok(articlePaths.length > 0);
  for (const articlePath of articlePaths) {
    const html = fs.readFileSync(articlePath, "utf8");
    assert.equal((html.match(/data-reader-settings-asset="style"/g) || []).length, 1, articlePath);
    assert.equal((html.match(/data-reader-settings-asset="runtime"/g) || []).length, 1, articlePath);
  }
});

test("läsverktygen täcker den gemensamma funktionsuppsättningen", () => {
  for (const hook of [
    "runSearch", "applyTextScale", "applyFont", "applyLineLength", "applyTheme",
    "window.print", "installProgress", "installAudio", "narration.mp3", "method: \"HEAD\"",
    "localStorage", "ResizeObserver", "globalTheme.set"
  ]) assert.match(runtime, new RegExp(hook.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(runtime, /speechSynthesis/);
});

test("äldre artikelsökning ersätts först när gemensamma kontroller finns", () => {
  assert.match(runtime, /"#articleSearch"/);
  const installed = runtime.indexOf('buildControls(toolbar);');
  const disabled = runtime.indexOf('const legacySearch = retireLegacySearch(toolbar, content);');
  assert.ok(installed > 0 && disabled > installed);
  assert.ok(runtime.indexOf('runSearch(legacySearch.query);') > disabled);
  assert.match(runtime, /if \(legacySearch\?\.hadFocus\) openPanel\(\);/);
  assert.match(styles, /\.xr-reader-ready \[data-xr-legacy-reader-control="true"\]/);
});

test("gränssnittet har touch, små skärmar, utskrift och kontrastlägen", () => {
  for (const hook of [
    "@media (max-width: 700px)", "@media (pointer: coarse)", "min-height: 44px",
    "@media (forced-colors: active)", "@media (prefers-reduced-motion: reduce)", "@media print",
    "::highlight(explorations-reader-search)"
  ]) assert.ok(styles.includes(hook), hook);
});

test("läsverktygen öppnas som en stängbar helskärmsvy på mobil", () => {
  for (const hook of [
    "inset: 0 !important", "height: 100dvh", "max-height: none",
    "body.xr-reader-panel-open", "overflow: hidden", "aria-modal"
  ]) assert.ok(styles.includes(hook) || runtime.includes(hook), hook);
  assert.match(runtime, /aria-label="Stäng läsverktygen">×<\/button>/);
});

test("print editions cover both published indexes and use native one-click download links", async () => {
  const { JSDOM } = require("jsdom");
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "essay-pdf/manifest.json")));
  const keys = [...index.matchAll(/<a[^>]*href="([^"]+)"[^>]*class="article-card"/g)].map(m => m[1]);
  const borders = fs.readFileSync(path.join(root,"gransessa/index.html"),"utf8");
  keys.push(...[...borders.matchAll(/href="([a-z0-9-]+\.html)"/g)].map(m => "gransessa/"+m[1]));
  assert.deepEqual(Object.keys(manifest).sort(), [...new Set(keys)].sort());
  for (const key of keys) {
    const source = fs.readFileSync(path.join(root, key), "utf8");
    assert.equal((source.match(/data-reader-settings-asset="runtime"/g) || []).length, 1, key);
    const binary = fs.readFileSync(path.join(root,"essay-pdf",manifest[key].file));
    assert.equal(binary.subarray(0,5).toString(), "%PDF-", key);
  }
  const domFixture = async (url, lang) => {
    const fixture = new JSDOM(`<!doctype html><html lang="${lang}"><main><h1>Essay</h1><article><p>${"Actual essay text ".repeat(20)}</p></article></main></html>`, {
      url: "https://example.test/explorations/"+url,
      runScripts: "outside-only"
    });
    const w=fixture.window;
    Object.defineProperty(w.document,"currentScript",{ value:{ src:"https://example.test/explorations/reader-settings.js"} });
    w.fetch = async u => String(u).endsWith("/essay-pdf/manifest.json")
      ? { ok:true, json:async()=>manifest } : {ok:false};
    w.eval(runtime);
    await new Promise(resolve=>setTimeout(resolve,6));
    return fixture;
  };
  for (const [url,lang,key,label] of [
    ["what-keeps-a-student-working/?version=test", "en", "what-keeps-a-student-working/index.html", "Download PDF"],
    ["gransessa/nar-ekot-blir-svagare.html", "sv", "gransessa/nar-ekot-blir-svagare.html", "Ladda ner PDF"],
    ["not-an-essay/index.html", "sv", null, null],
  ]) {
    const d = await domFixture(url,lang);
    try {
      const link=d.window.document.querySelector(".xr-essay-pdf");
      if (!key) assert.equal(link,null);
      else {
        const name = manifest[key].file;
        assert.equal(link.tagName, "A");
        assert.equal(link.download,name);
        assert.equal(link.href,"https://example.test/explorations/essay-pdf/"+name);
        assert.equal(link.textContent,label);
        assert.equal(link.previousElementSibling.tagName,"H1");
      }
    } finally { d.window.close(); }
  }
});
