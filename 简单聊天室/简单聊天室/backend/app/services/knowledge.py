import os
import shutil
from typing import List, Optional
from sqlalchemy.orm import Session

from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings
from langchain_community.vectorstores import FAISS

from app.models.knowledge import KnowledgeBase, Document
from app.core.config import get_settings

settings = get_settings()
os.makedirs(settings.VECTOR_STORE_DIR, exist_ok=True)
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)


def get_embedding_model():
    return OpenAIEmbeddings(
        model=settings.EMBEDDING_MODEL,
        api_key=settings.DEFAULT_LLM_API_KEY or "dummy",
        base_url=settings.DEFAULT_LLM_BASE_URL,
    )


def get_faiss_path(kb_id: int) -> str:
    return os.path.join(settings.VECTOR_STORE_DIR, f"kb_{kb_id}")


def load_faiss(kb_id: int):
    path = get_faiss_path(kb_id)
    if os.path.exists(path):
        return FAISS.load_local(path, get_embedding_model(), allow_dangerous_deserialization=True)
    return None


def save_faiss(kb_id: int, db: FAISS):
    path = get_faiss_path(kb_id)
    os.makedirs(path, exist_ok=True)
    db.save_local(path)


def parse_document(file_path: str, doc_type: Optional[str] = None) -> str:
    ext = doc_type or os.path.splitext(file_path)[1].lower()
    text = ""
    if ext in (".txt", ".md", ".json", ".py", ".js", ".ts", ".html", ".css"):
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                text = f.read()
        except UnicodeDecodeError:
            with open(file_path, "r", encoding="gbk") as f:
                text = f.read()
    elif ext == ".pdf":
        try:
            import PyPDF2
            with open(file_path, "rb") as f:
                reader = PyPDF2.PdfReader(f)
                for page in reader.pages:
                    text += page.extract_text() or ""
        except Exception:
            text = ""
    elif ext in (".docx", ".doc"):
        try:
            import docx
            doc = docx.Document(file_path)
            text = "\n".join([para.text for para in doc.paragraphs])
        except Exception:
            text = ""
    else:
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                text = f.read()
        except Exception:
            text = ""
    return text


def process_document_to_kb(db_session: Session, doc: Document):
    doc.status = "processing"
    db_session.commit()
    try:
        text = parse_document(doc.file_path, doc.doc_type)
        if not text.strip():
            doc.status = "error"
            db_session.commit()
            return

        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=50,
            separators=["\n\n", "\n", "。", " ", ""],
        )
        chunks = text_splitter.split_text(text)
        doc.chunk_count = len(chunks)

        metadatas = [{"source": doc.filename, "doc_id": doc.id} for _ in chunks]

        faiss_db = load_faiss(doc.knowledge_base_id)
        if faiss_db:
            faiss_db.add_texts(texts=chunks, metadatas=metadatas)
        else:
            faiss_db = FAISS.from_texts(texts=chunks, embedding=get_embedding_model(), metadatas=metadatas)
        save_faiss(doc.knowledge_base_id, faiss_db)

        doc.status = "completed"
        db_session.commit()
    except Exception as e:
        doc.status = "error"
        db_session.commit()
        raise e


def search_knowledge(db_session: Session, kb_id: int, query: str, top_k: int = 4) -> str:
    try:
        faiss_db = load_faiss(kb_id)
        if not faiss_db:
            return ""
        docs = faiss_db.similarity_search(query, k=top_k)
        contexts = []
        for d in docs:
            contexts.append(f"[{d.metadata.get('source', '未知来源')}] {d.page_content}")
        return "\n\n".join(contexts)
    except Exception:
        return ""


def delete_document_vectors(doc: Document):
    try:
        faiss_db = load_faiss(doc.knowledge_base_id)
        if not faiss_db:
            return

        # 收集不属于该文档的所有文本和元数据
        remaining_texts = []
        remaining_metadatas = []
        docstore_dict = faiss_db.docstore._dict
        index_to_doc_id = faiss_db.index_to_docstore_id

        for idx in range(faiss_db.index.ntotal):
            doc_id = index_to_doc_id.get(idx)
            if doc_id is None:
                continue
            stored_doc = docstore_dict.get(doc_id)
            if stored_doc is None:
                continue
            meta = stored_doc.metadata or {}
            if meta.get("doc_id") == doc.id:
                continue
            remaining_texts.append(stored_doc.page_content)
            remaining_metadatas.append(meta)

        if remaining_texts:
            new_db = FAISS.from_texts(
                texts=remaining_texts,
                embedding=get_embedding_model(),
                metadatas=remaining_metadatas,
            )
            save_faiss(doc.knowledge_base_id, new_db)
        else:
            # 没有剩余文档，删除索引目录
            import shutil
            path = get_faiss_path(doc.knowledge_base_id)
            if os.path.exists(path):
                shutil.rmtree(path)
    except Exception:
        pass
