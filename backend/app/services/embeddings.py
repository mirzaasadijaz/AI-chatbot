"""Local embedding function (no API key needed).

Primary: Chroma's bundled ONNX *all-MiniLM-L6-v2* model (downloaded once, ~80 MB, runs on CPU).
Fallback: a deterministic hashing embedder so the app still works fully offline
(lower quality, but good enough for keyword-ish retrieval and for tests).
"""
import hashlib
import logging
import math
import re

from chromadb.api.types import Documents, EmbeddingFunction, Embeddings

log = logging.getLogger("embeddings")
DIM = 384


class HashEmbedding(EmbeddingFunction):
    """Bag-of-words feature hashing into a fixed-size, L2-normalised vector."""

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
                h = int(hashlib.md5(tok.encode()).hexdigest(), 16)
                vec[h % DIM] += 1.0 if (h >> 100) & 1 else -1.0
                vec[(h >> 20) % DIM] += 0.5
            norm = math.sqrt(sum(v * v for v in vec)) or 1.0
            out.append([v / norm for v in vec])
        return out


_fn = None


def get_embedding_function():
    global _fn
    if _fn is None:
        try:
            from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

            fn = DefaultEmbeddingFunction()
            fn(["warm-up"])  # triggers the model download on first run
            _fn = fn
            log.info("Using local ONNX MiniLM embeddings")
        except Exception as exc:  # offline / download blocked
            log.warning("ONNX embeddings unavailable (%s) – using hash fallback", exc)
            _fn = HashEmbedding()
    return _fn
