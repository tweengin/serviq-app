"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  FileSearch,
} from "lucide-react";

export interface AdminAuditLogRow {
  id: string;
  action: string;
  actorRole: string;
  targetType: string;
  targetId: string;
  metadataText: string;
  createdAt: string;
}

function toDayKey(isoDate: string): string {
  const d = new Date(isoDate);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split("-");
  return `${d}.${m}.${y}`;
}

function formatTimeOnly(isoDate: string): string {
  return new Date(isoDate).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function AdminAuditLogPanel({
  logs,
}: {
  logs: AdminAuditLogRow[];
}) {
  const [open, setOpen] = useState(false);

  const dayGroups = useMemo(() => {
    const map = new Map<string, AdminAuditLogRow[]>();
    for (const log of logs) {
      const key = toDayKey(log.createdAt);
      const list = map.get(key);
      if (list) {
        list.push(log);
      } else {
        map.set(key, [log]);
      }
    }
    return Array.from(map.entries()).map(([dayKey, items]) => ({
      dayKey,
      label: formatDayLabel(dayKey),
      items,
    }));
  }, [logs]);

  const [dayIndex, setDayIndex] = useState(0);
  const safeDayIndex = Math.min(dayIndex, Math.max(0, dayGroups.length - 1));
  const currentGroup = dayGroups[safeDayIndex] ?? null;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-16 w-full items-center justify-between gap-3 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] sm:px-6"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <FileSearch className="h-5 w-5 shrink-0 text-electric" />
          <h2 className="text-lg font-extrabold text-navy">Denetim Kayıtları</h2>
          <span className="text-xs font-semibold text-slate-muted">
            {currentGroup
              ? `${currentGroup.label} · ${currentGroup.items.length} kayıt (${dayGroups.length} gün)`
              : `${logs.length} işlem`}
          </span>
        </div>

        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cloud text-navy">
          {open ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-100 px-6 pb-6 pt-4">
          {!currentGroup ? (
            <p className="py-4 text-xs font-medium text-slate-muted">
              Henüz denetim kaydı bulunmuyor.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-muted">
                      <th className="py-2 pr-3 font-bold">Saat</th>
                      <th className="py-2 pr-3 font-bold">İşlem</th>
                      <th className="py-2 pr-3 font-bold">Rol</th>
                      <th className="py-2 pr-3 font-bold">Hedef</th>
                      <th className="py-2 font-bold">Detay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentGroup.items.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-slate-muted">
                          {formatTimeOnly(log.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-navy">
                          {log.action}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-electric">
                          {log.actorRole}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-slate-muted">
                          {log.targetType}:{log.targetId.slice(0, 12)}
                        </td>
                        <td
                          title={log.metadataText}
                          className="max-w-[260px] break-all py-2.5 font-mono text-[11px] text-slate-muted"
                        >
                          {log.metadataText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Daily Pagination Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeDayIndex >= dayGroups.length - 1}
                    onClick={() =>
                      setDayIndex(Math.min(dayGroups.length - 1, safeDayIndex + 1))
                    }
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-cloud px-3 text-xs font-extrabold text-navy transition hover:border-electric disabled:opacity-40"
                  >
                    <ChevronsLeft className="h-4 w-4" />
                    Önceki Gün
                  </button>
                  <button
                    type="button"
                    disabled={safeDayIndex === 0}
                    onClick={() => setDayIndex(Math.max(0, safeDayIndex - 1))}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-cloud px-3 text-xs font-extrabold text-navy transition hover:border-electric disabled:opacity-40"
                  >
                    Sonraki Gün
                    <ChevronsRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeDayIndex === 0}
                    onClick={() => setDayIndex(0)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-electric/10 px-3 text-xs font-extrabold text-electric disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    En Güncel Gün
                  </button>
                  <select
                    aria-label="Gün seçin"
                    value={safeDayIndex}
                    onChange={(e) => setDayIndex(Number(e.target.value))}
                    className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-navy"
                  >
                    {dayGroups.map((g, idx) => (
                      <option key={g.dayKey} value={idx}>
                        {g.label} ({g.items.length} kayıt)
                      </option>
                    ))}
                  </select>
                  {safeDayIndex < dayGroups.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setDayIndex(dayGroups.length - 1)}
                      className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-muted hover:text-navy"
                    >
                      En Eski
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
