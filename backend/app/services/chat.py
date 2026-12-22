"""Conversation orchestration: persistence + RAG streaming as Server-Sent Events."""
import json
import time
from datetime import datetime, timezone

from ..database import SessionLocal
from ..models import Bot, Conversation, Message, User
from .rag_graph import run_rag_stream
from .usage import message_quota_ok


def sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def bot_dict(bot: Bot) -> dict:
    return {"id": bot.id, "name": bot.name, "provider": bot.provider, "model": bot.model,
            "system_prompt": bot.system_prompt}


async def stream_chat(bot_id: str, message: str, conversation_id: str | None,
                      visitor_id: str = "", source: str = "widget", origin: str = ""):
    """Yields SSE strings: meta -> token* -> done (or error)."""
    started = time.perf_counter()
    db = SessionLocal()
    try:
        bot = db.get(Bot, bot_id)
        owner = db.get(User, bot.owner_id)
        if not message_quota_ok(db, owner):
            yield sse("error", {"message": "This assistant has reached its monthly message limit."})
            return

        convo = db.get(Conversation, conversation_id) if conversation_id else None
        if not convo or convo.bot_id != bot.id:
            convo = Conversation(bot_id=bot.id, visitor_id=visitor_id[:64], source=source, origin=origin[:255])
            db.add(convo)
            db.flush()
        history = [{"role": m.role, "content": m.content} for m in convo.messages][-10:]
        db.add(Message(conversation_id=convo.id, role="user", content=message))
        convo.updated_at = datetime.now(timezone.utc)
        db.commit()
        bot_info, convo_id = bot_dict(bot), convo.id
    finally:
        db.close()

    yield sse("meta", {"conversation_id": convo_id})

    final: dict = {}
    try:
        async for kind, payload in run_rag_stream(bot_info, message, history):
            if kind == "token":
                yield sse("token", {"text": payload})
            else:
                final = payload
    except Exception as exc:  # never leave the client hanging
        final = {"answer": f"Sorry, something went wrong ({type(exc).__name__}).", "sources": []}
        yield sse("token", {"text": final["answer"]})

    latency = int((time.perf_counter() - started) * 1000)
    sources = final.get("sources", [])
    db = SessionLocal()
    try:
        db.add(Message(conversation_id=convo_id, role="assistant", content=final.get("answer", ""),
                       sources=sources, latency_ms=latency))
        c = db.get(Conversation, convo_id)
        c.updated_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()
    yield sse("done", {"sources": sources, "latency_ms": latency, "provider": final.get("provider_used", "")})
