(() => {
  'use strict';
  const fold = value => value.normalize('NFKC').toLocaleLowerCase('sv');
  const collator = new Intl.Collator('sv', {sensitivity:'base', numeric:true, ignorePunctuation:true});
  let catalog, request;

  function load() {
    if (catalog) return Promise.resolve(catalog);
    if (!request) {
      const url = new URL('kallor-index-v2.json', scriptURL);
      request = fetch(url, {cache:'no-cache'}).then(async response => {
        if (!response.ok) throw new Error('Källindex ' + response.status);
        const data = await response.json();
        if (data.schemaVersion !== 2 || !Array.isArray(data.sources) || !data.texts) {
          throw new Error('Ogiltigt källindex');
        }
        catalog = {texts:data.texts, taxonomy:data.tags || [], sources:data.sources.slice()
          .sort((a,b) => collator.compare(a.title,b.title))};
        return catalog;
      }).finally(() => { request = null; });
    }
    return request;
  }

  function search({sources, texts, taxonomy}, query) {
    const engine = window.ExplorationsSearch;
    const tags = window.ExplorationsSourceTags;
    const clauses = [...fold(query).replace(/[“”„]/g, '"').matchAll(/"([^"]+)"|([^"\s]+)/g)]
      .map(match => match[1] ? {phrase:engine.words(match[1])} : {term:match[2]})
      .filter(clause => clause.term || clause.phrase?.length);
    if (!clauses.length) return query ? [] : sources;
    return sources.filter(row => {
      const fields = [row.title, ...row.aliases, row.doi, row.url, row.summary, row.citation,
        tags.queryText(row,taxonomy), ...(row.notes || []).map(note => note.text),
        ...row.uses.map(([id]) => texts[id]?.title)]
        .filter(value => typeof value === 'string' && value).map(fold);
      return clauses.every(clause => clause.term
        ? fields.some(field => field.includes(clause.term))
        : fields.some(field => engine.phraseCount(engine.words(field), clause.phrase) > 0));
    });
  }

  function externalURL(row) {
    try {
      const url = new URL(row.url);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch { /* A source record may have no external link. */ }
    return '';
  }

  function type(row) {
    const doi = row.doi || '';
    const citation = row.citation || '';
    if (/\[preprint\]|\barxiv\b|\bbiorxiv\b|\bmedrxiv\b/i.test(citation + ' ' + row.url)
        || /^10\.48550\/arxiv\./i.test(doi)) return 'Preprint';
    // The catalog can contain books and reports with DOIs. Use journal evidence.
    const journal = /\b(?:journals?|transactions|proceedings|physical review|frontiers in|plos|elife)\b/i;
    const volume = /,\s*\d{1,4}\s*(?:\(\d{1,4}\))?\s*[:,]\s*(?:article\s+)?[a-z]?\d+/i;
    const bibliography = [citation, row.title, ...row.aliases];
    const knownJournalDOI = /^10\.(?:1016\/j\.|1038\/s\d|1103\/physrev|3389\/f|1371\/journal\.|7554\/elife\.)/i;
    if (knownJournalDOI.test(doi) || (doi && bibliography.some(value => journal.test(value) || volume.test(value)))) {
      return 'Vetenskaplig publikation';
    }
    return 'Källa';
  }

  const scriptURL = document.currentScript?.src || new URL('source-search.js', document.baseURI);
  window.ExplorationsSourceSearch = {load, search, type, externalURL};
})();
