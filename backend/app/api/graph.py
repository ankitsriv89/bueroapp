from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.person import Person
from app.models.relationship import Relationship

router = APIRouter(prefix="/graph", tags=["graph"])


@router.get("/overview")
async def graph_overview(
    limit: int = Query(50, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Get the top connected persons and their relationships for the main graph view."""
    # Find most connected persons
    connected_query = text("""
        SELECT person_id, connection_count FROM (
            SELECT person_a_id as person_id, COUNT(*) as connection_count
            FROM relationships GROUP BY person_a_id
            UNION ALL
            SELECT person_b_id as person_id, COUNT(*) as connection_count
            FROM relationships GROUP BY person_b_id
        ) sub
        GROUP BY person_id
        ORDER BY SUM(connection_count) DESC
        LIMIT :limit
    """)
    result = await db.execute(connected_query, {"limit": limit})
    top_person_ids = [row[0] for row in result.fetchall()]

    if not top_person_ids:
        return {"nodes": [], "edges": []}

    # Get persons
    persons_result = await db.execute(
        select(Person).where(Person.id.in_(top_person_ids))
    )
    nodes = []
    for p in persons_result.scalars().all():
        nodes.append({
            "id": str(p.id),
            "name": p.name,
            "cadre": p.cadre,
            "designation": p.current_designation,
            "state": p.state,
        })

    # Get relationships between these persons
    rels_result = await db.execute(
        select(Relationship).where(
            Relationship.person_a_id.in_(top_person_ids),
            Relationship.person_b_id.in_(top_person_ids),
        )
    )
    edges = []
    for r in rels_result.scalars().all():
        edges.append({
            "source": str(r.person_a_id),
            "target": str(r.person_b_id),
            "type": r.rel_type,
            "strength": r.strength,
            "description": r.description,
        })

    return {"nodes": nodes, "edges": edges}


@router.get("/stats")
async def graph_stats(db: AsyncSession = Depends(get_db)):
    person_count = await db.scalar(select(func.count(Person.id)))
    rel_count = await db.scalar(select(func.count(Relationship.id)))

    # Relationship type breakdown
    type_query = select(
        Relationship.rel_type, func.count(Relationship.id)
    ).group_by(Relationship.rel_type)
    type_result = await db.execute(type_query)
    by_type = {row[0]: row[1] for row in type_result.fetchall()}

    # Cadre breakdown
    cadre_query = select(
        Person.cadre, func.count(Person.id)
    ).group_by(Person.cadre)
    cadre_result = await db.execute(cadre_query)
    by_cadre = {row[0] or "Unknown": row[1] for row in cadre_result.fetchall()}

    return {
        "persons": person_count,
        "relationships": rel_count,
        "by_relationship_type": by_type,
        "by_cadre": by_cadre,
    }
