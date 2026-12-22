import { AnimatePresence, motion } from "framer-motion";
import { FileText, RotateCcw, Send, Square, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { streamSSE } from "../api";
import { botGradient } from "./ui";

const SUGGESTIONS = ["What is this company about?", "Summarize the key policies", "What are the prices?", "How can I contact support?"];

export function Bubble({ m, bot, streaming }) {
  const isUser = m.role === "user";
  return (
    <motion.div className={`msg ${isUser ? "user" : "bot"}`} initial={{ opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 320, damping: 28 }}>
      <div className="m-ava" style={{ background: isUser ? "var(--grad-cool)" : botGradient(bot.theme_color) }}>{isUser ? "You"[0] : bot.name[0].toUpperCase()}</div>
      <div style={{ minWidth: 0 }}>
        <div className={`bubble ${streaming ? "streaming" : ""}`}>
          {isUser ? m.content : m.content ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
            : <span className="typing"><i /><i /><i /></span>}
        </div>
        {!isUser && m.sources?.length > 0 && (
          <div className="sources">{m.sources.map((s) => <span key={s.doc_id} className="source-chip" title={s.snippet}><FileText size={12} /> {s.filename} · {Math.round(s.score * 100)}%</span>)}</div>
        )}
        {!isUser && (m.latency_ms > 0) && <div className="msg-meta"><span><Zap size={11} /> {(m.latency_ms / 1000).toFixed(1)}s</span>{m.provider && <span>via {m.provider}</span>}</div>}
      </div>
    </motion.div>
  );
}

export default function ChatPanel({ bot }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [cid, setCid] = useState(null);
  const bodyRef = useRef(null);
  const abortRef = useRef(null);
  const taRef = useRef(null);

  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);

  async function send(text) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    setInput(""); setBusy(true);
    if (taRef.current) taRef.current.style.height = "auto";
    setMessages((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "", sources: [] }]);
    const patch = (fn) => setMessages((m) => { const c = [...m]; c[c.length - 1] = fn(c[c.length - 1]); return c; });
    abortRef.current = new AbortController();
    try {
      await streamSSE(`/api/bots/${bot.id}/chat`, { message: q, conversation_id: cid }, (ev, d) => {
        if (ev === "meta") setCid(d.conversation_id);
        if (ev === "token") patch((x) => ({ ...x, content: x.content + d.text }));
        if (ev === "done") patch((x) => ({ ...x, sources: d.sources, latency_ms: d.latency_ms, provider: d.provider }));
        if (ev === "error") patch((x) => ({ ...x, content: "⚠️ " + d.message }));
      }, abortRef.current.signal);
    } catch (e) {
      if (e.name !== "AbortError") { toast.error(e.message); patch((x) => ({ ...x, content: x.content || "⚠️ " + e.message })); }
    } finally { setBusy(false); }
  }

  return (
    <div className="card chat">
      <div className="chat-head">
        <div className="m-ava" style={{ width: 40, height: 40, borderRadius: 13, background: botGradient(bot.theme_color), display: "grid", placeItems: "center", fontWeight: 800 }}>{bot.name[0].toUpperCase()}</div>
        <div style={{ flex: 1 }}><b>{bot.name}</b><div className="muted" style={{ fontSize: 12.5 }}>Playground · test answers before going live</div></div>
        <span className="badge violet">{bot.provider}{bot.model ? ` · ${bot.model}` : ""}</span>
        <button className="btn sm" onClick={() => { abortRef.current?.abort(); setMessages([]); setCid(null); }}><RotateCcw size={14} /> Reset</button>
      </div>

      <div className="chat-body" ref={bodyRef}>
        {messages.length === 0 ? (
          <div style={{ margin: "auto", textAlign: "center", maxWidth: 520 }}>
            <motion.div initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }}
              style={{ width: 78, height: 78, margin: "0 auto 18px", borderRadius: 24, background: botGradient(bot.theme_color), display: "grid", placeItems: "center", fontSize: 32, fontWeight: 800, boxShadow: `0 20px 50px -14px ${bot.theme_color}` }}>
              {bot.name[0].toUpperCase()}
            </motion.div>
            <h2 style={{ fontSize: 24 }}>Chat with <span className="grad-text">{bot.name}</span></h2>
            <p className="text-2">{bot.welcome_message}</p>
            <div className="suggestions">{SUGGESTIONS.map((s) => <button key={s} className="suggestion" onClick={() => send(s)}>{s}</button>)}</div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((m, i) => <Bubble key={i} m={m} bot={bot} streaming={busy && i === messages.length - 1 && m.content} />)}
          </AnimatePresence>
        )}
      </div>

      <div className="composer">
        <div className="composer-box">
          <textarea ref={taRef} rows={1} value={input} placeholder={`Message ${bot.name}…`}
            onChange={(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px"; }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          {busy ? <button className="btn icon" onClick={() => abortRef.current?.abort()} title="Stop"><Square size={16} /></button>
            : <button className="btn primary icon" disabled={!input.trim()} onClick={() => send()}><Send size={17} /></button>}
        </div>
        <div className="muted" style={{ fontSize: 11.5, textAlign: "center", marginTop: 8 }}>Enter to send · Shift+Enter for new line · Answers are grounded in your uploaded documents</div>
      </div>
    </div>
  );
}
