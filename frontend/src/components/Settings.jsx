import { Loader2, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../api";
import { BOT_COLORS, Toggle } from "./ui";

export default function Settings({ bot, setBot, onDeleted }) {
  const [f, setF] = useState(bot);
  const [providers, setProviders] = useState([]);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  useEffect(() => { api("/api/providers").then(setProviders); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const prov = providers.find((p) => p.id === f.provider);

  async function save(e) {
    e.preventDefault(); setBusy(true);
    try {
      const { name, description, provider, model, system_prompt, welcome_message, theme_color, allowed_origins, is_active } = f;
      setBot(await api(`/api/bots/${bot.id}`, { method: "PATCH", body: { name, description, provider, model, system_prompt, welcome_message, theme_color, allowed_origins, is_active } }));
      toast.success("Settings saved");
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  }

  async function del() {
    if (prompt(`Type "${bot.name}" to permanently delete this chatbot and all its data.`) !== bot.name) return;
    await api(`/api/bots/${bot.id}`, { method: "DELETE" });
    toast.success("Chatbot deleted"); onDeleted(); nav("/app");
  }

  return (
    <form onSubmit={save} className="grid cols-2" style={{ alignItems: "start" }}>
      <div className="card pad stack" style={{ gap: 18 }}>
        <h3 style={{ fontSize: 17 }}>General</h3>
        <div className="field"><label>Name</label><input className="input" value={f.name} onChange={set("name")} /></div>
        <div className="field"><label>Description</label><textarea className="textarea" value={f.description} onChange={set("description")} /></div>
        <div className="field"><label>Welcome message</label><input className="input" value={f.welcome_message} onChange={set("welcome_message")} /></div>
        <div className="field"><label>Brand colour</label>
          <div className="swatches">{BOT_COLORS.map((c) => <button type="button" key={c} className={`swatch ${f.theme_color === c ? "on" : ""}`} style={{ background: c, color: c }} onClick={() => setF({ ...f, theme_color: c })} />)}
            <input type="color" value={f.theme_color} onChange={set("theme_color")} style={{ width: 34, height: 34, border: 0, background: "none", cursor: "pointer" }} /></div></div>
        <div className="row between"><div><b style={{ fontSize: 14 }}>Chatbot active</b><div className="muted" style={{ fontSize: 12.5 }}>Paused bots reject widget requests</div></div><Toggle on={f.is_active} onChange={set("is_active")} /></div>
      </div>

      <div className="stack" style={{ gap: 18 }}>
        <div className="card pad stack" style={{ gap: 18 }}>
          <h3 style={{ fontSize: 17 }}>AI model</h3>
          <div className="field"><label>Provider</label>
            <select className="select" value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value, model: "" })}>
              {providers.map((p) => <option key={p.id} value={p.id}>{p.label}{p.configured ? "" : " — no API key"}</option>)}
            </select>
            {prov && !prov.configured && <span className="hint" style={{ color: "var(--amber)" }}>No key for this provider in .env — the bot will fall back to another configured provider or offline mode.</span>}
          </div>
          <div className="field"><label>Model</label>
            <select className="select" value={f.model} onChange={set("model")}>
              <option value="">Default ({prov?.default_model || "auto"})</option>
              {prov?.models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select></div>
          <div className="field"><label>System prompt</label>
            <textarea className="textarea" style={{ minHeight: 130 }} value={f.system_prompt} onChange={set("system_prompt")} placeholder="Leave empty for the default grounded-answer prompt. Use {bot_name} to insert the bot's name." /></div>
        </div>
        <div className="card pad stack" style={{ gap: 14 }}>
          <h3 style={{ fontSize: 17 }}>Security</h3>
          <div className="field"><label>Allowed domains</label><input className="input" value={f.allowed_origins} onChange={set("allowed_origins")} placeholder="example.com, shop.example.com" />
            <span className="hint">Comma separated. Leave empty to allow any website.</span></div>
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button type="button" className="btn danger" onClick={del}><Trash2 size={16} /> Delete chatbot</button>
          <button className="btn primary" disabled={busy}>{busy ? <Loader2 size={16} className="spin" /> : <Save size={16} />} Save changes</button>
        </div>
      </div>
    </form>
  );
}
