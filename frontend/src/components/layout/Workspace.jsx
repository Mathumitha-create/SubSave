import { useState, useEffect } from "react";
import { Routes, Route, NavLink, Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import {
  Leaf,
  Bell,
  Settings,
  Search,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Sun,
  Moon,
  Menu,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { api, err } from "../../services/api";
import { today } from "../../utils/format";
import { navItems } from "../../constants/navigation";
import { Button, Empty } from "../common/index";
import { Overview } from "../../pages/Dashboard";
import { Subscriptions, SubscriptionForm } from "../../pages/Subscriptions";
import { Waste } from "../../pages/WasteDetector";
import { Calendar } from "../../pages/Calendar";
import { Analytics } from "../../pages/Analytics";
import { Goals } from "../../pages/SavingsGoals";
import { Notifications } from "../../pages/Notifications";
import { Preferences } from "../../pages/Settings";
export function Workspace({ user, setUser, theme, setTheme }) {
  const [subs, setSubs] = useState([]),
    [summary, setSummary] = useState(null),
    [payments, setPayments] = useState([]),
    [notifications, setNotifications] = useState([]),
    [loading, setLoading] = useState(true),
    [failed, setFailed] = useState(false),
    [modal, setModal] = useState(null),
    [search, setSearch] = useState(""),
    [mobile, setMobile] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [profileOpen, setProfileOpen] = useState(false);
  const nav = useNavigate();
  async function load() {
    try {
      const [s, d, p, n] = await Promise.all([
        api.get("/subscriptions"),
        api.get("/dashboard/summary"),
        api.get("/payments"),
        api.get("/notifications"),
      ]);
      setSubs(s.data);
      setSummary(d.data);
      setPayments(p.data);
      setNotifications(n.data);
      setFailed(false);
    } catch (e) {
      setFailed(true);
      err(e);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function logout() {
    try {
      await api.post("/auth/logout");
      setUser(null);
      nav("/login");
    } catch (e) {
      err(e);
    }
  }
  async function action(p, data, method = "post") {
    try {
      await api[method](p, data);
      toast.success("Saved successfully");
      await load();
      return true;
    } catch (e) {
      err(e);
      return false;
    }
  }
  const used = (s) =>
    action(`/subscriptions/${s.id}/usage`, {
      usageDate: today(),
      durationMinutes: null,
    });
  const filtered = subs.filter((s) =>
    (s.name + " " + s.category).toLowerCase().includes(search.toLowerCase()),
  );
  const unread = notifications.filter((x) => !x.is_read).length;
  const ctx = {
    subs: filtered,
    allSubs: subs,
    summary,
    payments,
    notifications,
    load,
    action,
    used,
    setModal,
    user,
    setUser,
  };
  return (
    <div className={"workspace " + (collapsed ? "collapsed" : "")}>
      <aside className={mobile ? "sidebar open" : "sidebar"}>
        <Link className="logo" to="/app">
          <span>
            <Leaf size={23} />
          </span>
          SubSave<span className="logo-dot">.</span>
        </Link>
        <div className="workspace-label">
          <span className="workspace-avatar">P</span>Personal workspace
          <ChevronDown size={14} />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {navItems.map(([path, label, I], i) => (
            <NavLink
              key={path}
              title={label}
              aria-label={label}
              to={"/app" + (path ? "/" + path : "")}
              end={i === 0}
              onClick={() => {
                setMobile(false);
                setSearch("");
              }}
            >
              <I size={19} />
              <span>{label}</span>
              {path === "waste" &&
              subs.filter((s) => s.status === "Active" && s.risk.score >= 60)
                .length > 0 ? (
                <b className="nav-badge">
                  {
                    subs.filter(
                      (s) => s.status === "Active" && s.risk.score >= 60,
                    ).length
                  }
                </b>
              ) : null}
              {path === "notifications" && unread > 0 ? (
                <b className="nav-badge">{unread}</b>
              ) : null}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-tip">
          <span className="tip-icon">
            <Sparkles size={19} />
          </span>
          <h4>
            A little less waste.
            <br />A little more possibility.
          </h4>
          <p>Small subscription decisions can make a real difference.</p>
          <Link to="/app/waste">
            Find your savings <ArrowRight size={14} />
          </Link>
        </div>
        <div className="sidebar-user">
          <span className="avatar">
            {user.full_name
              .split(" ")
              .map((s) => s[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            <strong>{user.full_name}</strong>
            <small>Personal account</small>
          </div>
          <button className="icon-btn" aria-label="Sign out" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      {mobile && (
        <div className="sidebar-shade" onClick={() => setMobile(false)} />
      )}
      <main className="main">
        <header className="topbar">
          <button
            className="icon-btn mobile-only"
            onClick={() => setMobile(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>
          <button
            className="icon-btn desktop-collapse"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          <div className="breadcrumb">
            {user.is_demo ? (
              <span className="demo-label">DEMO WORKSPACE</span>
            ) : (
              "Workspace"
            )}{" "}
            <ChevronRight size={14} />
            <span>
              {navItems.find(
                ([p]) => location.pathname === "/app" + (p ? "/" + p : ""),
              )?.[1] || "Overview"}
            </span>
          </div>
          <div className="top-actions">
            <div className="search-box">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (
                    e.target.value &&
                    location.pathname !== "/app/subscriptions"
                  )
                    nav("/app/subscriptions");
                }}
                placeholder="Search subscriptions…"
                aria-label="Search subscriptions"
              />
              <kbd>⌕</kbd>
            </div>
            <button
              className="icon-btn"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label="Toggle color theme"
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <Link
              className="icon-btn notification-bell"
              aria-label={`${unread} unread notifications`}
              to="/app/notifications"
            >
              <Bell size={19} />
              {unread > 0 && <i />}
            </Link>
            <div className="profile-menu">
              <button
                className="avatar small"
                aria-label="Account menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(!profileOpen)}
              >
                {user.full_name[0]}
              </button>
              {profileOpen && (
                <div className="profile-dropdown">
                  <strong>{user.full_name}</strong>
                  <Link
                    to="/app/settings"
                    onClick={() => setProfileOpen(false)}
                  >
                    <Settings size={15} />
                    Profile & settings
                  </Link>
                  <button onClick={logout}>
                    <LogOut size={15} />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="content">
          {loading ? (
            <div className="skeleton-wrap">
              {[1, 2, 3, 4, 5, 6].map((x) => (
                <div className="skeleton" key={x} />
              ))}
            </div>
          ) : failed ? (
            <div className="panel error-panel">
              <AlertCircle />
              <h2>We couldn’t load your workspace.</h2>
              <p>
                Check that the API and PostgreSQL are running, then try again.
              </p>
              <Button onClick={load}>Try again</Button>
            </div>
          ) : (
            <motion.div
              initial={{
                opacity: 0,
                y: 6,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
            >
              <Routes>
                <Route index element={<Overview {...ctx} />} />
                <Route
                  path="subscriptions"
                  element={<Subscriptions {...ctx} />}
                />
                <Route path="waste" element={<Waste {...ctx} />} />
                <Route path="calendar" element={<Calendar {...ctx} />} />
                <Route path="analytics" element={<Analytics {...ctx} />} />
                <Route path="goals" element={<Goals {...ctx} />} />
                <Route
                  path="notifications"
                  element={<Notifications {...ctx} />}
                />
                <Route path="settings" element={<Preferences {...ctx} />} />
                <Route path="*" element={<Empty title="Page not found" />} />
              </Routes>
            </motion.div>
          )}
          <div className="content-footer">
            <span>
              <Leaf size={13} /> A little clarity goes a long way.
            </span>
            <span>Made for mindful spending</span>
          </div>
        </div>
      </main>
      {modal && (
        <SubscriptionForm
          initial={modal === "new" ? null : modal}
          onClose={() => setModal(null)}
          onSave={load}
        />
      )}
    </div>
  );
}
