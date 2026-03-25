"""AI-powered entity extraction from news articles.

Supports multiple backends:
- Azure OpenAI (using $200 credits)
- Ollama (free, local)
- Gemini free tier
"""

import json
import logging

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

EXTRACTION_PROMPT = """You are analyzing an Indian news article about government officials, bureaucrats, or judges.
Extract structured information as JSON. Be precise — only extract what the article explicitly states.

Extract:
1. "persons": list of officials mentioned
   - name, designation, cadre (IAS/IPS/IRS/Judge/Politician), department, state
2. "relationships": connections between persons
   - person_a (name), person_b (name), type (posted_together/family/co_accused/superior_subordinate/business_partner/transferred_by), evidence (quote from article)
3. "allegations": any corruption/misconduct allegations
   - person (name), type (corruption/bribery/disproportionate_assets/abuse_of_power/nepotism/fraud/misconduct), status (alleged/fir_filed/chargesheeted/convicted/acquitted), description, case_number (if mentioned), court (if mentioned)

Rules:
- Only extract what is EXPLICITLY stated. Do not infer.
- Use exact names as written in the article.
- For status, default to "alleged" unless article states otherwise.
- If no entities/relationships/allegations found, return empty arrays.

Article:
---
{article_text}
---

Return ONLY valid JSON, no markdown formatting:
{{"persons": [...], "relationships": [...], "allegations": [...]}}"""


async def extract_entities(article_text: str, title: str = "") -> dict:
    """Extract entities from article text using configured AI provider."""
    settings = get_settings()
    full_text = f"Title: {title}\n\n{article_text}" if title else article_text
    prompt = EXTRACTION_PROMPT.format(article_text=full_text[:8000])  # Limit context

    if settings.ai_provider == "openai":
        return await _extract_openai(prompt, settings)
    elif settings.ai_provider == "azure":
        return await _extract_azure(prompt, settings)
    elif settings.ai_provider == "ollama":
        return await _extract_ollama(prompt, settings)
    elif settings.ai_provider == "gemini":
        return await _extract_gemini(prompt, settings)
    else:
        logger.warning(f"Unknown AI provider: {settings.ai_provider}")
        return {"persons": [], "relationships": [], "allegations": []}


async def _extract_openai(prompt: str, settings) -> dict:
    """Use OpenAI API directly (paid key)."""
    async with httpx.AsyncClient(timeout=60) as client:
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
        return _parse_json(content)


async def _extract_azure(prompt: str, settings) -> dict:
    """Use Azure OpenAI API."""
    url = f"{settings.azure_openai_endpoint}/openai/deployments/{settings.azure_openai_deployment}/chat/completions?api-version=2024-10-21"
    async with httpx.AsyncClient(timeout=60) as client:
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
        return _parse_json(content)


async def _extract_ollama(prompt: str, settings) -> dict:
    """Use local Ollama instance."""
    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            f"{settings.ollama_url}/api/generate",
            json={
                "model": "llama3.1:8b",
                "prompt": prompt,
                "stream": False,
                "options": {"temperature": 0.1},
            },
        )
        resp.raise_for_status()
        content = resp.json()["response"]
        return _parse_json(content)


async def _extract_gemini(prompt: str, settings) -> dict:
    """Use Google Gemini free tier."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={settings.gemini_api_key}"
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            url,
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.1},
            },
        )
        resp.raise_for_status()
        content = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        return _parse_json(content)


def _parse_json(text: str) -> dict:
    """Robustly parse JSON from LLM output."""
    text = text.strip()
    # Strip markdown code fences if present
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text[3:]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip()

    try:
        result = json.loads(text)
        # Validate expected structure
        if not isinstance(result, dict):
            return {"persons": [], "relationships": [], "allegations": []}
        result.setdefault("persons", [])
        result.setdefault("relationships", [])
        result.setdefault("allegations", [])
        return result
    except json.JSONDecodeError:
        logger.error(f"Failed to parse AI response as JSON: {text[:200]}")
        return {"persons": [], "relationships": [], "allegations": []}
