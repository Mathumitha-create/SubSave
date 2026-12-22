import { useState } from "react";
import { Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { Button, Empty, Heading } from "../../components/common/index";
export function Notifications({ notifications, action }) {
  const [filter, setFilter] = useState("all");
  const data = notifications.filter(
    (n) =>
      filter === "all" ||
      (filter === "unread" && !n.is_read) ||
      filter === n.notification_type,
  );
  return (
    <>
      <Heading
        eyebrow="THE RIGHT NUDGE AT THE RIGHT TIME"
        title="Notifications"
        description="Stay a step ahead of renewals and trial conversions."
      >
        <Button
          secondary
          onClick={() => action("/notifications/read-all", {}, "patch")}
        >
          <CheckCheck size={16} />
          Mark all as read
        </Button>
      </Heading>
      <div className="info-note">
        <Bell size={18} />
        <p>
          In-app reminders are checked every minute. Email reminders are
          available when SMTP is configured and enabled in Settings.
        </p>
      </div>
      <div className="filter-bar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All notifications</option>
          <option value="unread">Unread only</option>
          <option>Renewal</option>
          <option>Trial expiration</option>
        </select>
      </div>
      <section className="panel">
        {data.length ? (
          data.map((n) => (
            <div
              className={"notification-row " + (!n.is_read ? "unread" : "")}
              key={n.id}
            >
              <span className="empty-icon">
                <Bell size={19} />
              </span>
              <div>
                <h3>{n.title}</h3>
                <p>{n.message}</p>
                <small>{new Date(n.created_at).toLocaleString()}</small>
              </div>
              {!n.is_read && (
                <button
                  className="icon-btn"
                  aria-label="Mark as read"
                  onClick={() =>
                    action("/notifications/" + n.id + "/read", {}, "patch")
                  }
                >
                  <Check size={17} />
                </button>
              )}
              <button
                className="icon-btn danger"
                aria-label="Delete notification"
                onClick={() =>
                  action("/notifications/" + n.id, undefined, "delete")
                }
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))
        ) : (
          <Empty title="You’re all caught up">
            Renewal and trial reminders will appear here when they are due.
          </Empty>
        )}
      </section>
    </>
  );
}
