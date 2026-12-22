from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import current_user, owned_bot
from ..models import Bot, Conversation, Document, Message, User, _widget_key
from ..schemas import BotCreate, BotOut, BotUpdate
from ..services import vectorstore
from ..services.llm import available_providers
from ..services.usage import check_bot_limit, usage_for

router = APIRouter(prefix="/api", tags=["bots"])


def _out(db: Session, bot: Bot) -> BotOut:
    out = BotOut.model_validate(bot)
    out.document_count = db.scalar(select(func.count(Document.id)).where(Document.bot_id == bot.id)) or 0
    out.conversation_count = db.scalar(select(func.count(Conversation.id)).where(Conversation.bot_id == bot.id)) or 0
    return out


@router.get("/providers")
def providers():
    return available_providers()


@router.get("/usage")
def usage(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return usage_for(db, user)


@router.get("/bots", response_model=list[BotOut])
def list_bots(user: User = Depends(current_user), db: Session = Depends(get_db)):
    bots = db.scalars(select(Bot).where(Bot.owner_id == user.id).order_by(Bot.created_at.desc())).all()
    return [_out(db, b) for b in bots]


@router.post("/bots", response_model=BotOut, status_code=201)
def create_bot(data: BotCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    check_bot_limit(db, user)
    fields = data.model_dump()
    fields["provider"] = fields["provider"] or get_settings().default_provider
    bot = Bot(owner_id=user.id, **fields)
    db.add(bot)
    db.commit()
    return _out(db, bot)


@router.get("/bots/{bot_id}", response_model=BotOut)
def get_bot(bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    return _out(db, bot)


@router.patch("/bots/{bot_id}", response_model=BotOut)
def update_bot(data: BotUpdate, bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(bot, k, v)
    db.commit()
    return _out(db, bot)


@router.post("/bots/{bot_id}/regenerate-key", response_model=BotOut)
def regenerate_key(bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    bot.widget_key = _widget_key()
    db.commit()
    return _out(db, bot)


@router.delete("/bots/{bot_id}", status_code=204)
def delete_bot(bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    vectorstore.delete_bot(bot.id)
    db.delete(bot)
    db.commit()


@router.get("/bots/{bot_id}/stats")
def bot_stats(bot: Bot = Depends(owned_bot), db: Session = Depends(get_db)):
    msgs = select(Message).join(Conversation).where(Conversation.bot_id == bot.id)
    total = db.scalar(select(func.count()).select_from(msgs.subquery())) or 0
    avg = db.scalar(select(func.avg(Message.latency_ms)).join(Conversation)
                    .where(Conversation.bot_id == bot.id, Message.role == "assistant")) or 0
    # messages per day (last 14 days) for the sparkline chart
    rows = db.execute(select(Message.created_at).join(Conversation)
                      .where(Conversation.bot_id == bot.id, Message.role == "user")).scalars().all()
    from collections import Counter
    from datetime import datetime, timedelta, timezone
    today = datetime.now(timezone.utc).date()
    counts = Counter(r.date() for r in rows)
    series = [{"date": (today - timedelta(days=i)).isoformat(), "count": counts.get(today - timedelta(days=i), 0)}
              for i in range(13, -1, -1)]
    return {"messages": total, "avg_latency_ms": int(avg), "series": series}
