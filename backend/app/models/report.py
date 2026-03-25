"""Pending report model — holds AI-generated reports awaiting admin approval.

Reports are generated from:
  - Admin source scraping (curated RSS/web sources)
  - Visitor AI research by name (stored only if admin approves)
  - Visitor URL submissions

Status flow: pending → approved (data written to DB) | rejected (discarded)
"""

import uuid
from datetime import datetime

from sqlalchemy import String, Text, DateTime, Index, Boolean
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # What triggered this report
    origin: Mapped[str] = mapped_column(String(50), nullable=False)
    # "name_search" — visitor AI search by name
    # "url_submit"  — visitor pasted article URLs
    # "source_scrape" — admin triggered source scrape

    # Status: pending | approved | rejected
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)

    # The query or source that triggered this report
    query: Mapped[str] = mapped_column(String(500), nullable=False)  # person name or source name

    # AI-generated profile data (the full report content)
    report_data: Mapped[dict] = mapped_column(JSONB, nullable=False)
    # Structure: {
    #   primary_person: {...},
    #   postings: [...],
    #   related_persons: [...],
    #   allegations: [...],
    #   source_articles: [{url, title, source, snippet}, ...],
    #   extraction_stats: {articles_found, articles_scraped, articles_processed, ...}
    # }

    # Source articles used to generate this report (URLs + titles)
    source_urls: Mapped[list | None] = mapped_column(JSONB, nullable=True)

    # Admin notes (reason for approval/rejection)
    admin_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # If approved, the person_id that was created/updated
    person_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    __table_args__ = (
        Index("ix_reports_status", "status"),
        Index("ix_reports_origin", "origin"),
        Index("ix_reports_created", "created_at"),
    )
