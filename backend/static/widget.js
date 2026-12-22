/*!
 * KnowledgeBot AI – embeddable chat widget
 * Usage: <script src="https://YOUR-SERVER/widget.js" data-key="kb_xxx" async></script>
 * Optional: data-position="left" | data-open="true"
 */
(function () {
  "use strict";
  var script = document.currentScript || document.querySelector('script[data-key][src*="widget.js"]');
  if (!script || window.__knowledgebot_loaded) return;
  window.__knowledgebot_loaded = true;

  var KEY = script.getAttribute("data-key");
  var API = new URL(script.src).origin;
  var POS = script.getAttribute("data-position") === "left" ? "left" : "right";
  var LS = "kb_" + KEY + "_";
  var visitorId = localStorage.getItem("kb_visitor") || (Math.random().toString(36).slice(2) + Date.now().toString(36));
  localStorage.setItem("kb_visitor", visitorId);
  var conversationId = localStorage.getItem(LS + "cid") || null;
  var history = JSON.parse(localStorage.getItem(LS + "msgs") || "[]");
  var busy = false;

  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // tiny, safe markdown: escape first, then format
  function md(s) {
    var h = esc(s);
    h = h.replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
      .replace(/_([^_\n]+)_/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/^### (.*)$/gm, "<h4>$1</h4>").replace(/^## (.*)$/gm, "<h4>$1</h4>")
      .replace(/^\s*[-•] (.*)$/gm, "<li>$1</li>").replace(/^\s*\d+\. (.*)$/gm, "<li>$1</li>");
    h = h.replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, "<ul>$1</ul>").replace(/<\/ul>\s*<ul>/g, "");
    return h.replace(/\n{2,}/g, "<br><br>").replace(/\n/g, "<br>").replace(/<br>(<\/?(ul|li|h4|pre))/g, "$1");
  }

  var host = document.createElement("div");
  host.id = "knowledgebot-widget";
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: "open" });

  function render(cfg) {
    var c = cfg.theme_color || "#7c5cff";
    root.innerHTML =
      "<style>" +
      ":host{all:initial}*{box-sizing:border-box;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
      ".kb{--c:" + c + ";position:fixed;bottom:24px;" + POS + ":24px;z-index:2147483000}" +
      ".fab{width:62px;height:62px;border-radius:50%;border:0;cursor:pointer;color:#fff;display:grid;place-items:center;" +
      "background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.45),transparent 45%),linear-gradient(135deg,var(--c),#ff5ca8);" +
      "box-shadow:0 12px 32px -6px var(--c),0 0 0 0 var(--c);transition:transform .35s cubic-bezier(.34,1.56,.64,1);animation:pulse 2.8s infinite}" +
      ".fab:hover{transform:scale(1.08) rotate(-6deg)}.fab svg{width:28px;height:28px;transition:transform .35s}" +
      ".kb.open .fab{animation:none}.kb.open .fab .i-chat{display:none}.kb:not(.open) .fab .i-x{display:none}" +
      "@keyframes pulse{0%{box-shadow:0 12px 32px -6px var(--c),0 0 0 0 color-mix(in srgb,var(--c) 55%,transparent)}70%{box-shadow:0 12px 32px -6px var(--c),0 0 0 16px transparent}100%{box-shadow:0 12px 32px -6px var(--c),0 0 0 0 transparent}}" +
      ".badge{position:absolute;top:-2px;" + (POS === "right" ? "left" : "right") + ":-4px;background:#fff;color:#111;font-size:11px;font-weight:700;padding:3px 7px;border-radius:99px;box-shadow:0 4px 14px rgba(0,0,0,.25)}" +
      ".kb.open .badge{display:none}" +
      ".panel{position:absolute;bottom:80px;" + POS + ":0;width:390px;height:620px;max-height:calc(100vh - 120px);display:flex;flex-direction:column;" +
      "border-radius:24px;overflow:hidden;background:rgba(14,14,24,.86);backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);" +
      "border:1px solid rgba(255,255,255,.1);box-shadow:0 30px 80px -20px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.04) inset;" +
      "transform-origin:bottom " + POS + ";transform:scale(.85) translateY(20px);opacity:0;pointer-events:none;transition:all .35s cubic-bezier(.34,1.4,.64,1)}" +
      ".kb.open .panel{transform:none;opacity:1;pointer-events:auto}" +
      ".hd{position:relative;padding:18px 18px 16px;display:flex;gap:12px;align-items:center;color:#fff;" +
      "background:linear-gradient(135deg,color-mix(in srgb,var(--c) 85%,#000),color-mix(in srgb,#ff5ca8 70%,var(--c)));overflow:hidden}" +
      ".hd:before{content:'';position:absolute;inset:-40%;background:radial-gradient(circle at 80% 0,rgba(255,255,255,.35),transparent 40%);animation:spin 14s linear infinite}" +
      "@keyframes spin{to{transform:rotate(360deg)}}" +
      ".av{position:relative;width:42px;height:42px;border-radius:14px;background:rgba(255,255,255,.2);display:grid;place-items:center;font-weight:800;font-size:18px;backdrop-filter:blur(6px)}" +
      ".av:after{content:'';position:absolute;bottom:-2px;right:-2px;width:12px;height:12px;border-radius:50%;background:#3ee58f;border:2px solid #fff}" +
      ".ttl{position:relative;flex:1;min-width:0}.ttl b{display:block;font-size:15.5px;letter-spacing:-.01em}.ttl span{font-size:12px;opacity:.85}" +
      ".hb{position:relative;background:rgba(255,255,255,.16);border:0;color:#fff;width:32px;height:32px;border-radius:10px;cursor:pointer;display:grid;place-items:center}" +
      ".hb:hover{background:rgba(255,255,255,.28)}" +
      ".msgs{flex:1;overflow-y:auto;padding:18px 16px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth}" +
      ".msgs::-webkit-scrollbar{width:6px}.msgs::-webkit-scrollbar-thumb{background:rgba(255,255,255,.15);border-radius:9px}" +
      ".m{max-width:85%;padding:11px 14px;border-radius:18px;font-size:14px;line-height:1.55;color:#ececf5;word-wrap:break-word;animation:in .35s cubic-bezier(.34,1.4,.64,1)}" +
      "@keyframes in{from{opacity:0;transform:translateY(10px) scale(.97)}}" +
      ".m.bot{align-self:flex-start;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.07);border-bottom-left-radius:6px}" +
      ".m.user{align-self:flex-end;color:#fff;background:linear-gradient(135deg,var(--c),color-mix(in srgb,#ff5ca8 65%,var(--c)));border-bottom-right-radius:6px;box-shadow:0 8px 22px -10px var(--c)}" +
      ".m ul{margin:6px 0;padding-left:18px}.m li{margin:3px 0}.m h4{margin:6px 0 4px;font-size:14px}.m a{color:#b9a8ff}" +
      ".m code{background:rgba(0,0,0,.35);padding:1px 5px;border-radius:5px;font-size:12.5px}.m pre{background:rgba(0,0,0,.4);padding:10px;border-radius:10px;overflow:auto}" +
      ".src{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.src span{font-size:11px;padding:3px 9px;border-radius:99px;background:rgba(255,255,255,.08);color:#c9c9e0;border:1px solid rgba(255,255,255,.08)}" +
      ".typing{display:flex;gap:5px;padding:14px 16px}.typing i{width:7px;height:7px;border-radius:50%;background:#b9a8ff;animation:b 1.2s infinite}" +
      ".typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}@keyframes b{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-6px);opacity:1}}" +
      ".cursor:after{content:'▍';margin-left:2px;animation:blink 1s steps(2) infinite;color:var(--c)}@keyframes blink{50%{opacity:0}}" +
      ".ft{padding:12px;border-top:1px solid rgba(255,255,255,.07)}" +
      ".box{display:flex;align-items:flex-end;gap:8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:6px 6px 6px 14px;transition:border .2s,box-shadow .2s}" +
      ".box:focus-within{border-color:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 22%,transparent)}" +
      "textarea{flex:1;resize:none;border:0;outline:0;background:transparent;color:#fff;font-size:14px;line-height:1.45;max-height:110px;padding:8px 0}" +
      "textarea::placeholder{color:#8a8aa3}" +
      ".send{width:38px;height:38px;flex:none;border:0;border-radius:12px;cursor:pointer;color:#fff;display:grid;place-items:center;background:linear-gradient(135deg,var(--c),#ff5ca8);transition:transform .2s,opacity .2s}" +
      ".send:hover{transform:scale(1.07)}.send:disabled{opacity:.4;cursor:default;transform:none}" +
      ".pw{text-align:center;font-size:10.5px;color:#6f6f88;margin-top:8px;letter-spacing:.02em}.pw b{background:linear-gradient(90deg,var(--c),#ff5ca8);-webkit-background-clip:text;color:transparent}" +
      "@media(max-width:480px){.kb{bottom:16px;" + POS + ":16px}.panel{position:fixed;inset:0;width:auto;height:auto;max-height:none;border-radius:0}.kb.open .fab{display:none}}" +
      "</style>" +
      '<div class="kb"><div class="panel" role="dialog" aria-label="Chat">' +
      '<div class="hd"><div class="av">' + esc((cfg.name || "A").charAt(0).toUpperCase()) + "</div>" +
      '<div class="ttl"><b>' + esc(cfg.name || "Assistant") + "</b><span>Online · replies instantly</span></div>" +
      '<button class="hb" data-a="reset" title="New conversation"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></button>' +
      '<button class="hb" data-a="close" title="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button></div>' +
      '<div class="msgs"></div>' +
      '<div class="ft"><div class="box"><textarea rows="1" placeholder="Type your question…"></textarea>' +
      '<button class="send" aria-label="Send"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg></button></div>' +
      '<div class="pw">Powered by <b>KnowledgeBot AI</b></div></div></div>' +
      '<button class="fab" aria-label="Open chat"><span class="badge">1</span>' +
      '<svg class="i-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.8-5.2A8.4 8.4 0 1 1 21 11.5z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/></svg>' +
      '<svg class="i-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>';

    var kb = root.querySelector(".kb"), msgs = root.querySelector(".msgs"),
      ta = root.querySelector("textarea"), send = root.querySelector(".send");

    function add(role, text, sources, streaming) {
      var el = document.createElement("div");
      el.className = "m " + role + (streaming ? " cursor" : "");
      el.innerHTML = role === "user" ? esc(text).replace(/\n/g, "<br>") : md(text);
      if (sources && sources.length) appendSources(el, sources);
      msgs.appendChild(el);
      msgs.scrollTop = msgs.scrollHeight;
      return el;
    }
    function appendSources(el, sources) {
      var s = document.createElement("div");
      s.className = "src";
      sources.slice(0, 3).forEach(function (x) { var t = document.createElement("span"); t.textContent = "📄 " + x.filename; s.appendChild(t); });
      el.appendChild(s);
    }
    function save() { localStorage.setItem(LS + "msgs", JSON.stringify(history.slice(-40))); if (conversationId) localStorage.setItem(LS + "cid", conversationId); }
    function paint() {
      msgs.innerHTML = "";
      add("bot", cfg.welcome_message || "Hi! How can I help?");
      history.forEach(function (m) { add(m.role, m.content, m.sources); });
    }
    paint();

    function toggle(open) {
      kb.classList.toggle("open", open);
      if (open) setTimeout(function () { ta.focus(); }, 250);
    }
    root.querySelector(".fab").onclick = function () { toggle(!kb.classList.contains("open")); };
    root.querySelector('[data-a="close"]').onclick = function () { toggle(false); };
    root.querySelector('[data-a="reset"]').onclick = function () {
      history = []; conversationId = null; localStorage.removeItem(LS + "cid"); save(); paint();
    };
    ta.addEventListener("input", function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 110) + "px"; });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } });
    send.onclick = ask;
    if (script.getAttribute("data-open") === "true") toggle(true);

    async function ask() {
      var text = ta.value.trim();
      if (!text || busy) return;
      busy = true; send.disabled = true; ta.value = ""; ta.style.height = "auto";
      add("user", text); history.push({ role: "user", content: text }); save();
      var typing = document.createElement("div");
      typing.className = "m bot typing"; typing.innerHTML = "<i></i><i></i><i></i>";
      msgs.appendChild(typing); msgs.scrollTop = msgs.scrollHeight;

      var answer = "", el = null, sources = [];
      try {
        var res = await fetch(API + "/api/widget/" + KEY + "/chat", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, conversation_id: conversationId, visitor_id: visitorId })
        });
        if (!res.ok) throw new Error((await res.json().catch(function () { return {}; })).detail || "Request failed");
        var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
        while (true) {
          var r = await reader.read();
          if (r.done) break;
          buf += dec.decode(r.value, { stream: true });
          var parts = buf.split("\n\n"); buf = parts.pop();
          parts.forEach(function (p) {
            var ev = (p.match(/^event: (.*)$/m) || [])[1], dl = (p.match(/^data: (.*)$/m) || [])[1];
            if (!ev || !dl) return;
            var d = JSON.parse(dl);
            if (ev === "meta") conversationId = d.conversation_id;
            else if (ev === "token") {
              if (!el) { typing.remove(); el = add("bot", "", null, true); }
              answer += d.text; el.innerHTML = md(answer); msgs.scrollTop = msgs.scrollHeight;
            } else if (ev === "done") sources = d.sources || [];
            else if (ev === "error") { answer = d.message; }
          });
        }
      } catch (e) { answer = answer || ("⚠️ " + (e.message || "Connection error")); }
      typing.remove();
      if (!el) el = add("bot", answer);
      el.classList.remove("cursor"); el.innerHTML = md(answer);
      if (sources.length) appendSources(el, sources);
      history.push({ role: "assistant", content: answer, sources: sources }); save();
      busy = false; send.disabled = false; ta.focus();
    }
  }

  fetch(API + "/api/widget/" + KEY + "/config")
    .then(function (r) { if (!r.ok) throw new Error("bad key"); return r.json(); })
    .then(render)
    .catch(function (e) { console.warn("[KnowledgeBot] widget disabled:", e.message); host.remove(); });
})();
