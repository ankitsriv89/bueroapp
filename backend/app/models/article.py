import uuid
from datetime import datetime

from sqlalchemy import String, Text, DateTime, Index, Boolean
from sqlalchemy.dialects.postgresql import UUID, TSVECTOR, ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Article(Base):
    __tablename__ = "articles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    url: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(String(200), nullable=False)  # e.g. "The Hindu", "LiveLaw"
    author: Mapped[str | None] = mapped_column(String(300), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    language: Mapped[str] = mapped_column(String(10), default="en")
    is_relevant: Mapped[bool | None] = mapped_column(Boolean, nullable=True)  # AI-classified

    # AI extraction results
    extracted_entities: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    extraction_model: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # Tags for categorization
    tags: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)

    # Full-text search vector
    search_vector: Mapped[str | None] = mapped_column(TSVECTOR, nullable=True)

    # Processing state
    is_processed: Mapped[bool] = mapped_column(Boolean, default=False)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("ix_articles_search", "search_vector", postgresql_using="gin"),
        Index("ix_articles_source", "source"),
        Index("ix_articles_published", "published_at"),
        Index("ix_articles_processed", "is_processed"),
    )
