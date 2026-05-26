from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    PROJECT_NAME: str = "大模型智能聊天室"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "基于 LangChain 的大模型智能聊天室"
    
    SECRET_KEY: str = "your-secret-key-here-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7天
    
    DATABASE_URL: str = "sqlite:///./chatroom.db"
    
    # LLM 配置（默认使用 OpenAI 兼容格式，可通过界面配置替换）
    DEFAULT_LLM_BASE_URL: str = "https://api.openai.com/v1"
    DEFAULT_LLM_API_KEY: str = ""
    DEFAULT_LLM_MODEL: str = "gpt-3.5-turbo"
    
    # Embedding 配置
    EMBEDDING_MODEL: str = "text-embedding-3-small"
    
    # ChromaDB
    VECTOR_STORE_DIR: str = "./vector_stores"
    
    # 上传文件路径
    UPLOAD_DIR: str = "./uploads"
    
    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
