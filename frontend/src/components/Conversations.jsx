import { AnimatePresence, motion } from "framer-motion";
import { Globe, MessagesSquare, Radio, Trash2, User } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo } from "../api";
import { Bubble } from "./ChatPanel";
import { Empty, Toggle } from "./ui";

/** Conversation history + live monitor (polls every 3s for updated conversations). */
export default function Conversations({ bot }) {
  const [list, setList] = useState(null);
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);
  const [live, setLive] = useState(true);
  const [flash, setFlash] = useState({});
  const lastRef = useRef({});
  const bodyRef = useRef(null);

  const loadList = useCallback(async () => {
    const rows = await api(`/api/bots/${bot.id}/conversations`);
    const changed = {};
    rows.forEach((r) => { if (lastRef.current[r.id] && lastRef.current[r.id] !== r.updated_at) changed[r.id] = Date.now(); lastRef.current[r.id] = r.updated_at; });
    if (Object.keys(changed).length) setFlash((f) => ({ ...f, ...changed }));
    setList(rows);
    return rows;
  }, [bot.id]);

  const loadDetail = useCallback(async (id) => { if (id) setDetail(await api(`/api/bots/${bot.id}/conversations/${id}`)); }, [bot.id]);

  useEffect(() => { loadList().then((r) => r[0] && setSel((s) => s ?? r[0].id)); }, [loadList]);
  useEffect(() => { loadDetail(sel); }, [sel, loadDetail]);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => { loadList(); loadDetail(sel); }, 3000);
    return () => clearInterval(t);
  }, [live, sel, loadList, loadDetail]);
  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" }); }, [detail?.messages?.length]);

  async function remove() {
    if (!confirm("Delete this conversation?")) return;
    await api(`/api/bots/${bot.id}/conversations/${sel}`, { method: "DELETE" });
    toast.success("Conversation deleted"); setSel(null); setDetail(null); loadList();
  }

  const isActive = (c) => Date.now() - new Date(c.updated_at + (c.updated_at.endsWith("Z") ? "" : "Z")) < 120000;

  if (list && list.length === 0) return (
    <div className="card"><Empty icon={MessagesSquare} title="No conversations yet" text="Once visitors start chatting with your widget (or you test it in the Playground), conversations show up here in real time." /></div>
  );

  return (
    <div className="convo-layout">
      <div className="card" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div className="row between" style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)" }}>
          <div className="row" style={{ gap: 8 }}><Radio size={16} color={live ? "#3ee58f" : "var(--muted)"} /><b style={{ fontSize: 14 }}>Live monitor</b></div>
          <Toggle on={live} onChange={setLive} />
        </div>
        <div className="convo-list">
          {!list ? [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 62, marginBottom: 6 }} />) :
            list.map((c) => (
              <div key={c.id + (flash[c.id] || "")} className={`convo-item ${sel === c.id ? "active" : ""} ${flash[c.id] ? "flash" : ""}`} onClick={() => setSel(c.id)}>
                <div className="row between">
                  <div className="row" style={{ gap: 8, fontSize: 13, fontWeight: 700 }}>
                    {isActive(c) && <span className="dot pulse" style={{ color: "var(--green)" }} />}
                    {c.source === "playground" ? "Playground" : `Visitor ${c.visitor_id.slice(0, 6) || "anon"}`}
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>{timeAgo(c.updated_at)}</span>
                </div>
                <div className="pv">{c.preview || "…"}</div>
                <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>{c.message_count} messages</div>
              </div>
            ))}
        </div>
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {detail ? (
          <>
            <div className="chat-head">
              <div className="avatar" style={{ background: "var(--surface-2)" }}><User size={17} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{detail.source === "playground" ? "Playground session" : `Visitor ${detail.visitor_id.slice(0, 8)}`}</b>
                <div className="muted row" style={{ fontSize: 12.5, gap: 6 }}><Globe size={12} /> {detail.origin || "dashboard"} · started {timeAgo(detail.created_at)}</div>
              </div>
              {live && <span className="badge green"><span className="dot pulse" /> Live</span>}
              <button className="btn ghost icon sm" onClick={remove}><Trash2 size={15} /></button>
            </div>
            <div className="chat-body" ref={bodyRef}>
              <AnimatePresence initial={false}>{detail.messages.map((m) => <Bubble key={m.id} m={m} bot={bot} />)}</AnimatePresence>
            </div>
          </>
        ) : <motion.div style={{ margin: "auto" }} className="muted">Select a conversation</motion.div>}
      </div>
    </div>
  );
}
