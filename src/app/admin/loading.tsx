export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-cloud text-navy">
      <div className="h-16 border-b border-white/10 bg-navy" />
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 animate-pulse">
        <div className="h-28 rounded-3xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-72 rounded-3xl border border-slate-200 bg-white" />
        <div className="h-20 rounded-3xl border border-slate-200 bg-white" />
      </main>
    </div>
  );
}
