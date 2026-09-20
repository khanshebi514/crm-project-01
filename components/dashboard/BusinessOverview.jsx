import DashboardCard from "./DashboardCard";

export default function BusinessOverview({ stats }) {
  console.log("BusinessOverview stats", stats);
  return (
    <section
      className="
      grid
      gap-6
      md:grid-cols-2
      xl:grid-cols-4
      "
    >
      <DashboardCard
        title="Sales"
        value={`Rs ${Number(stats.todaySales || 0).toLocaleString()}`}
        description="Today's sales"
      />

      <DashboardCard
        title="Profit"
        value={`Rs ${Number(stats.todayProfit || 0).toLocaleString()}`}
        description="Today's profit"
      />

      <DashboardCard
        title="Received"
        value={`Rs ${Number(stats.todayReceived || 0).toLocaleString()}`}
        description="Money collected"
      />

      <DashboardCard
        title="Due Amount"
        value={`Rs ${Number(stats.totalDue || 0).toLocaleString()}`}
        description="Pending payments"
      />
    </section>
  );
}
