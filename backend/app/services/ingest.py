"""Article ingestion and processing pipeline.

Flow: article URL → fetch & parse → AI extraction → store entities in DB
"""

import logging
import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.article import Article
from app.models.person import Person
from app.models.relationship import Relationship
from app.models.allegation import Allegation
from app.services.extractor import extract_entities

logger = logging.getLogger(__name__)


async def ingest_article(
    db: AsyncSession,
    url: str,
    title: str,
    body: str,
    source: str,
    published_at: datetime | None = None,
    author: str | None = None,
) -> dict:
    """Ingest a single article: store it, run AI extraction, create entities."""

    # Check for duplicate
    existing = await db.scalar(select(Article.id).where(Article.url == url))
    if existing:
        return {"status": "duplicate", "article_id": str(existing)}

    # Store article
    article = Article(
        url=url,
        title=title,
        body=body,
        source=source,
        published_at=published_at,
        author=author,
    )
    db.add(article)
    await db.flush()

    # Run AI extraction
    try:
        entities = await extract_entities(body, title)
        article.extracted_entities = entities
        article.is_processed = True
        article.processed_at = datetime.utcnow()

        # Process extracted entities
        person_map = await _upsert_persons(db, entities.get("persons", []))
        rel_count = await _create_relationships(db, entities.get("relationships", []), person_map, article.id)
        alleg_count = await _create_allegations(db, entities.get("allegations", []), person_map, article.id)

        # Classify relevance
        article.is_relevant = bool(person_map or rel_count or alleg_count)

        await db.commit()
        return {
            "status": "processed",
            "article_id": str(article.id),
            "persons_found": len(person_map),
            "relationships_found": rel_count,
            "allegations_found": alleg_count,
            "entities": entities,
        }
    except Exception as e:
        logger.error(f"AI extraction failed for {url}: {e}")
        article.is_processed = False
        await db.commit()
        return {
            "status": "extraction_failed",
            "article_id": str(article.id),
            "error": str(e),
        }


async def _upsert_persons(db: AsyncSession, persons: list[dict]) -> dict[str, uuid.UUID]:
    """Create or find persons. Returns name→id mapping."""
    person_map = {}
    for p in persons:
        name = p.get("name", "").strip()
        if not name:
            continue

        # Try to find existing person by name (simple match for prototype)
        existing = await db.scalar(
            select(Person.id).where(Person.name.ilike(name))
        )
        if existing:
            person_map[name] = existing
        else:
            person = Person(
                name=name,
                cadre=p.get("cadre"),
                current_designation=p.get("designation"),
                current_department=p.get("department"),
                state=p.get("state"),
            )
            db.add(person)
            await db.flush()
            person_map[name] = person.id

    return person_map


async def _create_relationships(
    db: AsyncSession,
    relationships: list[dict],
    person_map: dict[str, uuid.UUID],
    article_id: uuid.UUID,
) -> int:
    """Create relationship edges between persons."""
    count = 0
    for r in relationships:
        a_name = r.get("person_a", "").strip()
        b_name = r.get("person_b", "").strip()
        if a_name not in person_map or b_name not in person_map:
            continue
        if person_map[a_name] == person_map[b_name]:
            continue

        rel = Relationship(
            person_a_id=person_map[a_name],
            person_b_id=person_map[b_name],
            rel_type=r.get("type", "mentioned_together"),
            evidence_quote=r.get("evidence"),
            source_article_id=article_id,
        )
        db.add(rel)
        count += 1

    return count


async def _create_allegations(
    db: AsyncSession,
    allegations: list[dict],
    person_map: dict[str, uuid.UUID],
    article_id: uuid.UUID,
) -> int:
    """Create allegation records."""
    count = 0
    for a in allegations:
        p_name = a.get("person", "").strip()
        if p_name not in person_map:
            continue

        allegation = Allegation(
            person_id=person_map[p_name],
            allegation_type=a.get("type", "misconduct"),
            status=a.get("status", "alleged"),
            description=a.get("description"),
            case_number=a.get("case_number"),
            court=a.get("court"),
            source_article_id=article_id,
            reported_date=datetime.utcnow(),
        )
        db.add(allegation)
        count += 1

    return count
