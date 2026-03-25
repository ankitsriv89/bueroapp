import uuid
from datetime import datetime

from sqlalchemy import String, Text, DateTime, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship as sa_relationship

from app.database import Base


class Relationship(Base):
    """Graph edges between persons. PostgreSQL recursive CTEs handle traversal."""
    __tablename__ = "relationships"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    person_a_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("persons.id"), nullable=False)
    person_b_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("persons.id"), nullable=False)

    # Relationship type: "posted_together", "family", "business_partner",
    # "superior_subordinate", "co_accused", "transferred_by", etc.
    rel_type: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_quote: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_article_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("articles.id"), nullable=True)

    strength: Mapped[int] = mapped_column(default=1)  # 1-10 how strong the connection
    start_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    end_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # ORM relationships
    person_a = sa_relationship("Person", foreign_keys=[person_a_id])
    person_b = sa_relationship("Person", foreign_keys=[person_b_id])
    source_article = sa_relationship("Article", foreign_keys=[source_article_id])

    __table_args__ = (
        Index("ix_rel_person_a", "person_a_id"),
        Index("ix_rel_person_b", "person_b_id"),
        Index("ix_rel_type", "rel_type"),
    )
