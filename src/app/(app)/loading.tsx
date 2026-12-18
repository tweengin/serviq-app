export default function AppLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Sayfa yükleniyor">
      <div className="h-44 rounded-3xl border border-slate-200 bg-white/90 p-5 sm:h-52">
        <div className="h-5 w-36 rounded-full bg-slate-200" />
        <div className="mt-4 h-7 w-56 rounded-xl bg-slate-200" />
        <div className="mt-3 h-4 w-72 max-w-full rounded-lg bg-slate-100" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="h-24 rounded-2xl border border-slate-200 bg-white/90" />
        <div className="h-24 rounded-2xl border border-slate-200 bg-white/90" />
        <div className="h-24 rounded-2xl border border-slate-200 bg-white/90" />
        <div className="h-24 rounded-2xl border border-slate-200 bg-white/90" />
      </div>

      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white/90 p-5">
        <div className="h-5 w-44 rounded-lg bg-slate-200" />
        <div className="h-16 rounded-2xl bg-slate-100" />
        <div className="h-16 rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}
