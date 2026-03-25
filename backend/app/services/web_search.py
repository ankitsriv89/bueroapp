"""Web search and article scraping for person research.

Uses Serper.dev (Google Search API) for search, then scrapes article content.
Serper gives 2500 free searches — plenty for prototype.
Falls back to OpenAI web search if no Serper key.
"""

import logging
import re
from dataclasses import dataclass

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


@dataclass
class SearchResult:
    title: str
    url: str
    snippet: str
    source: str  # domain name
    date: str | None = None


@dataclass
class ScrapedArticle:
    url: str
    title: str
    body: str
    source: str
    published_at: str | None = None
    author: str | None = None


async def search_person(name: str, max_results: int = 10) -> list[SearchResult]:
    """Search the web for articles about a person.

    Builds targeted queries for Indian officials/bureaucrats.
    """
    settings = get_settings()

    queries = _build_search_queries(name)
    all_results: list[SearchResult] = []
    seen_urls: set[str] = set()

    if settings.serper_api_key:
        for query in queries:
            results = await _search_serper(query, settings.serper_api_key, max_results=5)
            for r in results:
                if r.url not in seen_urls:
                    seen_urls.add(r.url)
                    all_results.append(r)
            if len(all_results) >= max_results:
                break
    else:
        # Fallback: use OpenAI to generate search-like results
        logger.warning("No SERPER_API_KEY set. Web search disabled. Set it in .env for full functionality.")
        return []

    return all_results[:max_results]


def _build_search_queries(name: str) -> list[str]:
    """Build targeted search queries for an Indian official."""
    return [
        f'"{name}" IAS IPS officer corruption transfer India',
        f'"{name}" bureaucrat allegation inquiry India news',
        f'"{name}" government official India news',
        f'"{name}" court case CBI Lokayukta India',
    ]


async def _search_serper(query: str, api_key: str, max_results: int = 5) -> list[SearchResult]:
    """Search using Serper.dev Google Search API."""
    async with httpx.AsyncClient(timeout=15) as client:
        try:
            resp = await client.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
                json={"q": query, "num": max_results, "gl": "in"},  # gl=in for India
            )
            resp.raise_for_status()
            data = resp.json()

            results = []
            for item in data.get("organic", [])[:max_results]:
                results.append(SearchResult(
                    title=item.get("title", ""),
                    url=item.get("link", ""),
                    snippet=item.get("snippet", ""),
                    source=_extract_domain(item.get("link", "")),
                    date=item.get("date"),
                ))
            return results
        except Exception as e:
            logger.error(f"Serper search failed for '{query}': {e}")
            return []


async def scrape_article(url: str) -> ScrapedArticle | None:
    """Scrape article content from a URL.

    Uses a simple approach: fetch HTML, extract text.
    Handles common news sites well enough for prototype.
    """
    try:
        async with httpx.AsyncClient(
            timeout=15,
            follow_redirects=True,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; BueroApp/0.1; +https://github.com/bueroapp)",
            },
        ) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            html = resp.text

        title = _extract_title(html)
        body = _extract_body(html)

        if not body or len(body) < 100:
            return None

        return ScrapedArticle(
            url=url,
            title=title,
            body=body,
            source=_extract_domain(url),
        )
    except Exception as e:
        logger.warning(f"Failed to scrape {url}: {e}")
        return None


def _extract_title(html: str) -> str:
    """Extract title from HTML."""
    # Try og:title first
    match = re.search(r'<meta\s+property="og:title"\s+content="([^"]*)"', html)
    if match:
        return _html_unescape(match.group(1))
    # Fall back to <title>
    match = re.search(r"<title[^>]*>([^<]+)</title>", html, re.IGNORECASE)
    if match:
        return _html_unescape(match.group(1).strip())
    return ""


def _extract_body(html: str) -> str:
    """Extract article body text from HTML. Simple but effective."""
    # Remove script, style, nav, header, footer tags
    html = re.sub(r"<(script|style|nav|header|footer|aside|noscript)[^>]*>.*?</\1>", "", html, flags=re.DOTALL | re.IGNORECASE)
    # Remove HTML comments
    html = re.sub(r"<!--.*?-->", "", html, flags=re.DOTALL)
    # Try to find article content
    article_match = re.search(r"<article[^>]*>(.*?)</article>", html, flags=re.DOTALL | re.IGNORECASE)
    if article_match:
        html = article_match.group(1)
    else:
        # Try common content containers
        for selector in [
            r'<div[^>]*class="[^"]*(?:article-body|story-body|entry-content|post-content|article-content|story_detail|content-area)[^"]*"[^>]*>(.*?)</div>',
            r'<div[^>]*id="[^"]*(?:article|story|content|main)[^"]*"[^>]*>(.*?)</div>',
        ]:
            match = re.search(selector, html, flags=re.DOTALL | re.IGNORECASE)
            if match:
                html = match.group(1)
                break

    # Strip all HTML tags
    text = re.sub(r"<[^>]+>", " ", html)
    # Clean up whitespace
    text = re.sub(r"\s+", " ", text).strip()
    # Decode entities
    text = _html_unescape(text)

    # Truncate to reasonable length
    return text[:15000]


def _extract_domain(url: str) -> str:
    """Extract domain from URL."""
    match = re.search(r"https?://(?:www\.)?([^/]+)", url)
    return match.group(1) if match else url


def _html_unescape(text: str) -> str:
    """Basic HTML entity decoding."""
    replacements = {
        "&amp;": "&", "&lt;": "<", "&gt;": ">",
        "&quot;": '"', "&#39;": "'", "&nbsp;": " ",
        "&#x27;": "'", "&#x2F;": "/",
    }
    for entity, char in replacements.items():
        text = text.replace(entity, char)
    return text
