import React from "react";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

export default function VerdictBadge({ verdict }) {
  const getBadgeConfig = () => {
    switch (verdict?.toUpperCase()) {
      case "BUY":
        return {
          label: "GOOD BUY",
          className: "verdict-buy",
          icon: <CheckCircle2 size={24} />,
        };
      case "CONSIDER":
        return {
          label: "PROCEED WITH CAUTION",
          className: "verdict-consider",
          icon: <AlertTriangle size={24} />,
        };
      case "AVOID":
        return {
          label: "NOT RECOMMENDED",
          className: "verdict-avoid",
          icon: <XCircle size={24} />,
        };
      default:
        return {
          label: verdict || "NEUTRAL",
          className: "verdict-consider",
          icon: <AlertTriangle size={24} />,
        };
    }
  };

  const config = getBadgeConfig();

  return (
    <div className={`verdict-badge ${config.className}`}>
      {config.icon}
      <span>{config.label}</span>
    </div>
  );
}
