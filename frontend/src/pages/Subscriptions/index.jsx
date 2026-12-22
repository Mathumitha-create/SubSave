import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useForm } from "react-hook-form";
import {
  Layers3,
  Search,
  Plus,
  Check,
  Trash2,
  Pencil,
  Grid2X2,
  List,
  LoaderCircle,
} from "lucide-react";
import { api, err } from "../../services/api";
import { money, date, today } from "../../utils/format";
import { categories, catalog } from "../../constants/subscriptions";
import {
  Brand,
  Button,
  Modal,
  Empty,
  Heading,
} from "../../components/common/index";
export function Subscriptions({ subs, setModal, used, action }) {
  const [category, setCategory] = useState("All categories"),
    [status, setStatus] = useState("All statuses"),
    [sort, setSort] = useState("renewal"),
    [view, setView] = useState("cards"),
    [cycle, setCycle] = useState("All cycles"),
    [usage, setUsage] = useState("All usage"),
    [maxCost, setMaxCost] = useState(""),
    [highRisk, setHighRisk] = useState(false);
  const data = subs
    .filter(
      (s) =>
        (category === "All categories" || category === s.category) &&
        (status === "All statuses" || s.status === status) &&
        (cycle === "All cycles" || s.billing_cycle === cycle) &&
        (usage === "All usage" || s.usage_frequency === usage) &&
        (!maxCost || Number(s.monthly) <= Number(maxCost)) &&
        (!highRisk || s.risk.score >= 60),
    )
    .sort((a, b) =>
      sort === "cost"
        ? Number(b.monthly) - Number(a.monthly)
        : sort === "risk"
          ? b.risk.score - a.risk.score
          : a.next_renewal_date.localeCompare(b.next_renewal_date),
    );
  return (
    <>
      <Heading
        eyebrow="YOUR RECURRING WORLD"
        title="My subscriptions"
        description="Everything you pay for. All in one place."
      >
        <Button onClick={() => setModal("new")}>
          <Plus size={17} /> Add subscription
        </Button>
      </Heading>
      <div className="filter-bar">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {["All categories", ...categories].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {[
            "All statuses",
            "Active",
            "Trial",
            "Paused",
            "Cancelled",
            "Expired",
            "Archived",
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="renewal">Sort: next renewal</option>
          <option value="cost">Sort: highest monthly cost</option>
          <option value="risk">Sort: waste risk</option>
        </select>
        <select
          aria-label="Billing cycle filter"
          value={cycle}
          onChange={(e) => setCycle(e.target.value)}
        >
          {[
            "All cycles",
            "Weekly",
            "Monthly",
            "Quarterly",
            "Half-yearly",
            "Yearly",
            "Custom",
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Usage filter"
          value={usage}
          onChange={(e) => setUsage(e.target.value)}
        >
          {["All usage", "Unknown", "Frequently", "Occasionally", "Rarely"].map(
            (c) => (
              <option key={c}>{c}</option>
            ),
          )}
        </select>
        <input
          className="max-price"
          aria-label="Maximum monthly cost"
          type="number"
          min="0"
          placeholder="Max ₹ / month"
          value={maxCost}
          onChange={(e) => setMaxCost(e.target.value)}
        />
        <label className="checkbox risk-filter">
          <input
            type="checkbox"
            checked={highRisk}
            onChange={(e) => setHighRisk(e.target.checked)}
          />
          High risk
        </label>
        <span className="subtle results">{data.length} subscriptions</span>
        <div className="segmented">
          <button
            aria-label="Card view"
            className={view === "cards" ? "selected" : ""}
            onClick={() => setView("cards")}
          >
            <Grid2X2 size={17} />
          </button>
          <button
            aria-label="Table view"
            className={view === "table" ? "selected" : ""}
            onClick={() => setView("table")}
          >
            <List size={17} />
          </button>
        </div>
      </div>
      {!data.length ? (
        <div className="panel">
          <Empty title="No subscriptions here yet">
            Add your first service or adjust your filters.
          </Empty>
        </div>
      ) : view === "table" ? (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>SERVICE</th>
                <th>MONTHLY ESTIMATE</th>
                <th>NEXT RENEWAL</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="service">
                      <Brand s={s} />
                      <div>
                        <strong>{s.name}</strong>
                        <small>{s.category}</small>
                      </div>
                    </div>
                  </td>
                  <td>{money(s.monthly)}</td>
                  <td>{date(s.next_renewal_date)}</td>
                  <td>
                    <span className="status">{s.status}</span>
                  </td>
                  <td>
                    <button
                      className="icon-btn"
                      onClick={() => setModal(s)}
                      aria-label={"Edit " + s.name}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => used(s)}
                      aria-label={"Mark " + s.name + " used"}
                    >
                      <Check size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="subscription-grid">
          {data.map((s) => (
            <article className="panel sub-card" key={s.id}>
              <div className="sub-card-head">
                <Brand s={s} />
                <span
                  className={"status " + (s.status === "Trial" ? "trial" : "")}
                >
                  {s.status}
                </span>
                <button
                  className="icon-btn"
                  onClick={() => setModal(s)}
                  aria-label={"Edit " + s.name}
                >
                  <Pencil size={16} />
                </button>
              </div>
              <h3>{s.name}</h3>
              <p>{s.category}</p>
              <div className="sub-price">
                {money(s.amount)} <span>/ {s.billing_cycle.toLowerCase()}</span>
              </div>
              <div className="sub-meta">
                <span>Next renewal</span>
                <strong>{date(s.next_renewal_date)}</strong>
              </div>
              <div className="sub-meta">
                <span>Usage</span>
                <span>
                  {s.last_used_date ? date(s.last_used_date) : "Unknown"}
                </span>
              </div>
              <div className="sub-meta">
                <span>Cost per use (billing period)</span>
                <span>
                  {s.costPerUse === null
                    ? "No sessions recorded"
                    : money(s.costPerUse) + " / use"}
                </span>
              </div>
              <div className="sub-meta">
                <span>Auto-renew</span>
                <span>{s.auto_renew ? "Enabled" : "Disabled"}</span>
              </div>
              <div className="sub-card-footer">
                <button className="text-btn" onClick={() => used(s)}>
                  <Check size={15} /> Mark as used
                </button>
                <button
                  className="icon-btn"
                  aria-label={"Archive " + s.name}
                  title="Archive subscription"
                  onClick={() => {
                    if (
                      confirm(
                        "Archive " +
                          s.name +
                          "? This removes it from active estimates.",
                      )
                    )
                      action(
                        "/subscriptions/" + s.id + "/status",
                        {
                          status: "Archived",
                        },
                        "patch",
                      );
                  }}
                >
                  <Layers3 size={16} />
                </button>
                <button
                  className="icon-btn danger"
                  aria-label={"Delete " + s.name}
                  onClick={() => {
                    if (
                      confirm(
                        "Permanently delete " +
                          s.name +
                          " and its usage history?",
                      )
                    )
                      action("/subscriptions/" + s.id, undefined, "delete");
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function SubscriptionForm({ initial, onClose, onSave }) {
  const [busy, setBusy] = useState(false),
    [catSearch, setCatSearch] = useState("");
  const { register, handleSubmit, setValue } = useForm({
    defaultValues: initial
      ? {
          ...initial,
          billingCycle: initial.billing_cycle,
          startDate: initial.start_date,
          nextRenewalDate: initial.next_renewal_date,
          lastUsedDate: initial.last_used_date,
          usageFrequency: initial.usage_frequency,
          customInterval: initial.custom_interval,
          autoRenew: initial.auto_renew,
          paymentMethodLabel: initial.payment_method_label,
          cancellationUrl: initial.cancellation_url,
          reminderDays: initial.reminder_days,
        }
      : {
          currency: "INR",
          billingCycle: "Monthly",
          startDate: today(),
          usageFrequency: "Unknown",
          status: "Active",
          autoRenew: true,
          reminderDays: 3,
        },
  });
  async function save(d) {
    setBusy(true);
    const body = {
      ...d,
      amount: Number(d.amount),
      lastUsedDate: d.lastUsedDate || null,
      customInterval: d.customInterval ? Number(d.customInterval) : null,
      reminderDays: Number(d.reminderDays),
    };
    try {
      await api[initial ? "put" : "post"](
        "/subscriptions" + (initial ? "/" + initial.id : ""),
        body,
      );
      toast.success(initial ? "Subscription updated" : "Subscription added");
      await onSave();
      onClose();
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={initial ? "Edit subscription" : "Add a subscription"}
      onClose={onClose}
    >
      <p className="subtle">
        Use the amount you actually pay. You can update this anytime.
      </p>
      {!initial && (
        <div className="catalog">
          <div className="search-box">
            <Search size={16} />
            <input
              placeholder="Find a service…"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
            />
          </div>
          <div className="catalog-items">
            {catalog
              .filter((x) =>
                x[0].toLowerCase().includes(catSearch.toLowerCase()),
              )
              .map((c) => (
                <button
                  type="button"
                  key={c[0]}
                  aria-label={c[0]}
                  onClick={() => {
                    setValue("name", c[0]);
                    setValue("provider", c[0]);
                    setValue("category", c[1]);
                  }}
                >
                  <Brand
                    s={{
                      name: c[0],
                    }}
                  />
                  {c[0]}
                </button>
              ))}
          </div>
        </div>
      )}
      <form onSubmit={handleSubmit(save)}>
        <div className="form-grid">
          <label>
            Subscription name
            <input required maxLength={120} {...register("name")} />
          </label>
          <label>
            Provider
            <input maxLength={120} {...register("provider")} />
          </label>
          <label>
            Category
            <select {...register("category")}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Amount (INR)
            <input
              type="number"
              min="0"
              max="999999999"
              step="0.01"
              required
              {...register("amount")}
            />
          </label>
          <label>
            Billing cycle
            <select {...register("billingCycle")}>
              {[
                "Weekly",
                "Monthly",
                "Quarterly",
                "Half-yearly",
                "Yearly",
                "Custom",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Custom interval (days)
            <input type="number" min="1" {...register("customInterval")} />
          </label>
          <label>
            Start date
            <input type="date" required {...register("startDate")} />
          </label>
          <label>
            Next renewal / trial end
            <input type="date" required {...register("nextRenewalDate")} />
          </label>
          <label>
            Last used date (optional)
            <input type="date" max={today()} {...register("lastUsedDate")} />
          </label>
          <label>
            Usage frequency
            <select {...register("usageFrequency")}>
              {["Unknown", "Frequently", "Occasionally", "Rarely"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select {...register("status")}>
              {[
                "Active",
                "Trial",
                "Paused",
                "Cancelled",
                "Expired",
                "Archived",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Reminder (days before)
            <input
              type="number"
              min="0"
              max="365"
              required
              {...register("reminderDays")}
            />
          </label>
          <label>
            Payment label
            <input
              placeholder="e.g. Personal card"
              maxLength={120}
              {...register("paymentMethodLabel")}
            />
          </label>
          <label>
            Cancellation URL
            <input
              type="url"
              placeholder="https://…"
              {...register("cancellationUrl")}
            />
          </label>
        </div>
        <label>
          Notes
          <textarea rows={2} maxLength={4000} {...register("notes")} />
        </label>
        <label className="checkbox">
          <input type="checkbox" {...register("autoRenew")} /> Auto-renewal is
          enabled
        </label>
        <div className="form-actions">
          <Button type="button" secondary onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy}>
            {busy ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <Check size={16} />
            )}
            Save subscription
          </Button>
        </div>
      </form>
      {initial && <UsageHistory subscription={initial} onSave={onSave} />}
    </Modal>
  );
}
function UsageHistory({ subscription, onSave }) {
  const [logs, setLogs] = useState([]),
    [loading, setLoading] = useState(true),
    [duration, setDuration] = useState(""),
    [usageDate, setUsageDate] = useState(today()),
    [busy, setBusy] = useState(false);
  async function load() {
    try {
      setLogs(
        (await api.get("/subscriptions/" + subscription.id + "/usage")).data,
      );
    } catch (e) {
      err(e);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [subscription.id]);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/subscriptions/" + subscription.id + "/usage", {
        usageDate,
        durationMinutes: duration ? Number(duration) : null,
      });
      toast.success("Usage recorded");
      await load();
      await onSave();
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="usage-history">
      <h3>Recorded usage</h3>
      <p>
        Usage is manually recorded. Cost per use counts sessions in the billing
        interval before the stored renewal date.
      </p>
      <form onSubmit={save}>
        <div className="form-grid">
          <label>
            Usage date
            <input
              type="date"
              required
              max={today()}
              value={usageDate}
              onChange={(e) => setUsageDate(e.target.value)}
            />
          </label>
          <label>
            Duration in minutes (optional)
            <input
              type="number"
              min="0"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
        </div>
        <Button secondary disabled={busy}>
          <Check size={15} />
          Record session
        </Button>
      </form>
      {loading ? (
        <p>Loading usage…</p>
      ) : logs.length ? (
        <div className="usage-logs">
          {logs.map((l) => (
            <div key={l.id}>
              <span>{date(l.usage_date)}</span>
              <span>
                {l.duration_minutes === null
                  ? "Duration not recorded"
                  : l.duration_minutes + " minutes"}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p>No usage sessions recorded. Usage is unknown.</p>
      )}
    </section>
  );
}
