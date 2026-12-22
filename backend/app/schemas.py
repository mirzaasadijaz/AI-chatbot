"""Pydantic request / response models."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- auth ----------
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: str
    name: str
    email: str
    is_admin: bool
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- bots ----------
class BotCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=500)
    provider: str | None = None
    model: str = ""
    system_prompt: str = ""
    welcome_message: str = "Hi! Ask me anything about our documents."
    theme_color: str = "#7c5cff"


class BotUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    provider: str | None = None
    model: str | None = None
    system_prompt: str | None = None
    welcome_message: str | None = Field(default=None, max_length=400)
    theme_color: str | None = Field(default=None, max_length=16)
    allowed_origins: str | None = Field(default=None, max_length=1000)
    is_active: bool | None = None


class BotOut(ORM):
    id: str
    name: str
    description: str
    widget_key: str
    provider: str
    model: str
    system_prompt: str
    welcome_message: str
    theme_color: str
    allowed_origins: str
    is_active: bool
    created_at: datetime
    document_count: int = 0
    conversation_count: int = 0


class DocumentOut(ORM):
    id: str
    filename: str
    file_type: str
    size_bytes: int
    chunk_count: int
    status: str
    error: str
    created_at: datetime


# ---------- chat ----------
class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: str | None = None
    visitor_id: str = ""


class MessageOut(ORM):
    id: int
    role: str
    content: str
    sources: list = []
    latency_ms: int
    created_at: datetime


class ConversationOut(ORM):
    id: str
    visitor_id: str
    source: str
    origin: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    preview: str = ""


class ConversationDetail(ConversationOut):
    messages: list[MessageOut] = []
