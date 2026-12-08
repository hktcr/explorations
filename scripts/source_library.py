"""Merge reviewed public bibliography into the citation graph, without inventing uses."""
from hashlib import sha256
from functools import lru_cache
from pathlib import Path
import json
import re
import unicodedata
from urllib.parse import parse_qs, unquote, urlsplit

TAG_ID = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")
DOI_PATH = re.compile(r"/10\.\d{4,9}/[-._;()/:a-z0-9+\[\]]+", re.I)

# Additional public publisher paths are reviewed when a new collection needs them.
PUBLISHER_PATHS = {
    "arxiv.org": ("/abs/",),
    "ascd.org": ("/ASCD/pdf/siteASCD/publications/",),
    "assets.publishing.service.gov.uk": ("/media/",),
    "d2tic4wvo1iusb.cloudfront.net": ("/production/eef-guidance-reports/",),
    "edworkingpapers.com": ("/sites/default/files/",),
    "educationendowmentfoundation.org.uk": ("/education-evidence/",),
    "discovery.ucl.ac.uk": ("/id/eprint/",),
    "elevernasriksforbund.se": ("/wp-content/uploads/",),
    "lucris.lub.lu.se": ("/ws/portalfiles/portal/",),
    "skolforskningsportalen.se": ("/digital-publikation/",),
    "mediemyndigheten.se": ("/globalassets/rapporter-och-analyser/",),
    "svenskarnaochinternet.se": ("/rapporter/",),
    "eprints.hud.ac.uk": ("/id/eprint/",),
    "files.eric.ed.gov": ("/fulltext/",),
    "pure.ulster.ac.uk": ("/en/publications/",),
    "www.bostonfed.org": ("/publications/research-department-working-paper/",),
    "www.stir.ac.uk": ("/research/hub/publication/",),
    "www.ifau.se": ("/globalassets/pdf/",),
    "www.imy.se": ("/globalassets/dokument/rapporter/", "/verksamhet/dataskydd/"),
    "www.oecd.org": ("/en/publications/",),
    "www.riksdagen.se": ("/sv/dokument-och-lagar/",),
    "www.skolinspektionen.se": ("/globalassets/02-beslut-rapporter-stat/granskningsrapporter/",),
    "www.skolverket.se": ("/download/", "/sok-publikationer/", "/prov-och-bedomning/",
                          "/larande-och-trygghet/", "/kompetensutveckling/"),
    "www.spsm.se": ("/laromedel/",),
    "www.unicef.org": ("/innocenti/media/",),
    "www.upphandlingsmyndigheten.se": ("/om-hallbar-upphandling/",),
}


def read_manifest(path):
    def distinct(pairs):
        fields = {}
        for key, value in pairs:
            if key in fields:
                raise ValueError("Dubblerat fält i källbiblioteket")
            fields[key] = value
        return fields

    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=distinct)


def strict_fields(value, keys):
    if not isinstance(value, dict) or set(value) != set(keys):
        raise ValueError("Oväntade eller saknade fält i källbiblioteket")


def public_label(value, limit):
    if (not isinstance(value, str) or not 1 <= len(value) <= limit or value != value.strip()
            or any(unicodedata.category(ch).startswith("C") for ch in value)
            or re.search(r"https?:|file:|www\.|[<>\\]|@(?!#\$%)", value, re.I)):
        raise ValueError("Ogiltig publik bibliografisk text")
    return value


def load_taxonomy(raw):
    strict_fields(raw, {"version", "tags"})
    if type(raw["version"]) is not int or raw["version"] != 1 or not isinstance(raw["tags"], list):
        raise ValueError("Okänd taxonomi")
    ids, vocabulary = set(), {}
    for tag in raw["tags"]:
        strict_fields(tag, {"id", "sv", "en", "aliases"})
        key = tag["id"]
        if not isinstance(key, str) or not TAG_ID.fullmatch(key) or key in ids:
            raise ValueError("Ogiltigt eller dubblerat tagg-ID")
        ids.add(key)
        if not isinstance(tag["aliases"], list):
            raise ValueError("Ogiltig lista med taggalias")
        for label in [tag["sv"], tag["en"], *tag["aliases"]]:
            term = unicodedata.normalize("NFKC", public_label(label, 80)).casefold()
            if vocabulary.setdefault(term, key) != key:
                raise ValueError("Ett taggnamn tillhör flera taggar")
    return ids


@lru_cache(maxsize=1)
def reviewed_addresses():
    path = Path(__file__).resolve().parents[1] / "kallor" / "granskade-adresser.json"
    return frozenset(read_manifest(path))


def reviewed_special_address(url):
    if not isinstance(url, str) or url not in reviewed_addresses():
        return False
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc != parts.hostname:
        return False
    if parts.hostname == "web.archive.org":
        return bool(re.fullmatch(r"/web/[0-9]{14}(?:id_)?/https?://[a-z0-9.:-]+/[^<>@\\]*", parts.path))
    if parts.hostname == "www.facebook.com":
        return parts.path in ("/permalink.php", "/photo.php", "/watch/",
                              "/ajplusenglish/videos/649208451887332/", "/greatbigstory/videos/1804907779811647/")
    if parts.hostname == "darwin-online.org.uk":
        return parts.path == "/content/record" and bool(re.fullmatch(r"itemID=F[0-9.]+", parts.query))
    if parts.hostname == "ardea.nou.nu":
        return parts.path == "/ardea_show_abstract.php" and bool(re.fullmatch(r"lang=uk&nr=[0-9]+", parts.query))
    if parts.hostname == "flippatklassrum.se":
        return parts.path == "/" and bool(re.fullmatch(r"page_id=[0-9]+", parts.query))
    if parts.fragment and re.fullmatch(r"page=[1-9][0-9]{0,3}", parts.fragment):
        return public_address(url.split("#", 1)[0]) == ""
    return False


def public_address(url):
    if reviewed_special_address(url):
        return ""
    if (not isinstance(url, str) or not 1 <= len(url) <= 1600
            or re.search(r"[\s<>@\\#]", url)):
        raise ValueError("Ogiltig eller icke-kanonisk publik källadress")
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc != parts.hostname or not parts.path.startswith("/"):
        raise ValueError("Källan behöver en kanonisk HTTPS-adress")
    if parts.query:
        eric = parts.hostname == "eric.ed.gov" and parts.path == "/" and re.fullmatch(r"id=E[DJ][0-9]+", parts.query)
        ssrn = parts.hostname == "papers.ssrn.com" and parts.path == "/sol3/papers.cfm" and re.fullmatch(r"abstract_id=[0-9]+", parts.query)
        podcast = (parts.hostname == "podcasts.apple.com" and re.fullmatch(r"/[a-z]{2}/podcast/[a-z0-9-]+/id[0-9]+", parts.path)
                   and re.fullmatch(r"i=[0-9]+", parts.query))
        university_pdf = (parts.hostname == "repositori.urv.cat"
                          and re.fullmatch(r"/repositori/getDocument/RP%3A[0-9]+", parts.path)
                          and parts.query == "ds=DocumentPrincipal&mime=application%2Fpdf")
        video = (parts.hostname == "www.youtube.com" and parts.path == "/watch"
                 and re.fullmatch(r"v=[A-Za-z0-9_-]{11}", parts.query))
        catalogue = url in reviewed_addresses() and set(parse_qs(parts.query)) <= {"id", "ID", "uri", "p", "FIS_Nummer", "sv.target", "sokord"}
        project_report = (parts.hostname == "login.lantbruksforskning.se" and parts.path == "/sbs/projectbank/downloadPb"
                          and re.fullmatch(r"appFormId=[0-9a-f]{32}", parts.query) and url in reviewed_addresses())
        university_urn = (parts.hostname == "urn.kb.se" and parts.path == "/resolve"
                          and re.fullmatch(r"urn=urn:nbn:se:[a-z]+:diva-[0-9]+", parts.query))
        if eric or ssrn or podcast or university_pdf or video or catalogue or project_report or university_urn:
            return ""
        raise ValueError("Ogiltig publik sökparameter")
    path = unquote(parts.path)
    if (parts.hostname == "web.archive.org" and url in reviewed_addresses() and not parts.query
            and re.fullmatch(r"/web/[0-9]{14}/https?://[a-z0-9.-]+(?::80|:443)?/[a-zA-Z0-9_./%~+,()-]+", parts.path)
            and not any(p in (".", "..") for p in path.split("/"))):
        return ""
    if (parts.hostname == "www.skolverket.se" and url in reviewed_addresses()
            and re.fullmatch(r"/download/[0-9.a-f]+/[0-9]+/ja%CC%88mfo%CC%88relsedok_Kemi\.pdf", path)):
        return ""
    if (any(p in (".", "..") for p in path.split("/")) or "//" in path or "%" in path
            or re.search(r"[\x00-\x1f\x7f<>@\\?#]", path)
            or (" " in path and url not in reviewed_addresses())):
        raise ValueError("Ogiltig publicerad källsökväg")
    if parts.hostname == "doi.org" and DOI_PATH.fullmatch(path):
        return path[1:].casefold()
    if parts.hostname == "www.jstor.org" and re.fullmatch(r"/stable/[0-9]+", path):
        return ""
    if url in reviewed_addresses():
        return ""
    if not any(path.startswith(p) and len(path) > len(p)
               for p in PUBLISHER_PATHS.get(parts.hostname, ())):
        raise ValueError("Utgivardomän eller sökväg är inte godkänd")
    return ""


def merge_library(groups, library, taxonomy, identity):
    allowed = load_taxonomy(taxonomy)
    strict_fields(library, {"version", "sources"})
    if type(library["version"]) is not int or library["version"] != 1 or not isinstance(library["sources"], list):
        raise ValueError("Okänt format på den publika bibliografin")
    seen = set()
    for rec in library["sources"]:
        required = {"title", "url", "tags"}
        optional = {"summary", "citation", "evidence", "evidenceUrl"}
        if not isinstance(rec, dict) or not required <= rec.keys() or set(rec) - required - optional:
            raise ValueError("Oväntade eller saknade fält i källbiblioteket")
        if ("evidence" in rec or "evidenceUrl" in rec) and "summary" not in rec:
            raise ValueError("Läsunderlag utan sammanfattning")
        title = public_label(rec["title"], 600)
        url = rec["url"]
        doi = public_address(url)
        key = identity(title, url, doi)
        if key in seen:
            raise ValueError("Dubblett i den publika bibliografin")
        seen.add(key)
        tags = rec["tags"]
        if (not isinstance(tags, list) or not all(isinstance(t, str) and t in allowed for t in tags)
                or len(tags) != len(set(tags))):
            raise ValueError("Okänd eller dubblerad tagg")
        group = groups.setdefault(key, dict(id="src-"+sha256(key.encode()).hexdigest()[:16],
                                            labels=set(), urls=set(), doi=doi, uses=[]))
        group["labels"].add(title)
        group["urls"].add(url)
        if "summary" in rec:
            group["summary"] = public_label(rec["summary"], 600)
        if "evidenceUrl" in rec:
            public_address(rec["evidenceUrl"])
            group["evidenceUrl"] = rec["evidenceUrl"]
        for field, limit in (("citation", 600), ("evidence", 160)):
            if field in rec:
                group[field] = public_label(rec[field], limit)
        group["library"] = True
        group["tags"] = sorted(tags)


def merge_cited_summaries(groups, records):
    if not isinstance(records, dict):
        raise ValueError("Ogiltig samling av citerade sammanfattningar")
    cited = {row["id"]: row for row in groups.values() if row["uses"]}
    for source_id, record in records.items():
        if source_id not in cited or "summary" in cited[source_id]:
            raise ValueError("Källan saknar citering eller har redan sammanfattning")
        strict_fields(record, {"summary", "evidence", "evidenceUrl"} if "evidenceUrl" in record else {"summary", "evidence"})
        if "evidenceUrl" in record:
            public_address(record["evidenceUrl"])
            cited[source_id]["evidenceUrl"] = record["evidenceUrl"]
        cited[source_id]["summary"] = public_label(record["summary"], 600)
        cited[source_id]["evidence"] = public_label(record["evidence"], 160)
