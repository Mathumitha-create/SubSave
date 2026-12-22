import { useState, useEffect } from "react";
import { Routes, Route, Link } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { LoaderCircle } from "lucide-react";
import { api } from "./services/api";
import { Empty } from "./components/common/index";
import { Workspace } from "./components/layout/Workspace";
import { Landing } from "./pages/Landing";
import { Auth, Identity } from "./pages/Auth";
export function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [theme, setTheme] = useState(localStorage.getItem("theme") || "light");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);
  useEffect(() => {
    api
      .get("/user/profile")
      .then((r) => setUser(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
    const h = () => setUser(null);
    window.addEventListener("session-expired", h);
    return () => window.removeEventListener("session-expired", h);
  }, []);
  return (
    <>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth setUser={setUser} />} />
        <Route path="/register" element={<Auth register setUser={setUser} />} />
        <Route path="/forgot-password" element={<Identity mode="forgot" />} />
        <Route path="/reset-password" element={<Identity mode="reset" />} />
        <Route path="/verify-email" element={<Identity mode="verify" />} />
        <Route
          path="/app/*"
          element={
            loading ? (
              <div className="full-loading">
                <LoaderCircle className="spin" />
                Loading your workspace…
              </div>
            ) : user ? (
              <Workspace
                user={user}
                setUser={setUser}
                theme={theme}
                setTheme={setTheme}
              />
            ) : (
              <Auth setUser={setUser} />
            )
          }
        />
        <Route
          path="*"
          element={
            <Empty title="Page not found">
              <Link to="/">Return home</Link>
            </Empty>
          }
        />
      </Routes>
    </>
  );
}
