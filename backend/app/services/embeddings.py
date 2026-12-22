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


HF_REPO = "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/"
HF_FILES = {  # target file name in Chroma's model folder -> path in the HF repo
    "model.onnx": "onnx/model.onnx",
    "tokenizer.json": "tokenizer.json",
    "config.json": "config.json",
    "special_tokens_map.json": "special_tokens_map.json",
    "tokenizer_config.json": "tokenizer_config.json",
    "vocab.txt": "vocab.txt",
}


def _download_from_huggingface() -> None:
    """Fetch the same MiniLM model from the Hugging Face CDN (usually much faster than
    Chroma's default S3 bucket) straight into the folder Chroma loads it from.
    model.onnx is written last, and every file goes to a .part file first, so a
    half-finished download is never mistaken for a complete model."""
    import httpx

    token = get_settings().hf_token
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    MODEL_FILE.parent.mkdir(parents=True, exist_ok=True)
    for name in sorted(HF_FILES, key=lambda n: n == "model.onnx"):
        dest = MODEL_FILE.parent / name
        if dest.exists():
            continue
        part = dest.with_suffix(dest.suffix + ".part")
        with httpx.stream("GET", HF_REPO + HF_FILES[name], headers=headers, follow_redirects=True,
                          timeout=httpx.Timeout(30, read=60)) as r:
            r.raise_for_status()
            with open(part, "wb") as f:
                for chunk in r.iter_bytes(1 << 16):
                    f.write(chunk)
        part.replace(dest)
        log.info("downloaded %s", name)


def _download_model() -> None:
    global _onnx
    try:
        from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

        if not MODEL_FILE.exists():
            try:
                _download_from_huggingface()
            except Exception as exc:  # fall back to Chroma's own download below
                log.warning("Hugging Face download failed (%s) – trying Chroma's mirror", exc)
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
