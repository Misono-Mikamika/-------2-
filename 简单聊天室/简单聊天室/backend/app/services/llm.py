import json
from typing import AsyncIterable, List, Optional, Dict, Any
from sqlalchemy.orm import Session

from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.output_parsers import StrOutputParser

from app.models.system import ModelConfig
from app.models.chat import Message


DEFAULT_SYSTEM_PROMPT = "你是一个智能助手，请根据用户的问题给出 helpful 的回答。"


def get_model_config(db: Session, model_id: Optional[str] = None) -> Optional[ModelConfig]:
    if model_id:
        return db.query(ModelConfig).filter(ModelConfig.model_id == model_id, ModelConfig.is_active == True).first()
    return db.query(ModelConfig).filter(ModelConfig.is_default == True, ModelConfig.is_active == True).first()


def build_chat_model(config: ModelConfig) -> ChatOpenAI:
    params = config.params or {}
    return ChatOpenAI(
        base_url=config.base_url,
        api_key=config.api_key,
        model=config.model_id,
        temperature=params.get("temperature", 0.7),
        max_tokens=params.get("max_tokens", 2048),
        top_p=params.get("top_p", 1.0),
        streaming=True,
    )


def build_messages(history: List[Message], user_message: str, system_prompt: Optional[str] = None) -> List:
    messages = []
    if system_prompt:
        messages.append(SystemMessage(content=system_prompt))
    for msg in history:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            messages.append(AIMessage(content=msg.content))
    messages.append(HumanMessage(content=user_message))
    return messages


async def stream_chat(
    db: Session,
    messages: List,
    model_config: ModelConfig,
    knowledge_context: Optional[str] = None,
) -> AsyncIterable[str]:
    llm = build_chat_model(model_config)
    
    prompt_messages = []
    if knowledge_context:
        system_msg = SystemMessage(
            content=f"请基于以下参考资料回答用户问题。如果资料不足以回答问题，请明确告知。\n\n参考资料：\n{knowledge_context}"
        )
        prompt_messages.append(system_msg)
    
    # 将历史消息加入
    for m in messages:
        prompt_messages.append(m)
    
    try:
        async for chunk in llm.astream(prompt_messages):
            yield chunk.content
    except Exception as e:
        yield f"\n[ERROR] 模型调用异常: {str(e)}"


def non_stream_chat(
    db: Session,
    messages: List,
    model_config: ModelConfig,
    knowledge_context: Optional[str] = None,
) -> str:
    llm = build_chat_model(config=model_config)
    prompt_messages = []
    if knowledge_context:
        prompt_messages.append(SystemMessage(
            content=f"请基于以下参考资料回答用户问题。如果资料不足以回答问题，请明确告知。\n\n参考资料：\n{knowledge_context}"
        ))
    for m in messages:
        prompt_messages.append(m)
    
    response = llm.invoke(prompt_messages)
    return response.content
