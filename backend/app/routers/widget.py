"""PUBLIC endpoints used by the embeddable widget (auth = widget key + optional origin allow-list)."""
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Bot
from ..schemas import ChatIn
from ..services.chat import stream_chat
from .chat import SSE_HEADERS

router = APIRouter(prefix="/api/widget", tags=["widget"])


def _bot_for_key(key: str, request: Request, db: Session) -> Bot:
    bot = db.scalar(select(Bot).where(Bot.widget_key == key))
    if not bot or not bot.is_active:
        raise HTTPException(404, "Invalid or inactive widget key")
    allowed = [o.strip().lower() for o in bot.allowed_origins.split(",") if o.strip()]
    if allowed:
        origin = request.headers.get("origin") or request.headers.get("referer") or ""
        host = urlparse(origin).netloc.lower()
        if not any(host == a or host.endswith("." + a) or origin.lower().startswith(a) for a in allowed):
            raise HTTPException(403, "This website is not allowed to use this chatbot")
    return bot


@router.get("/{key}/config")
def widget_config(key: str, request: Request, db: Session = Depends(get_db)):
    bot = _bot_for_key(key, request, db)
    return {"name": bot.name, "welcome_message": bot.welcome_message, "theme_color": bot.theme_color,
            "description": bot.description}


@router.post("/{key}/chat")
async def widget_chat(key: str, data: ChatIn, request: Request, db: Session = Depends(get_db)):
    bot = _bot_for_key(key, request, db)
    origin = request.headers.get("origin") or request.headers.get("referer") or ""
    gen = stream_chat(bot.id, data.message, data.conversation_id, data.visitor_id, "widget", origin)
    return StreamingResponse(gen, media_type="text/event-stream", headers=SSE_HEADERS)
