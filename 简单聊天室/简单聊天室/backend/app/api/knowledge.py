import os
import shutil
from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session

from app.models.base import get_db
from app.models.user import User
from app.models.knowledge import KnowledgeBase, Document
from app.core.security import get_current_active_user, require_admin
from app.core.config import get_settings
from app.schemas.knowledge import KnowledgeBaseCreate, KnowledgeBaseOut, KnowledgeBaseUpdate, KnowledgeBaseDetail, DocumentOut
from app.services.knowledge import process_document_to_kb, delete_document_vectors

router = APIRouter(prefix="/knowledge", tags=["知识库"])
settings = get_settings()


def get_kb_or_404(db: Session, kb_id: int, user: User):
    kb = db.query(KnowledgeBase).filter(KnowledgeBase.id == kb_id).first()
    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")
    if not kb.is_public and kb.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="无权访问")
    return kb


@router.get("", response_model=List[KnowledgeBaseOut])
def list_knowledge_bases(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kbs = db.query(KnowledgeBase).filter(
        (KnowledgeBase.user_id == current_user.id) | (KnowledgeBase.is_public == True)
    ).order_by(KnowledgeBase.created_at.desc()).all()
    result = []
    for kb in kbs:
        out = KnowledgeBaseOut.model_validate(kb)
        out.document_count = db.query(Document).filter(Document.knowledge_base_id == kb.id).count()
        result.append(out)
    return result


@router.post("", response_model=KnowledgeBaseOut)
def create_knowledge_base(data: KnowledgeBaseCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kb = KnowledgeBase(
        user_id=current_user.id,
        name=data.name,
        description=data.description,
        is_public=data.is_public,
    )
    db.add(kb)
    db.commit()
    db.refresh(kb)
    return kb


@router.get("/{kb_id}", response_model=KnowledgeBaseDetail)
def get_knowledge_base(kb_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kb = get_kb_or_404(db, kb_id, current_user)
    detail = KnowledgeBaseDetail.model_validate(kb)
    detail.documents = [DocumentOut.model_validate(d) for d in kb.documents]
    return detail


@router.put("/{kb_id}", response_model=KnowledgeBaseOut)
def update_knowledge_base(kb_id: int, data: KnowledgeBaseUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kb = get_kb_or_404(db, kb_id, current_user)
    if kb.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="无权修改")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(kb, k, v)
    db.commit()
    db.refresh(kb)
    return kb


@router.delete("/{kb_id}")
def delete_knowledge_base(kb_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kb = get_kb_or_404(db, kb_id, current_user)
    if kb.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="无权删除")
    for doc in kb.documents:
        delete_document_vectors(doc)
        if os.path.exists(doc.file_path):
            os.remove(doc.file_path)
    db.delete(kb)
    db.commit()
    return {"message": "删除成功"}


@router.post("/{kb_id}/upload", response_model=DocumentOut)
def upload_document(kb_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kb = get_kb_or_404(db, kb_id, current_user)
    if kb.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="无权上传")

    ext = os.path.splitext(file.filename)[1].lower()
    allowed = {".txt", ".md", ".pdf", ".docx", ".doc"}
    if ext not in allowed:
        raise HTTPException(status_code=400, detail=f"不支持的文件格式: {ext}")

    kb_dir = os.path.join(settings.UPLOAD_DIR, f"kb_{kb_id}")
    os.makedirs(kb_dir, exist_ok=True)
    save_path = os.path.join(kb_dir, f"{os.urandom(8).hex()}_{file.filename}")

    with open(save_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    doc = Document(
        knowledge_base_id=kb_id,
        filename=file.filename,
        file_path=save_path,
        file_size=os.path.getsize(save_path),
        doc_type=ext.lstrip("."),
        status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 同步处理（小文件可同步，大文件建议转 Celery）
    try:
        process_document_to_kb(db, doc)
    except Exception:
        pass

    return doc


@router.delete("/{kb_id}/documents/{doc_id}")
def delete_document(kb_id: int, doc_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    kb = get_kb_or_404(db, kb_id, current_user)
    if kb.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="无权删除")
    doc = db.query(Document).filter(Document.id == doc_id, Document.knowledge_base_id == kb_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")
    delete_document_vectors(doc)
    if os.path.exists(doc.file_path):
        os.remove(doc.file_path)
    db.delete(doc)
    db.commit()
    return {"message": "删除成功"}
