from app.models.base import Base, engine
from app.models.user import User
from app.models.chat import Conversation, Message
from app.models.knowledge import KnowledgeBase, Document
from app.models.system import ModelConfig, SystemSetting


def init_db():
    Base.metadata.create_all(bind=engine)
