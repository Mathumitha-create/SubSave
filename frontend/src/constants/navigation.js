import {
  LayoutDashboard,
  Layers3,
  ScanLine,
  CalendarDays,
  ChartNoAxesCombined,
  Target,
  Bell,
  Settings,
} from "lucide-react";
const navItems = [
  ["", "Overview", LayoutDashboard],
  ["subscriptions", "My subscriptions", Layers3],
  ["waste", "Waste detector", ScanLine],
  ["calendar", "Renewal calendar", CalendarDays],
  ["analytics", "Spending analytics", ChartNoAxesCombined],
  ["goals", "Savings goals", Target],
  ["notifications", "Notifications", Bell],
  ["settings", "Settings", Settings],
];
export { navItems };
