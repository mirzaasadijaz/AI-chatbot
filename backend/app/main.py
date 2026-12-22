"""FastAPI application entry point."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import BASE_DIR, ROOT_DIR, get_settings
from .database import Base, engine
from .routers import admin, auth, bots, chat, documents, widget
from .services.embeddings import start_model_download
from .services.tracing import setup_langsmith

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
settings = get_settings()
STATIC_DIR = BASE_DIR / "static"
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    setup_langsmith()
    start_model_download()  # one-time background download of the local embedding model
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

# The widget runs on customers' websites, so any origin may call the API;
# the per-bot "allowed_origins" list is enforced inside the widget router.
app.add_middleware(CORSMiddleware, allow_origin_regex=r"https?://.*", allow_credentials=False,
                   allow_methods=["*"], allow_headers=["*"])

for r in (auth.router, bots.router, documents.router, chat.router, widget.router, admin.router):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name}


@app.get("/widget.js", include_in_schema=False)
def widget_js():
    return FileResponse(STATIC_DIR / "widget.js", media_type="application/javascript",
                        headers={"Cache-Control": "public, max-age=300"})


@app.get("/demo", include_in_schema=False)
def demo_page():
    return FileResponse(STATIC_DIR / "demo.html")


# Serve the built React dashboard (npm run build) from the same server, with SPA fallback.
if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404)
        file = FRONTEND_DIST / path
        return FileResponse(file if path and file.is_file() else FRONTEND_DIST / "index.html")
