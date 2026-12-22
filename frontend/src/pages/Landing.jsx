import { motion } from "framer-motion";
import { ArrowRight, Bot, Brain, Code2, FileText, Gauge, Layers, Lock, MessageSquareText, Radio, Search, Sparkles, Upload, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "../components/Logo";
import { item, stagger } from "../components/ui";

const FEATURES = [
  { icon: Layers, c: "#7c5cff", t: "Multi-project workspace", d: "Run separate chatbots for every brand, product or client — each with its own isolated knowledge." },
  { icon: Upload, c: "#ff5ca8", t: "Drop in your docs", d: "PDF, Markdown and text files are parsed, chunked and embedded locally in seconds." },
  { icon: Search, c: "#22d3ee", t: "Semantic RAG search", d: "A LangGraph pipeline rewrites the question, retrieves, grades and answers with citations." },
  { icon: Code2, c: "#3ee58f", t: "One-line embed", d: "Copy a script tag with your widget key — a gorgeous chat bubble appears on any website." },
  { icon: Radio, c: "#ffb547", t: "Live conversations", d: "Watch visitors chat in real time and review every answer and the sources it used." },
  { icon: Brain, c: "#a855f7", t: "Bring any LLM", d: "Groq, Gemini or Hugging Face — switch providers per bot. Traced end-to-end in LangSmith." },
];

const DEMO = [
  { r: "user", t: "What's your refund policy?" },
  { r: "bot", t: "You can request a **full refund within 30 days** of purchase. After that, we offer store credit for up to 90 days.", s: "refund-policy.pdf" },
  { r: "user", t: "Do you ship to Canada?" },
  { r: "bot", t: "Yes! 🇨🇦 Canada ships in **3–5 business days**, free on orders over $50.", s: "shipping-faq.md" },
];

function DemoChat() {
  const [n, setN] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x >= DEMO.length ? 1 : x + 1)), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ display: "flex", flexDirection: "column", background: "linear-gradient(180deg,#14112a,#0d0b18)", borderLeft: "1px solid var(--border)" }}>
      <div style={{ padding: 16, display: "flex", gap: 12, alignItems: "center", background: "var(--grad)" }}>
        <div style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(255,255,255,.22)", display: "grid", placeItems: "center", fontWeight: 800 }}>A</div>
        <div><b style={{ fontSize: 14.5 }}>Acme Assistant</b><div style={{ fontSize: 12, opacity: .85 }}>● Online · replies instantly</div></div>
      </div>
      <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", gap: 10, minHeight: 330 }}>
        {DEMO.slice(0, n).map((m, i) => (
          <motion.div key={i + "-" + n} initial={{ opacity: 0, y: 10, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            style={{ alignSelf: m.r === "user" ? "flex-end" : "flex-start", maxWidth: "86%", padding: "10px 13px", borderRadius: 16, fontSize: 13.5, lineHeight: 1.5,
              ...(m.r === "user" ? { background: "var(--grad)", borderBottomRightRadius: 5 } : { background: "rgba(255,255,255,.07)", border: "1px solid var(--border)", borderBottomLeftRadius: 5 }) }}>
            <span dangerouslySetInnerHTML={{ __html: m.t.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>") }} />
            {m.s && <div style={{ marginTop: 7 }}><span className="source-chip">📄 {m.s}</span></div>}
          </motion.div>
        ))}
      </div>
      <div style={{ margin: 12, padding: "11px 14px", borderRadius: 14, border: "1px solid var(--border-2)", color: "var(--muted)", fontSize: 13 }}>Type your question…</div>
    </div>
  );
}

function MockDashboard() {
  const bars = [35, 52, 41, 68, 59, 82, 74, 95, 88, 100, 92, 110];
  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="row between"><div><div className="muted" style={{ fontSize: 12 }}>Overview</div><b style={{ fontSize: 20 }}>Good evening 👋</b></div><span className="badge green"><span className="dot pulse" /> 3 live chats</span></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
        {[["Chatbots", "4", "#7c5cff"], ["Documents", "38", "#ff5ca8"], ["Messages", "2,481", "#22d3ee"]].map(([l, v, c]) => (
          <div key={l} className="card" style={{ padding: 14, borderRadius: 14 }}><div className="muted" style={{ fontSize: 11.5 }}>{l}</div><b style={{ fontSize: 22, color: c }}>{v}</b></div>
        ))}
      </div>
      <div className="card" style={{ padding: 16, borderRadius: 14, flex: 1 }}>
        <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>Messages · last 12 days</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 140 }}>
          {bars.map((h, i) => (
            <motion.div key={i} initial={{ height: 0 }} animate={{ height: `${(h / 110) * 100}%` }} transition={{ delay: .6 + i * .05, duration: .7, ease: [.22, 1, .36, 1] }}
              style={{ flex: 1, borderRadius: 6, background: i === bars.length - 1 ? "var(--grad)" : "linear-gradient(180deg,rgba(124,92,255,.7),rgba(124,92,255,.15))" }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  return (
    <motion.div className="land" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <nav className="land-nav">
        <Logo />
        <div className="links"><a href="#features">Features</a><a href="#how">How it works</a><a href="#embed">Embed</a></div>
        <div className="row">
          {user ? <Link to="/app" className="btn primary">Open dashboard <ArrowRight size={16} /></Link> : <>
            <Link to="/login" className="btn ghost">Sign in</Link>
            <Link to="/register" className="btn primary">Get started <ArrowRight size={16} /></Link>
          </>}
        </div>
      </nav>

      <section className="hero">
        <motion.div variants={stagger} initial="initial" animate="animate">
          <motion.div variants={item} className="pill"><b>NEW</b> LangGraph-powered RAG with live LangSmith tracing <Sparkles size={14} /></motion.div>
          <motion.h1 variants={item}>Turn your documents into<br /><span className="grad-text">an AI that knows your business</span></motion.h1>
          <motion.p variants={item} className="lead">Upload your company docs, get a beautiful chatbot that answers from them with citations — and drop it on any website with a single line of code.</motion.p>
          <motion.div variants={item} className="hero-cta">
            <Link to={user ? "/app" : "/register"} className="btn primary lg">Build your chatbot free <ArrowRight size={18} /></Link>
            <a href="#how" className="btn lg">See how it works</a>
          </motion.div>
        </motion.div>

        <motion.div className="hero-visual" initial={{ opacity: 0, y: 60, rotateX: 12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ delay: .35, duration: 1, ease: [.22, 1, .36, 1] }} style={{ perspective: 1200 }}>
          <div className="halo" />
          <div className="card frame glow-border">
            <div className="screen"><MockDashboard /><DemoChat /></div>
          </div>
          <motion.div className="card float-chip" style={{ left: -30, top: 90 }} animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 5 }}>
            <Zap size={18} color="#ffb547" /> Answers in &lt; 1s
          </motion.div>
          <motion.div className="card float-chip" style={{ right: -26, bottom: 70 }} animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 6 }}>
            <Lock size={18} color="#3ee58f" /> Isolated per-bot knowledge
          </motion.div>
        </motion.div>

        <div className="logos"><span>FastAPI</span><span>LangGraph</span><span>LangSmith</span><span>ChromaDB</span><span>Groq</span><span>Gemini</span><span>🤗 HuggingFace</span></div>
      </section>

      <section className="section" id="features">
        <div className="section-head"><div className="eyebrow" style={{ justifyContent: "center" }}>Features</div><h2>Everything you need to ship <span className="grad-text">AI support</span></h2><p>From upload to embed in under five minutes. No ML degree required.</p></div>
        <motion.div className="grid cols-3" variants={stagger} initial="initial" whileInView="animate" viewport={{ once: true, margin: "-80px" }}>
          {FEATURES.map((f) => (
            <motion.div key={f.t} variants={item} className="card hover feature">
              <div className="f-ico" style={{ background: `${f.c}22`, boxShadow: `0 10px 30px -12px ${f.c}` }}><f.icon size={22} color={f.c} /></div>
              <h3>{f.t}</h3><p>{f.d}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section className="section" id="how">
        <div className="section-head"><div className="eyebrow" style={{ justifyContent: "center" }}>How it works</div><h2>Three steps. <span className="grad-text-cool">Zero friction.</span></h2></div>
        <div className="grid cols-3">
          {[[Bot, "Create a chatbot", "Name it, pick a colour and an LLM provider. Each bot gets its own private knowledge base."],
            [FileText, "Upload knowledge", "Drag & drop PDFs or Markdown. We chunk & embed them locally into ChromaDB."],
            [MessageSquareText, "Embed & chat", "Copy your snippet, paste it before </body>, and your visitors get instant, cited answers."]].map(([I, t, d], i) => (
            <motion.div key={t} className="card pad hover" initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * .12, duration: .6 }}>
              <div className="row between" style={{ marginBottom: 22 }}><div className="logo-mark" style={{ width: 46, height: 46, borderRadius: 14 }}><I size={22} color="#fff" /></div><span className="step-num">0{i + 1}</span></div>
              <h3 style={{ fontSize: 20, marginBottom: 8 }}>{t}</h3><p className="text-2" style={{ margin: 0 }}>{d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="section" id="embed">
        <div className="grid cols-2" style={{ alignItems: "center", gap: 40 }}>
          <div>
            <div className="eyebrow">Embed anywhere</div>
            <h2 style={{ fontSize: "clamp(30px,4vw,46px)", fontWeight: 800 }}>One script tag.<br /><span className="grad-text">Infinite websites.</span></h2>
            <p className="text-2" style={{ fontSize: 17, marginTop: 16 }}>Works with WordPress, Shopify, Webflow, React, plain HTML — anything. Lock it to your own domains with an allow-list.</p>
            <div className="row" style={{ marginTop: 22, gap: 18, flexWrap: "wrap" }}>
              <span className="badge violet"><Gauge size={13} /> Streaming answers</span><span className="badge green"><Lock size={13} /> Domain allow-list</span><span className="badge amber"><Sparkles size={13} /> Mobile-ready</span>
            </div>
          </div>
          <div className="code glow-border">
            <div className="code-head"><div className="lights"><i style={{ background: "#ff5f57" }} /><i style={{ background: "#febc2e" }} /><i style={{ background: "#28c840" }} /></div>index.html</div>
            <pre><span className="tk-tag">&lt;script</span>{"\n  "}<span className="tk-attr">src</span>=<span className="tk-str">"https://your-domain.com/widget.js"</span>{"\n  "}<span className="tk-attr">data-key</span>=<span className="tk-str">"kb_9fT2xQ…"</span>{"\n  "}<span className="tk-attr">async</span><span className="tk-tag">&gt;&lt;/script&gt;</span></pre>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="card cta-band glow-border">
          <div className="halo" style={{ position: "absolute", inset: "-40% 20% auto", height: 300, background: "var(--grad)", filter: "blur(100px)", opacity: .3 }} />
          <h2 style={{ position: "relative", fontSize: "clamp(30px,4.5vw,52px)", fontWeight: 800 }}>Ready to meet your <span className="grad-text">smartest employee?</span></h2>
          <p className="text-2" style={{ position: "relative", fontSize: 18, margin: "16px 0 30px" }}>Free to start. Your first chatbot is live in minutes.</p>
          <Link to={user ? "/app" : "/register"} className="btn primary lg" style={{ position: "relative" }}>Start building <ArrowRight size={18} /></Link>
        </div>
      </section>
      <footer className="footer">© {new Date().getFullYear()} KnowledgeBot AI · Built by Mirza Asad Ijaz with FastAPI, LangGraph & React</footer>
    </motion.div>
  );
}
