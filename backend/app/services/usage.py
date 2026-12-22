"""Basic plan limits (free tier) – enforced per tenant."""
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Bot, Conversation, Document, Message, User


def month_start() -> datetime:
    now = datetime.now(timezone.utc)
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def messages_this_month(db: Session, user_id: str) -> int:
    q = (select(func.count(Message.id)).join(Conversation).join(Bot)
         .where(Bot.owner_id == user_id, Message.role == "user", Message.created_at >= month_start()))
    return db.scalar(q) or 0


def usage_for(db: Session, user: User) -> dict:
    s = get_settings()
    bots = db.scalar(select(func.count(Bot.id)).where(Bot.owner_id == user.id)) or 0
    docs = db.scalar(select(func.count(Document.id)).join(Bot).where(Bot.owner_id == user.id)) or 0
    return {
        "bots": bots, "max_bots": s.free_max_bots,
        "documents": docs, "max_docs_per_bot": s.free_max_docs_per_bot,
        "messages_this_month": messages_this_month(db, user.id), "monthly_messages": s.free_monthly_messages,
        "unlimited": user.is_admin,
    }


def check_bot_limit(db: Session, user: User) -> None:
    if user.is_admin:
        return
    if (db.scalar(select(func.count(Bot.id)).where(Bot.owner_id == user.id)) or 0) >= get_settings().free_max_bots:
        raise HTTPException(403, "Chatbot limit reached for your plan")


def check_doc_limit(db: Session, user: User, bot: Bot) -> None:
    if user.is_admin:
        return
    if (db.scalar(select(func.count(Document.id)).where(Document.bot_id == bot.id)) or 0) >= get_settings().free_max_docs_per_bot:
        raise HTTPException(403, "Document limit reached for this chatbot")


def message_quota_ok(db: Session, owner: User) -> bool:
    return owner.is_admin or messages_this_month(db, owner.id) < get_settings().free_monthly_messages
