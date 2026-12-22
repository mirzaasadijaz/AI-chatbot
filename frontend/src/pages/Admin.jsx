import { motion } from "framer-motion";
import { Bot, FileText, MessageCircle, MessagesSquare, Shield, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo } from "../api";
import { CountUp, item, stagger } from "../components/ui";

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const load = () => { api("/api/admin/stats").then(setStats); api("/api/admin/users").then(setUsers); };
  useEffect(load, []);

  async function toggle(u) {
    try { await api(`/api/admin/users/${u.id}/toggle-active`, { method: "POST" }); toast.success(`${u.name} ${u.is_active ? "suspended" : "re-activated"}`); load(); }
    catch (e) { toast.error(e.message); }
  }

  const cards = stats ? [[Users, "Users", stats.users, "#7c5cff"], [Bot, "Chatbots", stats.bots, "#ff5ca8"], [FileText, "Documents", stats.documents, "#22d3ee"], [MessagesSquare, "Conversations", stats.conversations, "#ffb547"], [MessageCircle, "Messages", stats.messages, "#3ee58f"]] : [];

  return (
    <>
      <div className="page-head"><div><div className="eyebrow"><Shield size={14} /> Platform admin</div><h1>Admin <span className="grad-text">monitoring</span></h1><p>Usage across every tenant on the platform.</p></div></div>
      <motion.div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", marginBottom: 30 }} variants={stagger} initial="initial" animate="animate">
        {cards.map(([I, l, v, c]) => (
          <motion.div key={l} variants={item} className="card stat hover"><div className="glow" style={{ background: c }} /><div className="ico" style={{ background: `${c}22` }}><I size={20} color={c} /></div><div className="val"><CountUp value={v} /></div><div className="lbl">{l}</div></motion.div>
        ))}
      </motion.div>
      <div className="card" style={{ overflow: "hidden" }}>
        <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border)" }}><h3 style={{ fontSize: 17 }}>Users</h3></div>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Chatbots</th><th>Msgs this month</th><th>Joined</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><div className="row"><div className="avatar">{u.name[0].toUpperCase()}</div><div><b>{u.name}</b><div className="muted" style={{ fontSize: 12.5 }}>{u.email}</div></div></div></td>
                  <td>{u.is_admin ? <span className="badge violet">Admin</span> : <span className="badge">User</span>}</td>
                  <td>{u.bots}</td><td>{u.messages_this_month}</td><td className="muted">{timeAgo(u.created_at)}</td>
                  <td>{u.is_active ? <span className="badge green">Active</span> : <span className="badge red">Suspended</span>}</td>
                  <td>{!u.is_admin && <button className="btn sm" onClick={() => toggle(u)}>{u.is_active ? "Suspend" : "Activate"}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
