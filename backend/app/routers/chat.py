"""Dashboard-side chat: playground (SSE) + conversation history / live monitoring."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import owned_bot
from ..models import Bot, Conversation, Message
from ..schemas import ChatIn, ConversationDetail, ConversationOut, MessageOut
from ..services.chat import stream_chat

router = APIRouter(prefix="/api/bots/{bot_id}", tags=["chat"])
SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


@router.post("/chat")
async def playground_chat(data: ChatIn, bot: Bot = Depends(owned_bot)):
    gen = stream_chat(bot.id, data.message, data.conversation_id, "owner", source="playground")
    return StreamingResponse(gen, media_type="text/event-stream", headers=SSE_HEADERS)


@router.get("/conversations", response_model=list[ConversationOut])
def conversations(bot: Bot = Depends(owned_bot), db: Session = Depends(get_db),
                  since: datetime | None = None, limit: int = 50):
    q = select(Conversation).where(Conversation.bot_id == bot.id)
    if since:  # used by the live monitor to fetch only updated conversations
        q = q.where(Conversation.updated_at > since)
    rows = db.scalars(q.order_by(Conversation.updated_at.desc()).limit(min(limit, 200))).all()
    out = []
    for c in rows:
        o = ConversationOut.model_validate(c)
        o.message_count = db.scalar(select(func.count(Message.id)).where(Message.conversation_id == c.id)) or 0
        last = db.scalar(select(Message.content).where(Message.conversation_id == c.id, Message.role == "user")
                         .order_by(Message.id.desc()).limit(1))
        o.preview = (last or "")[:120]
        out.append(o)
    return out


@router.get("/conversations/{cid}", response_model=ConversationDetail)
def conversation_detail(cid: str, bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    c = db.get(Conversation, cid)
    if not c or c.bot_id != bot.id:
        raise HTTPException(404, "Conversation not found")
    d = ConversationDetail.model_validate(c)
    d.messages = [MessageOut.model_validate(m) for m in c.messages]
    d.message_count = len(d.messages)
    return d


@router.delete("/conversations/{cid}", status_code=204)
def delete_conversation(cid: str, bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    c = db.get(Conversation, cid)
    if not c or c.bot_id != bot.id:
        raise HTTPException(404, "Conversation not found")
    db.delete(c)
    db.commit()
