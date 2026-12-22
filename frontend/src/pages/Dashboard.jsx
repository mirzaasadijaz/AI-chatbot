import { motion } from "framer-motion";
import { Bot, FileText, MessageCircle, MessagesSquare, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useBots } from "../components/AppShell";
import CreateBotModal from "../components/CreateBotModal";
import { CountUp, botGradient, item, stagger } from "../components/ui";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Stat({ icon: Icon, label, value, max, color }) {
  return (
    <motion.div variants={item} className="card stat hover">
      <div className="glow" style={{ background: color }} />
      <div className="ico" style={{ background: `${color}22` }}><Icon size={20} color={color} /></div>
      <div className="val"><CountUp value={value} />{max ? <span className="muted" style={{ fontSize: 16, fontWeight: 600 }}> / {max}</span> : null}</div>
      <div className="lbl">{label}</div>
      {max ? <div className="bar"><span style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div> : null}
    </motion.div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { bots, usage, refresh } = useBots();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const convos = bots?.reduce((a, b) => a + b.conversation_count, 0) ?? 0;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> Overview</div>
          <h1>{greeting()}, <span className="grad-text">{user?.name.split(" ")[0]}</span> 👋</h1>
          <p>Here's what's happening with your AI assistants.</p>
        </div>
        <button className="btn primary" onClick={() => setOpen(true)}><Plus size={18} /> New chatbot</button>
      </div>

      {usage && (
        <motion.div className="grid cols-4" variants={stagger} initial="initial" animate="animate" style={{ marginBottom: 34 }}>
          <Stat icon={Bot} label="Chatbots" value={usage.bots} max={usage.unlimited ? 0 : usage.max_bots} color="#7c5cff" />
          <Stat icon={FileText} label="Documents indexed" value={usage.documents} color="#ff5ca8" />
          <Stat icon={MessagesSquare} label="Conversations" value={convos} color="#22d3ee" />
          <Stat icon={MessageCircle} label="Messages this month" value={usage.messages_this_month} max={usage.unlimited ? 0 : usage.monthly_messages} color="#3ee58f" />
        </motion.div>
      )}

      <div className="row between" style={{ marginBottom: 16 }}><h2 style={{ fontSize: 20 }}>Your chatbots</h2><span className="muted" style={{ fontSize: 13 }}>{bots?.length ?? 0} total</span></div>

      {!bots ? (
        <div className="grid cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 230, borderRadius: 18 }} />)}</div>
      ) : (
        <motion.div className="grid cols-3" variants={stagger} initial="initial" animate="animate">
          {bots.map((b) => (
            <motion.div key={b.id} variants={item} className="card hover bot-card" onClick={() => nav(`/app/bots/${b.id}`)}>
              <div style={{ position: "absolute", top: -60, right: -60, width: 160, height: 160, borderRadius: "50%", background: b.theme_color, filter: "blur(60px)", opacity: .25 }} />
              <div className="row between">
                <div className="bot-ava" style={{ background: botGradient(b.theme_color) }}>{b.name[0].toUpperCase()}</div>
                {b.is_active ? <span className="badge green"><span className="dot pulse" /> Live</span> : <span className="badge">Paused</span>}
              </div>
              <div><h3>{b.name}</h3><div className="desc" style={{ marginTop: 6 }}>{b.description || "No description yet — add one in settings."}</div></div>
              <div className="meta"><span><FileText size={14} /> {b.document_count} docs</span><span><MessagesSquare size={14} /> {b.conversation_count} chats</span><span className="spacer" /><span className="badge violet" style={{ fontSize: 11 }}>{b.provider}</span></div>
            </motion.div>
          ))}
          <motion.div variants={item} className="new-card" onClick={() => setOpen(true)}>
            <div><div className="plus"><Plus size={26} color="#fff" /></div><b>Create a new chatbot</b><div className="muted" style={{ fontSize: 13, marginTop: 4 }}>Takes less than a minute</div></div>
          </motion.div>
        </motion.div>
      )}

      <CreateBotModal open={open} onClose={() => setOpen(false)} onCreated={(b) => { setOpen(false); refresh(); nav(`/app/bots/${b.id}`); }} />
    </>
  );
}
