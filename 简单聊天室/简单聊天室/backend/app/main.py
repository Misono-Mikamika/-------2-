from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.api import auth, chat, models, knowledge, admin
from app.models import init_db
from app.core.config import get_settings
from app.models.base import SessionLocal
from app.models.user import User
from app.models.system import ModelConfig
from app.core.security import get_password_hash

settings = get_settings()
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)


def init_default_data():
    db = SessionLocal()
    try:
        admin_user = db.query(User).filter(User.username == "admin").first()
        if not admin_user:
            db.add(User(
                username="admin",
                nickname="系统管理员",
                email="admin@example.com",
                hashed_password=get_password_hash("admin123"),
                role="admin",
                is_active=True,
            ))
            db.commit()
        default_model = db.query(ModelConfig).filter(ModelConfig.is_default == True).first()
        if not default_model and settings.DEFAULT_LLM_API_KEY:
            db.add(ModelConfig(
                name="默认模型",
                provider="openai",
                base_url=settings.DEFAULT_LLM_BASE_URL,
                api_key=settings.DEFAULT_LLM_API_KEY,
                model_id=settings.DEFAULT_LLM_MODEL,
                is_default=True,
                is_active=True,
                params={"temperature": 0.7, "max_tokens": 2048, "top_p": 1.0},
            ))
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    init_default_data()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 静态文件（上传的文档）
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# API 路由
app.include_router(auth.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(models.router, prefix="/api")
app.include_router(knowledge.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/health")
def health_check():
    return {"status": "ok"}
