const idPattern = /^EX-NYHET-\d{8}-(?:MORGON|LUNCH|KVALL)-R[1-9]\d*$/;
export function getEdition(manifest, now = Date.now()) {
  const x = manifest?.version === 1 ? manifest.latest : null;
  if (!x || x.state !== 'published' || typeof x.id !== 'string' || !idPattern.test(x.id)) return null;
  if (typeof x.publishedAt !== 'string' || !/(?:Z|[+-]\d\d:\d\d)$/.test(x.publishedAt) || !Number.isFinite(Date.parse(x.publishedAt)) || Date.parse(x.publishedAt) > now) return null;
  if (typeof x.title !== 'string' || !x.title.trim() || x.title.length > 200 || x.path !== 'utgavor/' + x.id.toLowerCase() + '/') return null;
  return x;
}
export function unreadEdition(edition, seen) {
  return !!edition && edition.id !== seen;
}
