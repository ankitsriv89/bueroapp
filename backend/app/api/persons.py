from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.person import Person
from app.models.relationship import Relationship
from app.models.allegation import Allegation

router = APIRouter(prefix="/persons", tags=["persons"])


@router.get("")
async def list_persons(
    q: str | None = None,
    cadre: str | None = None,
    state: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    query = select(Person)
    if q:
        query = query.where(
            Person.search_vector.op("@@")(func.plainto_tsquery("english", q))
        )
    if cadre:
        query = query.where(Person.cadre == cadre)
    if state:
        query = query.where(Person.state == state)

    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    results = await db.execute(
        query.offset((page - 1) * limit).limit(limit).order_by(Person.name)
    )
    persons = results.scalars().all()

    return {
        "total": total,
        "page": page,
        "persons": [_person_summary(p) for p in persons],
    }


@router.get("/{person_id}")
async def get_person(person_id: UUID, db: AsyncSession = Depends(get_db)):
    person = await db.get(Person, person_id)
    if not person:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Person not found")
    return _person_detail(person)


@router.get("/{person_id}/network")
async def get_person_network(
    person_id: UUID,
    depth: int = Query(1, ge=1, le=3),
    db: AsyncSession = Depends(get_db),
):
    """Get relationship graph around a person using recursive CTE."""
    cte_query = text("""
        WITH RECURSIVE network AS (
            -- Base case: direct connections
            SELECT
                r.person_a_id, r.person_b_id, r.rel_type, r.strength, r.description,
                1 as depth
            FROM relationships r
            WHERE r.person_a_id = :pid OR r.person_b_id = :pid

            UNION

            -- Recursive: connections of connections
            SELECT
                r2.person_a_id, r2.person_b_id, r2.rel_type, r2.strength, r2.description,
                n.depth + 1 as depth
            FROM relationships r2
            JOIN network n ON (r2.person_a_id = n.person_b_id OR r2.person_b_id = n.person_a_id
                              OR r2.person_a_id = n.person_a_id OR r2.person_b_id = n.person_b_id)
            WHERE n.depth < :depth
        )
        SELECT DISTINCT person_a_id, person_b_id, rel_type, strength, description, depth
        FROM network
        ORDER BY depth, strength DESC
    """)

    result = await db.execute(cte_query, {"pid": str(person_id), "depth": depth})
    rows = result.fetchall()

    # Collect all person IDs from the network
    person_ids = set()
    edges = []
    for row in rows:
        person_ids.add(row.person_a_id)
        person_ids.add(row.person_b_id)
        edges.append({
            "source": str(row.person_a_id),
            "target": str(row.person_b_id),
            "type": row.rel_type,
            "strength": row.strength,
            "description": row.description,
            "depth": row.depth,
        })

    # Fetch person details for all nodes
    if person_ids:
        persons_result = await db.execute(
            select(Person).where(Person.id.in_(person_ids))
        )
        persons = {str(p.id): _person_summary(p) for p in persons_result.scalars().all()}
    else:
        persons = {}

    # Add the root person
    root = await db.get(Person, person_id)
    if root:
        persons[str(root.id)] = _person_summary(root)

    return {
        "root": str(person_id),
        "nodes": list(persons.values()),
        "edges": edges,
    }


@router.get("/{person_id}/allegations")
async def get_person_allegations(person_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Allegation).where(Allegation.person_id == person_id).order_by(Allegation.reported_date.desc())
    )
    allegations = result.scalars().all()
    return [
        {
            "id": str(a.id),
            "type": a.allegation_type,
            "status": a.status,
            "description": a.description,
            "case_number": a.case_number,
            "court": a.court,
            "sections": a.sections,
            "reported_date": a.reported_date.isoformat() if a.reported_date else None,
        }
        for a in allegations
    ]


def _person_summary(p: Person) -> dict:
    return {
        "id": str(p.id),
        "name": p.name,
        "cadre": p.cadre,
        "current_designation": p.current_designation,
        "current_department": p.current_department,
        "state": p.state,
    }


def _person_detail(p: Person) -> dict:
    return {
        **_person_summary(p),
        "name_variants": p.name_variants,
        "service": p.service,
        "batch_year": p.batch_year,
        "bio": p.bio,
        "photo_url": p.photo_url,
        "postings": [
            {
                "id": str(pt.id),
                "designation": pt.designation,
                "department": pt.department,
                "location": pt.location,
                "state": pt.state,
                "start_date": pt.start_date.isoformat() if pt.start_date else None,
                "end_date": pt.end_date.isoformat() if pt.end_date else None,
            }
            for pt in (p.postings or [])
        ],
        "allegations": [
            {
                "id": str(a.id),
                "type": a.allegation_type,
                "status": a.status,
                "description": a.description,
            }
            for a in (p.allegations or [])
        ],
    }
