"use client";

import { useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";

export interface ServiceTechnicianOption {
  id: string;
  fullName: string;
  specialty: string | null;
}

export function ServiceTechniciansManager({
  technicians,
  onChange,
}: {
  technicians: ServiceTechnicianOption[];
  onChange: (next: ServiceTechnicianOption[]) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/service/technicians", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          specialty: specialty.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Usta eklenemedi.");
        return;
      }
      onChange([
        ...technicians,
        {
          id: data.technician.id,
          fullName: data.technician.fullName,
          specialty: data.technician.specialty,
        },
      ]);
      setFullName("");
      setSpecialty("");
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(id: string) {
    setRemovingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/service/technicians/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Usta kaldırılamadı.");
        return;
      }
      onChange(technicians.filter((t) => t.id !== id));
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-electric" />
          <h3 className="text-sm font-extrabold text-navy">
            Servis Ustaları / Teknisyenler ({technicians.length})
          </h3>
        </div>
        <span className="rounded-full bg-cloud px-2.5 py-1 text-[11px] font-bold text-slate-muted">
          PRO • Arşivlenen ustanın geçmiş kayıtları korunur
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleAdd} className="grid gap-2 sm:grid-cols-12">
        <input
          type="text"
          maxLength={60}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Usta Adı (örn. Ahmet Usta)"
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:col-span-5"
        />
        <input
          type="text"
          maxLength={60}
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          placeholder="Uzmanlık (opsiyonel, örn. Motor / Elektrik)"
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:col-span-4"
        />
        <button
          type="submit"
          disabled={busy || fullName.trim().length < 2}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-50 sm:col-span-3"
        >
          <Plus className="h-4 w-4" />
          {busy ? "Ekleniyor..." : "Usta Ekle"}
        </button>
      </form>

      {technicians.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-cloud px-3.5 py-2.5 text-xs font-medium text-slate-muted">
          Henüz usta eklenmedi. Bakım kayıtlarında varsayılan olarak hesap
          sahibi atanır.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {technicians.map((tech) => (
            <div
              key={tech.id}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-3 py-1.5 text-xs"
            >
              <div>
                <span className="font-extrabold text-navy">{tech.fullName}</span>
                {tech.specialty && (
                  <span className="ml-1.5 font-medium text-slate-muted">
                    ({tech.specialty})
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={removingId === tech.id}
                onClick={() => handleRemove(tech.id)}
                title="Listeden kaldır (geçmiş kayıtlar korunur)"
                className="rounded-lg p-1 text-slate-muted transition hover:bg-white hover:text-red-600 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
