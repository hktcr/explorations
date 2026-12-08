const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const cwd = path.join(__dirname, '..');

test('alla publicerade fragment och ID kontrolleras mot kända mål', () => {
  const result = spawnSync('python3', ['scripts/audit_article_links.py', '--check-baseline'], {cwd, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /All local article fragments resolve/);
});

test('strikt länkkontroll hittar båda återställda källorna', () => {
  const result = spawnSync('python3', ['scripts/audit_article_links.py'], {cwd, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const audit = JSON.parse(result.stdout);
  assert.deepEqual(audit.missingFragments, []);
  assert.deepEqual(audit.duplicateIds, []);
});

test('fragmentkontrollen upptäcker nya fel, dubbletter och avkodar URL-fragment', () => {
  const code = `from scripts.audit_article_links import inspect_html
missing, duplicate = inspect_html('<p id="å"></p><a href="#%C3%A5">ok</a><a href="#missing">bad</a><i id="same"></i><b id="same"></b>', 'fixture.html')
assert missing == [{"path":"fixture.html", "target":"missing"}]
assert duplicate == [{"path":"fixture.html", "id":"same", "count":2}]
`;
  const result = spawnSync('python3', ['-c', code], {cwd, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
});
