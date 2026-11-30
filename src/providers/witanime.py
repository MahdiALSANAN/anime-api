"""WitAnime (witanime.site) — Arabic provider.

Ported from the Seanime onlinestream provider
(VoltNR7/Seanime-Arabic-Marketplace, providers/witanime/main.ts), which is
itself a port of the Cloudstream module in Abodabodd/re-3arabi.

Flow:
  1. search    GET  /search?q=...                 -> a[href*='/anime/'], a[href*='/movie/']
  2. episodes  GET  /anime/{slug}                 -> a[href*='/watch/']
  3. sources   GET  /watch/{slug}/{ep}            -> <meta name="csrf-token">
               POST /watch/{slug}/{ep}/sources    -> {players: {quality: [{token,label}]}, downloads: {...}}
  4. resolve   POST /watch/{stream|download}-source/{token}
               GET  /watch/{stream|download}-gate/{token}  -> embed URL (iframe / redirect)
  5. embed     videa.hu / my.mail.ru / generic page -> m3u8 / mp4

Notes:
  * Steps 1-2 work from a server. The site may answer step 3 with its own
    "access denied" page (HTTP 403) depending on where the request comes from.
    This module does not try to get around that: when it happens, ``watch``
    returns the episode's watch page as an ``embed`` stream so the app can
    open it in its in-app player instead.
  * The site rate-limits, so servers are resolved one at a time with a pause,
    the same way the Seanime provider does it.
"""

from __future__ import annotations

import asyncio
import base64
import random
import re
import string
import time
from urllib.parse import quote, urljoin, urlparse

from bs4 import BeautifulSoup
from curl_cffi.requests import AsyncSession

from src.providers import _cache
from src.providers._match import find_top_slugs

NAME = "witanime"
LANG = "ar"
BASE_URL = "https://witanime.site"

MOBILE_UA = (
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36"
)

BASE_HEADERS = {
    "User-Agent": MOBILE_UA,
    "Sec-Ch-Ua": '"Google Chrome";v="155", "Chromium";v="155", "Not(A:Brand";v="24"',
    "Sec-Ch-Ua-Mobile": "?1",
    "Sec-Ch-Ua-Platform": '"Android"',
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "ar-IQ,ar;q=0.9,en-US;q=0.8,en;q=0.7",
}

TIMEOUT = 30.0
SOURCES_DELAY = 1.4      # the site waits ~1.3s before asking for the manifest
SERVER_DELAY = 1.2       # pause between resolving two servers
MAX_SERVERS = 5          # same cap as the Seanime provider

VIDEA_KEY = "xHb0ZvME5q8CBcoQi6AngerDu3FGO9fkUlwPmLVY_RTzj2hJIS4NasXWKy1td7p"


class WitAnimeBlocked(RuntimeError):
    """The site refused the request (403/429/503 or its 'access denied' page)."""


# ---------------------------------------------------------------- helpers

def _session() -> AsyncSession:
    # One session per flow keeps the site's cookies between page -> POST calls.
    return AsyncSession(impersonate="chrome124", headers=dict(BASE_HEADERS), timeout=TIMEOUT)


def _absolute(url: str) -> str:
    if not url:
        return ""
    if url.startswith(("http://", "https://")):
        return url
    if url.startswith("//"):
        return "https:" + url
    return urljoin(BASE_URL + "/", url)


def _strip(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _host(url: str) -> str:
    return (urlparse(url).hostname or "").lower()


def _origin(url: str) -> str:
    p = urlparse(url)
    return f"{p.scheme}://{p.netloc}/"


async def _get(s: AsyncSession, url: str, **kw):
    res = await s.get(url, allow_redirects=kw.pop("allow_redirects", True), **kw)
    if res.status_code in (403, 429, 503):
        raise WitAnimeBlocked(f"HTTP {res.status_code} for {url}")
    return res


# ------------------------------------------------------------ 1. search

async def search(query: str) -> list[dict]:
    query = (query or "").strip()
    if not query:
        return []
    async with _session() as s:
        res = await _get(s, f"{BASE_URL}/search?q={quote(query)}")
    if res.status_code != 200:
        return []

    soup = BeautifulSoup(res.text, "html.parser")
    out, seen = [], set()
    for a in soup.select("a[href*='/anime/'], a[href*='/movie/']"):
        url = _absolute(a.get("href", ""))
        m = re.search(r"/(anime|movie)/([^/?#]+)", url)
        if not m or url in seen:
            continue
        title = ""
        h3 = a.find("h3")
        if h3:
            title = _strip(h3.get_text(" "))
        if not title:
            img = a.find("img")
            title = _strip(img.get("alt", "")) if img else ""
        if not title:
            continue  # nav/menu links without a card
        seen.add(url)
        out.append({"slug": m.group(2), "url": url, "title": title, "isMovie": m.group(1) == "movie"})
    return out[:40]


async def _search_fn(query: str) -> list[dict]:
    # shape expected by _match.find_top_slugs
    return [{"slug": r["slug"], "text": r["title"]} for r in await search(query)]


# ---------------------------------------------------------- 2. episodes

async def scrape_episodes(anime_url: str) -> list[dict]:
    key = f"witanime:eps:{anime_url}"
    hit = _cache.cached(key, _cache.EPISODES_TTL)
    if hit is not None:
        return hit

    async with _session() as s:
        res = await _get(s, _absolute(anime_url))
    if res.status_code != 200:
        return []

    soup = BeautifulSoup(res.text, "html.parser")
    links = soup.select("div[data-episode-list] a[href*='/watch/']") or soup.select("a[href*='/watch/']")

    by_number: dict[int, dict] = {}
    for a in links:
        url = _absolute(a.get("href", "")).split("?")[0]
        m = re.search(r"/watch/(?:[^/]+/)*(\d+)/?$", url)
        if not m:
            continue
        number = int(m.group(1))
        if number in by_number:
            continue
        heading = a.select_one("h3, .title, span")
        title = _strip(heading.get_text(" ")) if heading else ""
        by_number[number] = {"number": number, "url": url, "title": title or f"Episode {number}"}

    episodes = [by_number[n] for n in sorted(by_number)]
    _cache.set(key, episodes, _cache.EPISODES_TTL)
    return episodes


async def resolve_series(anilist_id: int, ctx: dict) -> dict | None:
    """Map an AniList id to a WitAnime anime page (cached)."""
    key = f"witanime:series:{anilist_id}"
    hit = _cache.cached(key, _cache.MAPPING_TTL)
    if hit is not None:
        return hit or None

    titles = ctx.get("titles") or []
    best = None
    if titles:
        for cand in await find_top_slugs(titles, _search_fn, n=4):
            slug = cand["slug"]
            for kind in ("anime", "movie"):
                url = f"{BASE_URL}/{kind}/{slug}"
                try:
                    eps = await scrape_episodes(url)
                except WitAnimeBlocked:
                    raise
                except Exception:
                    eps = []
                if eps:
                    best = {"slug": slug, "url": url, "title": cand["title"], "score": cand["score"]}
                    break
            if best:
                break

    _cache.set(key, best or {}, _cache.MAPPING_TTL if best else 600)
    return best


async def get_episodes(anilist_id: int, ctx: dict) -> dict:
    series = await resolve_series(anilist_id, ctx)
    if not series:
        return {}
    episodes = await scrape_episodes(series["url"])
    expected = ctx.get("expected_episodes") or 0

    sub = []
    for e in episodes:
        if expected and e["number"] > expected:
            continue
        sub.append({
            "id": f"watch/{NAME}/{anilist_id}/sub/{NAME}-{e['number']}",
            "number": e["number"],
            "title": e["title"],
            "sourceNumber": e["number"],
            "url": e["url"],
            "audio": "sub",
        })

    return {
        "meta": {
            "id": series["slug"],
            "title": series["title"],
            "source": NAME,
            "lang": LANG,
            "matchScore": round(series.get("score", 0), 3),
        },
        "episodes": {"sub": sub, "dub": []},
    }


# ----------------------------------------------- 3. source manifest

def _csrf_from_html(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    meta = soup.find("meta", attrs={"name": "csrf-token"})
    token = meta.get("content") if meta else None
    if not token:
        raise RuntimeError("CSRF token was not present in the watch page")
    return token


def _ajax_headers(watch_url: str, csrf: str) -> dict:
    return {
        "X-CSRF-TOKEN": csrf,
        "Accept": "application/json",
        "Origin": BASE_URL,
        "Referer": watch_url,
        "X-Requested-With": "XMLHttpRequest",
        "Sec-Fetch-Dest": "empty",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Site": "same-origin",
    }


async def fetch_servers(s: AsyncSession, watch_url: str) -> tuple[str, list[dict], dict]:
    """Return (csrf, servers, raw_manifest) for one episode page."""
    page = await _get(s, f"{watch_url}?t={int(time.time() * 1000)}")
    if page.status_code != 200:
        raise RuntimeError(f"Watch page returned HTTP {page.status_code}")
    html = page.text
    if "ممنوع الوصول" in html[:3000]:
        raise WitAnimeBlocked("WitAnime served its access-denied page")
    csrf = _csrf_from_html(html)

    m = re.search(r"sourcesUrl:\s*'([^']+)'", html)
    sources_url = _absolute(m.group(1).replace("\\/", "/")) if m else f"{watch_url}/sources"

    await asyncio.sleep(SOURCES_DELAY)
    res = await s.post(sources_url, data="", headers=_ajax_headers(watch_url, csrf))
    if res.status_code in (403, 429, 503):
        raise WitAnimeBlocked(f"Source manifest returned HTTP {res.status_code}")
    if res.status_code != 200:
        raise RuntimeError(f"Source manifest returned HTTP {res.status_code}")
    try:
        manifest = res.json()
    except ValueError as exc:
        raise RuntimeError("Source endpoint did not return JSON") from exc

    servers: list[dict] = []

    def collect(group, is_stream: bool):
        if not isinstance(group, dict):
            return
        for quality, items in group.items():
            for item in items or []:
                if isinstance(item, dict) and item.get("token"):
                    servers.append({
                        "quality": str(quality),
                        "label": item.get("label") or "Server",
                        "token": item["token"],
                        "version": item.get("version") or "sub",
                        "lang": item.get("lang") or "jp",
                        "isStream": is_stream,
                    })

    collect(manifest.get("players"), True)
    collect(manifest.get("downloads"), False)
    return csrf, servers, manifest


# ------------------------------------------------- 4. resolve server

def _extract_embed_url(html: str) -> str:
    if not html:
        return ""
    soup = BeautifulSoup(html, "html.parser")
    iframe = soup.find("iframe")
    if iframe and iframe.get("src") and "witanime.site" not in iframe["src"]:
        return _absolute(iframe["src"])
    m = re.search(r"url\s*=\s*['\"]([^'\"]+)['\"]", html)
    if m:
        return _absolute(m.group(1))
    m = re.search(r"href=['\"](https?://[^'\"]+)['\"]", html)
    return m.group(1) if m else ""


async def resolve_server(s: AsyncSession, item: dict, watch_url: str, csrf: str) -> tuple[str, list[dict]]:
    """Return (embed_url, direct_sources) for one server token."""
    kind = "stream" if item["isStream"] else "download"

    # refreshes the session cookies for this token
    await s.post(f"{BASE_URL}/watch/{kind}-source/{item['token']}", data="",
                 headers=_ajax_headers(watch_url, csrf))

    gate = await s.get(
        f"{BASE_URL}/watch/{kind}-gate/{item['token']}",
        allow_redirects=False,
        headers={
            "Referer": watch_url,
            "Sec-Fetch-Site": "same-origin",
            "Sec-Fetch-Mode": "navigate",
            "Sec-Fetch-User": "?1",
            "Sec-Fetch-Dest": "iframe",
            "Upgrade-Insecure-Requests": "1",
        },
    )
    if gate.status_code in (301, 302, 303, 307, 308):
        embed_url = _absolute(gate.headers.get("location", ""))
    elif gate.status_code == 200:
        embed_url = _extract_embed_url(gate.text)
    else:
        return "", []
    if not embed_url:
        return "", []

    return embed_url, await resolve_embed(s, embed_url, watch_url)


# -------------------------------------------------- 5. embed hosts

async def resolve_embed(s: AsyncSession, embed_url: str, referer: str) -> list[dict]:
    host = _host(embed_url)
    try:
        if "videa" in host:
            return await _resolve_videa(s, embed_url, referer)
        if "mail.ru" in host:
            return await _resolve_mailru(s, embed_url, referer)
        return await _resolve_generic(s, embed_url, referer)
    except Exception as e:
        print(f"[WITANIME] embed {host} failed: {type(e).__name__}: {e}", flush=True)
        return []


def _media_type(url: str) -> str:
    return "hls" if ".m3u8" in url else "mp4"


async def _resolve_generic(s: AsyncSession, embed_url: str, referer: str) -> list[dict]:
    res = await s.get(embed_url, headers={"Referer": referer})
    if res.status_code != 200:
        return []
    html = res.text
    out, seen = [], set()

    def push(raw: str):
        url = (raw or "").replace("\\/", "/").replace("&amp;", "&")
        if not re.match(r"^https?://", url, re.I) or url in seen:
            return
        if ".m3u8" in url or re.search(r"\.(mp4|webm|mkv)(\?|$)", url, re.I):
            seen.add(url)
            out.append({"url": url, "type": _media_type(url), "quality": "HD"})

    for m in re.findall(r"https?:[^\"'\s\\]+?\.m3u8[^\"'\s\\]*", html, re.I):
        push(m)
    m = re.search(r"file\s*:\s*['\"]([^'\"]+)['\"]", html, re.I)
    if m:
        push(m.group(1))
    m = re.search(r"<source[^>]+src=['\"]([^'\"]+)['\"]", html, re.I)
    if m:
        push(m.group(1))
    for m in re.findall(r"https?:[^\"'\s\\]+?\.(?:mp4|webm)[^\"'\s\\]*", html, re.I):
        push(m)

    vtt = re.findall(r"https?:[^\"'\s\\]+?\.vtt[^\"'\s\\]*", html, re.I)
    if out and vtt:
        out[0]["subtitles"] = [
            {"url": u.replace("\\/", "/"), "lang": "ar", "label": "العربية", "default": i == 0}
            for i, u in enumerate(vtt[:5])
        ]
    return out


def _rc4(data: bytes, key: str) -> str:
    k = [ord(c) & 0xFF for c in key] or [0]
    S = list(range(256))
    j = 0
    for i in range(256):
        j = (j + S[i] + k[i % len(k)]) % 256
        S[i], S[j] = S[j], S[i]
    i = j = 0
    out = []
    for byte in data:
        i = (i + 1) % 256
        j = (j + S[i]) % 256
        S[i], S[j] = S[j], S[i]
        out.append(chr(byte ^ S[(S[i] + S[j]) % 256]))
    return "".join(out)


async def _resolve_videa(s: AsyncSession, embed_url: str, referer: str) -> list[dict]:
    res = await s.get(embed_url, headers={"Referer": referer})
    if res.status_code != 200:
        return []
    m = re.search(r'_xt\s*=\s*"([^"]+)"', res.text)
    if not m:
        return []
    nonce = m.group(1)
    param_l = nonce[:32] if len(nonce) >= 32 else nonce.ljust(32, "a")
    param_s = nonce[32:]

    result = ""
    for i in range(32):
        idx = VIDEA_KEY.find(param_l[i])
        index = i - ((idx if idx >= 0 else 0) - 31)
        if param_s:
            safe = min(max(index, 0), len(param_s) - 1)
            result += param_s[safe]
        else:
            result += "a"

    seed = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
    param_t = result[:16].ljust(16, "0")
    rc4_key_part = result[16:]

    vid = re.search(r"[?&]v=([^&]+)", embed_url)
    if not vid:
        return []

    xml_res = await s.get(
        f"https://videa.hu/player/xml?platform=desktop&_s={seed}&_t={param_t}&v={vid.group(1)}",
        headers={"Referer": embed_url, "Origin": "https://videa.hu"},
    )
    if xml_res.status_code != 200:
        return []
    body = xml_res.text
    if not body.strip().startswith("<?xml"):
        xs = xml_res.headers.get("x-videa-xs", "")
        body = _rc4(base64.b64decode(body.strip()), rc4_key_part + seed + xs)
        body = body.encode("latin-1").decode("utf-8", "replace")

    soup = BeautifulSoup(body, "html.parser")
    out = []
    for vs in soup.find_all("video_source"):
        name = vs.get("name", "")
        url = _strip(vs.get_text())
        if not url.startswith("http"):
            url = "https:" + url
        h = soup.find(f"hash_value_{name}".lower())
        if h and _strip(h.get_text()):
            url = f"{url}?md5={_strip(h.get_text())}&expires={vs.get('exp', '')}"
        out.append({"url": url, "type": _media_type(url), "quality": name or "HD"})
    return out


async def _resolve_mailru(s: AsyncSession, embed_url: str, referer: str) -> list[dict]:
    m = re.search(r"video/embed/([^/?#]+)", embed_url)
    if not m:
        return []
    res = await s.get(f"https://my.mail.ru/+/video/meta/{m.group(1)}", headers={"Referer": referer})
    if res.status_code != 200:
        return []
    data = res.json()
    video_key = res.cookies.get("video_key") or s.cookies.get("video_key") or ""
    out = []
    for v in (data or {}).get("videos") or []:
        url = v.get("url")
        if not url:
            continue
        if url.startswith("//"):
            url = "https:" + url
        if video_key:
            url += ("&" if "?" in url else "?") + f"video_key={video_key}"
        out.append({"url": url, "type": _media_type(url), "quality": v.get("key") or "HD",
                    "headers": {"Cookie": f"video_key={video_key}"} if video_key else {}})
    return out


# --------------------------------------------------- full episode flow

def _page_embed(watch_url: str) -> dict:
    """Fallback: the episode's own WitAnime page, opened in-app."""
    return {
        "url": watch_url,
        "type": "embed",
        "server": "WitAnime",
        "audio": "sub",
        "referer": BASE_URL + "/",
        "priority": 0,
        "isActive": False,
    }


async def episode_streams(watch_url: str) -> list[dict]:
    streams: list[dict] = []
    try:
        async with _session() as s:
            csrf, servers, _ = await fetch_servers(s, watch_url)
            # stream players first, then download mirrors
            servers.sort(key=lambda x: not x["isStream"])
            for i, item in enumerate(servers[:MAX_SERVERS]):
                try:
                    embed_url, sources = await resolve_server(s, item, watch_url, csrf)
                except WitAnimeBlocked:
                    raise
                except Exception as e:
                    print(f"[WITANIME] server {item['label']} failed: {type(e).__name__}: {e}", flush=True)
                    embed_url, sources = "", []

                label = f"{item['label']} ({item['quality']})" + ("" if item["isStream"] else " [download]")
                priority = MAX_SERVERS - i + (5 if item["isStream"] else 0)
                for src in sources:
                    streams.append({
                        "url": src["url"],
                        "type": src["type"],
                        "quality": src.get("quality") or item["quality"],
                        "server": label,
                        "audio": "sub",
                        "embed": embed_url,
                        "referer": _origin(embed_url) if embed_url else BASE_URL + "/",
                        "headers": {"User-Agent": MOBILE_UA, "Referer": _origin(embed_url), **(src.get("headers") or {})},
                        "subtitles": src.get("subtitles") or [],
                        "priority": priority,
                        "isActive": False,
                    })
                if embed_url and item["isStream"]:
                    streams.append({
                        "url": embed_url,
                        "type": "embed",
                        "server": f"{label}-embed",
                        "audio": "sub",
                        "referer": watch_url,
                        "priority": 1,
                        "isActive": False,
                    })
                if i < min(len(servers), MAX_SERVERS) - 1:
                    await asyncio.sleep(SERVER_DELAY)
    except WitAnimeBlocked as e:
        print(f"[WITANIME] {e} — returning the watch page as an in-app embed", flush=True)
    except Exception as e:
        print(f"[WITANIME] episode flow failed for {watch_url}: {type(e).__name__}: {e}", flush=True)

    streams.append(_page_embed(watch_url))
    streams.sort(key=lambda x: (x["type"] == "embed", -x.get("priority", 0)))
    streams[0]["isActive"] = True
    return streams


# ---------------------------------------- provider interface (_race.py)

async def watch(anilist_id: int, audio: str, ep: int, ctx: dict) -> list[dict]:
    if audio != "sub":
        return []
    series = await resolve_series(anilist_id, ctx)
    if not series:
        return []
    episodes = await scrape_episodes(series["url"])
    found = next((e for e in episodes if e["number"] == int(ep)), None)
    if not found:
        print(f"[WITANIME] episode {ep} not found on {series['url']}", flush=True)
        return []
    return await episode_streams(found["url"])


# ------------------------------------ diagnostic (/witanime/test/...)

async def fetch_source_manifest(slug: str, episode: int) -> dict:
    if not re.fullmatch(r"[a-zA-Z0-9-]+", slug or ""):
        raise ValueError("Invalid WitAnime anime slug")
    if episode < 1:
        raise ValueError("Episode number must be positive")

    watch_url = f"{BASE_URL}/watch/{slug}/{episode}"
    async with _session() as s:
        _, servers, manifest = await fetch_servers(s, watch_url)

    players = manifest.get("players") or {}
    downloads = manifest.get("downloads") or {}
    return {
        "ok": True,
        "source": NAME,
        "anime": slug,
        "episode": episode,
        "players_count": sum(1 for x in servers if x["isStream"]),
        "downloads_count": sum(1 for x in servers if not x["isStream"]),
        "player_groups": list(players.keys()) if isinstance(players, dict) else [],
        "download_groups": list(downloads.keys()) if isinstance(downloads, dict) else [],
        "servers": [{k: v for k, v in x.items() if k != "token"} for x in servers],
    }
