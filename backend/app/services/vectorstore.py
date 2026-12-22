"""ChromaDB wrapper. One collection per chatbot => strict knowledge separation.

Collections are named per embedder (`bot_<id>` for MiniLM, `bot_<id>_hash` for the fallback)
because vectors from different models can't be mixed. When MiniLM becomes available, a bot's
hash collection is migrated (re-embedded from the stored chunk text) on first access.
"""
import logging
import threading

import chromadb

from ..config import get_settings
from .embeddings import get_embedding_function

log = logging.getLogger("vectorstore")
_client = None
_migrate_lock = threading.Lock()


def _get_client():
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(path=str(get_settings().data_dir / "chroma"))
    return _client


def _names(bot_id: str) -> tuple[str, str]:
    return f"bot_{bot_id}", f"bot_{bot_id}_hash"


def _collection(bot_id: str):
    fn = get_embedding_function()
    main, hashed = _names(bot_id)
    is_hash = getattr(fn, "is_fallback", False)
    client = _get_client()
    # Cosine distance => similarity = 1 - distance
    col = client.get_or_create_collection(name=hashed if is_hash else main, embedding_function=fn,
                                          metadata={"hnsw:space": "cosine"})
    if not is_hash:
        _migrate_from_hash(client, col, hashed)
    return col


def _migrate_from_hash(client, col, hashed_name: str) -> None:
    with _migrate_lock:
        try:
            old = client.get_collection(hashed_name)
        except Exception:
            return
        data = old.get(include=["documents", "metadatas"])
        for i in range(0, len(data["ids"]), 64):
            col.upsert(ids=data["ids"][i:i + 64], documents=data["documents"][i:i + 64],
                       metadatas=data["metadatas"][i:i + 64])
        client.delete_collection(hashed_name)
        log.info("Re-embedded %d chunks into %s with MiniLM", len(data["ids"]), col.name)


def add_chunks(bot_id: str, doc_id: str, filename: str, chunks: list[str]) -> None:
    if not chunks:
        return
    col = _collection(bot_id)
    for i in range(0, len(chunks), 64):  # batch to keep memory low
        batch = chunks[i : i + 64]
        col.add(
            ids=[f"{doc_id}:{i + j}" for j in range(len(batch))],
            documents=batch,
            metadatas=[{"doc_id": doc_id, "filename": filename, "chunk": i + j} for j in range(len(batch))],
        )


def search(bot_id: str, query: str, k: int = 5) -> list[dict]:
    col = _collection(bot_id)
    if col.count() == 0:
        return []
    res = col.query(query_texts=[query], n_results=min(k, col.count()))
    hits = []
    for text, meta, dist in zip(res["documents"][0], res["metadatas"][0], res["distances"][0]):
        hits.append({"text": text, "filename": meta["filename"], "doc_id": meta["doc_id"],
                     "chunk": meta["chunk"], "score": round(1 - float(dist), 4)})
    return hits


def delete_document(bot_id: str, doc_id: str) -> None:
    for name in _names(bot_id):
        try:
            _get_client().get_collection(name).delete(where={"doc_id": doc_id})
        except Exception:
            pass


def delete_bot(bot_id: str) -> None:
    for name in _names(bot_id):
        try:
            _get_client().delete_collection(name)
        except Exception:
            pass
