"use client";

import { useCallback, useEffect, useState } from "react";

// Compose and manage platform announcements. Every active announcement
// appears as a banner in every user's dashboard until they dismiss it.
export default function AnnouncementManager() {
  const [announcements, setAnnouncements] = useState([]);

  const [title, setTitle] = useState("");

  const [message, setMessage] = useState("");

  const [busy, setBusy] = useState(false);

  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/announcements");

      const data = await response.json();

      if (data.success) {
        setAnnouncements(data.announcements);
      }
    } catch {
      // List simply stays empty; sending still works via feedback below.
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);

    return () => clearTimeout(timer);
  }, [load]);

  async function send() {
    if (!title.trim() || !message.trim()) {
      setFeedback("Title and message are both required");

      return;
    }

    setBusy(true);

    setFeedback("");

    try {
      const response = await fetch("/api/admin/announcements", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          title: title.trim(),

          message: message.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not send");
      }

      setTitle("");

      setMessage("");

      setFeedback("Sent — it is now showing in every user's dashboard.");

      await load();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusy(false);
    }
  }

  const [deletingId, setDeletingId] = useState(null);

  async function remove(id) {
    if (!window.confirm("Delete this announcement for all users?")) return;
    setDeletingId(id);
    setFeedback("");
    try {
      const response = await fetch(`/api/admin/announcements/${id}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not delete that announcement");
      }
      setFeedback("Announcement deleted.");
      await load();
    } catch (err) {
      setFeedback(err.message || "Could not delete that announcement");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="sai-card">
        <h3 className="sai-section-title">Send a notification to all users</h3>

        <p className="mt-1 text-sm text-text-secondary">
          It appears as a banner at the top of every shop dashboard. Users
          can dismiss it; it stays until you delete it here.
        </p>

        <div className="mt-4 space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title — e.g. New update is live"
            className="sai-input"
            maxLength={120}
          />

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message — e.g. We have added sale returns. Open Sales → Return Sale to try it."
            className="sai-input min-h-24"
            maxLength={600}
          />

          <div className="flex items-center gap-3">
            <button
              onClick={send}
              disabled={busy}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
            >
              {busy ? "Sending..." : "Send to All Users"}
            </button>

            {feedback && (
              <span className="text-sm text-text-secondary">{feedback}</span>
            )}
          </div>
        </div>
      </section>

      <section className="sai-card">
        <h3 className="sai-section-title">Sent announcements</h3>
        {feedback && (
          <p className="mt-2 text-sm text-text-secondary">{feedback}</p>
        )}

        <div className="mt-4 space-y-3">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-0"
            >
              <div>
                <p className="font-medium">{a.title}</p>

                <p className="mt-0.5 text-sm text-text-secondary">{a.message}</p>

                <p className="mt-1 text-xs text-text-muted">
                  {new Date(a.createdAt).toLocaleString()} · by{" "}
                  {a.createdByEmail} · dismissed by {a.dismissedBy} users
                </p>
              </div>

              <button
                onClick={() => remove(a.id)}
                disabled={deletingId === a.id}
                className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 disabled:opacity-60"
              >
                {deletingId === a.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          ))}

          {!announcements.length && (
            <p className="text-sm text-text-secondary">
              No announcements sent yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
