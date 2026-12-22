import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useForm } from "react-hook-form";
import { Check, Trash2, Download, LoaderCircle } from "lucide-react";
import { api, err } from "../../services/api";
import { download } from "../../services/download";
import { Button, Heading } from "../../components/common/index";
export function Preferences({ user, setUser, load }) {
  const { register, handleSubmit } = useForm({
    defaultValues: {
      fullName: user.full_name,
      budget: user.budget,
      emailReminders: user.email_reminders,
    },
  });
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  async function save(d) {
    setBusy(true);
    try {
      const r = await api.put("/user/profile", {
        ...d,
        budget: Number(d.budget),
      });
      setUser(r.data);
      await load();
      toast.success("Preferences saved");
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        eyebrow="A WORKSPACE THAT WORKS FOR YOU"
        title="Settings"
        description="Your profile, spending boundaries, and personal data."
      />
      <div className="settings-layout">
        <section className="panel">
          <h3>Profile & monthly budget</h3>
          <p className="subtle">Make your spending plan personal.</p>
          <form onSubmit={handleSubmit(save)}>
            <label>
              Full name
              <input required maxLength={120} {...register("fullName")} />
            </label>
            <label>
              Email address
              <input disabled value={user.email} />
            </label>
            <div className="verification-row">
              <span className={user.email_verified ? "green" : "subtle"}>
                {user.email_verified
                  ? "Email verified"
                  : "Email not yet verified"}
              </span>
              {!user.email_verified && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={async () => {
                    try {
                      toast.success(
                        (await api.post("/auth/send-verification")).data
                          .message,
                      );
                    } catch (e) {
                      err(e);
                    }
                  }}
                >
                  Send verification link
                </button>
              )}
            </div>
            <label>
              Monthly subscription budget (INR)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                {...register("budget")}
              />
            </label>
            <label className="checkbox">
              <input type="checkbox" {...register("emailReminders")} /> Email
              renewal reminders (requires configured SMTP)
            </label>
            <small>
              A zero budget disables budget utilization comparisons. All costs
              are tracked in INR.
            </small>
            <div className="form-actions">
              <Button disabled={busy}>
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <Check size={16} />
                )}
                Save changes
              </Button>
            </div>
          </form>
        </section>
        <div>
          <section className="panel">
            <h3>Your data, in your hands</h3>
            <p>
              Download your account, subscriptions, payment records, goals, and
              usage history.
            </p>
            <Button
              secondary
              onClick={() =>
                download("/user/export", "subsave-personal-data.json", true)
              }
            >
              <Download size={16} />
              Export personal data
            </Button>
          </section>
          <section className="panel danger-zone">
            <h3>Delete account</h3>
            <p>
              Permanently delete your account and all associated records. This
              cannot be undone.
            </p>
            <button
              className="btn danger-btn"
              onClick={async () => {
                if (
                  prompt(
                    "Type DELETE to permanently remove your account and all data.",
                  ) === "DELETE"
                )
                  try {
                    await api.delete("/user/profile");
                    setUser(null);
                    nav("/");
                  } catch (e) {
                    err(e);
                  }
              }}
            >
              <Trash2 size={16} />
              Delete my account
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
