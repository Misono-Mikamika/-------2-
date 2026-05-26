import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.base import get_db
from app.models.user import User
from app.models.chat import Conversation, Message
from app.core.security import get_current_active_user
from app.schemas.chat import (
    ConversationCreate, ConversationOut, ConversationUpdate, ConversationDetail,
    MessageOut, ChatRequest,
)
from app.services.llm import get_model_config, build_messages, stream_chat
from app.services.knowledge import search_knowledge

router = APIRouter(prefix="/chat", tags=["对话"])


@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    msg_count_sub = (
        db.query(Message.conversation_id, func.count(Message.id).label("cnt"))
        .group_by(Message.conversation_id)
        .subquery()
    )
    rows = (
        db.query(Conversation, func.coalesce(msg_count_sub.c.cnt, 0).label("message_count"))
        .outerjoin(msg_count_sub, Conversation.id == msg_count_sub.c.conversation_id)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.is_pinned.desc(), Conversation.updated_at.desc())
        .all()
    )
    result = []
    for conv, count in rows:
        out = ConversationOut.model_validate(conv)
        out.message_count = count
        result.append(out)
    return result


@router.post("/conversations", response_model=ConversationOut)
def create_conversation(data: ConversationCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    conv = Conversation(
        user_id=current_user.id,
        title=data.title or "新对话",
        model_id=data.model_id,
        knowledge_base_id=data.knowledge_base_id,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


@router.get("/conversations/{conv_id}", response_model=ConversationDetail)
def get_conversation(conv_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    conv = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.user_id == current_user.id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="会话不存在")
    detail = ConversationDetail.model_validate(conv)
    detail.messages = [MessageOut.model_validate(m) for m in conv.messages]
    return detail


@router.put("/conversations/{conv_id}", response_model=ConversationOut)
def update_conversation(conv_id: int, data: ConversationUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    conv = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.user_id == current_user.id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="会话不存在")
    if data.title is not None:
        conv.title = data.title
    if data.is_pinned is not None:
        conv.is_pinned = data.is_pinned
    db.commit()
    db.refresh(conv)
    return conv


@router.delete("/conversations/{conv_id}")
def delete_conversation(conv_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    conv = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.user_id == current_user.id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="会话不存在")
    db.delete(conv)
    db.commit()
    return {"message": "删除成功"}


@router.post("/completions")
async def chat_completion(data: ChatRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    # 确定会话
    conv_id = data.conversation_id
    if not conv_id:
        conv = Conversation(user_id=current_user.id, title=data.message[:20] or "新对话", model_id=data.model_id, knowledge_base_id=data.knowledge_base_id)
        db.add(conv)
        db.commit()
        db.refresh(conv)
        conv_id = conv.id
    else:
        conv = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.user_id == current_user.id).first()
        if not conv:
            raise HTTPException(status_code=404, detail="会话不存在")
        if data.model_id:
            conv.model_id = data.model_id
        if data.knowledge_base_id is not None:
            conv.knowledge_base_id = data.knowledge_base_id
        db.commit()

    # 保存用户消息
    user_msg = Message(conversation_id=conv_id, role="user", content=data.message)
    db.add(user_msg)
    db.commit()

    # 获取历史消息（最近20条）
    history = db.query(Message).filter(Message.conversation_id == conv_id).order_by(Message.id.asc()).all()
    # 去掉刚加的用户消息，因为会单独传入
    history_for_llm = [m for m in history if m.id != user_msg.id][-20:]
    messages = build_messages(history_for_llm, data.message)

    # 获取模型配置
    model_cfg = get_model_config(db, data.model_id or conv.model_id)
    if not model_cfg:
        raise HTTPException(status_code=400, detail="未找到可用的模型配置，请联系管理员")

    # 知识库增强
    knowledge_context = None
    if conv.knowledge_base_id:
        knowledge_context = search_knowledge(db, conv.knowledge_base_id, data.message)

    if data.stream:
        from app.models.base import SessionLocal

        async def event_generator():
            stream_db = SessionLocal()
            full_content = ""
            try:
                async for chunk in stream_chat(stream_db, messages, model_cfg, knowledge_context):
                    full_content += chunk
                    yield f"data: {json.dumps({'content': chunk}, ensure_ascii=False)}\n\n"
                assistant_msg = Message(conversation_id=conv_id, role="assistant", content=full_content, model_id=model_cfg.model_id)
                stream_db.add(assistant_msg)
                stream_db.commit()
            except Exception as e:
                if not full_content:
                    yield f"data: {json.dumps({'content': f'\\n[错误] 模型调用失败: {str(e)}'}, ensure_ascii=False)}\n\n"
            finally:
                stream_db.close()
                yield f"data: {json.dumps({'done': True}, ensure_ascii=False)}\n\n"

        return StreamingResponse(event_generator(), media_type="text/event-stream")
    else:
        from app.services.llm import non_stream_chat
        content = non_stream_chat(db, messages, model_cfg, knowledge_context)
        assistant_msg = Message(conversation_id=conv_id, role="assistant", content=content, model_id=model_cfg.model_id)
        db.add(assistant_msg)
        db.commit()
        return {"content": content, "conversation_id": conv_id}
