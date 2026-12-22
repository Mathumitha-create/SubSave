import { Empty } from "../common/index";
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
export function CategoryChart({ subs, compact = false }) {
  const data = categoryData(subs),
    total = data.reduce((a, b) => a + b.value, 0);
  return data.length ? (
    <div className="category-chart">
      <div className="donut-wrap">
        <ResponsiveContainer width="100%" height={compact ? 150 : 185}>
          <PieChart>
            <Pie
              isAnimationActive={false}
              data={data}
              dataKey="value"
              innerRadius={compact ? 49 : 61}
              outerRadius={compact ? 65 : 79}
              paddingAngle={4}
              stroke="none"
            >
              {data.map((d, i) => (
                <Cell key={d.name} fill={colors[i % colors.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => money(v)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-label">
          <small>MONTHLY TOTAL</small>
          <strong>{money(total)}</strong>
        </div>
      </div>
      <div className="legend">
        {data.map((d, i) => (
          <div key={d.name}>
            <span>
              <i
                style={{
                  background: colors[i % colors.length],
                }}
              />
              {d.name}
            </span>
            <strong>{money(d.value)}</strong>
          </div>
        ))}
      </div>
    </div>
  ) : (
    <Empty title="Your spending mix" />
  );
}
