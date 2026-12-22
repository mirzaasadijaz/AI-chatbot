from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import SessionLocal, get_db
from ..deps import current_user, owned_bot
from ..models import Bot, Document, User
from ..schemas import DocumentOut
from ..services import vectorstore
from ..services.ingest import chunk_text, extract_text
from ..services.usage import check_doc_limit

router = APIRouter(prefix="/api/bots/{bot_id}/documents", tags=["documents"])


def _index_document(doc_id: str, data: bytes) -> None:
    """Runs in the background: parse -> chunk -> embed -> store."""
    s = get_settings()
    db = SessionLocal()
    try:
        doc = db.get(Document, doc_id)
        try:
            ftype, text = extract_text(doc.filename, data)
            chunks = chunk_text(text, s.chunk_size, s.chunk_overlap)
            if not chunks:
                raise ValueError("No readable text found in this file")
            vectorstore.add_chunks(doc.bot_id, doc.id, doc.filename, chunks)
            doc.chunk_count, doc.status = len(chunks), "ready"
        except Exception as exc:
            doc.status, doc.error = "failed", str(exc)[:500]
        db.commit()
    finally:
        db.close()


@router.get("", response_model=list[DocumentOut])
def list_documents(bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    return db.scalars(select(Document).where(Document.bot_id == bot.id).order_by(Document.created_at.desc())).all()


@router.post("", response_model=list[DocumentOut], status_code=201)
async def upload_documents(background: BackgroundTasks, files: list[UploadFile] = File(...),
                           bot: Bot = Depends(owned_bot), user: User = Depends(current_user),
                           db: Session = Depends(get_db)):
    max_bytes = get_settings().max_upload_mb * 1024 * 1024
    created = []
    for f in files:
        check_doc_limit(db, user, bot)
        data = await f.read()
        ext = (f.filename or "").rsplit(".", 1)[-1].lower()
        if ext not in ("pdf", "txt", "md", "markdown"):
            raise HTTPException(400, f"{f.filename}: only PDF, TXT and Markdown are supported")
        if len(data) > max_bytes:
            raise HTTPException(413, f"{f.filename}: file larger than {get_settings().max_upload_mb} MB")
        doc = Document(bot_id=bot.id, filename=f.filename, file_type=ext, size_bytes=len(data))
        db.add(doc)
        db.commit()
        background.add_task(_index_document, doc.id, data)
        created.append(doc)
    return created


@router.delete("/{doc_id}", status_code=204)
def delete_document(doc_id: str, bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    doc = db.get(Document, doc_id)
    if not doc or doc.bot_id != bot.id:
        raise HTTPException(404, "Document not found")
    vectorstore.delete_document(bot.id, doc.id)
    db.delete(doc)
    db.commit()
