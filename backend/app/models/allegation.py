import uuid
from datetime import datetime

from sqlalchemy import String, Text, DateTime, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Allegation(Base):
    __tablename__ = "allegations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    person_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("persons.id"), nullable=False)

    # Status: "alleged", "fir_filed", "chargesheeted", "trial_ongoing",
    # "convicted", "acquitted", "appeal_pending"
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="alleged")

    # Type: "corruption", "disproportionate_assets", "abuse_of_power",
    # "nepotism", "bribery", "fraud", "misconduct"
    allegation_type: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_quote: Mapped[str | None] = mapped_column(Text, nullable=True)

    case_number: Mapped[str | None] = mapped_column(String(200), nullable=True)
    court: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sections: Mapped[str | None] = mapped_column(Text, nullable=True)  # IPC/PCA sections

    source_article_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("articles.id"), nullable=True)
    reported_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # ORM
    person = relationship("Person", back_populates="allegations")
    source_article = relationship("Article", foreign_keys=[source_article_id])

    __table_args__ = (
        Index("ix_alleg_person", "person_id"),
        Index("ix_alleg_type", "allegation_type"),
        Index("ix_alleg_status", "status"),
    )
