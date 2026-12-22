import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, LogOut, Shield, Sparkles } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import Logo from "./Logo";
import { botGradient, pageMotion } from "./ui";

const BotsCtx = createContext(null);
export const useBots = () => useContext(BotsCtx);

export default function AppShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [bots, setBots] = useState(null);
  const [usage, setUsage] = useState(null);

  const refresh = useCallback(async () => {
    const [b, u] = await Promise.all([api("/api/bots"), api("/api/usage")]);
    setBots(b); setUsage(u);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const pct = usage ? Math.min(100, (usage.messages_this_month / usage.monthly_messages) * 100) : 0;

  return (
    <BotsCtx.Provider value={{ bots, usage, refresh }}>
      <div className="shell">
        <aside className="sidebar">
          <Logo />
          <NavLink end to="/app" className="nav-link"><LayoutDashboard size={18} /> Dashboard</NavLink>
          {user?.is_admin && <NavLink to="/app/admin" className="nav-link"><Shield size={18} /> Admin</NavLink>}
          <div className="nav-label">Your chatbots</div>
          <div className="bots-nav stack" style={{ gap: 2, overflowY: "auto" }}>
            {bots?.map((b) => (
              <NavLink key={b.id} to={`/app/bots/${b.id}`} className="nav-link">
                <span className="bot-dot" style={{ background: botGradient(b.theme_color) }}>{b.name[0].toUpperCase()}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</span>
              </NavLink>
            ))}
            {bots?.length === 0 && <div className="muted" style={{ fontSize: 13, padding: "4px 12px" }}>No chatbots yet</div>}
          </div>
          <div className="sidebar-foot">
            {usage && !usage.unlimited && (
              <div className="card" style={{ padding: 14, borderRadius: 14 }}>
                <div className="row between" style={{ fontSize: 12.5, fontWeight: 600 }}><span className="row" style={{ gap: 6 }}><Sparkles size={14} color="#ffb547" /> Free plan</span><span className="muted">{usage.messages_this_month}/{usage.monthly_messages}</span></div>
                <div className="stat" style={{ padding: 0 }}><div className="bar" style={{ marginTop: 10 }}><span style={{ width: `${pct}%` }} /></div></div>
                <div className="muted" style={{ fontSize: 11.5, marginTop: 8 }}>messages this month</div>
              </div>
            )}
            <div className="user-chip">
              <div className="avatar">{user?.name?.[0]?.toUpperCase()}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user?.name}</div>
                <div className="muted" style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user?.email}</div>
              </div>
              <button className="btn ghost icon sm" title="Sign out" onClick={() => { logout(); nav("/"); }}><LogOut size={16} /></button>
            </div>
          </div>
        </aside>
        <main className="main">
          <AnimatePresence mode="wait">
            <motion.div key={location.pathname} {...pageMotion}><Outlet /></motion.div>
          </AnimatePresence>
        </main>
      </div>
    </BotsCtx.Provider>
  );
}
