import { ExternalLink, KeyRound, MonitorSmartphone, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "../api";
import { CopyButton, botGradient } from "./ui";

export default function Embed({ bot, setBot }) {
  const origin = window.location.port === "5173" ? `${location.protocol}//${location.hostname}:8000` : location.origin;
  const snippet = `<script src="${origin}/widget.js" data-key="${bot.widget_key}" async></script>`;

  async function regenerate() {
    if (!confirm("Regenerate the key? Websites using the old key will stop working.")) return;
    setBot(await api(`/api/bots/${bot.id}/regenerate-key`, { method: "POST" }));
    toast.success("New widget key generated");
  }

  return (
    <div className="grid cols-2" style={{ alignItems: "start" }}>
      <div className="stack" style={{ gap: 18 }}>
        <div className="card pad">
          <div className="row" style={{ marginBottom: 14 }}><KeyRound size={18} color="#ffb547" /><h3 style={{ fontSize: 17 }}>Widget key</h3></div>
          <div className="row" style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-2)", borderRadius: 12, padding: "10px 10px 10px 14px" }}>
            <code style={{ flex: 1, fontSize: 14, color: "#ffd38f", overflow: "hidden", textOverflow: "ellipsis" }}>{bot.widget_key}</code>
            <CopyButton text={bot.widget_key} />
            <button className="btn sm" onClick={regenerate}><RefreshCw size={14} /> Rotate</button>
          </div>
        </div>

        <div className="card pad">
          <div className="row between" style={{ marginBottom: 14 }}><h3 style={{ fontSize: 17 }}>Embed code</h3><CopyButton text={snippet} label="Copy snippet" className="btn primary sm" /></div>
          <div className="code">
            <div className="code-head"><div className="lights"><i style={{ background: "#ff5f57" }} /><i style={{ background: "#febc2e" }} /><i style={{ background: "#28c840" }} /></div>Paste before &lt;/body&gt;</div>
            <pre><span className="tk-tag">&lt;script</span>{"\n  "}<span className="tk-attr">src</span>=<span className="tk-str">"{origin}/widget.js"</span>{"\n  "}<span className="tk-attr">data-key</span>=<span className="tk-str">"{bot.widget_key}"</span>{"\n  "}<span className="tk-attr">async</span><span className="tk-tag">&gt;&lt;/script&gt;</span></pre>
          </div>
          <div className="text-2" style={{ fontSize: 13, marginTop: 14, lineHeight: 1.7 }}>
            Optional attributes: <code>data-position="left"</code> to dock it on the left, <code>data-open="true"</code> to open on load.
          </div>
        </div>

        <div className="card pad row" style={{ gap: 14 }}>
          <ShieldCheck size={22} color="#3ee58f" />
          <div style={{ flex: 1, fontSize: 13.5 }}><b>Domain allow-list</b><div className="text-2">{bot.allowed_origins ? `Only: ${bot.allowed_origins}` : "Currently any website can use this key. Restrict it in Settings."}</div></div>
        </div>
      </div>

      <div className="card pad">
        <div className="row between" style={{ marginBottom: 16 }}>
          <div className="row"><MonitorSmartphone size={18} color="#22d3ee" /><h3 style={{ fontSize: 17 }}>Live preview</h3></div>
          <a className="btn sm" href={`${origin}/demo?key=${bot.widget_key}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Test on demo site</a>
        </div>
        <div style={{ position: "relative", height: 460, borderRadius: 16, overflow: "hidden", background: "linear-gradient(160deg,#f6f5ff,#e9efff)", border: "1px solid var(--border)" }}>
          <div style={{ padding: 18, color: "#1d1d2b" }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>{["#ff5f57", "#febc2e", "#28c840"].map((c) => <i key={c} style={{ width: 10, height: 10, borderRadius: "50%", background: c }} />)}</div>
            <div style={{ height: 14, width: "40%", background: "#d9d6f0", borderRadius: 6, marginBottom: 12 }} />
            <div style={{ height: 10, width: "75%", background: "#e5e3f5", borderRadius: 6, marginBottom: 8 }} />
            <div style={{ height: 10, width: "60%", background: "#e5e3f5", borderRadius: 6 }} />
          </div>
          <div style={{ position: "absolute", right: 16, bottom: 84, width: 270, borderRadius: 18, overflow: "hidden", background: "rgba(14,14,24,.92)", boxShadow: "0 24px 60px -16px rgba(0,0,0,.6)" }}>
            <div style={{ padding: 13, background: botGradient(bot.theme_color), display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: "rgba(255,255,255,.2)", display: "grid", placeItems: "center", fontWeight: 800 }}>{bot.name[0].toUpperCase()}</div>
              <div><b style={{ fontSize: 13.5 }}>{bot.name}</b><div style={{ fontSize: 11, opacity: .85 }}>Online · replies instantly</div></div>
            </div>
            <div style={{ padding: 12, minHeight: 120 }}>
              <div style={{ background: "rgba(255,255,255,.08)", padding: "9px 12px", borderRadius: 14, borderBottomLeftRadius: 4, fontSize: 12.5, maxWidth: "88%" }}>{bot.welcome_message}</div>
            </div>
          </div>
          <div style={{ position: "absolute", right: 16, bottom: 16, width: 54, height: 54, borderRadius: "50%", background: botGradient(bot.theme_color), boxShadow: `0 12px 30px -6px ${bot.theme_color}`, display: "grid", placeItems: "center", color: "#fff", fontSize: 22 }}>💬</div>
        </div>
      </div>
    </div>
  );
}
