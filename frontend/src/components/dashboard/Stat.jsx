import { useEffect, useMemo } from "react";
import { Layers3, X, Sparkles } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { money } from "../../utils/format";
import { catalog } from "../../constants/subscriptions";
import { colors } from "../../constants/charts";
import { categoryData } from "../../utils/analytics";
export function Stat({ label, value, icon: I, note, accent = false }) {
  return (
    <div className={"stat " + (accent ? "accent" : "")}>
      <div className="stat-label">
        {label}
        <span className="stat-icon">
          <I size={17} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">
        {accent ? <Sparkles size={13} /> : <span className="dot" />}
        {note}
      </div>
    </div>
  );
}
