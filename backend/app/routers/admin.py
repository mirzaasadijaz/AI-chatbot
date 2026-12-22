"""Platform admin monitoring (first registered user is admin)."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import admin_user
from ..models import Bot, Conversation, Document, Message, User
from ..services.usage import messages_this_month

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(admin_user)])


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    count = lambda m: db.scalar(select(func.count()).select_from(m)) or 0  # noqa: E731
    return {"users": count(User), "bots": count(Bot), "documents": count(Document),
            "conversations": count(Conversation), "messages": count(Message)}


@router.get("/users")
def users(db: Session = Depends(get_db)):
    out = []
    for u in db.scalars(select(User).order_by(User.created_at.desc())).all():
        out.append({"id": u.id, "name": u.name, "email": u.email, "is_admin": u.is_admin,
                    "is_active": u.is_active, "created_at": u.created_at,
                    "bots": db.scalar(select(func.count(Bot.id)).where(Bot.owner_id == u.id)) or 0,
                    "messages_this_month": messages_this_month(db, u.id)})
    return out


@router.post("/users/{user_id}/toggle-active")
def toggle_active(user_id: str, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(404, "User not found")
    if u.id == me.id:
        raise HTTPException(400, "You cannot deactivate yourself")
    u.is_active = not u.is_active
    db.commit()
    return {"id": u.id, "is_active": u.is_active}
