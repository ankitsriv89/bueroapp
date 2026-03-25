"""Source scraper — discovers and scrapes articles from curated news sources.

Reads sources.yaml, crawls RSS/sitemap/web pages, returns discovered articles
ready for AI extraction. Does NOT store anything in DB — reports go through
admin approval flow.
"""

import logging
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path

import httpx
import yaml

from app.services.web_search import scrape_article, ScrapedArticle

logger = logging.getLogger(__name__)

SOURCES_FILE = Path(__file__).parent.parent.parent / "sources.yaml"


@dataclass
class Source:
    name: str
    url: str
    type: str  # rss | sitemap | web
    enabled: bool = True
    category: str = "news"
    language: str = "en"
    priority: int = 3
    tags: list[str] = field(default_factory=list)
    notes: str = ""


@dataclass
class SourceArticle:
    """An article discovered from a source, before full scraping."""
    url: str
    title: str
    source_name: str
    source_category: str
    published_at: str | None = None
    snippet: str = ""


# ─── Source YAML management ────────────────────────────────────────────────

def load_sources(file_path: Path | None = None) -> list[Source]:
    """Load sources from YAML config file."""
    path = file_path or SOURCES_FILE
    if not path.exists():
        logger.warning(f"Sources file not found: {path}")
        return []

    with open(path) as f:
        data = yaml.safe_load(f)

    sources = []
    for item in data.get("sources", []):
        sources.append(Source(
            name=item.get("name", "Unknown"),
            url=item.get("url", ""),
            type=item.get("type", "rss"),
            enabled=item.get("enabled", True),
            category=item.get("category", "news"),
            language=item.get("language", "en"),
            priority=item.get("priority", 3),
            tags=item.get("tags", []),
            notes=item.get("notes", ""),
        ))

    return sources


def save_sources(sources: list[Source], file_path: Path | None = None) -> None:
    """Save sources back to YAML config file."""
    path = file_path or SOURCES_FILE
    data = {
        "sources": [
            {
                "name": s.name,
                "url": s.url,
                "type": s.type,
                "enabled": s.enabled,
                "category": s.category,
                "language": s.language,
                "priority": s.priority,
                "tags": s.tags,
                **({"notes": s.notes} if s.notes else {}),
            }
            for s in sources
        ]
    }
    with open(path, "w") as f:
        yaml.dump(data, f, default_flow_style=False, sort_keys=False, allow_unicode=True)


# ─── Article discovery ─────────────────────────────────────────────────────

async def discover_articles(
    source: Source,
    max_articles: int = 20,
) -> list[SourceArticle]:
    """Discover article URLs from a single source. Does not scrape full content."""
    if not source.enabled:
        return []

    if source.type == "rss":
        return await _discover_rss(source, max_articles)
    elif source.type == "sitemap":
        return await _discover_sitemap(source, max_articles)
    elif source.type == "web":
        return await _discover_web(source, max_articles)
    else:
        logger.warning(f"Unknown source type '{source.type}' for {source.name}")
        return []


async def scrape_discovered_articles(
    articles: list[SourceArticle],
    max_scrape: int = 10,
) -> list[ScrapedArticle]:
    """Scrape full content for discovered articles."""
    scraped = []
    for art in articles[:max_scrape]:
        result = await scrape_article(art.url)
        if result:
            result.source = art.source_name
            scraped.append(result)
    return scraped


# ─── RSS discovery ─────────────────────────────────────────────────────────

async def _discover_rss(source: Source, max_articles: int) -> list[SourceArticle]:
    """Parse an RSS/Atom feed and extract article links."""
    try:
        async with httpx.AsyncClient(timeout=20, follow_redirects=True) as client:
            resp = await client.get(source.url, headers={
                "User-Agent": "Mozilla/5.0 (compatible; BueroApp/0.1)",
                "Accept": "application/rss+xml, application/xml, text/xml",
            })
            resp.raise_for_status()

        root = ET.fromstring(resp.text)
        articles: list[SourceArticle] = []

        # RSS 2.0
        for item in root.iter("item"):
            title = _xml_text(item, "title")
            link = _xml_text(item, "link")
            pub_date = _xml_text(item, "pubDate") or _xml_text(item, "published") or _xml_text(item, "dc:date")
            description = _xml_text(item, "description")

            if link:
                articles.append(SourceArticle(
                    url=link.strip(),
                    title=title or "",
                    source_name=source.name,
                    source_category=source.category,
                    published_at=pub_date,
                    snippet=_strip_html(description or "")[:300],
                ))
            if len(articles) >= max_articles:
                break

        # Atom fallback
        if not articles:
            ns = {"atom": "http://www.w3.org/2005/Atom"}
            for entry in root.findall(".//atom:entry", ns):
                title_el = entry.find("atom:title", ns)
                link_el = entry.find("atom:link[@rel='alternate']", ns)
                if link_el is None:
                    link_el = entry.find("atom:link", ns)
                updated_el = entry.find("atom:updated", ns)
                summary_el = entry.find("atom:summary", ns)

                link = link_el.get("href", "") if link_el is not None else ""
                if link:
                    articles.append(SourceArticle(
                        url=link.strip(),
                        title=title_el.text if title_el is not None and title_el.text else "",
                        source_name=source.name,
                        source_category=source.category,
                        published_at=updated_el.text if updated_el is not None else None,
                        snippet=_strip_html(summary_el.text or "" if summary_el is not None else "")[:300],
                    ))
                if len(articles) >= max_articles:
                    break

        logger.info(f"RSS [{source.name}]: found {len(articles)} articles")
        return articles

    except Exception as e:
        logger.error(f"RSS fetch failed for {source.name} ({source.url}): {e}")
        return []


# ─── Sitemap discovery ─────────────────────────────────────────────────────

async def _discover_sitemap(source: Source, max_articles: int) -> list[SourceArticle]:
    """Parse an XML sitemap for article URLs."""
    try:
        async with httpx.AsyncClient(timeout=20, follow_redirects=True) as client:
            resp = await client.get(source.url, headers={
                "User-Agent": "Mozilla/5.0 (compatible; BueroApp/0.1)",
            })
            resp.raise_for_status()

        root = ET.fromstring(resp.text)
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        articles: list[SourceArticle] = []

        for url_el in root.findall(".//sm:url", ns):
            loc_el = url_el.find("sm:loc", ns)
            lastmod_el = url_el.find("sm:lastmod", ns)
            if loc_el is not None and loc_el.text:
                loc = loc_el.text.strip()
                if _looks_like_article_url(loc):
                    articles.append(SourceArticle(
                        url=loc,
                        title="",
                        source_name=source.name,
                        source_category=source.category,
                        published_at=lastmod_el.text if lastmod_el is not None else None,
                    ))
            if len(articles) >= max_articles:
                break

        logger.info(f"Sitemap [{source.name}]: found {len(articles)} articles")
        return articles

    except Exception as e:
        logger.error(f"Sitemap fetch failed for {source.name}: {e}")
        return []


# ─── Web page link discovery ──────────────────────────────────────────────

async def _discover_web(source: Source, max_articles: int) -> list[SourceArticle]:
    """Scrape a web page for article links."""
    try:
        async with httpx.AsyncClient(timeout=20, follow_redirects=True) as client:
            resp = await client.get(source.url, headers={
                "User-Agent": "Mozilla/5.0 (compatible; BueroApp/0.1)",
            })
            resp.raise_for_status()

        html = resp.text
        articles: list[SourceArticle] = []
        seen: set[str] = set()

        for match in re.finditer(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', html, re.DOTALL | re.IGNORECASE):
            url = match.group(1).strip()
            text = _strip_html(match.group(2)).strip()

            # Make absolute
            if url.startswith("/"):
                base = re.match(r'(https?://[^/]+)', source.url)
                if base:
                    url = base.group(1) + url

            if not url.startswith("http") or url in seen:
                continue
            if not _looks_like_article_url(url) or len(text) < 15:
                continue

            seen.add(url)
            articles.append(SourceArticle(
                url=url,
                title=text[:200],
                source_name=source.name,
                source_category=source.category,
            ))
            if len(articles) >= max_articles:
                break

        logger.info(f"Web [{source.name}]: found {len(articles)} links")
        return articles

    except Exception as e:
        logger.error(f"Web scrape failed for {source.name}: {e}")
        return []


# ─── Helpers ───────────────────────────────────────────────────────────────

def _xml_text(element: ET.Element, tag: str) -> str | None:
    child = element.find(tag)
    if child is not None and child.text:
        return child.text.strip()
    return None


def _strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", " ", text).strip()


def _looks_like_article_url(url: str) -> bool:
    """Heuristic: does this URL look like a news article?"""
    skip = [
        r"/tag/", r"/category/", r"/author/", r"/page/\d+",
        r"/search", r"/login", r"/register", r"/about",
        r"/contact", r"/privacy", r"/terms",
        r"\.(css|js|png|jpg|gif|svg|pdf)$",
        r"/feed", r"/rss", r"#",
    ]
    for pattern in skip:
        if re.search(pattern, url, re.IGNORECASE):
            return False

    if re.search(r"/\d{4}/\d{2}/", url):
        return True
    if re.search(r"/[a-z0-9-]{20,}", url):
        return True
    if re.search(r"/news/|/article/|/story/|/press", url, re.IGNORECASE):
        return True

    parts = url.split("/")
    return len(parts) > 4
