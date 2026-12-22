"""Reusable FastAPI dependencies (current user, admin guard, ownership checks)."""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import Bot, User
from .security import decode_token

bearer = HTTPBearer(auto_error=False)


def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)
) -> User:
    user_id = decode_token(creds.credentials) if creds else None
    user = db.get(User, user_id) if user_id else None
    if not user or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    return user


def admin_user(user: User = Depends(current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin only")
    return user


def owned_bot(bot_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)) -> Bot:
    """Tenant isolation: a user can only touch their own bots."""
    bot = db.get(Bot, bot_id)
    if not bot or bot.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chatbot not found")
    return bot
