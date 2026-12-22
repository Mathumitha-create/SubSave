import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { money, date, localDate, today } from "../../utils/format";
import { categories } from "../../constants/subscriptions";
import { colors } from "../../constants/charts";
import { Brand, Button, Empty, Heading } from "../../components/common/index";
export function Calendar({ subs, setModal }) {
  const [cursor, setCursor] = useState(new Date()),
    [view, setView] = useState("month");
  const y = cursor.getFullYear(),
    m = cursor.getMonth();
  const startWeek = new Date(
    y,
    m,
    cursor.getDate() - ((cursor.getDay() + 6) % 7),
  );
  const endWeek = new Date(startWeek);
  endWeek.setDate(endWeek.getDate() + 6);
  const all = subs.filter((s) => ["Active", "Trial"].includes(s.status));
  const data = all.filter((s) =>
    view === "week"
      ? s.next_renewal_date >= localDate(startWeek) &&
        s.next_renewal_date <= localDate(endWeek)
      : s.next_renewal_date.startsWith(
          `${y}-${String(m + 1).padStart(2, "0")}`,
        ),
  );
  const first = new Date(y, m, 1),
    offset = (first.getDay() + 6) % 7,
    days = new Date(y, m + 1, 0).getDate();
  const cells =
    view === "week"
      ? Array.from(
          {
            length: 7,
          },
          (_, i) => {
            const d = new Date(startWeek);
            d.setDate(d.getDate() + i);
            return d;
          },
        )
      : Array.from(
          {
            length: Math.ceil((offset + days) / 7) * 7,
          },
          (_, i) =>
            i - offset + 1 > 0 && i - offset + 1 <= days
              ? new Date(y, m, i - offset + 1)
              : null,
        );
  function move(direction) {
    setCursor(
      view === "week"
        ? new Date(y, m, cursor.getDate() + direction * 7)
        : new Date(y, m + direction, 1),
    );
  }
  return (
    <>
      <Heading
        eyebrow="NO MORE SURPRISE RENEWALS"
        title="Renewal calendar"
        description="A clear view of what’s coming up, so you can plan ahead."
      >
        <Button secondary onClick={() => setCursor(new Date())}>
          Today
        </Button>
      </Heading>
      <section className="panel">
        <div className="calendar-toolbar">
          <div>
            <button
              className="icon-btn"
              onClick={() => move(-1)}
              aria-label="Previous period"
            >
              <ChevronLeft size={18} />
            </button>
            <h2>
              {view === "week"
                ? `${date(localDate(startWeek))} – ${date(localDate(endWeek))}`
                : cursor.toLocaleDateString("en", {
                    month: "long",
                    year: "numeric",
                  })}
            </h2>
            <button
              className="icon-btn"
              onClick={() => move(1)}
              aria-label="Next period"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <span className="subtle">
            Scheduled charges:{" "}
            <strong>
              {money(data.reduce((a, s) => a + Number(s.amount), 0))}
            </strong>
          </span>
          <div className="segmented">
            {["month", "week", "list"].map((v) => (
              <button
                key={v}
                className={view === v ? "selected" : ""}
                onClick={() => setView(v)}
              >
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {view !== "list" ? (
          <div
            className={"calendar-grid " + (view === "week" ? "week-view" : "")}
          >
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
              <div className="weekday" key={d}>
                {d}
              </div>
            ))}
            {cells.map((d, i) => (
              <div
                className={"calendar-cell " + (!d ? "muted-cell" : "")}
                key={i}
              >
                {d && (
                  <>
                    <span className={localDate(d) === today() ? "today" : ""}>
                      {d.getDate()}
                    </span>
                    {data
                      .filter((s) => s.next_renewal_date === localDate(d))
                      .map((s) => (
                        <button
                          className="calendar-event"
                          key={s.id}
                          onClick={() => setModal(s)}
                          style={{
                            borderColor:
                              colors[
                                categories.indexOf(s.category) % colors.length
                              ],
                          }}
                        >
                          {s.name}
                          <small>
                            {money(s.amount)}
                            {s.status === "Trial" ? " · Trial ends" : ""}
                          </small>
                        </button>
                      ))}
                  </>
                )}
              </div>
            ))}
          </div>
        ) : data.length ? (
          data
            .sort((a, b) =>
              a.next_renewal_date.localeCompare(b.next_renewal_date),
            )
            .map((s) => (
              <button
                className="renewal-row"
                onClick={() => setModal(s)}
                key={s.id}
              >
                <Brand s={s} />
                <strong>{s.name}</strong>
                <span>{date(s.next_renewal_date)}</span>
                <strong>{money(s.amount)}</strong>
                <ChevronRight size={17} />
              </button>
            ))
        ) : (
          <Empty title="A quiet month">
            No renewals are scheduled for this month.
          </Empty>
        )}
      </section>
    </>
  );
}
