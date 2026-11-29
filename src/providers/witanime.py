"""WitAnime source-manifest diagnostic.

Uses the public watch page's own CSRF token and the same HTTP session for
its documented page -> POST flow. It does not bypass CAPTCHA/Cloudflare or
attempt to unwrap protected player tokens.
"""

import re
from urllib.parse import urljoin

import httpx

NAME = "witanime"
LANG = "ar"
BASE_URL = "https://witanime.site"
UA = (
    "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)


def _csrf_from_html(html: str) -> str:
    match = re.search(
        r'<meta\s+name=["\']csrf-token["\']\s+content=["\']([^"\']+)',
        html,
        re.IGNORECASE,
    )
    if not match:
        # Attribute order can vary.
        tag = re.search(r'<meta\b[^>]*name=["\']csrf-token["\'][^>]*>', html, re.I)
        if tag:
            content = re.search(r'content=["\']([^"\']+)', tag.group(0), re.I)
            if content:
                return content.group(1)
        raise RuntimeError("CSRF token was not present in the watch page")
    return match.group(1)


async def fetch_source_manifest(slug: str, episode: int) -> dict:
    if not re.fullmatch(r'[a-zA-Z0-9-]+', slug or ''):
        raise ValueError("Invalid WitAnime anime slug")
    if episode < 1:
        raise ValueError("Episode number must be positive")

    page_url = f"{BASE_URL}/watch/{slug}/{episode}"
    timeout = httpx.Timeout(25.0, connect=10.0)
    headers = {
        "User-Agent": UA,
        "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    }

    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True, headers=headers) as client:
        page = await client.get(page_url)
        if page.status_code != 200:
            raise RuntimeError(f"Watch page returned HTTP {page.status_code}")
        html = page.text
        csrf = _csrf_from_html(html)

        source_match = re.search(r"sourcesUrl:\s*'([^']+)'", html)
        if source_match:
            source_path = source_match.group(1).replace('\\/', '/')
            source_url = urljoin(BASE_URL, source_path)
        else:
            source_url = urljoin(BASE_URL, f"/watch/{slug}/{episode}/sources")

        post_headers = {
            "Accept": "application/json",
            "X-CSRF-TOKEN": csrf,
            "Referer": page_url,
            "Origin": BASE_URL,
            "X-Requested-With": "XMLHttpRequest",
        }
        response = await client.post(source_url, headers=post_headers)
        if response.status_code in (403, 429, 503):
            raise RuntimeError(
                f"WitAnime denied the request (HTTP {response.status_code}); "
                "the site may require an interactive browser check"
            )
        if response.status_code in (419, 404):
            raise RuntimeError(
                f"Source manifest returned HTTP {response.status_code}; "
                "the page session or source endpoint may have expired/changed"
            )
        if response.status_code != 200:
            raise RuntimeError(f"Source manifest returned HTTP {response.status_code}")
        try:
            data = response.json()
        except ValueError as exc:
            raise RuntimeError("Source endpoint did not return JSON") from exc

    players = data.get("players") or {}
    downloads = data.get("downloads") or {}
    return {
        "ok": True,
        "source": "witanime",
        "anime": slug,
        "episode": episode,
        "players_count": sum(len(v) if isinstance(v, (list, dict)) else 1 for v in players.values()) if isinstance(players, dict) else 0,
        "player_groups": list(players.keys()) if isinstance(players, dict) else [],
        "download_groups": list(downloads.keys()) if isinstance(downloads, dict) else [],
        "message": "Manifest received. Player token resolution has not been tested.",
    }


# ---------------------------------------------------------------------------
# Provider interface used by src/providers/_race.py
#
# WitAnime denies watch pages to server-side requests (HTTP 403 from the site
# itself) and its robots.txt disallows automated agents. We therefore do not
# scrape it from the server. Arabic playback happens in the iOS app, which
# opens WitAnime's own watch page for the episode inside the in-app player
# area. These functions return empty results so the race degrades cleanly
# instead of raising AttributeError.
# ---------------------------------------------------------------------------

SERVER_SIDE_DISABLED_REASON = (
    "WitAnime blocks server-side access; playback is handled in-app via the site's own page"
)


async def get_episodes(anilist_id: int, ctx: dict) -> dict:
    print(f"[WITANIME] get_episodes skipped (AniList={anilist_id}): {SERVER_SIDE_DISABLED_REASON}", flush=True)
    return {}


async def watch(anilist_id: int, audio: str, ep: int, ctx: dict) -> list[dict]:
    print(f"[WITANIME] watch skipped (AniList={anilist_id}, episode={ep}): {SERVER_SIDE_DISABLED_REASON}", flush=True)
    return []
