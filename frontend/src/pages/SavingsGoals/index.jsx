import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useForm } from "react-hook-form";
import { Target, Plus, Check, Trash2 } from "lucide-react";
import { api, err } from "../../services/api";
import { money, date, today } from "../../utils/format";
import { Button, Modal, Empty, Heading } from "../../components/common/index";
export function Goals() {
  const [goals, setGoals] = useState([]),
    [loading, setLoading] = useState(true),
    [adding, setAdding] = useState(false),
    [saving, setSaving] = useState(false),
    [cancelled, setCancelled] = useState([]),
    [history, setHistory] = useState([]);
  const { register, handleSubmit, reset } = useForm();
  async function load() {
    try {
      const [g, s, h] = await Promise.all([
        api.get("/goals"),
        api.get("/subscriptions"),
        api.get("/savings"),
      ]);
      setGoals(g.data);
      setCancelled(s.data.filter((x) => x.status === "Cancelled"));
      setHistory(h.data);
    } catch (e) {
      err(e);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(d) {
    try {
      await api.post("/goals", {
        ...d,
        targetAmount: Number(d.targetAmount),
      });
      toast.success("Goal created");
      setAdding(false);
      reset();
      load();
    } catch (e) {
      err(e);
    }
  }
  return (
    <>
      <Heading
        eyebrow="MAKE ROOM FOR SOMETHING GOOD"
        title="Savings goals"
        description="Give your financial intentions a name and a destination."
      >
        <Button secondary onClick={() => setSaving(true)}>
          <Check size={16} />
          Record avoided renewal
        </Button>
        <Button onClick={() => setAdding(true)}>
          <Plus size={17} />
          New goal
        </Button>
      </Heading>
      <div className="info-note">
        <Target size={18} />
        <p>
          Goals start at zero. Confirm an actual avoided renewal after its due
          date to record realized savings. Projected annual savings do not count
          as money already saved.
        </p>
      </div>
      {loading ? (
        <div className="skeleton" />
      ) : goals.length ? (
        <div className="subscription-grid">
          {goals.map((g) => (
            <div className="panel goal" key={g.id}>
              <div className="panel-title">
                <span className="empty-icon">
                  <Target />
                </span>
                <button
                  className="icon-btn danger"
                  aria-label="Delete goal"
                  onClick={async () => {
                    if (confirm("Delete this goal?"))
                      try {
                        await api.delete("/goals/" + g.id);
                        load();
                      } catch (e) {
                        err(e);
                      }
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <h3>{g.goal_name}</h3>
              <p>Target date · {date(g.target_date)}</p>
              <div className="budget-amount">
                {money(g.saved_amount)} <span>of {money(g.target_amount)}</span>
              </div>
              <div className="progress">
                <span
                  style={{
                    width:
                      Math.min(
                        100,
                        (Number(g.saved_amount) / Number(g.target_amount)) *
                          100,
                      ) + "%",
                  }}
                />
              </div>
              <small>
                {Math.round(
                  (Number(g.saved_amount) / Number(g.target_amount)) * 100,
                )}
                % achieved
              </small>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty title="What are you saving for?">
            Create your first goal and give your savings a purpose.
          </Empty>
        </div>
      )}
      <section className="panel savings-history">
        <div className="panel-title">
          <h3>Confirmed savings history</h3>
          <strong className="green">
            {money(history.reduce((a, h) => a + Number(h.amount), 0))}
          </strong>
        </div>
        {history.length ? (
          history.map((h) => (
            <div className="saving-row" key={h.id}>
              <span>{date(h.savings_date)}</span>
              <p>{h.reason}</p>
              <strong>{money(h.amount)}</strong>
            </div>
          ))
        ) : (
          <p>No avoided renewals recorded yet.</p>
        )}
      </section>
      {saving && (
        <SavingForm
          cancelled={cancelled}
          goals={goals}
          onClose={() => setSaving(false)}
          onSave={load}
        />
      )}{" "}
      {adding && (
        <Modal title="Create a savings goal" onClose={() => setAdding(false)}>
          <form onSubmit={handleSubmit(save)}>
            <label>
              Goal name
              <input
                required
                maxLength={120}
                placeholder="A little more breathing room"
                {...register("goalName")}
              />
            </label>
            <label>
              Target amount (INR)
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                {...register("targetAmount")}
              />
            </label>
            <label>
              Target date
              <input
                required
                type="date"
                min={today()}
                {...register("targetDate")}
              />
            </label>
            <div className="form-actions">
              <Button secondary type="button" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button>Create goal</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
export function SavingForm({ cancelled, goals, onClose, onSave }) {
  const { register, handleSubmit } = useForm({
    defaultValues: {
      savingsDate: today(),
    },
  });
  const [busy, setBusy] = useState(false);
  async function save(d) {
    setBusy(true);
    try {
      await api.post("/savings", {
        ...d,
        goalId: d.goalId || null,
        amount: Number(d.amount),
      });
      toast.success("Avoided renewal recorded");
      await onSave();
      onClose();
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Confirm an avoided renewal" onClose={onClose}>
      <p className="subtle">
        Record only a charge that was actually avoided after an externally
        completed cancellation. You can record each service once per date, up to
        its billing amount.
      </p>
      {cancelled.length ? (
        <form onSubmit={handleSubmit(save)}>
          <label>
            Cancelled subscription
            <select required {...register("subscriptionId")}>
              {cancelled.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name} · {money(s.amount)} / {s.billing_cycle}
                </option>
              ))}
            </select>
          </label>
          <label>
            Allocate to goal (optional)
            <select {...register("goalId")}>
              <option value="">No goal</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.goal_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Avoided amount (INR)
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              {...register("amount")}
            />
          </label>
          <label>
            Avoided renewal date
            <input
              type="date"
              required
              max={today()}
              {...register("savingsDate")}
            />
          </label>
          <label>
            Reason
            <input required maxLength={500} {...register("reason")} />
          </label>
          <label className="checkbox">
            <input type="checkbox" required />I confirm this renewal was
            actually avoided and has not already been recorded.
          </label>
          <div className="form-actions">
            <Button type="button" secondary onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={busy}>Confirm saving</Button>
          </div>
        </form>
      ) : (
        <Empty title="No cancelled services yet">
          After cancelling a service externally, confirm its cancelled status
          and return here once the renewal has been avoided.
        </Empty>
      )}
    </Modal>
  );
}
