"""Sources API — admin-only CRUD for curated news sources + trigger scrape.

All endpoints require admin token (x-admin-token header).
"""

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models.report import Report
from app.services.source_scraper import (
    load_sources, save_sources, Source,
    discover_articles, scrape_discovered_articles,
)
from app.services.researcher import research_by_source

router = APIRouter(prefix="/sources", tags=["sources"])


def _require_admin(token: str):
    settings = get_settings()
    if token != settings.admin_token:
        raise HTTPException(status_code=403, detail="Invalid admin token")


# ─── Source CRUD ───────────────────────────────────────────────────────────

class SourceInput(BaseModel):
    name: str
    url: str
    type: str = "rss"
    enabled: bool = True
    category: str = "news"
    language: str = "en"
    priority: int = 3
    tags: list[str] = []
    notes: str = ""


@router.get("")
async def list_sources(x_admin_token: str = Header(...)):
    """List all configured sources."""
    _require_admin(x_admin_token)
    sources = load_sources()
    return {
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
                "notes": s.notes,
            }
            for s in sources
        ],
        "total": len(sources),
        "enabled": sum(1 for s in sources if s.enabled),
    }


@router.post("")
async def add_source(source: SourceInput, x_admin_token: str = Header(...)):
    """Add a new source."""
    _require_admin(x_admin_token)
    sources = load_sources()

    # Check for duplicate URL
    if any(s.url == source.url for s in sources):
        raise HTTPException(status_code=409, detail="Source with this URL already exists")

    sources.append(Source(
        name=source.name,
        url=source.url,
        type=source.type,
        enabled=source.enabled,
        category=source.category,
        language=source.language,
        priority=source.priority,
        tags=source.tags,
        notes=source.notes,
    ))
    save_sources(sources)
    return {"status": "added", "name": source.name}


@router.put("/{source_name}")
async def update_source(source_name: str, source: SourceInput, x_admin_token: str = Header(...)):
    """Update an existing source by name."""
    _require_admin(x_admin_token)
    sources = load_sources()

    found = False
    for i, s in enumerate(sources):
        if s.name == source_name:
            sources[i] = Source(
                name=source.name,
                url=source.url,
                type=source.type,
                enabled=source.enabled,
                category=source.category,
                language=source.language,
                priority=source.priority,
                tags=source.tags,
                notes=source.notes,
            )
            found = True
            break

    if not found:
        raise HTTPException(status_code=404, detail="Source not found")

    save_sources(sources)
    return {"status": "updated", "name": source.name}


@router.delete("/{source_name}")
async def delete_source(source_name: str, x_admin_token: str = Header(...)):
    """Delete a source by name."""
    _require_admin(x_admin_token)
    sources = load_sources()
    original_count = len(sources)
    sources = [s for s in sources if s.name != source_name]

    if len(sources) == original_count:
        raise HTTPException(status_code=404, detail="Source not found")

    save_sources(sources)
    return {"status": "deleted", "name": source_name}


@router.post("/{source_name}/toggle")
async def toggle_source(source_name: str, x_admin_token: str = Header(...)):
    """Toggle a source enabled/disabled."""
    _require_admin(x_admin_token)
    sources = load_sources()

    for s in sources:
        if s.name == source_name:
            s.enabled = not s.enabled
            save_sources(sources)
            return {"status": "toggled", "name": source_name, "enabled": s.enabled}

    raise HTTPException(status_code=404, detail="Source not found")


# ─── Scrape trigger ────────────────────────────────────────────────────────

@router.post("/{source_name}/scrape")
async def scrape_source(
    source_name: str,
    db: AsyncSession = Depends(get_db),
    x_admin_token: str = Header(...),
):
    """Trigger scrape for a single source. Creates a pending report.

    Discovers articles → scrapes content → AI extracts → generates report.
    Report is saved as 'pending' in DB for admin review.
    """
    _require_admin(x_admin_token)
    sources = load_sources()
    source = next((s for s in sources if s.name == source_name), None)
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")
    if not source.enabled:
        raise HTTPException(status_code=400, detail="Source is disabled. Enable it first.")

    # Discover articles from source
    discovered = await discover_articles(source, max_articles=15)
    if not discovered:
        return {"status": "no_articles", "detail": f"No articles found from {source_name}"}

    # Scrape full content
    scraped = await scrape_discovered_articles(discovered, max_scrape=10)
    if not scraped:
        return {"status": "scrape_failed", "detail": "Could not scrape any articles"}

    # Generate report via AI
    report_data = await research_by_source(source_name, scraped)

    if report_data.get("status") != "completed":
        return {"status": report_data["status"], "detail": report_data["steps"][-1]["detail"] if report_data["steps"] else "Failed"}

    # Save as pending report for admin review
    report = Report(
        origin="source_scrape",
        status="pending",
        query=source_name,
        report_data=report_data.get("profile", {}),
        source_urls=[{"url": a.url, "title": a.title} for a in scraped],
    )
    db.add(report)
    await db.commit()

    return {
        "status": "report_created",
        "report_id": str(report.id),
        "articles_found": report_data["articles_found"],
        "articles_scraped": report_data["articles_scraped"],
        "articles_processed": report_data["articles_processed"],
    }


@router.post("/scrape-all")
async def scrape_all_sources(
    db: AsyncSession = Depends(get_db),
    x_admin_token: str = Header(...),
):
    """Trigger scrape for all enabled sources. Creates pending reports."""
    _require_admin(x_admin_token)
    sources = load_sources()
    enabled = [s for s in sources if s.enabled]
    enabled.sort(key=lambda s: s.priority)

    results = []
    for source in enabled:
        try:
            discovered = await discover_articles(source, max_articles=10)
            if not discovered:
                results.append({"source": source.name, "status": "no_articles"})
                continue

            scraped = await scrape_discovered_articles(discovered, max_scrape=5)
            if not scraped:
                results.append({"source": source.name, "status": "scrape_failed"})
                continue

            report_data = await research_by_source(source.name, scraped)
            if report_data.get("status") != "completed":
                results.append({"source": source.name, "status": report_data["status"]})
                continue

            report = Report(
                origin="source_scrape",
                status="pending",
                query=source.name,
                report_data=report_data.get("profile", {}),
                source_urls=[{"url": a.url, "title": a.title} for a in scraped],
            )
            db.add(report)
            await db.flush()

            results.append({
                "source": source.name,
                "status": "report_created",
                "report_id": str(report.id),
            })
        except Exception as e:
            results.append({"source": source.name, "status": "error", "detail": str(e)})

    await db.commit()
    return {
        "total_sources": len(enabled),
        "reports_created": sum(1 for r in results if r["status"] == "report_created"),
        "results": results,
    }
