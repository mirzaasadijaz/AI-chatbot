import { motion } from "framer-motion";
import { ArrowRight, Loader2, Lock, Mail, Quote, User } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../auth";
import Logo from "../components/Logo";

export default function Auth({ mode }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const u = isLogin ? await login(form.email, form.password) : await register(form.name, form.email, form.password);
      toast.success(`Welcome${isLogin ? " back" : ""}, ${u.name.split(" ")[0]}! ✨`);
      nav("/app");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div className="auth-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <aside className="auth-side">
        <Link to="/"><Logo /></Link>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15, duration: .7 }}>
          <h2>Your knowledge,<br /><span className="grad-text">answering 24/7.</span></h2>
          <p className="text-2" style={{ fontSize: 17, maxWidth: 440, marginTop: 18 }}>Create AI chatbots trained on your own documents and embed them anywhere in minutes.</p>
          <div className="card quote-card" style={{ marginTop: 40 }}>
            <Quote size={22} color="#b9a8ff" />
            <p style={{ fontSize: 15.5, margin: "10px 0 16px" }}>"We cut support tickets by 40% in the first week. Setup took less time than my coffee break."</p>
            <div className="row"><div className="avatar">S</div><div><b style={{ fontSize: 14 }}>Sara Khan</b><div className="muted" style={{ fontSize: 12.5 }}>Head of Support, Nimbus</div></div></div>
          </div>
        </motion.div>
        <div className="muted" style={{ fontSize: 13 }}>Powered by LangGraph · ChromaDB · FastAPI</div>
      </aside>

      <div className="auth-form-wrap">
        <motion.form onSubmit={submit} className="card auth-card glow-border stack" style={{ gap: 18 }}
          initial={{ opacity: 0, y: 24, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .6, ease: [.22, 1, .36, 1] }}>
          <div>
            <h1>{isLogin ? "Welcome back" : "Create your account"}</h1>
            <p className="text-2" style={{ margin: "6px 0 0" }}>{isLogin ? "Sign in to manage your chatbots." : "Start building AI chatbots for free."}</p>
          </div>
          {!isLogin && (
            <div className="field"><label>Full name</label>
              <div className="input-icon"><User size={17} /><input className="input" required minLength={2} value={form.name} onChange={set("name")} placeholder="Mirza Asad Ijaz" /></div></div>
          )}
          <div className="field"><label>Email</label>
            <div className="input-icon"><Mail size={17} /><input className="input" type="email" required value={form.email} onChange={set("email")} placeholder="you@company.com" /></div></div>
          <div className="field"><label>Password</label>
            <div className="input-icon"><Lock size={17} /><input className="input" type="password" required minLength={6} value={form.password} onChange={set("password")} placeholder="••••••••" /></div>
            {!isLogin && <span className="hint">At least 6 characters.</span>}</div>
          <button className="btn primary lg" disabled={busy} style={{ marginTop: 4 }}>
            {busy ? <Loader2 size={18} className="spin" /> : <>{isLogin ? "Sign in" : "Create account"} <ArrowRight size={18} /></>}
          </button>
          <div className="divider">{isLogin ? "NEW HERE?" : "ALREADY A MEMBER?"}</div>
          <Link to={isLogin ? "/register" : "/login"} className="btn">{isLogin ? "Create a free account" : "Sign in instead"}</Link>
        </motion.form>
      </div>
    </motion.div>
  );
}
