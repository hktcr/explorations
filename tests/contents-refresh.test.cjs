"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {JSDOM} = require("jsdom");
const catalogue = fs.readFileSync("innehall/index.html", "utf8");

function start(t, query = "") {
  const dom = new JSDOM(catalogue, {
    url: "https://hktcr.github.io/explorations/innehall/" + query,
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const w = dom.window, d = w.document;
  t.after(() => w.close());
  let pending, response = catalogue, requests = 0;
  w.setTimeout = cb => { pending = cb; return 1; };
  w.clearTimeout = () => { pending = undefined; };
  w.fetch = async url => {
    assert.equal(String(url), "https://hktcr.github.io/explorations/innehall/");
    requests++;
    return {ok: true, text: async () => response};
  };
  w.eval([...d.scripts].filter(s => !s.src).at(-1).textContent);
  const format = d.querySelector("#format");
  return {
    w, d, format,
    sections: () => [...format.options].map(o => o.dataset.section ?? ""),
    visible: () => [...d.querySelectorAll("#entries li:not([hidden])")],
    async refresh(html) {
      if (html !== undefined) response = html;
      const run = pending;
      assert.equal(typeof run, "function");
      await run();
    },
    requests: () => requests
  };
}

test("omedelbar hämtning visar inte arkivformat i den öppna innehållsförteckningen", async t => {
  const v = start(t);
  const active = ["", "essaer", "briefingar", "gransessaer"];
  assert.deepEqual(v.sections(), active);
  const initial = v.visible().length;
  assert.ok(initial > 0);
  await v.refresh();
  assert.equal(v.requests(), 1);
  assert.deepEqual(v.sections(), active);
  assert.equal(v.format.options[0].textContent, "Alla publiceringsformat");
  assert.equal(v.visible().length, initial);
});

test("datauppdatering bevarar sökfält, sortering och format även om grupp-ID ändras", async t => {
  const v = start(t);
  const option = [...v.format.options].find(o => o.dataset.section === "briefingar");
  const selected = option.value;
  const rows = [...v.d.querySelectorAll("#entries li")].filter(r => r.dataset.format === selected);
  const query = v.d.querySelector("#query"), sort = v.d.querySelector("#sort");
  const term = rows[0].querySelector("a").textContent;
  v.format.value = selected;
  sort.value = "title";
  query.value = term;
  query.dispatchEvent(new v.w.Event("input", {bubbles: true}));
  query.focus();
  assert.equal(v.visible().length, 1);
  await v.refresh(catalogue.replace('value="' + selected + '" data-section="briefingar"', 'value="g42" data-section="briefingar"')
    .replaceAll('data-format="' + selected + '"', 'data-format="g42"'));
  assert.equal(v.format.value, "g42");
  assert.equal(query.value, term);
  assert.equal(sort.value, "title");
  assert.equal(v.d.activeElement, query);
  assert.deepEqual(v.visible().map(r => r.querySelector("a").textContent), [term]);
  assert.ok(!v.sections().includes("nyhetsrapporter"));
});

test("direktvägar till nyhetsarkivet och timkrönikan förblir sökbara efter datahämtning", async t => {
  for (const section of ["nyhetsrapporter", "timmen"]) {
    const v = start(t, "?del=" + section);
    const option = [...v.format.options].find(o => o.dataset.section === section);
    const before = v.visible().map(r => r.querySelector("a").href);
    assert.ok(before.length > 0);
    assert.equal(v.format.value, option.value);
    assert.equal(v.format.closest("label").hidden, true);
    await v.refresh(catalogue.replace('value="' + option.value + '" data-section="' + section + '"',
      'value="g42" data-section="' + section + '"').replaceAll('data-format="' + option.value + '"', 'data-format="g42"'));
    assert.equal(v.format.value, "g42");
    assert.deepEqual(v.visible().map(r => r.querySelector("a").href), before);
  }
});
