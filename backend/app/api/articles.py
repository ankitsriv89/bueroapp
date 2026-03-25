from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.article import Article

router = APIRouter(prefix="/articles", tags=["articles"])


@router.get("")
async def list_articles(
    q: str | None = None,
    source: str | None = None,
    is_processed: bool | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    query = select(Article)
    if q:
        query = query.where(
            Article.search_vector.op("@@")(func.plainto_tsquery("english", q))
        )
    if source:
        query = query.where(Article.source == source)
    if is_processed is not None:
        query = query.where(Article.is_processed == is_processed)

    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    results = await db.execute(
        query.offset((page - 1) * limit).limit(limit).order_by(Article.published_at.desc())
    )
    articles = results.scalars().all()

    return {
        "total": total,
        "page": page,
        "articles": [
            {
                "id": str(a.id),
                "title": a.title,
                "source": a.source,
                "url": a.url,
                "published_at": a.published_at.isoformat() if a.published_at else None,
                "is_processed": a.is_processed,
                "is_relevant": a.is_relevant,
                "tags": a.tags,
            }
            for a in articles
        ],
    }


@router.get("/stats")
async def article_stats(db: AsyncSession = Depends(get_db)):
    total = await db.scalar(select(func.count(Article.id)))
    processed = await db.scalar(select(func.count(Article.id)).where(Article.is_processed.is_(True)))
    relevant = await db.scalar(select(func.count(Article.id)).where(Article.is_relevant.is_(True)))

    # Source breakdown
    source_query = select(Article.source, func.count(Article.id)).group_by(Article.source)
    source_result = await db.execute(source_query)
    sources = {row[0]: row[1] for row in source_result.fetchall()}

    return {
        "total": total,
        "processed": processed,
        "relevant": relevant,
        "by_source": sources,
    }


@router.get("/{article_id}")
async def get_article(article_id: UUID, db: AsyncSession = Depends(get_db)):
    article = await db.get(Article, article_id)
    if not article:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Article not found")

    return {
        "id": str(article.id),
        "title": article.title,
        "body": article.body,
        "summary": article.summary,
        "source": article.source,
        "author": article.author,
        "url": article.url,
        "published_at": article.published_at.isoformat() if article.published_at else None,
        "is_relevant": article.is_relevant,
        "is_processed": article.is_processed,
        "extracted_entities": article.extracted_entities,
        "tags": article.tags,
    }
