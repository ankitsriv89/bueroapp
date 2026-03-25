from datetime import datetime

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.services.ingest import ingest_article

router = APIRouter(prefix="/ingest", tags=["ingest"])


class ArticleInput(BaseModel):
    url: str
    title: str
    body: str
    source: str
    published_at: datetime | None = None
    author: str | None = None


class BulkArticleInput(BaseModel):
    articles: list[ArticleInput]


@router.post("/article")
async def ingest_single_article(
    article: ArticleInput,
    db: AsyncSession = Depends(get_db),
    x_admin_token: str = Header(...),
):
    """Ingest a single article. Requires admin token."""
    settings = get_settings()
    if x_admin_token != settings.admin_token:
        raise HTTPException(status_code=403, detail="Invalid admin token")

    result = await ingest_article(
        db=db,
        url=article.url,
        title=article.title,
        body=article.body,
        source=article.source,
        published_at=article.published_at,
        author=article.author,
    )
    return result


@router.post("/bulk")
async def ingest_bulk_articles(
    bulk: BulkArticleInput,
    db: AsyncSession = Depends(get_db),
    x_admin_token: str = Header(...),
):
    """Ingest multiple articles."""
    settings = get_settings()
    if x_admin_token != settings.admin_token:
        raise HTTPException(status_code=403, detail="Invalid admin token")

    results = []
    for article in bulk.articles:
        result = await ingest_article(
            db=db,
            url=article.url,
            title=article.title,
            body=article.body,
            source=article.source,
            published_at=article.published_at,
            author=article.author,
        )
        results.append(result)

    return {
        "total": len(results),
        "processed": sum(1 for r in results if r["status"] == "processed"),
        "duplicates": sum(1 for r in results if r["status"] == "duplicate"),
        "failed": sum(1 for r in results if r["status"] == "extraction_failed"),
        "results": results,
    }
