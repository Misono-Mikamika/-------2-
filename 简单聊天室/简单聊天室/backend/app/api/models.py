from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.models.base import get_db
from app.models.system import ModelConfig
from app.models.user import User
from app.core.security import get_current_active_user, require_admin
from app.schemas.model import ModelConfigCreate, ModelConfigOut, ModelConfigUpdate, ModelConfigSimple

router = APIRouter(prefix="/models", tags=["模型管理"])


@router.get("", response_model=List[ModelConfigSimple])
def list_models(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    # 普通用户只能看到启用的模型，且不暴露完整 api_key
    query = db.query(ModelConfig).filter(ModelConfig.is_active == True)
    models = query.all()
    result = []
    for m in models:
        result.append(ModelConfigSimple(
            id=m.id,
            name=m.name,
            provider=m.provider,
            model_id=m.model_id,
            is_default=m.is_default,
            is_active=m.is_active,
            params=m.params,
        ))
    return result


@router.get("/admin", response_model=List[ModelConfigOut])
def list_models_admin(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    return db.query(ModelConfig).all()


@router.post("/admin", response_model=ModelConfigOut)
def create_model(data: ModelConfigCreate, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    if data.is_default:
        db.query(ModelConfig).update({ModelConfig.is_default: False})
    m = ModelConfig(**data.model_dump())
    db.add(m)
    db.commit()
    db.refresh(m)
    return m


@router.put("/admin/{model_id}", response_model=ModelConfigOut)
def update_model(model_id: int, data: ModelConfigUpdate, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    m = db.query(ModelConfig).filter(ModelConfig.id == model_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="模型不存在")
    if data.is_default:
        db.query(ModelConfig).update({ModelConfig.is_default: False})
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(m, k, v)
    db.commit()
    db.refresh(m)
    return m


@router.delete("/admin/{model_id}")
def delete_model(model_id: int, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    m = db.query(ModelConfig).filter(ModelConfig.id == model_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="模型不存在")
    db.delete(m)
    db.commit()
    return {"message": "删除成功"}
