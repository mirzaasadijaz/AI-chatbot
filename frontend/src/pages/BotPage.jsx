import { motion } from "framer-motion";
import { ArrowLeft, Code2, Database, MessageSquareText, MessagesSquare, Settings2, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useBots } from "../components/AppShell";
import ChatPanel from "../components/ChatPanel";
import Conversations from "../components/Conversations";
import Embed from "../components/Embed";
import Knowledge from "../components/Knowledge";
import Settings from "../components/Settings";
import { AreaChart, botGradient } from "../components/ui";

const TABS = [
  { id: "playground", label: "Playground", icon: MessageSquareText },
  { id: "knowledge", label: "Knowledge", icon: Database },
  { id: "embed", label: "Embed", icon: Code2 },
  { id: "conversations", label: "Conversations", icon: MessagesSquare },
  { id: "settings", label: "Settings", icon: Settings2 },
];

export default function BotPage() {
  const { id } = useParams();
  const { refresh } = useBots();
  const [bot, setBotState] = useState(null);
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("playground");

  const load = useCallback(() => {
    api(`/api/bots/${id}`).then(setBotState);
    api(`/api/bots/${id}/stats`).then(setStats);
  }, [id]);
  useEffect(() => { setBotState(null); load(); }, [load]);
  const setBot = (b) => { setBotState(b); refresh(); };

  if (!bot) return <div className="stack"><div className="skeleton" style={{ height: 90 }} /><div className="skeleton" style={{ height: 500 }} /></div>;

  return (
    <>
      <div className="page-head" style={{ alignItems: "center" }}>
        <div className="row" style={{ gap: 16 }}>
          <Link to="/app" className="btn ghost icon"><ArrowLeft size={18} /></Link>
          <div className="bot-card" style={{ padding: 0 }}><div className="bot-ava" style={{ background: botGradient(bot.theme_color), width: 58, height: 58, fontSize: 24, boxShadow: `0 14px 34px -12px ${bot.theme_color}` }}>{bot.name[0].toUpperCase()}</div></div>
          <div>
            <div className="row" style={{ gap: 10 }}><h1 style={{ fontSize: 28 }}>{bot.name}</h1>{bot.is_active ? <span className="badge green"><span className="dot pulse" /> Live</span> : <span className="badge">Paused</span>}</div>
            <p style={{ margin: "4px 0 0" }}>{bot.description || "AI assistant"}</p>
          </div>
        </div>
        {stats && (
          <div className="card row" style={{ padding: "10px 18px", gap: 22 }}>
            <div><div className="muted" style={{ fontSize: 11.5 }}>Messages</div><b style={{ fontSize: 18 }}>{stats.messages}</b></div>
            <div><div className="muted" style={{ fontSize: 11.5 }}>Docs</div><b style={{ fontSize: 18 }}>{bot.document_count}</b></div>
            <div><div className="muted" style={{ fontSize: 11.5 }}>Avg. speed</div><b style={{ fontSize: 18 }}><Zap size={14} color="#ffb547" /> {(stats.avg_latency_ms / 1000).toFixed(1)}s</b></div>
            <div style={{ width: 160 }}><AreaChart data={stats.series} height={46} color={bot.theme_color} /></div>
          </div>
        )}
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
            {tab === t.id && <motion.span layoutId="tab-bg" className="tab-bg" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {tab === "playground" && <ChatPanel bot={bot} />}
        {tab === "knowledge" && <Knowledge bot={bot} onChange={load} />}
        {tab === "embed" && <Embed bot={bot} setBot={setBot} />}
        {tab === "conversations" && <Conversations bot={bot} />}
        {tab === "settings" && <Settings bot={bot} setBot={setBot} onDeleted={refresh} />}
      </motion.div>
    </>
  );
}
