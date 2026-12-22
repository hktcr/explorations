#!/usr/bin/env python3
"""Build or verify printable A4 editions from the published essay indexes only."""
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from html import escape
from copy import deepcopy
from io import BytesIO
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import json
import re
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "essay-pdf"
MANIFEST = PDF / "manifest.json"
CSS = ROOT / "scripts/essay_print.css"
LIVE = "https://hktcr.github.io/explorations/"

class Links(HTMLParser):
    def __init__(self, kind):
        super().__init__()
        self.kind, self.paths = kind, set()

    def handle_starttag(self, tag, attrs):
        if tag != "a":
            return
        a = dict(attrs)
        href = a.get("href", "")
        if self.kind == "portal" and "article-card" in a.get("class", "").split():
            if not re.fullmatch(r"[a-z0-9-]+/index\.html", href):
                raise ValueError(f"Unexpected published article path {href}")
            self.paths.add(href)
        if self.kind == "border" and re.fullmatch(r"[a-z0-9-]+\.html", href) and href != "index.html":
            self.paths.add(f"gransessa/{href}")

def inventory():
    paths = set()
    for kind, index in (("portal", "index.html"), ("border", "gransessa/index.html")):
        links = Links(kind)
        links.feed((ROOT / index).read_text(encoding="utf-8"))
        if not links.paths:
            raise ValueError(f"No published entries in {index}")
        paths.update(links.paths)
    return sorted(paths)

def name(path):
    p = PurePosixPath(path)
    return (p.parent.name if p.name == "index.html" else p.stem) + ".pdf"

def sources(path):
    src = ROOT / path
    blob = src.read_bytes()
    linked = sorted(set(re.findall(rb"""['"](content-[^'"/]+\.html)['"]""", blob)))
    out = [src] + [src.parent / x.decode() for x in linked]
    # Hash editorial assets too, not just the caption and filename in the HTML.
    for html in out[:]:
        for uri in re.findall(rb"""<(?:img|source)\b[^>]*\bsrc=["']([^"']+)""", html.read_bytes(), flags=re.I):
            parsed = urlsplit(uri.decode())
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            target = (html.parent / parsed.path).resolve()
            if target.is_relative_to(ROOT) and target.is_file():
                out.append(target)
    return out

def source_hash(path):
    dig = sha256()
    for f in [CSS, Path(__file__).resolve()] + sources(path):
        dig.update(f.relative_to(ROOT).as_posix().encode() + b"\0")
        dig.update(sha256(f.read_bytes()).digest())
    return dig.hexdigest()

def render(path, digest):
    import fitz
    from lxml import etree, html
    from PIL import Image

    src = ROOT / path
    parts = sources(path)
    tree = html.fromstring(src.read_text(encoding="utf-8"))
    if path == "ai-environmental-impact/index.html":
        target = tree.xpath('//*[@id="articleRoot"]')[0]
        markup = "".join(f.read_text(encoding="utf-8") for f in parts[1:] if f.suffix==".html")
        for fragment in html.fragments_fromstring(markup):
            if not isinstance(fragment,str): target.append(fragment)
    candidates = tree.xpath('//main')
    if not candidates:
        candidates = tree.xpath('//*[@id="articleRoot"] | //body')
    body = deepcopy(candidates[0])
    titles = body.xpath('.//h1')
    if not titles:
        title = tree.xpath('//h1')
        if not title: raise ValueError(f"Missing essay title: {path}")
        body.insert(0, deepcopy(title[0]))
        titles = body.xpath('.//h1')
    title = " ".join(titles[0].text_content().split())
    lang = tree.get("lang", "sv")
    live = LIVE + (path.removesuffix("index.html") if path.endswith("/index.html") else path)
    arch = fitz.Archive()
    remove_tags = "script style link nav button input select textarea iframe audio video canvas".split()
    remove_classes = set("xr-reader-viewport xr-reader-toolbar xr-reader-toolbar-host reader-settings reader-focus-launcher audio-player engagement-shell engagement skip skip-link source-verified print-source xr-essay-pdf back".split())
    for e in list(body.iterdescendants()):
        if not isinstance(e.tag,str) or e.getparent() is None:
            continue
        if e.tag in remove_tags or remove_classes.intersection(e.classes) or e.get("data-xr-reader-ui") is not None or e.get("data-engagement-asset") is not None:
            e.drop_tree()
        if e.tag in ("details","summary"): e.tag = "div" if e.tag == "details" else "strong"
        if e.tag in ("a", "area") and e.get("href"):
            target = urljoin(live,e.get("href"))
            if urlsplit(target).scheme in {"https","http","mailto"}: e.set("href",target)
            else: e.attrib.pop("href",None)
        if e.tag != "svg" and not any(f.tag=="svg" for f in e.iterancestors()):
            e.attrib.pop("style",None)
            e.attrib.pop("hidden",None)
    def encode_image(img):
        if img.mode not in ("RGB","L"): 
            a = img.convert("RGBA")
            img = Image.new("RGB",a.size,"white")
            img.paste(a,mask=a.getchannel("A"))
        img.thumbnail((1160,850),Image.Resampling.LANCZOS)
        data = BytesIO()
        img.save(data,format="JPEG",quality=83,optimize=True)
        return data.getvalue(),img.width,img.height
    for i,e in enumerate(body.xpath('.//img | .//svg')):
        if e.tag == "svg":
            attributes = dict(e.attrib)
            attributes.setdefault("xmlns","http://www.w3.org/2000/svg")
            if not attributes.get("width"): 
                view = (attributes.get("viewbox") or attributes.get("viewBox") or "0 0 600 400").split()
                attributes["width"],attributes["height"] = view[2:]
            if "viewbox" in attributes: attributes["viewBox"] = attributes.pop("viewbox")
            e.attrib.clear()
            e.attrib.update(attributes)
            for ch in e.iter():
                for k in list(ch.attrib):
                    if k.lower() in {"href","xlink:href"} and not ch.get(k,"").startswith("#"): ch.attrib.pop(k)
            with fitz.open(stream=etree.tostring(e),filetype="svg") as svg:
                pix=svg[0].get_pixmap(matrix=fitz.Matrix(1.3,1.3))
                im=Image.open(BytesIO(pix.tobytes("png")))
                data,w,h=encode_image(im)
            replacement = html.Element("img",alt="Illustration")
            replacement.tail=e.tail
            e.getparent().replace(e,replacement)
            e=replacement
        else:
            uri=e.get("src","")
            u=urlsplit(uri)
            f=(src.parent/u.path).resolve()
            if u.scheme or u.netloc or not f.is_relative_to(ROOT) or not f.is_file():
                raise ValueError(f"Cannot preserve image {uri} in {path}")
            data,w,h = encode_image(Image.open(f))
        asset = f"figure-{i}.jpg"
        arch.add(data,asset)
        e.set("src",asset)
        scale=min(470/w,270/h,1)
        e.set("width",str(round(w*scale)))
        e.set("height",str(round(h*scale)))
    article = etree.tostring(body,encoding="unicode",method="html")
    words = len(body.text_content().split())
    if words < 150: raise ValueError(f"Unexpectedly short essay: {path}")
    # Numbered book pages are added after layout, so no browser furniture appears.
    story = fitz.Story(f'<html lang="{escape(lang)}"><body>{article}</body></html>',
                       user_css=CSS.read_text(),archive=arch)
    a4 = fitz.paper_rect("a4")
    story_doc = story.write_with_links(lambda n, filled: (a4, fitz.Rect(62,51,a4.width-62,a4.height-52), None))
    with story_doc as doc:
        count = len(doc)
        assert count and all(abs(p.rect.width-595.28)<1 and abs(p.rect.height-841.89)<1 for p in doc)
        assert sum(len(page.get_text().split()) for page in doc) >= words * .90, path
        shade=(.22,.34,.28)
        for page in doc:
            page.insert_text((62,36),"E X P L O R A T I O N S",fontsize=8,fontname="hebo",color=shade)
            page.insert_link({"kind":fitz.LINK_URI,"from":fitz.Rect(62,28,160,38),"uri":live})
            page.draw_line((62,40),(a4.width-62,40),color=(.75,.8,.77),width=.5)
            page.insert_textbox(fitz.Rect(62,a4.height-39,a4.width-62,a4.height-19),f"{page.number+1} / {count}",fontsize=8,fontname="helv",color=shade,align=2)
        doc.subset_fonts()
        doc.set_metadata({"producer":"Explorations","creator":"Explorations print edition","title":title})
        doc.xref_set_key(-1,"ID",f"[<{digest[:32]}><{digest[:32]}>]")
        output=doc.tobytes(garbage=4,deflate=True,no_new_id=True)
    return path, {"file": name(path), "source_sha256": digest, "pdf_sha256": sha256(output).hexdigest(), "pages": count}, output

def main():
    cli = ArgumentParser()
    cli.add_argument("--check", action="store_true", help="No browser needed; fail on missing/stale PDFs")
    cli.add_argument("--all", action="store_true", help="Regenerate even fresh files")
    cli.add_argument("--jobs", type=int, default=3)
    a = cli.parse_args()
    existing = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    expected = inventory()
    if len({name(x) for x in expected}) != len(expected):
        raise SystemExit("PDF filename collision")
    rows, pending = {}, []
    for path in expected:
        d = source_hash(path)
        stored = existing.get(path, {})
        target = PDF / name(path)
        pdf = target.read_bytes() if target.is_file() else b""
        if not a.all and stored.get("source_sha256") == d and stored.get("file") == name(path) and pdf.startswith(b"%PDF-") and stored.get("pdf_sha256") == sha256(pdf).hexdigest():
            rows[path] = stored
        else:
            pending.append((path,d))
    extras = {p.name for p in PDF.glob("*.pdf")} - {name(x) for x in expected}
    if a.check:
        if pending or set(expected) != set(existing) or extras:
            raise SystemExit(f"Missing/stale/extra print editions: {[p for p,d in pending]}, {sorted(extras)}. Run scripts/build_essay_pdfs.py.")
    elif pending:
        PDF.mkdir(exist_ok=True)
        with ThreadPoolExecutor(max_workers=a.jobs) as pool:
            for path,row,data in pool.map(lambda args: render(*args),pending):
                (PDF / row["file"]).write_bytes(data)
                rows[path] = row
                print(f"PDF {path}: {row['pages']} pages, {len(data)} bytes",flush=True)
    if not a.check:
        for old in extras:
            (PDF / old).unlink()
        MANIFEST.write_text(json.dumps(rows, sort_keys=True, indent=2)+"\n",encoding="utf-8")
    print(f"{len(expected)} print editions {'verified' if a.check else 'available'}.")
if __name__ == "__main__":
    main()
