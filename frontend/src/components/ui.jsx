// Small shared UI primitives.
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export const BOT_COLORS = ["#7c5cff", "#ff5ca8", "#22d3ee", "#3ee58f", "#ffb547", "#ff6b5c", "#a855f7", "#3b82f6"];

export const pageMotion = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
};
export const stagger = { animate: { transition: { staggerChildren: 0.06 } } };
export const item = { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };

export function botGradient(color) {
  return `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 45%, #ff5ca8))`;
}

export function Modal({ open, onClose, children, width = 520 }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" onMouseDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="card modal glow-border" style={{ maxWidth: width }} onMouseDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CopyButton({ text, label = "Copy", className = "btn sm" }) {
  const [done, setDone] = useState(false);
  return (
    <button className={className} onClick={() => {
      navigator.clipboard.writeText(text);
      setDone(true); toast.success("Copied to clipboard");
      setTimeout(() => setDone(false), 1800);
    }}>
      {done ? <Check size={15} /> : <Copy size={15} />} {done ? "Copied" : label}
    </button>
  );
}

export function Toggle({ on, onChange }) {
  return <button type="button" className={`toggle ${on ? "on" : ""}`} onClick={() => onChange(!on)} aria-pressed={on} />;
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      <div className="e-ico"><Icon size={30} color="#b9a8ff" /></div>
      <h3 style={{ fontSize: 19, marginBottom: 8 }}>{title}</h3>
      <p className="text-2" style={{ margin: "0 auto 20px", maxWidth: 380 }}>{text}</p>
      {action}
    </div>
  );
}

/** Animated count-up number. */
export function CountUp({ value, duration = 900 }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf, start;
    const step = (t) => {
      start ??= t;
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{n.toLocaleString()}</>;
}

/** Smooth SVG area chart. */
export function AreaChart({ data, height = 140, color = "#7c5cff" }) {
  if (!data?.length) return null;
  const w = 600, h = height, max = Math.max(1, ...data.map((d) => d.count));
  const pts = data.map((d, i) => [(i / (data.length - 1)) * w, h - 16 - (d.count / max) * (h - 36)]);
  const path = pts.reduce((acc, [x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1], cx = (px + x) / 2;
    return `${acc} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, "");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <linearGradient id="ac-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".45" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
        <linearGradient id="ac-line" x1="0" x2="1"><stop offset="0" stopColor="#7c5cff" /><stop offset=".6" stopColor="#ff5ca8" /><stop offset="1" stopColor="#22d3ee" /></linearGradient>
      </defs>
      <motion.path d={`${path} L${w},${h} L0,${h} Z`} fill="url(#ac-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }} />
      <motion.path d={path} fill="none" stroke="url(#ac-line)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: "easeInOut" }} />
      {pts.map(([x, y], i) => data[i].count > 0 && <circle key={i} cx={x} cy={y} r="4" fill="#fff" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}
