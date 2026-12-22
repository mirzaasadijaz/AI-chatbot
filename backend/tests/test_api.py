"""End-to-end API test: register -> create bot -> upload doc -> chat (offline mode) -> widget."""
import os
import tempfile

tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{tmp}/test.db"
for k in ("GROQ_API_KEY", "GEMINI_API_KEY", "HF_TOKEN"):
    os.environ[k] = ""          # force offline extractive mode: no network calls
os.environ["LANGSMITH_TRACING"] = "false"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services import embeddings  # noqa: E402

embeddings._fn = embeddings.HashEmbedding()  # skip the ONNX model download in tests

DOC = (b"# Acme\n\nAcme ships worldwide. Refunds are accepted within 30 days of delivery.\n\n"
       b"Support hours are Monday to Friday, 9 to 6.")


def events(text: str) -> list[str]:
    return [line[7:] for line in text.splitlines() if line.startswith("event: ")]


def test_full_flow():
    with TestClient(app) as c:
        r = c.post("/api/auth/register", json={"name": "Asad", "email": "a@x.com", "password": "secret1"})
        assert r.status_code == 201 and r.json()["user"]["is_admin"] is True
        h = {"Authorization": f"Bearer {r.json()['access_token']}"}

        bot = c.post("/api/bots", json={"name": "Acme Bot"}, headers=h).json()
        r = c.post(f"/api/bots/{bot['id']}/documents", headers=h, files={"files": ("faq.md", DOC, "text/markdown")})
        assert r.status_code == 201
        docs = c.get(f"/api/bots/{bot['id']}/documents", headers=h).json()
        assert docs[0]["status"] == "ready" and docs[0]["chunk_count"] >= 1

        r = c.post(f"/api/bots/{bot['id']}/chat", headers=h, json={"message": "What is the refund policy?"})
        ev = events(r.text)
        assert ev[0] == "meta" and "token" in ev and ev[-1] == "done"
        assert "30 days" in r.text

        # public widget
        assert c.get(f"/api/widget/{bot['widget_key']}/config").json()["name"] == "Acme Bot"
        r = c.post(f"/api/widget/{bot['widget_key']}/chat", json={"message": "support hours?", "visitor_id": "v1"})
        assert events(r.text)[-1] == "done"
        assert c.get("/api/widget/kb_wrong/config").status_code == 404

        convos = c.get(f"/api/bots/{bot['id']}/conversations", headers=h).json()
        assert len(convos) == 2
        assert c.get("/api/admin/stats", headers=h).json()["messages"] == 4


def test_tenant_isolation():
    with TestClient(app) as c:
        t1 = c.post("/api/auth/register", json={"name": "U1", "email": "u1@x.com", "password": "secret1"}).json()
        t2 = c.post("/api/auth/register", json={"name": "U2", "email": "u2@x.com", "password": "secret1"}).json()
        h1 = {"Authorization": f"Bearer {t1['access_token']}"}
        h2 = {"Authorization": f"Bearer {t2['access_token']}"}
        bot = c.post("/api/bots", json={"name": "Private"}, headers=h1).json()
        assert c.get(f"/api/bots/{bot['id']}", headers=h2).status_code == 404
        assert c.get("/api/admin/stats", headers=h2).status_code == 403


def test_chunker():
    from app.services.ingest import chunk_text
    chunks = chunk_text("Hello world. " * 400, size=500, overlap=80)
    assert len(chunks) > 5 and all(len(ch) <= 520 for ch in chunks)
