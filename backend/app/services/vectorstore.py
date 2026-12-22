"""ChromaDB wrapper. One collection per chatbot => strict knowledge separation."""
import chromadb

from ..config import get_settings
from .embeddings import get_embedding_function

_client = None


def _get_client():
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(path=str(get_settings().data_dir / "chroma"))
    return _client


def _collection(bot_id: str):
    # Cosine distance => similarity = 1 - distance
    return _get_client().get_or_create_collection(
        name=f"bot_{bot_id}", embedding_function=get_embedding_function(),
        metadata={"hnsw:space": "cosine"},
    )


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
    _collection(bot_id).delete(where={"doc_id": doc_id})


def delete_bot(bot_id: str) -> None:
    try:
        _get_client().delete_collection(f"bot_{bot_id}")
    except Exception:
        pass
