"use client";

import { useEffect, useState } from "react";

// Shows the platform admin's announcements at the top of the dashboard.
// Each banner can be dismissed per user; dismissed ones never come back
// for that user.
export default function AnnouncementBanner() {
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/announcements");

        const data = await response.json();

        if (data.success) {
          setAnnouncements(data.announcements);
        }
      } catch {
        // No banner is better than a broken dashboard.
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  async function dismiss(id) {
    setAnnouncements((current) => current.filter((a) => a.id !== id));

    try {
      await fetch(`/api/announcements/${id}/dismiss`, {
        method: "POST",
      });
    } catch {
      // Already hidden locally; worst case it reappears next visit.
    }
  }

  if (!announcements.length) {
    return null;
  }

  return (
    <div className="space-y-2 px-4 pt-4 lg:px-6">
      {announcements.map((a) => (
        <div
          key={a.id}
          className="flex items-start justify-between gap-3 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3"
        >
          <div className="text-sm">
            <p className="font-semibold text-text-primary">{a.title}</p>

            <p className="mt-0.5 text-text-secondary">{a.message}</p>
          </div>

          <button
            onClick={() => dismiss(a.id)}
            aria-label="Dismiss"
            className="rounded-md px-2 py-1 text-sm text-text-secondary hover:text-text-primary"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
