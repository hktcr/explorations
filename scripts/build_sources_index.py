"""Build the public citation index from authored source lines, never guessed references."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
from ipaddress import ip_address
import re
import unicodedata
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit, urlunsplit, quote

from source_library import merge_cited_summaries, merge_library, read_manifest, reviewed_special_address
from build_chronicle_index import Read
from build_landing_search import Node, Tree, extract

DOI = re.compile(r"10\.\d{4,9}/[\-._;()/:A-Z0-9+%]+", re.I)
# Verified equivalents preserve existing public source IDs when the novel cites a DOI.
PUBLIC_DOI_ALIASES = {
    "10.1016/j.cell.2023.03.009": "https://pubmed.ncbi.nlm.nih.gov/37001499/",
    "10.1002/ece3.4088": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5980448/",
}
PUBLIC_URL_DOIS = {url.rstrip("/"): doi for doi, url in PUBLIC_DOI_ALIASES.items()}

def clean(s):
    return " ".join(s.split())

def norm(s):
    return clean(unicodedata.normalize("NFKC", s)).casefold()

def safe_url(s):
    try:
        p=urlsplit(s or "")
        if not p.hostname or p.scheme not in {"https","http"} or p.username or p.password:
            return ""
        if p.hostname in {"localhost","127.0.0.1","0.0.0.0","::1"}:
            return ""
        return urlunsplit(p)
    except ValueError:
        return ""

def identified_doi(url, citation):
    p=urlsplit(url)
    text=unquote(p.path) if p.hostname in {"doi.org","dx.doi.org"} else citation
    if p.hostname in {"doi.org","dx.doi.org"} and re.fullmatch(r"/10\.\d{4,9}/[-._;()/:A-Z0-9+]*\[[0-9A-Z:]+\][-._;()/:A-Z0-9+]+",text,re.I):
        return text[1:].casefold()
    found={x.casefold().rstrip(".,;:") for x in DOI.findall(text)}
    return next(iter(found)) if len(found)==1 else ""

def identity(citation,url,doi):
    if doi: return "doi:"+doi
    if url and "#page=" in url and reviewed_special_address(url):return "url:"+url
    p=urlsplit(url)
    if url and (p.path.strip("/") or p.query) and p.hostname not in {"doi.org","dx.doi.org"}:
        query=urlencode([(k,v) for k,v in parse_qsl(p.query,keep_blank_values=True) if not (k.startswith("utm_") or k in {"fbclid","gclid"})])
        return "url:"+urlunsplit(("https",p.netloc.casefold(),p.path.rstrip("/"),query,""))
    return "citation:"+norm(citation)

def public_citation_url(value):
    url = safe_url(value)
    if not url or re.search(r"[\s\\]", url):
        return ""
    parsed = urlsplit(url)
    host = parsed.hostname.rstrip(".").lower()
    private_hosts = ("localhost", "local", "internal", "drive.google.com", "docs.google.com",
                     "chatgpt.com", "sharepoint.com", "dropbox.com", "app.asana.com")
    if "." not in host or any(host == part or host.endswith("." + part) for part in private_hosts):
        return ""
    try:
        if not ip_address(host).is_global:
            return ""
    except ValueError:
        if re.fullmatch(r"[0-9.]+", host):
            return ""
    private_keys = {"access_token", "token", "auth", "authkey", "api_key", "signature",
                    "x-amz-signature", "x-goog-signature", "key", "sig"}
    if any(key.casefold() in private_keys for key, _ in parse_qsl(parsed.query)):
        return ""
    return url


def catalog_sources(root, texts, add):
    def parse(path):
        tree = Tree()
        tree.feed(path.read_text(encoding="utf-8"))
        tree.close()
        return tree.root

    def register(doc, href, title, series, path, container_class):
        nodes = list(parse(path).walk())
        if [n.text() for n in nodes if n.tag == "h1"] != [title]:
            raise ValueError("Källindexets titel avviker från publicerad sida")
        texts[doc] = dict(title=title, href=href, series=series)
        for heading in nodes:
            if heading.tag != "h2" or container_class not in heading.parent.classes:
                continue
            if not re.match(r"^Källor(?:\s|$)", heading.text(), re.I):
                continue
            anchor = heading.attrs.get("id", "")
            dest = href + ("#" + anchor if re.fullmatch(r"[\w.-]+", anchor) else "")
            siblings = heading.parent.children
            for block in siblings[siblings.index(heading)+1:]:
                if not isinstance(block, Node):
                    continue
                if block.tag in {"h2", "h3"}:
                    break
                if block.tag not in {"ol","ul"}:
                    continue
                for item in (n for n in block.children if isinstance(n, Node) and n.tag == "li"):
                    links = [n for n in item.walk() if n.tag == "a"]
                    for link in links:
                        url = public_citation_url(link.attrs.get("href", ""))
                        if not url:
                            continue
                        note = ""
                        if len(links) == 1 and link in item.children:
                            tail = item.children[item.children.index(link)+1:]
                            note = clean("".join(part if isinstance(part,str) else part.text() for part in tail)).lstrip(" .–—:")
                        add(doc, dest, link.text(), url, note)

    for link in parse(root/"vetenskaplig-briefing/index.html").walk():
        if link.tag == "a" and "data-briefing" in link.attrs:
            slug = link.attrs.get("href", "")
            if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*/", slug):
                raise ValueError("Ogiltig briefingadress")
            href = "vetenskaplig-briefing/" + slug
            register("b:"+slug[:-1], href, link.text(), "Vetenskaplig briefing", root/href/"index.html", "sources")
    for row in json.loads((root/"skogsvaktaren/bilder.json").read_text(encoding="utf-8")):
        day = row["date"]
        if not re.fullmatch(r"20\d\d-\d\d-\d\d", day):
            raise ValueError("Ogiltigt kapiteldatum")
        href = f"skogsvaktaren/{day}.html"
        register("c:"+day, href, row["title"], "Där kartan tar slut", root/href, "prosa")

    collection = root/"noveller/index.json"
    if collection.exists():
        for row in json.loads(collection.read_text(encoding="utf-8")):
            slug = row["slug"]
            if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
                raise ValueError("Ogiltig novelladress")
            href = f"noveller/{slug}.html"
            register("n:"+slug, href, row["title"], "Novell", root/href, "sources")

    boundaries = root/"gransessa/index.json"
    if boundaries.is_file():
        for row in json.loads(boundaries.read_text(encoding="utf-8")):
            slug = row["slug"]
            if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
                raise ValueError("Ogiltig adress till gränsessä")
            href = f"gransessa/{slug}.html"
            register("g:"+slug, href, row["title"], "Gränsessä", root/href, "research")


def essay_source_notes(source, references):
    """Bind a note only through a unique reference and a unique authored item ID."""
    if "source-note" not in source:
        return {}
    tree = Tree()
    tree.feed(source)
    tree.close()
    nodes = list(tree.root.walk())
    ids = Counter(n.attrs.get("id") for n in nodes if n.attrs.get("id"))
    anchors = Counter(r["anchor"] for r in references)
    notes = {}
    for item in nodes:
        anchor = item.attrs.get("id")
        if "source-item" not in item.classes or ids[anchor] != 1 or anchors[anchor] != 1:
            continue
        parts = [n.text() for n in item.walk() if "source-note" in n.classes
                 and next((a for a in n.ancestors() if "source-item" in a.classes), None) is item]
        if parts:
            notes[anchor] = clean(" ".join(parts))
    return notes


def editorial_source_notes(entry, links):
    """Accept an exact, unique citation label explicitly heading the paragraph."""
    labels = [norm(link.text()) for link in links]
    notes = defaultdict(list)
    for tag in ("details", "section", "aside", "div"):
        for review in entry.traverse(tag):
            if "edition-review" not in review.attrs.get("class", "").split():
                continue
            for paragraph in review.traverse("p"):
                text = clean(paragraph.text())
                line = norm(text)
                hits = [label for label in labels if label and any(
                    line.startswith(label + delimiter) for delimiter in (". ", ": ", " – ", " — "))]
                if len(hits) == 1:
                    notes[hits[0]].append(text)
    return {label: " ".join(parts) for label, parts in notes.items()}


def build_projection(root, version):
    stable_ids = read_manifest(root/"kallor/kallidentiteter.json")
    suffix = '' if version == 1 else '-v2'
    essay=json.loads((root/"landing-search-index.json").read_text(encoding="utf-8"))
    chrono=json.loads((root/f"kronikor-index{suffix}.json").read_text(encoding="utf-8"))
    use_by_text={}
    groups={}
    texts={}
    def add(doc,href,citation,url,note=""):
        citation=clean(citation)
        if not citation:return
        url=safe_url(url); doi=identified_doi(url,citation)
        if version == 2 and not doi:
            doi=PUBLIC_URL_DOIS.get(url.rstrip("/"),"")
        if doi: url="https://doi.org/"+quote(doi,safe="/-._;():+")
        prior_url=PUBLIC_DOI_ALIASES.get(doi) if version == 2 else None
        key=identity(citation,prior_url,"") if prior_url else identity(citation,url,doi)
        source_id = stable_ids.get(key, "src-"+sha256(key.encode()).hexdigest()[:16])
        group=groups.setdefault(key,dict(id=source_id,labels=set(),urls=set(),doi=doi,uses=[]))
        group["labels"].add(citation)
        if url:group["urls"].add(url)
        if note:
            group.setdefault("notes",set()).add((doc,note))
        rec=[doc,href]
        if rec not in group["uses"]:group["uses"].append(rec)
    for row in essay["articles"]:
        slug=row["slug"]
        if not re.fullmatch(r"[a-z0-9-]+",slug):
            raise ValueError("Felaktig essäidentitet")
        p=root/slug/"index.html"
        source=p.read_text(encoding="utf-8")
        if slug=="ai-environmental-impact":
            source+="\n"+"\n".join(x.read_text(encoding="utf-8") for x in sorted(p.parent.glob("content-*.html")))
        _,authored,_=extract(source,include_urls=True)
        raw={(x["anchor"],x["title"]):x.get("originalUrl","") for x in authored}
        doc="e:"+slug
        texts[doc]=dict(title=row["title"],href=f"{slug}/index.html",series="Essä")
        notes = essay_source_notes(source, row["references"]) if version == 2 else {}
        for ref in row["references"]:
            if ref["kind"] not in {"metadata-title","bibliographic-title-line"}:continue
            title,anchor=ref["title"],ref["anchor"]
            href=texts[doc]["href"]+("#"+quote(anchor,safe="-_.:") if anchor else "")
            add(doc,href,title,ref.get("provenance",{}).get("originalUrl") or raw.get((anchor,title),""), notes.get(anchor,""))
    chron_paths=defaultdict(list)
    for row in chrono["entries"]:
        rel,anchor=row["anchorUrl"].split("#",1)
        report_ok = row.get("series") == "reportage" and re.fullmatch(r"timkronikan/reportage/20\d\d-\d\d-\d\d-(?:lunch|world|varlden|rapport)\.html", rel) and anchor == "reportage-" + Path(rel).stem
        chron_ok = row.get("series") in {"timkronikan","halvtimmen"} and re.fullmatch(r"timkronikan/(?:halvtimmen/)?20\d\d-\d\d\.html", rel) and re.fullmatch(r"(?:inlagg|halvtimmen)-20\d\d-\d\d-\d\d-\d{4}", anchor)
        if not (report_ok or chron_ok):
            raise ValueError("Felaktig publik redaktionsidentitet")
        chron_paths[rel].append(row)
    for rel,rows in chron_paths.items():
        tree=Read();tree.feed((root/rel).read_text(encoding="utf-8"));tree.close()
        lookup={n.attrs.get("id",""):n for n in tree.root.traverse("article")}
        for row in rows:
            doc="k:"+row["slug"]
            texts[doc]=dict(title=row["title"],href=row["href"],series={"timkronikan":"Timkrönikan" if version == 1 else "Timmen","halvtimmen":"Halvtimmen","reportage":"Reportage"}[row["series"]])
            entry=lookup.get(row["anchor"])
            if entry is None: raise ValueError("Publikt krönikeankare saknas")
            links = [link for aside in entry.traverse("aside") if "sources" in aside.attrs.get("class","").split()
                     for link in aside.traverse("a")]
            notes = editorial_source_notes(entry, links) if version == 2 else {}
            for link in links:
                add(doc, row["anchorUrl"], link.text(), link.attrs.get("href",""), notes.get(norm(link.text()), ""))
    if version == 2:
        catalog_sources(root, texts, add)
        taxonomy = read_manifest(root/"kallor/taggar.json")
        merge_library(groups, read_manifest(root/"kallor/bibliografi.json"), taxonomy, identity)
        merge_cited_summaries(groups, read_manifest(root/"kallor/citerade-sammanfattningar.json"))
    sources=[]
    for data in groups.values():
        labels=sorted(data["labels"],key=lambda x:(-len(x),norm(x),x))
        urls=sorted(data["urls"],key=lambda u:(not u.startswith("https://"),len(u),u))
        sources.append(dict(id=data["id"],title=labels[0],aliases=labels[1:],doi=data["doi"],
            url=urls[0] if urls else "",uses=sorted(data["uses"]),count=len({x[0] for x in data["uses"]})))
        if data.get("library"):
            sources[-1]["library"] = True
        if data.get("tags"):
            sources[-1]["tags"] = data["tags"]
        if data.get("summary"):
            sources[-1]["summary"] = data["summary"]
        for field in ("citation", "evidence", "evidenceUrl"):
            if data.get(field):
                sources[-1][field] = data[field]
        if data.get("notes"):
            sources[-1]["notes"] = [dict(doc=doc, text=text) for doc,text in sorted(data["notes"])]
    sources.sort(key=lambda x:(-x["count"],norm(x["title"]),x["id"]))
    output=dict(schemaVersion=version,sources=sources,texts=texts)
    if version == 2:
        output["tags"] = taxonomy["tags"]
    (root/f"kallor-index{suffix}.json").write_text(json.dumps(output,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    return len(sources)


def build(root):
    build_projection(root,1)
    return build_projection(root,2)
