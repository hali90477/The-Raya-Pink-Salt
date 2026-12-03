import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Search, Sparkles, Trash2 } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import {
  deleteCustomizationInquiryFromFirestore,
  listCustomizationInquiriesFromFirestore,
  updateCustomizationInquiryStatusInFirestore,
} from '../../services/edibleBackend';
import type { CustomizationInquiryRecord } from '../../types/raya';
import { buildCsv } from '../../utils/exportCalculations';

const STATUSES: CustomizationInquiryRecord['status'][] = [
  'New',
  'Reviewing',
  'Sample Sent',
  'Quoted',
  'Approved',
  'Archived',
];

export const AdminCustomizationPanel: React.FC = () => {
  const [records, setRecords] = useState<CustomizationInquiryRecord[]>([]);
  const [selected, setSelected] = useState<CustomizationInquiryRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErrMsg(null);
    try {
      const list = await listCustomizationInquiriesFromFirestore();
      setRecords(list);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to load private-label inquiries.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = records.filter((r) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.referenceCode} ${r.brandName} ${r.fullName} ${r.country} ${r.packagingType} ${r.categoryName || ''} ${r.categorySlug || ''} ${(r.selectedProducts || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleStatusUpdate = async (
    id: string,
    status: CustomizationInquiryRecord['status'],
    notes?: string
  ) => {
    setErrMsg(null);
    try {
      await updateCustomizationInquiryStatusInFirestore(id, status, notes);
      setMsg(`Updated inquiry status to "${status}".`);
      if (selected?.id === id) {
        setSelected({ ...selected, status, ...(notes !== undefined ? { additionalNotes: notes } : {}) });
      }
      await load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to update inquiry status.');
    }
  };

  const handleDelete = async (id: string) => {
    setErrMsg(null);
    try {
      await deleteCustomizationInquiryFromFirestore(id);
      if (selected?.id === id) setSelected(null);
      await load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to delete inquiry.');
    }
  };

  const exportCsv = () => {
    const csv = buildCsv(
      ['Ref', 'Brand Name', 'Buyer', 'Company', 'Country', 'Category', 'Primary Product', 'Selected SKUs', 'Packaging', 'Weight', 'Quantity', 'Status'],
      filtered.map((r) => [
        r.referenceCode,
        r.brandName,
        r.fullName,
        r.companyName || '',
        r.country,
        r.categoryName || r.categorySlug || '',
        r.productName || r.productSlug || '',
        (r.selectedProducts || []).join(' | '),
        r.packagingType,
        r.weightSize || '',
        r.quantityRequired,
        r.status,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'theraya-private-label-briefs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
            Private Label &amp; Customization Inquiries
          </h2>
          <p className="text-xs text-[#777174]">
            Review OEM branding briefs, inspect uploaded brand logos and packaging artwork, and manage custom quotation stages.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#292426] hover:bg-[#FAF2F1]"
        >
          <Download className="w-4 h-4 text-[#6E202A]" /> Export CSV
        </button>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errMsg}
        </div>
      )}
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brand, buyer, ref..."
            className="pl-9 pr-3 py-2 rounded-lg border border-[#EAD9D6] text-xs w-64"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white"
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Brand &amp; Buyer</th>
                <th className="px-4 py-3">Packaging</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE3E1]">
              {filtered.map((rec) => (
                <tr key={rec.id} className={selected?.id === rec.id ? 'bg-[#FAF2F1]/60' : ''}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#6E202A]">{rec.referenceCode}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#292426]">{rec.brandName}</div>
                    <div className="text-[11px] text-[#777174]">
                      {rec.fullName} · {rec.country}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#777174]">
                    <div>{rec.packagingType}</div>
                    <div className="text-[11px]">
                      {rec.weightSize} · {rec.quantityRequired}
                    </div>
                    {(rec.categoryName || (rec.selectedProducts && rec.selectedProducts.length > 0)) && (
                      <div className="text-[10px] font-medium text-[#6E202A]">
                        {rec.categoryName || 'Catalog'}
                        {rec.selectedProducts && rec.selectedProducts.length > 1 ? ` · ${rec.selectedProducts.length} SKUs` : ''}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={rec.status}
                      onChange={(e) =>
                        void handleStatusUpdate(rec.id, e.target.value as CustomizationInquiryRecord['status'])
                      }
                      className="px-2 py-1 rounded border border-[#EAD9D6] text-[11px] bg-white"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(rec);
                        setNotesDraft(rec.additionalNotes || '');
                      }}
                      className="text-[#6E202A]"
                      aria-label={`Inspect ${rec.referenceCode}`}
                    >
                      <Eye className="w-4 h-4 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(rec.id)}
                      className="text-rose-600"
                      aria-label={`Delete ${rec.referenceCode}`}
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#777174]">
                    <Sparkles className="w-6 h-6 mx-auto mb-2 text-[#BD7770]" />
                    No private-label customization briefs submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          {selected ? (
            <>
              <div className="border-b border-[#EFE3E1] pb-3">
                <div className="text-[11px] font-mono text-[#6E202A]">{selected.referenceCode}</div>
                <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">{selected.brandName}</h3>
                <p className="text-xs text-[#777174]">
                  {selected.fullName} {selected.companyName ? `(${selected.companyName})` : ''} · {selected.businessEmail}
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <div><strong>Category:</strong> {selected.categoryName || selected.categorySlug || 'All Categories'}</div>
                <div><strong>Primary Product:</strong> {selected.productName || selected.productSlug || 'Custom Assortment'}</div>
                {selected.selectedProducts && selected.selectedProducts.length > 0 && (
                  <div className="pt-0.5">
                    <strong>Selected Catalogue SKUs ({selected.selectedProducts.length}):</strong>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selected.selectedProducts.map((slug) => (
                        <span
                          key={slug}
                          className="px-2 py-0.5 rounded bg-[#FAF2F1] border border-[#EAD9D6] font-mono text-[10px] text-[#6E202A]"
                        >
                          {slug}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div><strong>Packaging:</strong> {selected.packagingType} ({selected.packagingMaterial})</div>
                <div><strong>Weight &amp; Quantity:</strong> {selected.weightSize} · {selected.quantityRequired}</div>
                <div><strong>Destination:</strong> {selected.destinationPortCity || selected.country}</div>
                <div><strong>Lead Time Target:</strong> {selected.targetLeadTime || 'Standard'}</div>
                <div><strong>Sample Requested:</strong> {selected.sampleRequested ? 'Yes' : 'No'}</div>
                {selected.frontLabelNotes && (
                  <div className="pt-1">
                    <strong>Front Label Notes:</strong>
                    <p className="text-[#777174]">{selected.frontLabelNotes}</p>
                  </div>
                )}
                {selected.backLabelNotes && (
                  <div>
                    <strong>Back Label Notes:</strong>
                    <p className="text-[#777174]">{selected.backLabelNotes}</p>
                  </div>
                )}
              </div>

              {(selected.logoDataUrl || selected.artworkDataUrl) && (
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFE3E1]">
                  {selected.logoDataUrl && (
                    <div className="border border-[#EAD9D6] rounded-lg p-2 space-y-1">
                      <div className="text-[10px] font-semibold uppercase text-[#6E202A]">Brand Logo</div>
                      <div className="aspect-square bg-[#FAF2F1] rounded overflow-hidden">
                        <SafeImage src={selected.logoDataUrl} alt="Brand logo" className="w-full h-full object-contain" />
                      </div>
                      <a
                        href={selected.logoDataUrl}
                        download={selected.logoFileName || 'brand-logo.png'}
                        className="text-[11px] text-[#6E202A] hover:underline block truncate"
                      >
                        Download {selected.logoFileName || 'Logo'}
                      </a>
                    </div>
                  )}
                  {selected.artworkDataUrl && (
                    <div className="border border-[#EAD9D6] rounded-lg p-2 space-y-1">
                      <div className="text-[10px] font-semibold uppercase text-[#6E202A]">Artwork File</div>
                      {selected.artworkDataUrl.startsWith('data:image/') ? (
                        <div className="aspect-square bg-[#FAF2F1] rounded overflow-hidden">
                          <SafeImage src={selected.artworkDataUrl} alt="Artwork preview" className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div className="aspect-square bg-[#FAF2F1] rounded flex items-center justify-center text-[11px] font-semibold text-[#6E202A]">
                          PDF / Spec Document
                        </div>
                      )}
                      <a
                        href={selected.artworkDataUrl}
                        download={selected.artworkFileName || 'artwork.pdf'}
                        className="text-[11px] text-[#6E202A] hover:underline block truncate"
                      >
                        Download {selected.artworkFileName || 'Artwork'}
                      </a>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-[#EFE3E1] text-xs">
                <label className="block font-semibold">Internal Admin / Quote Notes</label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
                <button
                  type="button"
                  onClick={() => void handleStatusUpdate(selected.id, selected.status, notesDraft)}
                  className="px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold"
                >
                  Save Notes
                </button>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-xs text-[#777174]">
              Select any Private Label brief on the left to inspect uploaded logos, packaging notes, and update quote progress.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
