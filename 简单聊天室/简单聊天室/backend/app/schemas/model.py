from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime


class ModelConfigBase(BaseModel):
    name: str
    provider: str  # openai / qwen / custom
    base_url: str
    api_key: str
    model_id: str
    is_default: bool = False
    is_active: bool = True
    params: Optional[Dict[str, Any]] = None  # temperature, max_tokens, top_p 等


class ModelConfigCreate(ModelConfigBase):
    pass


class ModelConfigUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    model_id: Optional[str] = None
    is_default: Optional[bool] = None
    is_active: Optional[bool] = None
    params: Optional[Dict[str, Any]] = None


class ModelConfigOut(ModelConfigBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ModelConfigSimple(BaseModel):
    id: int
    name: str
    provider: str
    model_id: str
    is_default: bool
    is_active: bool
    params: Optional[Dict[str, Any]] = None
