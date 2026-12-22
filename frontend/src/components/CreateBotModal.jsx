import { Loader2, Wand2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "../api";
import { BOT_COLORS, Modal, botGradient } from "./ui";

export default function CreateBotModal({ open, onClose, onCreated }) {
  const [f, setF] = useState({ name: "", description: "", theme_color: BOT_COLORS[0] });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const bot = await api("/api/bots", { method: "POST", body: f });
      toast.success(`${bot.name} is ready! Now add some knowledge 📚`);
      setF({ name: "", description: "", theme_color: BOT_COLORS[0] });
      onCreated(bot);
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <form onSubmit={submit} className="stack" style={{ gap: 18 }}>
        <div className="row" style={{ gap: 14 }}>
          <div className="bot-card" style={{ padding: 0 }}><div className="bot-ava" style={{ background: botGradient(f.theme_color), transition: "background .3s" }}>{(f.name[0] || "?").toUpperCase()}</div></div>
          <div><h2>New chatbot</h2><p className="text-2" style={{ margin: 0 }}>Give your assistant a name and personality.</p></div>
        </div>
        <div className="field"><label>Name</label><input className="input" autoFocus required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Acme Support" /></div>
        <div className="field"><label>Description</label><textarea className="textarea" style={{ minHeight: 76 }} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="What will this bot help with?" /></div>
        <div className="field"><label>Brand colour</label>
          <div className="swatches">{BOT_COLORS.map((c) => <button type="button" key={c} className={`swatch ${f.theme_color === c ? "on" : ""}`} style={{ background: c, color: c }} onClick={() => setF({ ...f, theme_color: c })} />)}</div></div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 6 }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />} Create chatbot</button>
        </div>
      </form>
    </Modal>
  );
}
