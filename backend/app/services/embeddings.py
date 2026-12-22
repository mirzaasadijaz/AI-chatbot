"""Local embedding function (no API key needed).

Primary: Chroma's bundled ONNX *all-MiniLM-L6-v2* model (~80 MB, downloaded once, runs on CPU).
Fallback: a deterministic hashing embedder so the app works instantly and fully offline.

The model is downloaded ONCE in a background thread (behind a lock), so a slow connection
never blocks requests: until it is ready the hash embedder is used, and the vector store
re-embeds those collections automatically once the model is available.
"""
import hashlib
import logging
import math
import re
import threading
from pathlib import Path

from chromadb.api.types import Documents, EmbeddingFunction, Embeddings

from ..config import get_settings

log = logging.getLogger("embeddings")
DIM = 384
MODEL_FILE = Path.home() / ".cache" / "chroma" / "onnx_models" / "all-MiniLM-L6-v2" / "onnx" / "model.onnx"

_STOP = {"the", "a", "an", "is", "are", "of", "to", "and", "or", "in", "on", "for", "what", "how",
         "do", "does", "you", "your", "we", "our", "it", "this", "that", "with", "be", "can", "i"}


def _stem(tok: str) -> str:
    """Very light stemming so 'refunds'/'refund', 'shipping'/'ship' match."""
    for suf in ("ing", "ed", "es", "s"):
        if len(tok) > len(suf) + 2 and tok.endswith(suf):
            return tok[: -len(suf)]
    return tok


class HashEmbedding(EmbeddingFunction):
    """Bag-of-words feature hashing into a fixed-size, L2-normalised vector."""
    is_fallback = True

    def __init__(self) -> None:  # chroma wants an explicit __init__
        pass

    @staticmethod
    def name() -> str:
        return "kb_hash_embedding"

    def get_config(self) -> dict:
        return {}

    @staticmethod
    def build_from_config(config: dict) -> "HashEmbedding":
        return HashEmbedding()

    def __call__(self, input: Documents) -> Embeddings:
        out = []
        for text in input:
            vec = [0.0] * DIM
            for tok in re.findall(r"[a-z0-9]+", text.lower()):
                if tok in _STOP:
                    continue
                tok = _stem(tok)
                h = int(hashlib.md5(tok.encode()).hexdigest(), 16)
                vec[h % DIM] += 1.0 if (h >> 100) & 1 else -1.0
                vec[(h >> 20) % DIM] += 0.5
            norm = math.sqrt(sum(v * v for v in vec)) or 1.0
            out.append([v / norm for v in vec])
        return out


_hash = HashEmbedding()
_onnx = None
_lock = threading.Lock()
_download_started = False


def _download_model() -> None:
    global _onnx
    try:
        from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

        fn = DefaultEmbeddingFunction()
        fn(["warm-up"])  # downloads + extracts the model on first call
        _onnx = fn
        log.info("ONNX MiniLM embedding model ready")
    except Exception as exc:
        log.warning("Could not download the ONNX model (%s) – staying on hash embeddings", exc)


def start_model_download() -> None:
    """Kick off the one-time model download in the background (idempotent)."""
    global _download_started
    with _lock:
        if _download_started or get_settings().embedding_backend == "hash":
            return
        _download_started = True
    threading.Thread(target=_download_model, name="onnx-download", daemon=True).start()


def onnx_ready() -> bool:
    return _onnx is not None


def get_embedding_function():
    """MiniLM if available, otherwise the hash fallback (never blocks on a download)."""
    global _onnx
    if get_settings().embedding_backend == "hash":
        return _hash
    if _onnx is None and MODEL_FILE.exists():
        with _lock:
            if _onnx is None:
                from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
                _onnx = DefaultEmbeddingFunction()
    if _onnx is None:
        start_model_download()
        return _hash
    return _onnx
