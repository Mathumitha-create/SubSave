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
export function Brand({ s }) {
  const b = catalog.find((x) =>
    s.name.toLowerCase().includes(x[0].toLowerCase()),
  );
  return (
    <span
      className="brand"
      style={{
        background: b ? b[3] + "13" : "#f1f5f9",
        color: b?.[3] || "#64748b",
      }}
    >
      {b?.[2] || s.name.slice(0, 1)}
    </span>
  );
}
export function Button({ children, onClick, secondary = false, ...props }) {
  return (
    <button
      className={"btn " + (secondary ? "secondary" : "")}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
}
export function Modal({ title, children, onClose }) {
  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", h);
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <div className="overlay" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-heading">
          <h2>{title}</h2>
          <button
            aria-label="Close dialog"
            className="icon-btn"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Empty({ title = "A fresh start", children }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Layers3 />
      </span>
      <h3>{title}</h3>
      <p>
        {children ||
          "Add your first subscription to see your finances come together."}
      </p>
    </div>
  );
}
export function Heading({ eyebrow, title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
