const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const version = "20261122-theme-1";
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const articlePaths = [...index.matchAll(/href="([^"/]+)\/index\.html"/g)]
  .map(match => path.join(root, match[1], "index.html"));
// Gränsessäer use the same reader tools but have a separate published index.
const borderIndex = fs.readFileSync(path.join(root, "gransessa", "index.html"), "utf8");
const borderPaths = [...borderIndex.matchAll(/href="([a-z0-9-]+\.html)"/g)]
  .map(match => path.join(root, "gransessa", match[1]));
for (const articlePath of new Set(borderPaths)) {
  let html = fs.readFileSync(articlePath, "utf8");
  if (!/data-reader-settings-asset="style"/.test(html))
    html = html.replace(/<\/head>/i, `<link rel="stylesheet" href="../reader-settings.css?v=${version}" data-reader-settings-asset="style">\n</head>`);
  if (!/data-reader-settings-asset="runtime"/.test(html))
    html = html.replace(/<\/body>/i, `<script src="../reader-settings.js?v=${version}" data-reader-settings-asset="runtime" defer></script>\n</body>`);
  fs.writeFileSync(articlePath, html);
}


if (articlePaths.length === 0) {
  throw new Error("No published exploration paths found in index.html.");
}

for (const articlePath of articlePaths) {
  let html = fs.readFileSync(articlePath, "utf8");
  html = html.replace(/\s*<link\b[^>]*href="\.\.\/reader-settings\.css[^>]*>\s*/gi, "\n");
  html = html.replace(/\s*<script\b[^>]*src="\.\.\/reader-settings\.js[^>]*><\/script>\s*/gi, "\n");
  html = html.replace(/\s*<script\b[^>]*src="\.\.\/explorations-theme\.js[^>]*><\/script>\s*/gi, "\n");
  const theme = `<script src="../explorations-theme.js?v=${version}" data-theme-asset="runtime"></script>`;
  const style = `<link rel="stylesheet" href="../reader-settings.css?v=${version}" data-reader-settings-asset="style">`;
  const runtime = `<script src="../reader-settings.js?v=${version}" data-reader-settings-asset="runtime" defer></script>`;
  if (!/<\/head>/i.test(html) || !/<\/body>/i.test(html)) {
    throw new Error(`Missing head or body boundary: ${path.relative(root, articlePath)}`);
  }
  html = html.replace(/<head\b[^>]*>/i, match => `${match}\n${theme}`);
  html = html.replace(/<\/head>/i, `${style}\n</head>`);
  html = html.replace(/<\/body>/i, `${runtime}\n</body>`);
  fs.writeFileSync(articlePath, html);
}

console.log(`Unified reader assets injected into ${articlePaths.length} articles.`);
