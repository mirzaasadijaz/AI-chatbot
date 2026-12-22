# ✨ KnowledgeBot AI

**Multi-tenant RAG chatbot platform.** Upload company documents, get an AI chatbot that answers from them with citations, and embed it on any website with one `<script>` tag.

Built with **FastAPI · LangGraph · LangSmith · ChromaDB · React (Vite) · Framer Motion**.

---

## Features

| # | Feature | Where |
|---|---------|-------|
| 1 | Login & registration (JWT, bcrypt) | `backend/app/routers/auth.py` |
| 2 | Multi-project dashboard | `frontend/src/pages/Dashboard.jsx` |
| 3 | Separate knowledge per chatbot (one Chroma collection per bot) | `backend/app/services/vectorstore.py` |
| 4 | PDF / TXT / Markdown upload | `backend/app/routers/documents.py` |
| 5 | Local embeddings (ONNX MiniLM, no API key) | `backend/app/services/embeddings.py` |
| 6 | Semantic search + RAG answers via a **LangGraph** pipeline | `backend/app/services/rag_graph.py` |
| 7 | Widget key generation & rotation | `backend/app/routers/bots.py` |
| 8 | Copyable JavaScript embed code + live preview | `frontend/src/components/Embed.jsx` |
| 9 | Chat history & **live** conversation monitoring | `frontend/src/components/Conversations.jsx` |
| 10 | Multiple LLM providers: **Groq, Gemini, Hugging Face** (+ offline mode) | `backend/app/services/llm.py` |
| 11 | Usage limits & admin monitoring | `backend/app/services/usage.py`, `routers/admin.py` |
| ★ | **LangSmith** tracing of every RAG run | `backend/app/services/tracing.py` |

## RAG pipeline (LangGraph)

```
START → condense → retrieve → grade → generate → END
```
- **condense** – rewrites follow-up questions into standalone queries using chat history
- **retrieve** – semantic search in the bot's private ChromaDB collection
- **grade** – drops weak matches and builds the citation list
- **generate** – streams a grounded answer token by token (Server-Sent Events)

## Quick start (local)

**Requirements:** Python 3.12 and Node 20 or newer.

```bash
# 1. backend
python -m venv .venv
.venv\Scripts\activate          # Windows  (source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
copy .env.example .env          # then add GROQ_API_KEY / GEMINI_API_KEY / HF_TOKEN / LANGSMITH_API_KEY
cd backend
uvicorn app.main:app --reload --port 8000

# 2. frontend (new terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

The first account you register becomes the **platform admin**.
With no LLM key set, bots still work in **offline extractive mode**: they return the most relevant document passages.

### Free API keys
- Groq: https://console.groq.com/keys
- Gemini: https://aistudio.google.com/apikey
- Hugging Face: https://huggingface.co/settings/tokens
- LangSmith: https://smith.langchain.com → Settings → API Keys

## Embed on any website

```html
<script src="http://localhost:8000/widget.js" data-key="kb_your_widget_key" async></script>
```
Optional: `data-position="left"`, `data-open="true"`. Try it at `http://localhost:8000/demo?key=kb_...`.

## Docker (PostgreSQL + app)

```bash
docker compose up --build       # http://localhost:8000
```

## Tests

```bash
cd backend
pytest -q
```

## Project structure

```
backend/
  app/
    main.py            FastAPI app, routers, static widget + SPA serving
    config.py          settings from .env
    database.py        SQLAlchemy engine/session
    models.py          User, Bot, Document, Conversation, Message
    schemas.py         Pydantic request/response models
    security.py        bcrypt + JWT
    deps.py            auth & tenant-isolation dependencies
    routers/           auth, bots, documents, chat, widget, admin
    services/          ingest, embeddings, vectorstore, llm, rag_graph, chat, usage, tracing
  static/widget.js     embeddable chat widget (Shadow DOM)
  static/demo.html     fake customer site to test the widget
  tests/               end-to-end API tests
frontend/
  src/pages/           Landing, Auth, Dashboard, BotPage, Admin
  src/components/      AppShell, ChatPanel, Knowledge, Embed, Conversations, Settings, ui
  src/styles.css       design system (aurora / glass theme)
sample_docs/           demo knowledge to upload
```

---
Built by **Mirza Asad Ijaz**.
