from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, JSON
from sqlalchemy.sql import func
from app.models.base import Base


class ModelConfig(Base):
    __tablename__ = "model_configs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    provider = Column(String(50), nullable=False)  # openai / qwen / custom
    base_url = Column(String(500), nullable=False)
    api_key = Column(String(500), nullable=False)
    model_id = Column(String(100), nullable=False)  # 实际的模型ID，如 gpt-3.5-turbo
    is_default = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    params = Column(JSON, default=dict)  # temperature, max_tokens, top_p
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True)
    key = Column(String(100), unique=True, nullable=False)
    value = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
