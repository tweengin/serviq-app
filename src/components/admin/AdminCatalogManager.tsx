"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Pencil,
  Plus,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import {
  createCategoryAction,
  createInsuranceAction,
  deleteCategoryAction,
  deleteInsuranceAction,
  toggleCategoryActiveAction,
  toggleInsuranceActiveAction,
  updateCategoryAction,
  updateInsuranceAction,
  type ActionResult,
} from "@/app/admin/catalog-actions";

export interface AdminCategoryItem {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
  defaultIntervalKm: number | null;
  allowFreeText: boolean;
  sortOrder: number;
  isActive: boolean;
  recordsCount: number;
}

export interface AdminInsuranceItem {
  id: string;
  name: string;
  code: string;
  offersKasko: boolean;
  offersTrafik: boolean;
  isActive: boolean;
  partnersCount: number;
}

interface AdminCatalogManagerProps {
  categories: AdminCategoryItem[];
  insuranceCompanies: AdminInsuranceItem[];
}

export function AdminCatalogManager({
  categories,
  insuranceCompanies,
}: AdminCatalogManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notice, setNotice] = useState<ActionResult | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // New Main Category Form
  const [newParentName, setNewParentName] = useState("");
  const [newParentKm, setNewParentKm] = useState("");
  const [newParentOrder, setNewParentOrder] = useState("10");
  const [newParentFreeText, setNewParentFreeText] = useState(false);

  // Inline New Sub-Option Form keyed by parentId
  const [newChildByParent, setNewChildByParent] = useState<
    Record<string, string>
  >({});

  // Editing Category State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatKm, setEditCatKm] = useState("");
  const [editCatOrder, setEditCatOrder] = useState("0");
  const [editCatFreeText, setEditCatFreeText] = useState(false);

  // New Insurance Form
  const [newInsName, setNewInsName] = useState("");
  const [newInsCode, setNewInsCode] = useState("");
  const [newInsKasko, setNewInsKasko] = useState(true);
  const [newInsTrafik, setNewInsTrafik] = useState(true);

  // Editing Insurance State
  const [editingInsId, setEditingInsId] = useState<string | null>(null);
  const [editInsName, setEditInsName] = useState("");
  const [editInsCode, setEditInsCode] = useState("");
  const [editInsKasko, setEditInsKasko] = useState(true);
  const [editInsTrafik, setEditInsTrafik] = useState(true);

  function runAction(fn: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      const res = await fn();
      setNotice(res);
      if (res.ok) {
        onSuccess?.();
        router.refresh();
      }
    });
  }

  function startEditCategory(cat: AdminCategoryItem) {
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatKm(cat.defaultIntervalKm ? String(cat.defaultIntervalKm) : "");
    setEditCatOrder(String(cat.sortOrder));
    setEditCatFreeText(cat.allowFreeText);
  }

  function startEditInsurance(ins: AdminInsuranceItem) {
    setEditingInsId(ins.id);
    setEditInsName(ins.name);
    setEditInsCode(ins.code);
    setEditInsKasko(ins.offersKasko);
    setEditInsTrafik(ins.offersTrafik);
  }

  const rootCategories = categories.filter((c) => !c.parentId);
  const childrenByParent = new Map<string, AdminCategoryItem[]>();
  for (const cat of categories) {
    if (cat.parentId) {
      const arr = childrenByParent.get(cat.parentId) ?? [];
      arr.push(cat);
      childrenByParent.set(cat.parentId, arr);
    }
  }

  const activeRoots = rootCategories.filter((r) => r.isActive);
  const inactiveRoots = rootCategories.filter((r) => !r.isActive);

  function renderCategoryBlock(parent: AdminCategoryItem) {
    const children = childrenByParent.get(parent.id) ?? [];
    const totalUsedCount =
      parent.recordsCount +
      children.reduce((sum, c) => sum + c.recordsCount, 0);
    const isEditingParent = editingCatId === parent.id;

    return (
      <div
        key={parent.id}
        className={`rounded-2xl border p-4 transition ${
          parent.isActive
            ? "border-slate-200 bg-cloud"
            : "border-slate-200/80 bg-slate-100/80 opacity-85"
        }`}
      >
        {isEditingParent ? (
          <div className="space-y-3 rounded-xl border border-electric/30 bg-white p-3.5">
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                value={editCatName}
                onChange={(e) => setEditCatName(e.target.value)}
                placeholder="Ana Kategori Adı"
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-bold sm:col-span-2"
              />
              <input
                type="number"
                value={editCatKm}
                onChange={(e) => setEditCatKm(e.target.value)}
                placeholder="Varsayılan KM"
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold"
              />
              <input
                type="number"
                value={editCatOrder}
                onChange={(e) => setEditCatOrder(e.target.value)}
                placeholder="Sıra"
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-navy">
                <input
                  type="checkbox"
                  checked={editCatFreeText}
                  onChange={(e) => setEditCatFreeText(e.target.checked)}
                  className="h-4 w-4 accent-electric"
                />
                Arıza Tespiti &amp; Serbest Çözüm Alanı Zorunlu
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    runAction(
                      () =>
                        updateCategoryAction({
                          id: parent.id,
                          name: editCatName,
                          defaultIntervalKm: editCatKm ? Number(editCatKm) : null,
                          sortOrder: Number(editCatOrder) || 0,
                          allowFreeText: editCatFreeText,
                        }),
                      () => setEditingCatId(null)
                    )
                  }
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-digital-green px-3 text-xs font-bold text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  Kaydet
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCatId(null)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-navy"
                >
                  <X className="h-3.5 w-3.5" />
                  Vazgeç
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-navy">
                  {parent.sortOrder}. {parent.name}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    parent.isActive
                      ? "bg-digital-green/15 text-navy"
                      : "bg-slate-200 text-slate-muted"
                  }`}
                >
                  {parent.isActive ? "Aktif" : "Pasif"}
                </span>
                {parent.allowFreeText && (
                  <span className="rounded-full bg-amber-warn/20 px-2.5 py-0.5 text-[11px] font-bold text-navy">
                    Serbest Çözüm Zorunlu
                  </span>
                )}
                {parent.defaultIntervalKm && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-electric">
                    {parent.defaultIntervalKm.toLocaleString("tr-TR")} km
                  </span>
                )}
                {totalUsedCount > 0 && (
                  <span className="rounded-full bg-navy/10 px-2 py-0.5 text-[10px] font-bold text-navy">
                    {totalUsedCount} kayıtlı işlem
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-muted">
                {parent.slug}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isPending}
                onClick={() => startEditCategory(parent)}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-navy hover:border-electric"
              >
                <Pencil className="h-3.5 w-3.5" />
                Düzenle
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  runAction(() =>
                    toggleCategoryActiveAction(parent.id, !parent.isActive)
                  )
                }
                className={`min-h-9 rounded-lg px-2.5 text-xs font-bold ${
                  parent.isActive
                    ? "bg-slate-200 text-navy hover:bg-slate-300"
                    : "bg-digital-green text-white"
                }`}
              >
                {parent.isActive ? "Pasife Al" : "Aktifleştir"}
              </button>
              <button
                type="button"
                disabled={isPending}
                title={
                  totalUsedCount > 0
                    ? "Kayıtlarda kullanıldığı için pasife alınır"
                    : "Kalıcı sil"
                }
                onClick={() => runAction(() => deleteCategoryAction(parent.id))}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                {totalUsedCount > 0 ? (
                  <>
                    <Archive className="h-3.5 w-3.5" />
                    Arşivle / Sil
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    Sil
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Sub-options List */}
        <div className="mt-3 space-y-2 border-l-2 border-electric/25 pl-3.5">
          {children.map((child) => {
            const isEditingChild = editingCatId === child.id;
            return (
              <div
                key={child.id}
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs"
              >
                {isEditingChild ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editCatName}
                      onChange={(e) => setEditCatName(e.target.value)}
                      className="min-h-9 flex-1 rounded-lg border border-slate-300 px-2.5 text-xs font-bold"
                    />
                    <input
                      type="number"
                      value={editCatOrder}
                      onChange={(e) => setEditCatOrder(e.target.value)}
                      placeholder="Sıra"
                      className="min-h-9 w-20 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        runAction(
                          () =>
                            updateCategoryAction({
                              id: child.id,
                              name: editCatName,
                              defaultIntervalKm: editCatKm
                                ? Number(editCatKm)
                                : null,
                              sortOrder: Number(editCatOrder) || 0,
                              allowFreeText: editCatFreeText,
                            }),
                          () => setEditingCatId(null)
                        )
                      }
                      className="min-h-9 rounded-lg bg-digital-green px-3 font-bold text-white"
                    >
                      Kaydet
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="min-h-9 rounded-lg border border-slate-300 px-2.5 font-bold text-navy"
                    >
                      İptal
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-bold ${
                          child.isActive
                            ? "text-navy"
                            : "text-slate-muted line-through"
                        }`}
                      >
                        {child.sortOrder}. {child.name}
                      </span>
                      {child.recordsCount > 0 && (
                        <span className="rounded bg-cloud px-1.5 py-0.5 text-[10px] font-bold text-slate-muted">
                          {child.recordsCount} kayıt
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => startEditCategory(child)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-bold text-navy hover:border-electric"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          runAction(() =>
                            toggleCategoryActiveAction(child.id, !child.isActive)
                          )
                        }
                        className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                          child.isActive
                            ? "bg-digital-green/15 text-navy"
                            : "bg-slate-200 text-slate-muted"
                        }`}
                      >
                        {child.isActive ? "Aktif" : "Pasif"}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          runAction(() => deleteCategoryAction(child.id))
                        }
                        className="rounded-md bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100"
                      >
                        {child.recordsCount > 0 ? "Pasife Al" : "Sil"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add Child Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const subName = (newChildByParent[parent.id] ?? "").trim();
              if (subName.length < 2) return;
              runAction(
                () =>
                  createCategoryAction({
                    name: subName,
                    parentId: parent.id,
                    sortOrder: children.length + 1,
                    allowFreeText: parent.allowFreeText,
                  }),
                () =>
                  setNewChildByParent((prev) => ({
                    ...prev,
                    [parent.id]: "",
                  }))
              );
            }}
            className="flex gap-2 pt-1"
          >
            <input
              type="text"
              value={newChildByParent[parent.id] ?? ""}
              onChange={(e) =>
                setNewChildByParent((prev) => ({
                  ...prev,
                  [parent.id]: e.target.value,
                }))
              }
              placeholder={`${parent.name} için yeni alt seçenek...`}
              className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-navy focus:border-electric focus:outline-none"
            />
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-electric px-3.5 text-xs font-bold text-white hover:bg-electric-dark disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Alt Seçenek
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold ${
            !notice.ok
              ? "border-red-200 bg-red-50 text-red-700"
              : notice.outcome === "archived"
                ? "border-amber-warn/50 bg-amber-warn/10 text-navy"
                : "border-digital-green/40 bg-digital-green/15 text-navy"
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Kapat"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-12">
        {/* Two-Layer Maintenance Categories */}
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-electric" />
              <div>
                <h2 className="text-base font-extrabold text-navy">
                  2 Katmanlı Bakım Kategorileri
                </h2>
                <p className="text-xs font-medium text-slate-muted">
                  {activeRoots.length} aktif ana kategori • Kayıtta kullanılmış
                  kategoriler silinmez, pasife alınır.
                </p>
              </div>
            </div>
          </div>

          {/* Add Main Category Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  createCategoryAction({
                    name: newParentName,
                    parentId: null,
                    defaultIntervalKm: newParentKm ? Number(newParentKm) : null,
                    sortOrder: Number(newParentOrder) || 10,
                    allowFreeText: newParentFreeText,
                  }),
                () => {
                  setNewParentName("");
                  setNewParentKm("");
                  setNewParentFreeText(false);
                }
              );
            }}
            className="space-y-2.5 rounded-2xl border border-slate-200 bg-cloud p-3.5"
          >
            <p className="text-xs font-extrabold text-navy">
              Yeni Ana Kategori Ekle
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <input
                type="text"
                required
                value={newParentName}
                onChange={(e) => setNewParentName(e.target.value)}
                placeholder="Ana Kategori Adı"
                className="col-span-2 min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
              />
              <input
                type="number"
                value={newParentKm}
                onChange={(e) => setNewParentKm(e.target.value)}
                placeholder="Varsayılan KM"
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
              />
              <input
                type="number"
                value={newParentOrder}
                onChange={(e) => setNewParentOrder(e.target.value)}
                placeholder="Sıra"
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-navy">
                <input
                  type="checkbox"
                  checked={newParentFreeText}
                  onChange={(e) => setNewParentFreeText(e.target.checked)}
                  className="h-4 w-4 accent-electric"
                />
                Arıza Tespiti &amp; Serbest Çözüm Zorunlu
              </label>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-navy px-4 text-xs font-bold text-white hover:bg-navy-light disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Ana Kategori Ekle
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {activeRoots.map((parent) => renderCategoryBlock(parent))}
          </div>

          {inactiveRoots.length > 0 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowArchived((s) => !s)}
                className="inline-flex min-h-10 items-center gap-1.5 text-xs font-extrabold text-slate-muted hover:text-navy"
              >
                {showArchived ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                Arşivlenen / Pasif Kategoriler ({inactiveRoots.length})
              </button>

              {showArchived && (
                <div className="mt-3 space-y-3">
                  {inactiveRoots.map((parent) => renderCategoryBlock(parent))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Insurance / Kasko Companies */}
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-electric" />
            <div>
              <h2 className="text-base font-extrabold text-navy">
                Sigorta / Kasko Firmaları ({insuranceCompanies.length})
              </h2>
              <p className="text-xs font-medium text-slate-muted">
                Ekle, düzenle, aktif/pasif yap veya anlaşmasız firmaları sil.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  createInsuranceAction({
                    name: newInsName,
                    code: newInsCode,
                    offersKasko: newInsKasko,
                    offersTrafik: newInsTrafik,
                  }),
                () => {
                  setNewInsName("");
                  setNewInsCode("");
                  setNewInsKasko(true);
                  setNewInsTrafik(true);
                }
              );
            }}
            className="space-y-2.5 rounded-2xl border border-slate-200 bg-cloud p-3.5"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newInsName}
                onChange={(e) => setNewInsName(e.target.value)}
                placeholder="Firma Adı (Örn. Zurich)"
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
              />
              <input
                type="text"
                required
                value={newInsCode}
                onChange={(e) => setNewInsCode(e.target.value.toUpperCase())}
                placeholder="KOD (Örn. ZURICH)"
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-bold uppercase"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs font-bold text-navy">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newInsKasko}
                    onChange={(e) => setNewInsKasko(e.target.checked)}
                    className="h-4 w-4 accent-electric"
                  />
                  Kasko
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newInsTrafik}
                    onChange={(e) => setNewInsTrafik(e.target.checked)}
                    className="h-4 w-4 accent-electric"
                  />
                  Trafik
                </label>
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-electric px-4 text-xs font-bold text-white hover:bg-electric-dark disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Firma Ekle
              </button>
            </div>
          </form>

          <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
            {insuranceCompanies.map((ins) => {
              const isEditing = editingInsId === ins.id;
              return (
                <div
                  key={ins.id}
                  className="rounded-2xl border border-slate-100 bg-cloud px-3.5 py-2.5 text-xs"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editInsName}
                          onChange={(e) => setEditInsName(e.target.value)}
                          className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 font-bold"
                        />
                        <input
                          type="text"
                          value={editInsCode}
                          onChange={(e) =>
                            setEditInsCode(e.target.value.toUpperCase())
                          }
                          className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 font-mono font-bold uppercase"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-3 font-bold text-navy">
                          <label className="inline-flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={editInsKasko}
                              onChange={(e) => setEditInsKasko(e.target.checked)}
                              className="h-4 w-4 accent-electric"
                            />
                            Kasko
                          </label>
                          <label className="inline-flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={editInsTrafik}
                              onChange={(e) =>
                                setEditInsTrafik(e.target.checked)
                              }
                              className="h-4 w-4 accent-electric"
                            />
                            Trafik
                          </label>
                        </div>

                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              runAction(
                                () =>
                                  updateInsuranceAction({
                                    id: ins.id,
                                    name: editInsName,
                                    code: editInsCode,
                                    offersKasko: editInsKasko,
                                    offersTrafik: editInsTrafik,
                                  }),
                                () => setEditingInsId(null)
                              )
                            }
                            className="rounded-lg bg-digital-green px-2.5 py-1.5 font-bold text-white"
                          >
                            Kaydet
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingInsId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-navy"
                          >
                            Vazgeç
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-navy">{ins.name}</p>
                        <p className="font-mono text-[11px] text-slate-muted">
                          {ins.code}
                          {ins.offersKasko ? " • Kasko" : ""}
                          {ins.offersTrafik ? " • Trafik" : ""}
                          {ins.partnersCount > 0
                            ? ` • ${ins.partnersCount} servis`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => startEditInsurance(ins)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-navy hover:border-electric"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runAction(() =>
                              toggleInsuranceActiveAction(ins.id, !ins.isActive)
                            )
                          }
                          className={`rounded-lg px-2.5 py-1.5 font-bold ${
                            ins.isActive
                              ? "bg-digital-green/15 text-navy"
                              : "bg-slate-200 text-slate-muted"
                          }`}
                        >
                          {ins.isActive ? "Aktif" : "Pasif"}
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runAction(() => deleteInsuranceAction(ins.id))
                          }
                          className="rounded-lg bg-red-50 px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
                        >
                          {ins.partnersCount > 0 ? "Pasife Al" : "Sil"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
