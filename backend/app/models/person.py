import uuid
from datetime import datetime

from sqlalchemy import String, Text, DateTime, Index
from sqlalchemy.dialects.postgresql import UUID, TSVECTOR, ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Person(Base):
    __tablename__ = "persons"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(500), nullable=False)
    name_variants: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    cadre: Mapped[str | None] = mapped_column(String(50), nullable=True)  # IAS, IPS, IRS, Judge, etc.
    service: Mapped[str | None] = mapped_column(String(100), nullable=True)
    batch_year: Mapped[int | None] = mapped_column(nullable=True)
    current_designation: Mapped[str | None] = mapped_column(String(500), nullable=True)
    current_department: Mapped[str | None] = mapped_column(String(300), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    photo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Full-text search vector
    search_vector: Mapped[str | None] = mapped_column(TSVECTOR, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    postings = relationship("Posting", back_populates="person", lazy="selectin")
    allegations = relationship("Allegation", back_populates="person", lazy="selectin")

    __table_args__ = (
        Index("ix_persons_search", "search_vector", postgresql_using="gin"),
        Index("ix_persons_name", "name"),
        Index("ix_persons_cadre", "cadre"),
        Index("ix_persons_state", "state"),
    )
