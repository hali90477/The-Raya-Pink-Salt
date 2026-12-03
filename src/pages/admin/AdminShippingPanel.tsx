import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Globe, Plus, Trash2, Truck, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import {
  deleteShippingMethodFromFirestore,
  deleteShippingRateFromFirestore,
  listShippingMethodsFromFirestore,
  listShippingRatesFromFirestore,
  saveShippingMethodToFirestore,
  saveShippingRateToFirestore,
  syncFullCatalogAndShippingToFirestore,
} from '../../services/edibleBackend';
import { DEFAULT_CATEGORIES } from '../../seed/defaultSiteData';
import type { ShippingMethodRecord, ShippingRateRecord } from '../../types/raya';

export const AdminShippingPanel: React.FC = () => {
  const { data: siteData, refreshBootstrap } = useSite();
  const categories = siteData?.categories && siteData.categories.length > 0 ? siteData.categories : DEFAULT_CATEGORIES;
  const [methods, setMethods] = useState<ShippingMethodRecord[]>([]);
  const [rates, setRates] = useState<ShippingRateRecord[]>([]);
  const [editingMethod, setEditingMethod] = useState<ShippingMethodRecord | null>(null);
  const [isNewMethod, setIsNewMethod] = useState(false);
  const [editingRate, setEditingRate] = useState<ShippingRateRecord | null>(null);
  const [isNewRate, setIsNewRate] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, r] = await Promise.all([
        listShippingMethodsFromFirestore(true),
        listShippingRatesFromFirestore(true),
      ]);
      setMethods(m);
      setRates(r);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to load shipping configuration.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMethod) return;
    setErrMsg(null);
    setMsg(null);
    try {
      await saveShippingMethodToFirestore({
        ...editingMethod,
        slug: isNewMethod ? undefined : editingMethod.slug,
      });
      setMsg(`Shipping method "${editingMethod.name}" saved to Firestore.`);
      setEditingMethod(null);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save shipping method.');
    }
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRate) return;
    setErrMsg(null);
    setMsg(null);
    try {
      const matchedMethod = methods.find((m) => m.slug === editingRate.methodSlug);
      await saveShippingRateToFirestore({
        ...editingRate,
        slug: isNewRate ? undefined : editingRate.slug,
        methodName: matchedMethod?.name || editingRate.methodName || editingRate.methodSlug,
      });
      setMsg(`Destination tariff for "${editingRate.destinationName}" (${editingRate.methodSlug}) saved.`);
      setEditingRate(null);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save shipping tariff.');
    }
  };

  const handleSyncDefaults = async () => {
    setSyncing(true);
    setErrMsg(null);
    try {
      const res = await syncFullCatalogAndShippingToFirestore(false);
      setMsg(`Synced shipping schedule (${res.shippingRatesSynced} destination/category rates added if missing).`);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to sync defaults.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
            Destination-Based Shipping Methods &amp; Tariffs
          </h2>
          <p className="text-xs text-[#777174]">
            Manage live destination freight calculations shown on product pages. Mark any lane as "Quote Only" to show "Request Shipping Quote" instead of an automated dollar total.
          </p>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleSyncDefaults()}
          className="px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold text-[#6E202A] hover:bg-[#FAF2F1]"
        >
          {syncing ? 'Syncing...' : 'Sync Default Lanes'}
        </button>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errMsg}
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>
      )}

      {/* Shipping Methods Section */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#6E202A]" />
            <h3 className="font-serif-display text-xl font-semibold text-[#292426]">Shipping Methods</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsNewMethod(true);
              setEditingMethod({
                slug: '',
                name: '',
                carrierType: 'sea',
                description: '',
                defaultLeadTime: '14–28 Days',
                supportsRetail: true,
                supportsBulk: true,
                sortOrder: methods.length + 1,
                isActive: true,
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Method
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {methods.map((m) => (
            <div key={m.slug} className="border border-[#EFE3E1] rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-[#292426]">{m.name}</div>
                  <div className="text-[11px] font-mono text-[#BD7770]">{m.slug} · {m.carrierType.toUpperCase()}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewMethod(false);
                      setEditingMethod(m);
                    }}
                    className="text-[#6E202A]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteShippingMethodFromFirestore(m.slug);
                      await load();
                      await refreshBootstrap();
                    }}
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#777174]">{m.description}</p>
              <div className="text-[11px] text-[#292426]">Lead time: {m.defaultLeadTime}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Destination Rates Section */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#6E202A]" />
            <h3 className="font-serif-display text-xl font-semibold text-[#292426]">Destination Freight Tariffs</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsNewRate(true);
              setEditingRate({
                slug: '',
                destinationCode: 'AE',
                destinationName: 'United Arab Emirates',
                methodSlug: methods[0]?.slug || 'sea-freight',
                methodName: methods[0]?.name || 'Sea Freight (LCL / FCL)',
                categorySlug: 'all',
                packagingType: 'all',
                chargeBasis: 'weight',
                ratePerKgUsd: 0.25,
                flatFeeUsd: 120,
                handlingFeeUsd: 0,
                minChargeUsd: 250,
                minWeightKg: 100,
                maxWeightKg: 26000,
                transitDays: '7–10 Days',
                quoteOnly: false,
                notes: '',
                isActive: true,
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Destination Rate
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
              <tr>
                <th className="px-3 py-2.5">Destination</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Method</th>
                <th className="px-3 py-2.5">Scope</th>
                <th className="px-3 py-2.5">Tariff &amp; Handling</th>
                <th className="px-3 py-2.5">Weight Range</th>
                <th className="px-3 py-2.5">Mode</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE3E1]">
              {rates.map((r) => {
                const catName =
                  r.categorySlug && r.categorySlug !== 'all'
                    ? categories.find((c) => c.slug === r.categorySlug)?.name || r.categorySlug
                    : 'All Categories';
                return (
                <tr key={r.slug}>
                  <td className="px-3 py-2.5 font-medium text-[#292426]">
                    {r.destinationName} <span className="font-mono text-[11px] text-[#777174]">({r.destinationCode})</span>
                  </td>
                  <td className="px-3 py-2.5 text-[#6E202A] font-medium">{catName}</td>
                  <td className="px-3 py-2.5 text-[#777174]">{r.methodName || r.methodSlug}</td>
                  <td className="px-3 py-2.5 uppercase text-[11px]">{r.packagingType}</td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {r.quoteOnly
                      ? 'Quote Schedule'
                      : r.chargeBasis === 'order'
                      ? `$${r.flatFeeUsd} flat${r.handlingFeeUsd ? ` + $${r.handlingFeeUsd} crating` : ''}`
                      : `$${r.ratePerKgUsd.toFixed(2)}/kg + $${r.flatFeeUsd}${r.handlingFeeUsd ? ` + $${r.handlingFeeUsd} handling` : ''} (min $${r.minChargeUsd})`}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-[#777174]">
                    {r.minWeightKg} – {r.maxWeightKg > 0 ? `${r.maxWeightKg} kg` : '∞'}
                  </td>
                  <td className="px-3 py-2.5">
                    {r.quoteOnly ? (
                      <span className="text-amber-800 font-semibold">Quote Only</span>
                    ) : (
                      <span className="text-emerald-700 font-semibold">Auto Calc</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewRate(false);
                        setEditingRate(r);
                      }}
                      className="text-[#6E202A]"
                    >
                      <Edit3 className="w-3.5 h-3.5 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteShippingRateFromFirestore(r.slug);
                        await load();
                        await refreshBootstrap();
                      }}
                      className="text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Method Modal */}
      {editingMethod && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveMethod} className="bg-white border border-[#EAD9D6] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-2">
              <h4 className="font-serif-display text-xl font-semibold">Shipping Method</h4>
              <button type="button" onClick={() => setEditingMethod(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Method Name *</label>
                <input
                  required
                  value={editingMethod.name}
                  onChange={(e) => setEditingMethod({ ...editingMethod, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Carrier Type</label>
                <select
                  value={editingMethod.carrierType}
                  onChange={(e) =>
                    setEditingMethod({
                      ...editingMethod,
                      carrierType: e.target.value as ShippingMethodRecord['carrierType'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  <option value="sea">Sea Freight</option>
                  <option value="air">Air Freight</option>
                  <option value="courier">Courier</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Default Lead Time</label>
                <input
                  value={editingMethod.defaultLeadTime}
                  onChange={(e) => setEditingMethod({ ...editingMethod, defaultLeadTime: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingMethod.description}
                  onChange={(e) => setEditingMethod({ ...editingMethod, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingMethod(null)} className="px-4 py-2 rounded-lg border text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">
                Save Method
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rate Modal */}
      {editingRate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveRate} className="bg-white border border-[#EAD9D6] rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-2">
              <h4 className="font-serif-display text-xl font-semibold">Destination Shipping Tariff</h4>
              <button type="button" onClick={() => setEditingRate(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Country ISO Code *</label>
                <input
                  required
                  value={editingRate.destinationCode}
                  onChange={(e) => setEditingRate({ ...editingRate, destinationCode: e.target.value.toUpperCase() })}
                  placeholder="US, GB, AE, DE, AU..."
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Destination Name *</label>
                <input
                  required
                  value={editingRate.destinationName}
                  onChange={(e) => setEditingRate({ ...editingRate, destinationName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category Scope</label>
                <select
                  value={editingRate.categorySlug || 'all'}
                  onChange={(e) => setEditingRate({ ...editingRate, categorySlug: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Shipping Method</label>
                <select
                  value={editingRate.methodSlug}
                  onChange={(e) => setEditingRate({ ...editingRate, methodSlug: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  {methods.map((m) => (
                    <option key={m.slug} value={m.slug}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Packaging Scope</label>
                <select
                  value={editingRate.packagingType}
                  onChange={(e) =>
                    setEditingRate({
                      ...editingRate,
                      packagingType: e.target.value as ShippingRateRecord['packagingType'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  <option value="all">All Packaging</option>
                  <option value="retail">Retail Packaging Only</option>
                  <option value="bulk">Bulk Sacks Only</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Charge Basis</label>
                <select
                  value={editingRate.chargeBasis}
                  onChange={(e) =>
                    setEditingRate({ ...editingRate, chargeBasis: e.target.value as 'weight' | 'order' })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  <option value="weight">Weight Based ($/kg + Flat)</option>
                  <option value="order">Flat Per-Order Tariff</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Rate per kg (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingRate.ratePerKgUsd}
                  onChange={(e) => setEditingRate({ ...editingRate, ratePerKgUsd: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Flat Fee / Base (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingRate.flatFeeUsd}
                  onChange={(e) => setEditingRate({ ...editingRate, flatFeeUsd: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Fragile / Crating Handling Fee (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingRate.handlingFeeUsd ?? 0}
                  onChange={(e) => setEditingRate({ ...editingRate, handlingFeeUsd: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Minimum Charge (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingRate.minChargeUsd}
                  onChange={(e) => setEditingRate({ ...editingRate, minChargeUsd: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Min Weight (kg)</label>
                <input
                  type="number"
                  value={editingRate.minWeightKg}
                  onChange={(e) => setEditingRate({ ...editingRate, minWeightKg: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Max Weight (kg, 0=No cap)</label>
                <input
                  type="number"
                  value={editingRate.maxWeightKg}
                  onChange={(e) => setEditingRate({ ...editingRate, maxWeightKg: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Transit Days Label</label>
                <input
                  value={editingRate.transitDays}
                  onChange={(e) => setEditingRate({ ...editingRate, transitDays: e.target.value })}
                  placeholder="e.g. 22–28 Days"
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Notes</label>
                <input
                  value={editingRate.notes}
                  onChange={(e) => setEditingRate({ ...editingRate, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={editingRate.quoteOnly}
                onChange={(e) => setEditingRate({ ...editingRate, quoteOnly: e.target.checked })}
              />
              Quote Only (displays "Request Shipping Quote" button instead of computed total)
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingRate(null)} className="px-4 py-2 rounded-lg border text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">
                Save Rate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
