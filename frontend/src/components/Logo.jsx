import { Sparkles } from "lucide-react";

export default function Logo({ size = 36 }) {
  return (
    <div className="logo">
      <div className="logo-mark" style={{ width: size, height: size }}><Sparkles size={size * 0.5} color="#fff" /></div>
      <span>Knowledge<span className="grad-text">Bot</span></span>
    </div>
  );
}
