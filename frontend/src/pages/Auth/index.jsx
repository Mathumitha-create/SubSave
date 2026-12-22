import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import {
  Leaf,
  ArrowRight,
  Check,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";
import { api, err } from "../../services/api";
import { Button } from "../../components/common/index";
export function Auth({ register = false, setUser }) {
  const nav = useNavigate();
  const { register: field, handleSubmit, watch } = useForm();
  const [busy, setBusy] = useState(false);
  async function submit(d) {
    setBusy(true);
    try {
      const r = await api.post("/auth/" + (register ? "register" : "login"), d);
      setUser(r.data);
      nav("/app");
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <Link className="logo" to="/">
        <span>
          <Leaf />
        </span>
        SubSave.
      </Link>
      <div className="auth-box">
        <span className="eyebrow">YOUR MONEY. MORE INTENTIONALLY.</span>
        <h1>{register ? "Make room for more." : "Welcome back."}</h1>
        <p>
          {register
            ? "A clearer view of your recurring expenses starts here."
            : "Let’s put your subscriptions in perspective."}
        </p>
        <form onSubmit={handleSubmit(submit)}>
          {register && (
            <label>
              Full name
              <input
                autoComplete="name"
                required
                maxLength={120}
                {...field("fullName")}
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              required
              autoComplete="email"
              {...field("email")}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={10}
              maxLength={72}
              autoComplete={register ? "new-password" : "current-password"}
              {...field("password")}
            />
          </label>
          {register && (
            <>
              <label>
                Confirm password
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  onChange={(e) =>
                    e.target.setCustomValidity(
                      e.target.value === watch("password")
                        ? ""
                        : "Passwords do not match",
                    )
                  }
                />
              </label>
              <label className="checkbox">
                <input type="checkbox" required /> I agree to manage my own
                subscription decisions and the{" "}
                <a
                  href="#privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    alert(
                      "SubSave stores your account, subscriptions and manual activity. You can export or delete this information in Settings. No card numbers are collected. This local development build has no third-party data integrations.",
                    );
                  }}
                >
                  data terms
                </a>
                .
              </label>
              <small>
                Use at least 10 characters. Only INR accounts are supported in
                this version.
              </small>
            </>
          )}
          <Button disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null}
            {register ? "Create account" : "Sign in"}
            <ArrowRight size={17} />
          </Button>
        </form>
        <p className="auth-switch">
          {register ? "Already have an account?" : "New to SubSave?"}{" "}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
        {!register && (
          <Link className="text-btn" to="/forgot-password">
            Forgot your password?
          </Link>
        )}
      </div>
      <div className="auth-bottom">
        <ShieldCheck size={16} /> Your subscriptions stay private to your
        account.
      </div>
    </div>
  );
}
export function Identity({ mode }) {
  const { register, handleSubmit } = useForm();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const token = new URLSearchParams(location.search).get("token");
  async function submit(d) {
    setBusy(true);
    try {
      if (mode === "forgot")
        setMessage((await api.post("/auth/forgot-password", d)).data.message);
      else if (mode === "verify")
        setMessage(
          (
            await api.get("/auth/verify-email", {
              params: {
                token,
              },
            })
          ).data.message,
        );
      else {
        await api.post("/auth/reset-password", {
          token,
          password: d.password,
        });
        setMessage("Password reset. Sign in with your new password.");
      }
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <Link to="/" className="logo">
        <span>
          <Leaf />
        </span>
        SubSave.
      </Link>
      <div className="auth-box">
        <h1>
          {mode === "forgot"
            ? "A fresh start."
            : mode === "reset"
              ? "Choose a new password."
              : "Verify your email."}
        </h1>
        <p>
          {mode === "forgot"
            ? "We’ll email you a reset link if an account exists."
            : "Use the secure link from your SubSave email."}
        </p>
        {message ? (
          <div className="info-note">
            <Check size={17} />
            <p>{message}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(submit)}>
            {mode === "forgot" ? (
              <label>
                Email
                <input required type="email" {...register("email")} />
              </label>
            ) : mode === "reset" ? (
              <label>
                New password
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={72}
                  {...register("password")}
                />
              </label>
            ) : null}
            <Button disabled={busy || (mode !== "forgot" && !token)}>
              {busy && <LoaderCircle size={16} className="spin" />}
              {mode === "forgot"
                ? "Send reset link"
                : mode === "reset"
                  ? "Reset password"
                  : "Verify email"}
            </Button>
          </form>
        )}
        <Link
          to="/login"
          className="text-btn"
          style={{
            marginTop: 22,
          }}
        >
          Back to sign in <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
