"""Research API — generate ephemeral AI reports (no DB writes).

Visitors can:
  - Search by name (AI web search)
  - Submit article URLs for AI extraction

Reports are returned directly — not stored. Admin can save them via /reports API.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.researcher import research_by_name, research_by_urls

router = APIRouter(prefix="/research", tags=["research"])


class ResearchRequest(BaseModel):
    name: str


class UrlResearchRequest(BaseModel):
    urls: list[str]
    label: str = ""  # Optional label like person name


@router.post("")
async def research(req: ResearchRequest):
    """Research a person by name — returns ephemeral report.

    Searches the web, scrapes articles, extracts entities, synthesizes profile.
    Nothing is written to DB. Report is returned for viewing only.
    """
    name = req.name.strip()
    if not name or len(name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters")
    if len(name) > 200:
        raise HTTPException(status_code=400, detail="Name too long")

    result = await research_by_name(name)
    return result


@router.post("/urls")
async def research_from_urls(req: UrlResearchRequest):
    """Generate a report from user-supplied article URLs.

    Visitor pastes URLs → AI scrapes and extracts → returns ephemeral report.
    Nothing is written to DB.
    """
    urls = [u.strip() for u in req.urls if u.strip()]
    if not urls:
        raise HTTPException(status_code=400, detail="At least one URL is required")
    if len(urls) > 20:
        raise HTTPException(status_code=400, detail="Maximum 20 URLs allowed")

    label = req.label.strip() or "URL analysis"
    result = await research_by_urls(urls, label)
    return result
