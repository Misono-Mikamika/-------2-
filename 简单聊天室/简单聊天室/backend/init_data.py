"""
初始化数据脚本：创建默认管理员账号与默认模型配置
"""
from app.models.base import SessionLocal
from app.models import init_db
from app.models.user import User
from app.models.system import ModelConfig
from app.core.security import get_password_hash
from app.core.config import get_settings

settings = get_settings()


def init_data():
    init_db()
    db = SessionLocal()
    try:
        # 创建默认管理员
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                username="admin",
                nickname="系统管理员",
                email="admin@example.com",
                hashed_password=get_password_hash("admin123"),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print("[INIT] 默认管理员已创建: admin / admin123")
        else:
            print("[INIT] 默认管理员已存在")

        # 创建默认模型配置（如果环境变量中有 API Key）
        default_model = db.query(ModelConfig).filter(ModelConfig.is_default == True).first()
        if not default_model and settings.DEFAULT_LLM_API_KEY:
            model = ModelConfig(
                name="默认模型",
                provider="openai",
                base_url=settings.DEFAULT_LLM_BASE_URL,
                api_key=settings.DEFAULT_LLM_API_KEY,
                model_id=settings.DEFAULT_LLM_MODEL,
                is_default=True,
                is_active=True,
                params={"temperature": 0.7, "max_tokens": 2048, "top_p": 1.0},
            )
            db.add(model)
            db.commit()
            print("[INIT] 默认模型配置已创建")
        else:
            print("[INIT] 默认模型配置已存在或未设置 API Key")
    finally:
        db.close()


if __name__ == "__main__":
    init_data()
