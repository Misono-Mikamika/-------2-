from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime


class MessageBase(BaseModel):
    role: str
    content: str


class MessageCreate(BaseModel):
    content: str


class MessageOut(MessageBase):
    id: int
    conversation_id: int
    model_id: Optional[str] = None
    tokens: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ConversationBase(BaseModel):
    title: Optional[str] = "新对话"


class ConversationCreate(ConversationBase):
    model_id: Optional[str] = None
    knowledge_base_id: Optional[int] = None


class ConversationUpdate(BaseModel):
    title: Optional[str] = None
    is_pinned: Optional[bool] = None


class ConversationOut(ConversationBase):
    id: int
    user_id: int
    model_id: Optional[str] = None
    knowledge_base_id: Optional[int] = None
    is_pinned: bool
    created_at: datetime
    updated_at: Optional[datetime] = None
    message_count: Optional[int] = 0

    class Config:
        from_attributes = True


class ConversationDetail(ConversationOut):
    messages: List[MessageOut] = []


class ChatRequest(BaseModel):
    conversation_id: Optional[int] = None
    message: str = Field(..., min_length=1)
    model_id: Optional[str] = None
    knowledge_base_id: Optional[int] = None
    stream: bool = True
