import { useState } from "react";
import toast from "react-hot-toast";
import { useForm } from "react-hook-form";
import {
  Plus,
  Trash2,
  Download,
  TrendingUp,
  Wallet,
  LoaderCircle,
  Receipt,
  Upload,
} from "lucide-react";
import { api, err } from "../../services/api";
import { money, date, today } from "../../utils/format";
import { download } from "../../services/download";
import { Button, Modal, Empty, Heading } from "../../components/common/index";
import { Stat } from "../../components/dashboard/Stat";
import { CategoryChart } from "../../components/charts/CategoryChart";
import { Trend } from "../../components/charts/Trend";
export function Analytics({ subs, summary, payments, action }) {
  const [adding, setAdding] = useState(false),
    [range, setRange] = useState("all"),
    [receipt, setReceipt] = useState(null),
    [extracting, setExtracting] = useState(false);
  async function importReceipt(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Receipt must be under 5 MB");
      return;
    }
    setExtracting(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api.post("/receipts/extract", data);
      setReceipt(r.data);
      setAdding(true);
    } catch (e) {
      err(e);
    } finally {
      setExtracting(false);
    }
  }
  const filtered = payments.filter(
    (p) =>
      range === "all" ||
      new Date(p.payment_date) >=
        new Date(Date.now() - Number(range) * 86400000),
  );
  return (
    <>
      <Heading
        eyebrow="KNOW WHERE IT ALL GOES"
        title="Spending analytics"
        description="Projected commitments and actual payments, clearly distinguished."
      >
        <Button
          secondary
          onClick={() =>
            download("/analytics/export", "subsave-subscriptions.csv")
          }
        >
          <Download size={16} />
          Subscriptions CSV
        </Button>
        <Button
          secondary
          onClick={() =>
            download("/analytics/payments-export", "subsave-payments.csv")
          }
        >
          <Download size={16} />
          Payments CSV
        </Button>
        <label className="btn secondary upload-btn">
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            hidden
            disabled={extracting}
            onChange={importReceipt}
          />
          {extracting ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <Upload size={16} />
          )}
          Import receipt
        </label>
        <Button
          onClick={() => {
            setReceipt(null);
            setAdding(true);
          }}
        >
          <Plus size={16} />
          Record payment
        </Button>
      </Heading>
      <div className="stats-grid three">
        <Stat
          label="Estimated monthly expenses"
          value={money(summary.monthly)}
          icon={Wallet}
          note="Normalized recurring costs"
        />
        <Stat
          label="Recorded payments"
          value={money(filtered.reduce((a, p) => a + Number(p.amount), 0))}
          icon={Receipt}
          note={`${filtered.length} actual payment records`}
        />
        <Stat
          label="Estimated annual expenses"
          value={money(summary.annual)}
          icon={TrendingUp}
          note="Current monthly estimate × 12"
        />
      </div>
      <div className="dashboard-charts">
        <div className="panel">
          <div className="panel-title">
            <div>
              <h3>Recorded payment history</h3>
              <p>Actual spending · last six calendar months</p>
            </div>
          </div>
          <Trend payments={payments} />
        </div>
        <div className="panel">
          <h3>Projected category spending</h3>
          <CategoryChart subs={subs} />
        </div>
      </div>
      <section className="panel">
        <div className="panel-title">
          <h3>Payment records</h3>
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="all">All time</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="180">Last 180 days</option>
          </select>
        </div>
        {filtered.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>SERVICE</th>
                  <th>PAYMENT DATE</th>
                  <th>AMOUNT</th>
                  <th>REFERENCE</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name || "Deleted subscription"}</td>
                    <td>{date(p.payment_date)}</td>
                    <td>{money(p.amount)}</td>
                    <td>{p.transaction_reference || "—"}</td>
                    <td>
                      <button
                        className="icon-btn danger"
                        aria-label="Delete payment"
                        onClick={() => {
                          if (confirm("Delete this payment record?"))
                            action("/payments/" + p.id, undefined, "delete");
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Your payment history starts here">
            Record actual payments to build a financial history.
          </Empty>
        )}
      </section>
      {adding && (
        <PaymentForm
          receipt={receipt}
          subs={subs}
          onClose={() => setAdding(false)}
          onSave={async (d) => {
            const saved = await action("/payments", d);
            if (saved) setAdding(false);
          }}
        />
      )}
    </>
  );
}
export function PaymentForm({ subs, receipt, onClose, onSave }) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    defaultValues: {
      paymentDate: today(),
      amount: receipt?.amount || "",
    },
  });
  return (
    <Modal title="Record a payment" onClose={onClose}>
      {receipt && (
        <details className="receipt-preview" open>
          <summary>Extracted receipt · review before saving</summary>
          <p>{receipt.message}</p>
          <pre>{receipt.text}</pre>
        </details>
      )}
      <form
        onSubmit={handleSubmit((d) =>
          onSave({
            ...d,
            amount: Number(d.amount),
          }),
        )}
      >
        <label>
          Subscription
          <select required {...register("subscriptionId")}>
            {subs.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Amount (INR)
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            {...register("amount")}
          />
        </label>
        <label>
          Payment date
          <input
            required
            type="date"
            max={today()}
            {...register("paymentDate")}
          />
        </label>
        <label>
          Transaction reference (optional)
          <input maxLength={200} {...register("transactionReference")} />
        </label>
        <div className="form-actions">
          <Button secondary type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={isSubmitting}>Save payment</Button>
        </div>
      </form>
    </Modal>
  );
}
