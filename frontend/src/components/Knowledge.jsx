import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, CloudUpload, Database, Loader2, Trash2, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, fmtBytes, timeAgo } from "../api";
import { Empty } from "./ui";

export default function Knowledge({ bot, onChange }) {
  const [docs, setDocs] = useState(null);
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const load = useCallback(() => api(`/api/bots/${bot.id}/documents`).then(setDocs), [bot.id]);
  useEffect(() => { load(); }, [load]);
  // poll while something is still being indexed
  useEffect(() => {
    if (!docs?.some((d) => d.status === "processing")) return;
    const t = setInterval(() => load().then(onChange), 1500);
    return () => clearInterval(t);
  }, [docs, load, onChange]);

  async function upload(files) {
    if (!files?.length) return;
    const form = new FormData();
    [...files].forEach((f) => form.append("files", f));
    setUploading(true);
    try {
      await api(`/api/bots/${bot.id}/documents`, { method: "POST", form });
      toast.success(`${files.length} file${files.length > 1 ? "s" : ""} uploaded — indexing…`);
      await load(); onChange?.();
    } catch (e) { toast.error(e.message); } finally { setUploading(false); }
  }

  async function remove(d) {
    if (!confirm(`Delete "${d.filename}" from the knowledge base?`)) return;
    await api(`/api/bots/${bot.id}/documents/${d.id}`, { method: "DELETE" });
    toast.success("Document removed"); load(); onChange?.();
  }

  const chunks = docs?.reduce((a, d) => a + d.chunk_count, 0) ?? 0;

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) 300px", alignItems: "start" }}>
      <div className="stack" style={{ gap: 18 }}>
        <div className={`dropzone ${drag ? "drag" : ""}`} onClick={() => inputRef.current.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
          <input ref={inputRef} type="file" multiple hidden accept=".pdf,.txt,.md,.markdown" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
          <div className="dz-ico">{uploading ? <Loader2 size={28} color="#fff" className="spin" /> : <CloudUpload size={28} color="#fff" />}</div>
          <h3 style={{ fontSize: 19 }}>{drag ? "Drop to upload ✨" : "Drag & drop your documents"}</h3>
          <p className="text-2" style={{ margin: "6px 0 14px" }}>or click to browse · PDF, TXT, Markdown</p>
          <div className="row" style={{ justifyContent: "center" }}><span className="file-ico pdf" style={{ width: 44, height: 30 }}>PDF</span><span className="file-ico md" style={{ width: 44, height: 30 }}>MD</span><span className="file-ico txt" style={{ width: 44, height: 30 }}>TXT</span></div>
        </div>

        <div className="card pad">
          <div className="row between" style={{ marginBottom: 14 }}><h3 style={{ fontSize: 17 }}>Documents</h3><span className="muted" style={{ fontSize: 13 }}>{docs?.length ?? 0} files</span></div>
          {!docs ? <div className="skeleton" style={{ height: 120 }} /> : docs.length === 0 ? (
            <Empty icon={Database} title="No knowledge yet" text="Upload your first document so the bot has something to learn from." />
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              <AnimatePresence initial={false}>
                {docs.map((d) => (
                  <motion.div key={d.id} layout initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20, height: 0 }} className="doc-row">
                    <div className={`file-ico ${d.file_type === "pdf" ? "pdf" : d.file_type === "txt" ? "txt" : "md"}`}>{d.file_type.toUpperCase().slice(0, 3)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.filename}</div>
                      <div className="muted" style={{ fontSize: 12.5 }}>{fmtBytes(d.size_bytes)} · {d.chunk_count} chunks · {timeAgo(d.created_at)}{d.error && <span style={{ color: "var(--red)" }}> · {d.error}</span>}</div>
                    </div>
                    {d.status === "ready" && <span className="badge green"><CheckCircle2 size={13} /> Indexed</span>}
                    {d.status === "processing" && <span className="badge amber"><Loader2 size={13} className="spin" /> Indexing</span>}
                    {d.status === "failed" && <span className="badge red"><XCircle size={13} /> Failed</span>}
                    <button className="btn ghost icon sm" onClick={() => remove(d)} title="Delete"><Trash2 size={15} /></button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      <div className="stack" style={{ gap: 14 }}>
        <div className="card pad">
          <div className="muted" style={{ fontSize: 12.5, fontWeight: 600 }}>Knowledge base</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-.03em" }} className="grad-text">{chunks}</div>
          <div className="text-2" style={{ fontSize: 13 }}>searchable chunks embedded</div>
        </div>
        <div className="card pad" style={{ fontSize: 13.5 }}>
          <b>How indexing works</b>
          <ol className="text-2" style={{ paddingLeft: 18, margin: "10px 0 0", lineHeight: 1.8 }}>
            <li>Text is extracted from your file</li><li>Split into overlapping chunks</li><li>Embedded locally (MiniLM ONNX)</li><li>Stored in this bot's private ChromaDB collection</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
