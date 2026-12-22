import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Layers3,
  ChartNoAxesCombined,
  Plus,
  ArrowUpRight,
  ArrowRight,
  MoreHorizontal,
  Check,
  TrendingUp,
  Wallet,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "../../services/api";
import { money, date, localDate, today } from "../../utils/format";
import { Brand, Button, Empty, Heading } from "../../components/common/index";
import { Stat } from "../../components/dashboard/Stat";
import { CategoryChart } from "../../components/charts/CategoryChart";
import { Trend } from "../../components/charts/Trend";
export function Overview({
  subs,
  allSubs,
  summary,
  payments,
  user,
  setModal,
  used,
}) {
  const upcoming = subs
    .filter(
      (s) =>
        ["Active", "Trial"].includes(s.status) &&
        s.next_renewal_date >= today() &&
        s.next_renewal_date <= localDate(new Date(Date.now() + 7 * 86400000)),
    )
    .sort((a, b) => a.next_renewal_date.localeCompare(b.next_renewal_date));
  const attention = subs.filter(
    (s) => s.status === "Active" && s.risk.score >= 60,
  );
  const budget = Number(summary.budget),
    percent = budget ? Math.round((Number(summary.monthly) / budget) * 100) : 0;
  return (
    <div className="dashboard-overview">
      <Heading
        eyebrow={new Date()
          .toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })
          .toUpperCase()}
        title={`A clearer picture, ${user.full_name.split(" ")[0]}.`}
        description="Your subscriptions at a glance. Let’s make every rupee count."
      >
        <Button onClick={() => setModal("new")}>
          <Plus size={17} />
          Add subscription
        </Button>
      </Heading>
      <div className="insight-banner">
        <span className="insight-icon">
          <Sparkles size={21} />
        </span>
        <div>
          <strong>
            {attention.length
              ? `A little review could save you ${money(summary.potential)} a month.`
              : "A good day to take control of your subscriptions."}
          </strong>
          <p>
            {attention.length
              ? `${attention.length} subscriptions could use a second look. See what’s still working for you.`
              : "Keep your usage up to date for more informed recommendations."}
          </p>
        </div>
        <Link to="/app/waste">
          Review insights <ArrowRight size={16} />
        </Link>
      </div>
      <div className="stats-grid">
        <Stat
          label="Monthly spending"
          value={money(summary.monthly)}
          icon={Wallet}
          note="Estimated recurring expenses"
        />
        <Stat
          label="Annual estimate"
          value={money(summary.annual)}
          icon={TrendingUp}
          note="Based on current subscriptions"
        />
        <Stat
          label="Active subscriptions"
          value={String(summary.active).padStart(2, "0")}
          icon={Layers3}
          note={`${allSubs.filter((s) => s.status === "Trial").length} free trials being tracked`}
        />
        <Stat
          label="Potential monthly savings"
          value={money(summary.potential)}
          icon={Sparkles}
          accent
          note="Review high-risk subscriptions"
        />
      </div>
      <div className="dashboard-charts">
        <section className="panel">
          <div className="panel-title">
            <div>
              <h3>Spending over time</h3>
              <p>Actual payments recorded over the last 6 months</p>
            </div>
            <span className="badge">RECORDED PAYMENTS</span>
          </div>
          <Trend payments={payments} compact />
        </section>
        <section className="panel">
          <div className="panel-title">
            <div>
              <h3>Where your money goes</h3>
              <p>Estimated monthly spending by category</p>
            </div>
            <ChartNoAxesCombined size={18} />
          </div>
          <CategoryChart subs={subs} compact />
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel renewals-panel">
          <div className="panel-title">
            <div>
              <h3>
                Coming up next <span className="count">{upcoming.length}</span>
              </h3>
              <p>Your renewals in the next 7 days</p>
            </div>
            <Link to="/app/calendar">
              View calendar <ArrowUpRight size={15} />
            </Link>
          </div>
          {upcoming.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>SUBSCRIPTION</th>
                    <th>RENEWAL DATE</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {upcoming.slice(0, 4).map((s) => (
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
                      <td>{date(s.next_renewal_date)}</td>
                      <td>
                        <strong>{money(s.amount)}</strong>
                        <small>{s.billing_cycle}</small>
                      </td>
                      <td>
                        <span
                          className={
                            "status " + (s.status === "Trial" ? "trial" : "")
                          }
                        >
                          {s.status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="icon-btn"
                          aria-label={"Edit " + s.name}
                          onClick={() => setModal(s)}
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Nothing around the corner">
              No renewals due in the next seven days.
            </Empty>
          )}
          <Link className="panel-bottom-link" to="/app/subscriptions">
            View all subscriptions <ArrowRight size={14} />
          </Link>
        </section>
        <section className="panel budget-panel">
          <div className="panel-title">
            <h3>Your monthly budget</h3>
            <span className="stat-icon">
              <Wallet size={18} />
            </span>
          </div>
          <p className="subtle">A little plan goes a long way.</p>
          <div className="budget-amount">
            {money(summary.monthly)} <span>of {money(budget)}</span>
          </div>
          <div className={"progress " + (percent > 100 ? "over" : "")}>
            <span
              style={{
                width: Math.min(percent, 100) + "%",
              }}
            />
          </div>
          <div className="budget-label">
            <span>{budget ? `${percent}% utilized` : "No budget set"}</span>
            <strong className={percent > 100 ? "danger" : "green"}>
              {budget
                ? money(budget - Number(summary.monthly)) + " remaining"
                : ""}
            </strong>
          </div>
          <div className="budget-message">
            <ShieldCheck size={17} />
            <p>
              {!budget
                ? "Set a comfortable limit for your monthly subscriptions."
                : percent > 100
                  ? "Your estimated spending exceeds your budget. Review subscriptions to find room."
                  : "You’re building a clearer picture of your monthly commitments."}
            </p>
          </div>
          <Link to="/app/settings" className="btn secondary full">
            Manage budget <ArrowRight size={14} />
          </Link>
        </section>
      </div>
      <div className="dashboard-details">
        <section className="panel attention-panel">
          <div className="panel-title">
            <div>
              <h3>A moment of attention</h3>
              <p>Small check-ins make better decisions possible.</p>
            </div>
            <Link to="/app/waste">
              All insights <ArrowUpRight size={15} />
            </Link>
          </div>
          {subs.length ? (
            <div className="checkin-grid">
              {subs
                .filter((s) => s.status === "Active")
                .slice(0, 3)
                .map((s) => (
                  <div className="checkin" key={s.id}>
                    <Brand s={s} />
                    <div>
                      <strong>{s.name}</strong>
                      <small>
                        {s.last_used_date
                          ? "Last recorded use " + date(s.last_used_date)
                          : "No usage recorded yet"}
                      </small>
                    </div>
                    <button onClick={() => used(s)} className="text-btn">
                      <Check size={15} /> Used it
                    </button>
                  </div>
                ))}
            </div>
          ) : (
            <Empty title="Start with one subscription">
              Add a service, then check in whenever you use it.
            </Empty>
          )}
        </section>
        <RecentActivity subs={allSubs} />
      </div>
    </div>
  );
}
function RecentActivity({ subs }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let live = true;
    api
      .get("/dashboard/activity")
      .then((r) => {
        if (live) setItems(r.data);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [subs]);
  return (
    <section className="panel recent-activity">
      <div className="panel-title">
        <div>
          <h3>Recent activity</h3>
          <p>Your latest subscription check-ins and changes</p>
        </div>
        <Layers3 size={17} />
      </div>
      {items.length ? (
        <div className="activity-list">
          {items.slice(0, 5).map((i) => (
            <div key={i.id}>
              <span className="activity-dot" />
              <div>
                <strong>
                  {i.action} · {i.description}
                </strong>
                <small>{new Date(i.created_at).toLocaleString("en-IN")}</small>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p>Your activity will appear as you add and use your subscriptions.</p>
      )}
    </section>
  );
}
