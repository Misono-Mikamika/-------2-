from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


class KnowledgeBaseBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_public: bool = False


class KnowledgeBaseCreate(KnowledgeBaseBase):
    pass


class KnowledgeBaseUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_public: Optional[bool] = None


class KnowledgeBaseOut(KnowledgeBaseBase):
    id: int
    user_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    document_count: Optional[int] = 0

    class Config:
        from_attributes = True


class DocumentOut(BaseModel):
    id: int
    knowledge_base_id: int
    filename: str
    file_size: int
    doc_type: Optional[str] = None
    status: str
    chunk_count: int
    created_at: datetime

    class Config:
        from_attributes = True


class KnowledgeBaseDetail(KnowledgeBaseOut):
    documents: List[DocumentOut] = []
