import React, { useState } from "react";
import {
  Check,
  TrendingUp,
  ShieldCheck,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { ResponsiveContainer, XAxis, Tooltip, BarChart, Bar } from "recharts";
import { api, err } from "../../services/api";
import { money, date, localDate, today } from "../../utils/format";
import { Brand, Button, Empty, Heading } from "../../components/common/index";
import { Stat } from "../../components/dashboard/Stat";
export function Waste({ subs, summary, used, action, setModal }) {
  const [selected, setSelected] = useState([]),
    [simulation, setSimulation] = useState(null);
  const simulationRequest = React.useRef(0);
  const active = subs
    .filter((s) => ["Active", "Trial"].includes(s.status))
    .sort((a, b) => b.risk.score - a.risk.score);
  const high = active.filter(
    (s) => s.risk.score >= 60 && s.status === "Active",
  );
  const health = active.length
    ? Math.round(
        100 - active.reduce((a, s) => a + s.risk.score, 0) / active.length,
      )
    : null;
  async function simulate(ids) {
    setSelected(ids);
    const request = ++simulationRequest.current;
    try {
      const response = await api.post("/waste/simulate", {
        ids,
      });
      if (request === simulationRequest.current) setSimulation(response.data);
    } catch (e) {
      err(e);
    }
  }
  return (
    <>
      <Heading
        eyebrow="A SECOND LOOK CAN GO A LONG WAY"
        title="Waste detector"
        description="Transparent insights to help you decide what’s still worth paying for."
      />
      <div className="stats-grid three">
        <Stat
          label="Subscription health"
          value={health === null ? "—" : health + "/100"}
          icon={ShieldCheck}
          note="100 minus average risk score"
        />
        <Stat
          label="Potential monthly savings"
          value={money(summary.potential)}
          icon={Sparkles}
          accent
          note={`${high.length} high-risk subscriptions to review`}
        />
        <Stat
          label="Potential annual savings"
          value={money(Number(summary.potential) * 12)}
          icon={TrendingUp}
          note="Projected savings, not money saved"
        />
      </div>
      <div className="info-note">
        <ShieldCheck size={18} />
        <p>
          These are review prompts, not cancellation instructions. Usage is
          manually recorded; services in the same category may serve different
          needs.
        </p>
      </div>
      <div className="waste-layout">
        <div>
          {active.length ? (
            active.map((s) => (
              <article className="panel risk-card" key={s.id}>
                <div className="risk-head">
                  <Brand s={s} />
                  <div>
                    <h3>{s.name}</h3>
                    <span className="subtle">
                      {money(s.monthly)} / month estimated
                    </span>
                  </div>
                  <span className={"risk " + s.risk.level.toLowerCase()}>
                    {s.risk.level} · {s.risk.score}/100
                  </span>
                </div>
                {s.status === "Trial" && (
                  <p className="trial-notice">
                    Trial ends {date(s.next_renewal_date)} · Expected charge{" "}
                    {money(s.amount)}
                  </p>
                )}
                {s.review_after && s.review_after > today() && (
                  <p
                    className="subtle"
                    style={{
                      fontSize: 10,
                      marginTop: 12,
                    }}
                  >
                    Review scheduled for {date(s.review_after)}
                  </p>
                )}
                <ul>
                  {s.risk.reasons.length ? (
                    s.risk.reasons.map((r) => <li key={r}>{r}</li>)
                  ) : (
                    <li>No elevated risk signals in the current data.</li>
                  )}
                </ul>
                <div className="risk-actions">
                  <Button secondary onClick={() => used(s)}>
                    <Check size={15} /> Mark as used
                  </Button>
                  <Button secondary onClick={() => setModal(s)}>
                    Review details
                  </Button>
                  <Button
                    secondary
                    onClick={() =>
                      action("/subscriptions/" + s.id + "/review", {
                        reviewAfter: localDate(
                          new Date(Date.now() + 30 * 86400000),
                        ),
                      })
                    }
                  >
                    Keep · review in 30 days
                  </Button>
                  <Button
                    secondary
                    onClick={() =>
                      action("/subscriptions/" + s.id + "/review", {
                        reviewAfter: localDate(
                          new Date(Date.now() + 7 * 86400000),
                        ),
                      })
                    }
                  >
                    Remind in 7 days
                  </Button>
                  {s.cancellation_url && (
                    <a
                      className="btn secondary"
                      href={s.cancellation_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Review cancellation <ExternalLink size={14} />
                    </a>
                  )}
                  <button
                    className="text-btn danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Have you completed cancellation externally? Confirming changes this record only.",
                        )
                      )
                        action(
                          "/subscriptions/" + s.id + "/status",
                          {
                            status: "Cancelled",
                          },
                          "patch",
                        );
                    }}
                  >
                    Confirm cancelled
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="panel">
              <Empty title="Nothing to analyze yet">
                Add your services and record usage to get informed
                recommendations.
              </Empty>
            </div>
          )}
        </div>
        <aside className="panel simulator">
          <span className="eyebrow">
            <Sparkles size={15} /> EXPLORE THE POSSIBILITIES
          </span>
          <h3>What if I cancel?</h3>
          <p>Select services to compare your estimated expenses.</p>
          {active
            .filter((s) => s.status === "Active")
            .map((s) => (
              <label className="simulation-option" key={s.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(s.id)}
                  onChange={(e) =>
                    simulate(
                      e.target.checked
                        ? [...selected, s.id]
                        : selected.filter((x) => x !== s.id),
                    )
                  }
                />
                <span>{s.name}</span>
                <strong>{money(s.monthly)}</strong>
              </label>
            ))}
          {simulation && (
            <>
              <div className="simulation-total">
                <span>Potential monthly savings</span>
                <strong>{money(simulation.monthly)}</strong>
              </div>
              <ResponsiveContainer width="100%" height={150}>
                <BarChart
                  data={[
                    {
                      name: "Current",
                      value: simulation.before,
                    },
                    {
                      name: "After",
                      value: simulation.after,
                    },
                  ]}
                >
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => money(v)} />
                  <Bar dataKey="value" fill="#059669" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <small>
                {money(simulation.annual)} potential savings per year
              </small>
            </>
          )}
          <p className="fine-print">
            Simulation only. Your subscription records are unchanged.
          </p>
        </aside>
      </div>
    </>
  );
}
