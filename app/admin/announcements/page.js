import AnnouncementManager from "@/components/admin/AnnouncementManager";

export default function AdminAnnouncementsPage() {
  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Announcements</h2>

        <p className="sai-page-description">
          Broadcast a notification to every user of the platform — updates,
          maintenance notices, offers, anything they should see.
        </p>
      </section>

      <AnnouncementManager />
    </div>
  );
}
