"""Document parsing + chunking (PDF, TXT, Markdown)."""
import io
import re

from pypdf import PdfReader

ALLOWED = {"pdf", "txt", "md", "markdown"}


def extract_text(filename: str, data: bytes) -> tuple[str, str]:
    """Returns (file_type, text)."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED:
        raise ValueError("Unsupported file type. Upload PDF, TXT or Markdown.")
    if ext == "pdf":
        reader = PdfReader(io.BytesIO(data))
        text = "\n\n".join((page.extract_text() or "") for page in reader.pages)
        return "pdf", text
    return ("md" if ext in ("md", "markdown") else "txt"), data.decode("utf-8", errors="ignore")


def chunk_text(text: str, size: int = 900, overlap: int = 150) -> list[str]:
    """Paragraph-aware sliding window chunker."""
    text = re.sub(r"[ \t]+", " ", text.replace("\r", ""))
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if not text:
        return []
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    chunks, current = [], ""
    for para in paragraphs:
        # very long paragraph: hard-split on sentences/characters
        while len(para) > size:
            cut = para.rfind(". ", 0, size)
            cut = cut + 1 if cut > size // 2 else size
            if current:
                chunks.append(current)
                current = ""
            chunks.append(para[:cut].strip())
            para = para[max(cut - overlap, 1):].strip() if len(para) - cut > overlap else para[cut:].strip()
        if len(current) + len(para) + 2 <= size:
            current = f"{current}\n\n{para}".strip()
        else:
            if current:
                chunks.append(current)
            tail = current[-overlap:] if current else ""
            current = f"{tail} {para}".strip() if tail and len(tail) + len(para) <= size else para
    if current:
        chunks.append(current)
    return [c for c in chunks if len(c) > 20]
