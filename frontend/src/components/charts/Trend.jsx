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
export function Trend({ payments, compact = false }) {
  const data = useMemo(() => {
    const now = new Date();
    return Array.from(
      {
        length: 6,
      },
      (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1),
          k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        return {
          name: d.toLocaleDateString("en", {
            month: "short",
          }),
          amount: payments
            .filter((p) => p.payment_date.startsWith(k))
            .reduce((a, p) => a + Number(p.amount), 0),
        };
      },
    );
  }, [payments]);
  return (
    <>
      <ResponsiveContainer width="100%" height={compact ? 150 : 230}>
        <AreaChart
          data={data}
          margin={{
            top: 20,
            right: 15,
            left: 0,
            bottom: 0,
          }}
        >
          <defs>
            <linearGradient id="spend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity={0.17} />
              <stop offset="100%" stopColor="#059669" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 4"
            stroke="var(--border)"
          />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{
              fill: "#94a3b8",
              fontSize: 11,
            }}
            dy={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{
              fill: "#94a3b8",
              fontSize: 10,
            }}
            tickFormatter={(x) => "₹" + x}
            width={50}
          />
          <Tooltip
            formatter={(v) => money(v)}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              color: "#111827",
            }}
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="amount"
            stroke="#059669"
            strokeWidth={2.5}
            fill="url(#spend)"
          />
        </AreaChart>
      </ResponsiveContainer>
      {!payments.length && (
        <div className="chart-caption">
          Record a payment to start your actual spending history.
        </div>
      )}
    </>
  );
}
