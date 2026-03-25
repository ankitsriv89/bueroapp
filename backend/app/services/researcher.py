"""Person research orchestrator.

Generates reports from various inputs. Reports are NOT auto-saved to DB.
Visitors get ephemeral reports. Admin can approve reports into the database.

Three report generation paths:
  1. research_by_name()  — AI web search by person name
  2. research_by_urls()  — user-supplied article URLs
  3. research_by_source() — admin-triggered source scrape

One approval path:
  approve_report()  — admin writes report data to DB (creates persons, relationships, etc.)
"""

import json
import logging
import uuid
from datetime import datetime

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.article import Article
from app.models.person import Person
from app.models.relationship import Relationship
from app.models.allegation import Allegation
from app.models.posting import Posting
from app.models.report import Report
from app.services.extractor import extract_entities
from app.services.web_search import search_person, scrape_article, ScrapedArticle

logger = logging.getLogger(__name__)

# ─── Synthesis prompt ──────────────────────────────────────────────────────

SYNTHESIS_PROMPT = """You have extracted information about Indian government officials from multiple news articles.
Now synthesize ALL the data into a single unified profile for the PRIMARY person being researched: "{person_name}".

Here is the combined extracted data from {num_articles} articles:
---
{combined_data}
---

Create a comprehensive, unified JSON profile. Merge duplicate persons, resolve conflicts (prefer more recent/detailed info).

Return ONLY valid JSON:
{{
  "primary_person": {{
    "name": "Full official name",
    "name_variants": ["alternate spellings or names used"],
    "cadre": "IAS/IPS/IRS/Judge/Politician/Other",
    "service": "e.g. Indian Administrative Service",
    "batch_year": 2005 or null,
    "current_designation": "current role/title",
    "current_department": "current department/ministry",
    "state": "current state",
    "bio": "2-3 sentence summary of career and notable events"
  }},
  "postings": [
    {{
      "designation": "role",
      "department": "dept",
      "location": "city",
      "state": "state",
      "start_year": 2020 or null,
      "end_year": 2023 or null
    }}
  ],
  "related_persons": [
    {{
      "name": "Full name",
      "cadre": "IAS/IPS/etc",
      "designation": "their role",
      "state": "state",
      "relationship_to_primary": "co_accused/family/superior_subordinate/posted_together/business_partner/transferred_by/mentioned_together",
      "relationship_description": "brief description of connection",
      "evidence": "quote or reference from articles"
    }}
  ],
  "allegations": [
    {{
      "type": "corruption/bribery/disproportionate_assets/abuse_of_power/nepotism/fraud/misconduct",
      "status": "alleged/fir_filed/chargesheeted/convicted/acquitted",
      "description": "what is alleged",
      "case_number": "if known",
      "court": "if known",
      "year": 2024 or null
    }}
  ]
}}"""


# ─── Report generation (no DB writes) ─────────────────────────────────────

async def research_by_name(person_name: str) -> dict:
    """Generate a report by searching the web for a person.

    Returns an ephemeral report dict. Nothing is written to DB.
    """
    settings = get_settings()
    result = _new_result(person_name, "name_search")

    # Step 1: Web search
    result["steps"].append({"step": "searching", "detail": f"Searching web for '{person_name}'..."})
    search_results = await search_person(person_name, max_results=8)
    result["articles_found"] = len(search_results)

    if not search_results:
        result["status"] = "no_results"
        result["steps"].append({"step": "done", "detail": "No search results found. Try a more specific name."})
        return result

    result["steps"].append({"step": "search_done", "detail": f"Found {len(search_results)} results"})

    # Step 2: Scrape
    scraped = await _scrape_urls([sr.url for sr in search_results], result)
    if not scraped:
        return result

    # Step 3 & 4: Extract + Synthesize
    await _extract_and_synthesize(scraped, person_name, result, settings)
    return result


async def research_by_urls(urls: list[str], query_label: str = "URL submission") -> dict:
    """Generate a report from user-supplied article URLs.

    Returns an ephemeral report dict. Nothing is written to DB.
    """
    settings = get_settings()
    result = _new_result(query_label, "url_submit")
    result["articles_found"] = len(urls)

    # Step 1: Scrape provided URLs
    scraped = await _scrape_urls(urls, result)
    if not scraped:
        return result

    # Step 2 & 3: Extract + Synthesize
    await _extract_and_synthesize(scraped, query_label, result, settings)
    return result


async def research_by_source(
    source_name: str,
    scraped_articles: list[ScrapedArticle],
) -> dict:
    """Generate a report from source-scraped articles.

    Called by admin when triggering a source scrape. Returns report dict.
    """
    settings = get_settings()
    result = _new_result(source_name, "source_scrape")
    result["articles_found"] = len(scraped_articles)
    result["articles_scraped"] = len(scraped_articles)
    result["steps"].append({"step": "scrape_done", "detail": f"Scraped {len(scraped_articles)} articles from {source_name}"})

    # Extract + Synthesize (use source name as person query — synthesis will find the primary person)
    await _extract_and_synthesize(scraped_articles, source_name, result, settings)
    return result


# ─── Report approval (admin only — writes to DB) ──────────────────────────

async def approve_report(db: AsyncSession, report: Report) -> dict:
    """Write an approved report's data to the database.

    Creates/updates persons, postings, relationships, allegations, articles.
    Returns stats of what was created.
    """
    profile = report.report_data
    person_name = report.query
    source_urls = report.source_urls or []

    primary_data = profile.get("primary_person", {})
    person_map: dict[str, uuid.UUID] = {}
    stats = {
        "persons_found": 0,
        "relationships_found": 0,
        "allegations_found": 0,
    }

    # Upsert primary person
    primary_name = primary_data.get("name", person_name)
    existing = await db.scalar(select(Person.id).where(Person.name.ilike(primary_name)))

    if existing:
        person_id = existing
        person = await db.get(Person, person_id)
        if person:
            if primary_data.get("cadre") and not person.cadre:
                person.cadre = primary_data["cadre"]
            if primary_data.get("current_designation"):
                person.current_designation = primary_data["current_designation"]
            if primary_data.get("current_department"):
                person.current_department = primary_data["current_department"]
            if primary_data.get("state"):
                person.state = primary_data["state"]
            if primary_data.get("bio"):
                person.bio = primary_data["bio"]
            if primary_data.get("service"):
                person.service = primary_data["service"]
            if primary_data.get("batch_year"):
                person.batch_year = primary_data["batch_year"]
            if primary_data.get("name_variants"):
                person.name_variants = primary_data["name_variants"]
    else:
        person = Person(
            name=primary_name,
            name_variants=primary_data.get("name_variants"),
            cadre=primary_data.get("cadre"),
            service=primary_data.get("service"),
            batch_year=primary_data.get("batch_year"),
            current_designation=primary_data.get("current_designation"),
            current_department=primary_data.get("current_department"),
            state=primary_data.get("state"),
            bio=primary_data.get("bio"),
        )
        db.add(person)
        await db.flush()
        person_id = person.id

    person_map[primary_name.lower()] = person_id
    stats["person_id"] = str(person_id)
    stats["persons_found"] = 1

    # Store source articles
    for art_data in profile.get("source_articles", []):
        art_url = art_data.get("url", "")
        if not art_url:
            continue
        existing_article = await db.scalar(select(Article.id).where(Article.url == art_url))
        if not existing_article:
            article = Article(
                url=art_url,
                title=art_data.get("title", ""),
                body=art_data.get("body", "")[:20000],
                source=art_data.get("source", ""),
                is_processed=True,
                processed_at=datetime.utcnow(),
                is_relevant=True,
            )
            db.add(article)

    # Create postings
    for posting_data in profile.get("postings", []):
        posting = Posting(
            person_id=person_id,
            designation=posting_data.get("designation"),
            department=posting_data.get("department"),
            location=posting_data.get("location"),
            state=posting_data.get("state"),
            start_date=_parse_year(posting_data.get("start_year")),
            end_date=_parse_year(posting_data.get("end_year")),
        )
        db.add(posting)

    # Create related persons and relationships
    for rel_data in profile.get("related_persons", []):
        rel_name = rel_data.get("name", "").strip()
        if not rel_name:
            continue

        rel_name_lower = rel_name.lower()
        if rel_name_lower not in person_map:
            existing_rel = await db.scalar(select(Person.id).where(Person.name.ilike(rel_name)))
            if existing_rel:
                person_map[rel_name_lower] = existing_rel
            else:
                rel_person = Person(
                    name=rel_name,
                    cadre=rel_data.get("cadre"),
                    current_designation=rel_data.get("designation"),
                    state=rel_data.get("state"),
                )
                db.add(rel_person)
                await db.flush()
                person_map[rel_name_lower] = rel_person.id
                stats["persons_found"] += 1

        rel_person_id = person_map[rel_name_lower]
        if rel_person_id != person_id:
            rel = Relationship(
                person_a_id=person_id,
                person_b_id=rel_person_id,
                rel_type=rel_data.get("relationship_to_primary", "mentioned_together"),
                description=rel_data.get("relationship_description"),
                evidence_quote=rel_data.get("evidence"),
            )
            db.add(rel)
            stats["relationships_found"] += 1

    # Create allegations
    for alleg_data in profile.get("allegations", []):
        allegation = Allegation(
            person_id=person_id,
            allegation_type=alleg_data.get("type", "misconduct"),
            status=alleg_data.get("status", "alleged"),
            description=alleg_data.get("description"),
            case_number=alleg_data.get("case_number"),
            court=alleg_data.get("court"),
            reported_date=_parse_year(alleg_data.get("year")),
        )
        db.add(allegation)
        stats["allegations_found"] += 1

    await db.commit()

    # Update report status
    report.status = "approved"
    report.person_id = person_id
    report.reviewed_at = datetime.utcnow()
    await db.commit()

    return stats


# ─── Shared pipeline helpers ──────────────────────────────────────────────

def _new_result(query: str, origin: str) -> dict:
    """Create a fresh result dict for a report."""
    return {
        "status": "started",
        "origin": origin,
        "person_name": query,
        "steps": [],
        "person_id": None,
        "articles_found": 0,
        "articles_scraped": 0,
        "articles_processed": 0,
        "persons_found": 0,
        "relationships_found": 0,
        "allegations_found": 0,
    }


async def _scrape_urls(urls: list[str], result: dict) -> list[ScrapedArticle]:
    """Scrape a list of URLs, updating result dict with progress."""
    result["steps"].append({"step": "scraping", "detail": "Scraping article content..."})
    scraped: list[ScrapedArticle] = []
    for url in urls[:15]:  # Limit to 15 URLs
        article = await scrape_article(url)
        if article:
            scraped.append(article)
    result["articles_scraped"] = len(scraped)

    if not scraped:
        result["status"] = "scrape_failed"
        result["steps"].append({"step": "done", "detail": "Could not scrape any articles. Sites may be blocking requests."})
        return []

    result["steps"].append({"step": "scrape_done", "detail": f"Scraped {len(scraped)} articles"})
    return scraped


async def _extract_and_synthesize(
    scraped: list[ScrapedArticle],
    person_name: str,
    result: dict,
    settings,
) -> None:
    """Run AI extraction on each article, then synthesize into unified profile."""
    # Extract
    result["steps"].append({"step": "extracting", "detail": "Running AI extraction on articles..."})
    all_extractions = []
    for article in scraped:
        try:
            entities = await extract_entities(article.body, article.title)
            if entities.get("persons") or entities.get("relationships") or entities.get("allegations"):
                all_extractions.append({
                    "source_url": article.url,
                    "source_title": article.title,
                    "source_domain": article.source,
                    "entities": entities,
                })
                result["articles_processed"] += 1
        except Exception as e:
            logger.warning(f"Extraction failed for {article.url}: {e}")

    if not all_extractions:
        result["status"] = "extraction_failed"
        result["steps"].append({"step": "done", "detail": "AI could not extract relevant information from any articles."})
        return

    result["steps"].append({"step": "extract_done", "detail": f"Extracted data from {len(all_extractions)} articles"})

    # Synthesize
    result["steps"].append({"step": "synthesizing", "detail": "AI is synthesizing a unified profile..."})
    try:
        profile = await _synthesize_profile(person_name, all_extractions, settings)
    except Exception as e:
        logger.error(f"Synthesis failed: {e}")
        profile = _fallback_profile(person_name, all_extractions)

    # Attach source article metadata to profile for storage later
    profile["source_articles"] = [
        {"url": a.url, "title": a.title, "source": a.source, "body": a.body[:5000]}
        for a in scraped
    ]

    # Count stats
    result["persons_found"] = 1 + len(profile.get("related_persons", []))
    result["relationships_found"] = len(profile.get("related_persons", []))
    result["allegations_found"] = len(profile.get("allegations", []))

    result["steps"].append({"step": "synthesis_done", "detail": "Profile synthesized"})
    result["status"] = "completed"
    result["steps"].append({"step": "done", "detail": "Report generated. Ready for review."})
    result["profile"] = profile


# ─── AI synthesis ──────────────────────────────────────────────────────────

async def _synthesize_profile(person_name: str, extractions: list[dict], settings) -> dict:
    """Use AI to merge all article extractions into one unified profile."""
    combined = ""
    for i, ext in enumerate(extractions, 1):
        combined += f"\n--- Article {i}: {ext['source_title']} ({ext['source_domain']}) ---\n"
        combined += json.dumps(ext["entities"], indent=2)
        combined += "\n"

    prompt = SYNTHESIS_PROMPT.format(
        person_name=person_name,
        num_articles=len(extractions),
        combined_data=combined[:12000],
    )

    if settings.ai_provider == "openai":
        return await _call_openai(prompt, settings)
    elif settings.ai_provider == "azure":
        return await _call_azure(prompt, settings)
    elif settings.ai_provider == "gemini":
        return await _call_gemini(prompt, settings)
    else:
        return _fallback_profile(person_name, extractions)


async def _call_openai(prompt: str, settings) -> dict:
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.openai_api_key}"},
            json={
                "model": settings.openai_model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
                "max_tokens": 4000,
            },
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        return _parse_profile_json(content)


async def _call_azure(prompt: str, settings) -> dict:
    url = f"{settings.azure_openai_endpoint}/openai/deployments/{settings.azure_openai_deployment}/chat/completions?api-version=2024-10-21"
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.post(
            url,
            headers={"api-key": settings.azure_openai_key},
            json={
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
                "max_tokens": 4000,
            },
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        return _parse_profile_json(content)


async def _call_gemini(prompt: str, settings) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={settings.gemini_api_key}"
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.post(
            url,
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.1},
            },
        )
        resp.raise_for_status()
        content = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        return _parse_profile_json(content)


def _parse_profile_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text[3:]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip()

    try:
        result = json.loads(text)
        if isinstance(result, dict):
            result.setdefault("primary_person", {})
            result.setdefault("related_persons", [])
            result.setdefault("allegations", [])
            result.setdefault("postings", [])
            return result
    except Exception:
        logger.error(f"Failed to parse synthesis JSON: {text[:200]}")

    return {"primary_person": {}, "related_persons": [], "allegations": [], "postings": []}


def _fallback_profile(person_name: str, extractions: list[dict]) -> dict:
    persons = {}
    allegations = []

    for ext in extractions:
        for p in ext["entities"].get("persons", []):
            name = p.get("name", "")
            if name and name not in persons:
                persons[name] = p
        allegations.extend(ext["entities"].get("allegations", []))

    primary = persons.get(person_name, {"name": person_name})

    return {
        "primary_person": {
            "name": primary.get("name", person_name),
            "cadre": primary.get("cadre"),
            "current_designation": primary.get("designation"),
            "state": primary.get("state"),
        },
        "related_persons": [
            {
                "name": p.get("name"),
                "cadre": p.get("cadre"),
                "designation": p.get("designation"),
                "state": p.get("state"),
            }
            for name, p in persons.items()
            if name.lower() != person_name.lower()
        ],
        "allegations": allegations,
        "postings": [],
    }


def _parse_year(year) -> datetime | None:
    if year and isinstance(year, int) and 1950 < year < 2100:
        return datetime(year, 1, 1)
    return None
