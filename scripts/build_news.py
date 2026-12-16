"""Build the public archive, edition pages and read indicator from reviewed issues only."""
import json
import re
from datetime import datetime
from html import escape as esc
from urllib.parse import urlsplit
from build_chronicle_index import STOCKHOLM

BASE = 'nyhetsrapporter/'
SLOTS = {'MORGON': 'Morgon', 'LUNCH': 'Lunch', 'KVALL': 'Kväll'}
MONTHS = 'januari februari mars april maj juni juli augusti september oktober november december'.split()
MIGRATED = {'EX-NYHET-20261215-MORGON-R2','EX-NYHET-20261215-LUNCH-R1','EX-NYHET-20261215-KVALL-R2'}


def date_label(dt):
    return f'{dt.day} {MONTHS[dt.month-1]} {dt.year}'


def local(value):
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        raise ValueError('Nyhetstiden saknar tidszon')
    return dt.astimezone(STOCKHOLM)


def time_tag(value):
    dt = local(value)
    return f'<time datetime="{esc(value)}">{date_label(dt)} kl. {dt:%H.%M}</time>'


def load_news(root):
    source = root / BASE / 'utgavor.json'
    if not source.exists():
        return []
    editions = json.loads(source.read_text(encoding='utf-8'))
    seen = set()
    result = []
    for row in editions:
        ident = row['id']
        m = re.fullmatch(r'EX-NYHET-(\d{8})-(MORGON|LUNCH|KVALL)-R[1-9]\d*', ident)
        if not m or not row.get('articles') or set(row)-{'id','checkedAt','archiveAt','revisedOn','articles'}:
            raise ValueError('Ogiltig nyhetsutgåva: '+ident)
        d, s = m.groups()
        day = datetime.strptime(d,'%Y%m%d')
        key = (d, list(SLOTS).index(s))
        if key in seen:
            raise ValueError('Flera aktiva revisioner för samma nyhetsutgåva')
        seen.add(key)
        if ident in MIGRATED:
            if row.get('archiveAt') != '2026-12-15T20:55:22Z':
                raise ValueError('Arkivets ursprungliga publiceringstid måste bevaras')
        elif 'archiveAt' in row or local(row['checkedAt']).date()!=day.date():
            raise ValueError('Kontrolltid och datum måste stämma för en ny utgåva')
        anchors = set()
        for article in row['articles']:
            a = article['id']
            if (not re.fullmatch('[a-z][a-z0-9-]*', a) or a in anchors or a=='top' or
                set(article)!={'id','title','category','paragraphs','sources'} or
                not article['title'].strip() or not article['category'].strip() or
                not article['paragraphs'] or not all(p.strip() for p in article['paragraphs']) or
                not article['sources']):
                raise ValueError('Ogiltig artikel i '+ident)
            anchors.add(a)
            for label, url in article['sources']:
                ref = urlsplit(url)
                if (not label.strip() or ref.scheme!='https' or not ref.hostname or ref.username
                        or ref.hostname in {'drive.google.com','chatgpt.com','docs.google.com','localhost'}):
                    raise ValueError('Kräver en offentlig källa för '+a)
        path = 'utgavor/'+ident.lower()+'/'
        result.append(dict(row, key=key, path=path, href=BASE+path+'index.html',
                           title=SLOTS[s]+' den '+date_label(day), slot=SLOTS[s], day=date_label(day)))
    return sorted(result,key=lambda item:item['key'],reverse=True)


def catalog(root):
    return {r['href']:dict(title=r['title']+' · '+r['articles'][0]['title'], href=r['href'],
        number=n, slot='', format='Nyhetsrapport', archiveAt=r.get('archiveAt',''))
        for n,r in enumerate(reversed(load_news(root)))}


def page(title, contents, report=False):
    prefix = '../../' if report else ''
    nav = '<a href="../../">Alla nyhetsrapporter</a>' if report else ''
    return f"""<!doctype html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} | Explorations</title><link rel="icon" href="{prefix}../favicon.svg">
<link rel="stylesheet" href="{prefix}news.css?v=20261216b">
<script type="module" src="{prefix}news.mjs?v=20261216b"></script></head>
<body class="news-page" id="top"><header class="mast"><a class="brand" href="{prefix}../">Explorations</a>{nav}</header>
{contents}
<footer><a href="#top">Till början ↑</a><a href="{prefix}../innehall/?del=nyhetsrapporter">Innehåll</a></footer></body></html>
"""


def anchors(row, prefix):
    return '<ul class="headlines">'+''.join(
        f'<li><a href="{prefix}#{a["id"]}"><span>{esc(a["category"])}</span>{esc(a["title"])}</a></li>'
        for a in row['articles'])+'</ul>'


def byline(row, stamp):
    pieces = []
    if row.get('checkedAt'):
        pieces.append('Källor kontrollerade '+time_tag(row['checkedAt']))
    if stamp:
        pieces.append('Publicerad '+time_tag(stamp))
    if row.get('revisedOn'):
        pieces.append('Bearbetad '+date_label(datetime.fromisoformat(row['revisedOn'])))
    return '<div class="dateline">'+''.join('<span>'+p+'</span>' for p in pieces)+'</div>'


def article(a):
    key = a['id']
    sources = ''.join(f'<li><a href="{esc(url)}" rel="noreferrer">{esc(label)} ↗</a></li>' for label,url in a['sources'])
    body = ''.join('<p>'+esc(p)+'</p>' for p in a['paragraphs'])
    return f"""<article id="{key}" tabindex="-1">
<div class="row"><span class="label">{esc(a['category'])}</span><a class="permalink" href="#{key}" aria-label="Direktlänk till {esc(a['title'])}">Direktlänk</a></div>
<h2>{esc(a['title'])}</h2>{body}
<div class="sources"><strong>Källor</strong><ul>{sources}</ul></div></article>"""


def save(path, text):
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists() or path.read_text(encoding='utf-8') != text:
        path.write_text(text,encoding='utf-8')


def build(root, state):
    editions = load_news(root)
    if not editions:
        return
    receipts = {e['href']:e['at'] for e in state['events'].get('nyheter',[])
                if e.get('kind')=='published' and e.get('at') and re.fullmatch('[0-9a-f]{40}',e.get('commit',''))}
    archive, confirmed = [], []
    for i,row in enumerate(editions):
        ident, path = row['id'], row['path']
        at = row.get('archiveAt') or receipts.get(row['href'])
        if at:
            if row.get('checkedAt') and local(at)<local(row['checkedAt']):
                raise ValueError('Publicering före källkontroll')
            confirmed.append(dict(id=ident,path=path,title=row['title'],state='published',publishedAt=at))
        title = esc(row['title'])
        extra = f' id="newsLatest" data-edition="{ident}" data-pending="{int(not at)}"' if not i else ''
        mark = '<span class="label">Senaste utgåvan</span>' if not i else ''
        archive.append(f'<section class="edition">{mark}<h2{extra}><a href="{path}">{title}</a></h2>'
                       +byline(row,at)+anchors(row,path)+'</section>')
        nav = ''
        for pos, label in ((i+1,'← Äldre'),(i-1,'Nyare →')):
            if 0<=pos<len(editions):
                other=editions[pos]
                nav+=f'<a href="../../{other["path"]}">{label}<span>{esc(other["title"])}</span></a>'
        toc = '<nav class="toc" aria-label="I utgåvan">'+anchors(row,'')+'</nav>' if len(row['articles'])>1 else ''
        contents = (f'<main data-news-id="{ident}"><div class="label">Nyhetsrapport</div><h1>{title}</h1>'
                    +byline(row,at)+toc+''.join(article(a) for a in row['articles'])
                    +f'<nav class="editions" aria-label="Andra utgåvor">{nav}</nav></main>')
        save(root/row['href'],page('Nyhetsrapport · '+row['title']+' · '+row['articles'][0]['title'],contents,True))
    folder = root/BASE
    contents = '<main><h1>Nyhetsrapporter</h1>'+''.join(archive)+'</main>'
    save(folder/'index.html',page('Nyhetsrapporter',contents))
    data = dict(version=1,latest=confirmed[0] if confirmed else None,editions=confirmed)
    save(folder/'manifest.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n')
