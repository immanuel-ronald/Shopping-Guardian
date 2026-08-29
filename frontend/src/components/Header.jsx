import React from "react";
import { ShieldCheck, Sparkles } from "lucide-react";

export default function Header() {
  return (
    <header className="navbar">
      <div className="brand">
        <ShieldCheck size={30} color="#2563eb" />
        <span>Shopping Guardian</span>
      </div>

      <div className="ai-badge">
        <Sparkles size={16} color="#7c3aed" />
        <span>Powered by Gemini 3.6</span>
      </div>
    </header>
  );
}
