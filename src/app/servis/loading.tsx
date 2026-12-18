export default function ServisLoading() {
  return (
    <div className="min-h-screen bg-cloud text-navy">
      <div className="h-16 border-b border-white/10 bg-navy" />
      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-navy/15" />
        <div className="h-64 rounded-3xl border border-slate-200 bg-white" />
        <div className="h-48 rounded-3xl border border-slate-200 bg-white" />
      </main>
    </div>
  );
}
