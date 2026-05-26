from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.base import get_db
from app.models.user import User
from app.models.chat import Conversation, Message
from app.models.knowledge import KnowledgeBase, Document
from app.core.security import require_admin
from app.schemas.user import UserOut, UserUpdate

router = APIRouter(prefix="/admin", tags=["管理后台"])


@router.get("/stats")
def get_stats(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    total_users = db.query(User).count()
    total_conversations = db.query(Conversation).count()
    total_messages = db.query(Message).count()
    total_kbs = db.query(KnowledgeBase).count()
    total_docs = db.query(Document).count()
    today_conversations = db.query(Conversation).filter(
        func.date(Conversation.created_at) == func.date("now")
    ).count()
    return {
        "total_users": total_users,
        "total_conversations": total_conversations,
        "total_messages": total_messages,
        "total_knowledge_bases": total_kbs,
        "total_documents": total_docs,
        "today_conversations": today_conversations,
    }


@router.get("/users", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    return db.query(User).all()


@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    for k, v in data.model_dump(exclude_unset=True).items():
        if k == "password" and v:
            from app.core.security import get_password_hash
            v = get_password_hash(v)
        setattr(user, k, v)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    db.delete(user)
    db.commit()
    return {"message": "删除成功"}
