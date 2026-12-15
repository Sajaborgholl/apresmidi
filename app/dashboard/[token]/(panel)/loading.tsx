// Shown inside the dashboard shell (sidebar and tabs stay put) while a tab's
// data loads, so a tap always gets an answer at once, even on mobile data.
export default function DashboardLoading() {
  return (
    <div role="status" aria-label="Loading">
      <span className="sr-only">Loading…</span>
      <div aria-hidden>
        <div className="dash-skeleton h-8 w-56" />
        <div className="dash-skeleton mt-3 h-4 w-72 max-w-full" />
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="dash-skeleton h-24" />
          ))}
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="dash-skeleton h-56" />
          <div className="dash-skeleton h-56" />
        </div>
      </div>
    </div>
  );
}
