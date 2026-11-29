import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FilePlus2,
  Mail,
  Plus,
  Search,
  Trash2,
  Edit3,
  Eye,
  X,
} from 'lucide-react';
import { computeLineTotal, computeQuotationTotals, formatMoney } from '../../utils/exportCalculations';
import { downloadQuotationPdf } from '../../utils/pdfGenerator';

interface ApiFetchFn {
  (url: string, init?: RequestInit): Promise<Response>;
}

// =======================================
// 1. DASHBOARD OVERVIEW
// =======================================
export const AdminOverviewPanel: React.FC<{ apiFetch: ApiFetchFn; onNavigate: (tab: string) => void }> = ({
  apiFetch,
  onNavigate,
}) => {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/api/admin/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setData(json));
  }, [apiFetch]);

  if (!data) return <div className="p-6 text-sm text-[#777174]">Loading dashboard metrics...</div>;

  const stats = data.stats || {};
  const kpis = [
    { label: 'Total Products', value: stats.totalProducts ?? 0, tab: 'products' },
    { label: 'Total Inquiries', value: stats.totalInquiries ?? 0, tab: 'inquiries' },
    { label: 'New Inquiries', value: stats.newInquiries ?? 0, tab: 'inquiries' },
    { label: 'Pending Quotes', value: stats.pendingQuotes ?? 0, tab: 'quotations' },
    { label: 'Published Articles', value: stats.publishedArticles ?? 0, tab: 'blog' },
    { label: 'Newsletter Subscribers', value: stats.newsletterSubscribers ?? 0, tab: 'newsletter' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigate(k.tab)}
            className="text-left bg-white border border-[#EAD9D6] rounded-xl p-4 hover:border-[#BD7770] transition-colors"
          >
            <div className="text-xs text-[#777174]">{k.label}</div>
            <div className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums mt-1">{k.value}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-xl font-semibold text-[#292426]">Recent B2B Inquiries</h2>
            <button type="button" onClick={() => onNavigate('inquiries')} className="text-xs text-[#6E202A] font-medium">
              Open CRM →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-[#777174] border-b border-[#EFE3E1]">
                <tr>
                  <th className="py-2 text-left">Ref</th>
                  <th className="py-2 text-left">Company / Buyer</th>
                  <th className="py-2 text-left">Product</th>
                  <th className="py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EAE8]">
                {(data.recentInquiries || []).map((inq: any) => (
                  <tr key={inq.id}>
                    <td className="py-2.5 font-mono text-[#6E202A]">{inq.reference_code}</td>
                    <td className="py-2.5">
                      <div className="font-medium text-[#292426]">{inq.company_name || inq.full_name}</div>
                      <div className="text-[11px] text-[#777174]">{inq.country}</div>
                    </td>
                    <td className="py-2.5 text-[#292426]">{inq.product_name || 'General'}</td>
                    <td className="py-2.5 font-medium text-[#6E202A]">{inq.status}</td>
                  </tr>
                ))}
                {(!data.recentInquiries || data.recentInquiries.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#777174]">
                      No inquiries submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <h2 className="font-serif-display text-xl font-semibold text-[#292426]">Product Performance</h2>
          <div className="space-y-2.5">
            {(data.productPerformance || []).map((p: any) => (
              <div key={p.id} className="flex items-center justify-between text-xs py-2 border-b border-[#F4EAE8] last:border-0">
                <span className="font-medium text-[#292426] truncate pr-3">{p.name}</span>
                <span className="text-[#777174] tabular-nums shrink-0">
                  {p.view_count} views · {p.quote_count} quotes
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-[#292426]">Recent System Activity</h2>
        <div className="divide-y divide-[#F4EAE8] text-xs">
          {(data.recentActivity || []).map((act: any) => (
            <div key={act.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-medium text-[#292426]">{act.action}</span>
                {act.details && <span className="text-[#777174]"> — {act.details}</span>}
              </div>
              <span className="text-[#777174] font-mono tabular-nums">{act.created_at}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// =======================================
// 2. PRODUCTS & CATEGORIES MANAGER
// =======================================
export const AdminProductsPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/products');
    if (res.ok) {
      const json = await res.json();
      setProducts(json.products || []);
      setCategories(json.categories || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = async (p?: any) => {
    if (!p) {
      setEditing({
        name: '',
        slug: '',
        category_id: categories[0]?.id || '',
        short_description: '',
        full_description: '',
        gradesText: 'Fine (20-50 Mesh), Granules (2-4 mm)',
        packagingText: '25 kg PP Woven Bag, 1,000 kg FIBC Jumbo Bag',
        applicationsText: 'Food processing, Retail grinders',
        moq: '1 x 20ft FCL (24 MT)',
        origin: 'Khewra Salt Range, Pakistan',
        primary_image: '/src/assets/images/salt_chunks_blocks_1795883456518.jpg',
        is_published: true,
        featured: true,
        specifications: [{ spec_key: 'NaCl Purity', spec_value: '97.5 - 98.5', unit: '%' }],
      });
      return;
    }
    const res = await apiFetch(`/api/admin/products/${p.id}`);
    const detail = res.ok ? await res.json() : { specifications: [] };
    const parseArr = (s: string) => {
      try {
        return JSON.parse(s).join(', ');
      } catch {
        return '';
      }
    };
    setEditing({
      ...p,
      gradesText: parseArr(p.grades_json),
      packagingText: parseArr(p.packaging_options_json),
      applicationsText: parseArr(p.applications_json),
      is_published: p.is_published === 1,
      featured: p.featured === 1,
      specifications: detail.specifications || [],
    });
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const splitCsv = (s: string) =>
      String(s || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    const payload = {
      ...editing,
      grades: splitCsv(editing.gradesText),
      packaging_options: splitCsv(editing.packagingText),
      applications: splitCsv(editing.applicationsText),
      variations: ['Food Grade', 'Custom Private Label'],
    };

    const url = editing.id ? `/api/admin/products/${editing.id}` : '/api/admin/products';
    const method = editing.id ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setMsg(editing.id ? 'Product updated.' : 'Product created.');
      setEditing(null);
      await load();
    } else {
      const err = await res.json();
      setMsg(err.error || 'Failed to save product.');
    }
  };

  const deleteProduct = async (id: number) => {
    await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    await load();
  };

  const addCategory = async () => {
    if (!newCatName.trim()) return;
    const res = await apiFetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCatName }),
    });
    if (res.ok) {
      setNewCatName('');
      await load();
    }
  };

  const deleteCategory = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this category? Products in this category will be unassigned.')) return;
    const res = await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await load();
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.error || 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Products & Categories</h2>
          <p className="text-xs text-[#777174]">Manage catalog specifications, grades, MOQ, and SEO metadata.</p>
        </div>
        <button
          type="button"
          onClick={() => void openEditor()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {/* Categories Strip */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#777174]">Product Categories (Saved in Database)</div>
        <div className="flex flex-wrap gap-2 items-center">
          {categories.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs font-medium text-[#292426]">
              {c.name}
              <button
                type="button"
                onClick={() => void deleteCategory(c.id)}
                className="text-rose-600 hover:text-rose-800 p-0.5 rounded transition-colors"
                title="Delete category"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
          <div className="flex items-center gap-2 ml-auto">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name"
              className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] text-xs"
            />
            <button type="button" onClick={() => void addCategory()} className="px-3 py-1.5 rounded-lg bg-[#292426] text-white text-xs">
              Add Category
            </button>
          </div>
        </div>
      </div>

      {/* Product Table */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">MOQ</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium text-[#292426]">{p.name}</td>
                <td className="px-4 py-3 text-[#777174]">{p.category_name || '-'}</td>
                <td className="px-4 py-3 text-[#777174]">{p.moq}</td>
                <td className="px-4 py-3">{p.is_published ? 'Published' : 'Draft'}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button type="button" onClick={() => void openEditor(p)} aria-label={`Edit ${p.name}`} className="text-[#6E202A] hover:underline">
                    <Edit3 className="w-4 h-4 inline" />
                  </button>
                  <button type="button" onClick={() => void deleteProduct(p.id)} aria-label={`Delete ${p.name}`} className="text-rose-600 hover:underline">
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={saveProduct} className="bg-white border border-[#EAD9D6] rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-3">
              <h3 className="font-serif-display text-2xl font-semibold">{editing.id ? 'Edit Product' : 'New Product'}</h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close product editor"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Product Name *</label>
                <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select value={editing.category_id || ''} onChange={(e) => setEditing({ ...editing, category_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">MOQ</label>
                <input value={editing.moq} onChange={(e) => setEditing({ ...editing, moq: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Primary Image URL</label>
                <input value={editing.primary_image} onChange={(e) => setEditing({ ...editing, primary_image: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-semibold mb-1">Short Description</label>
              <input value={editing.short_description} onChange={(e) => setEditing({ ...editing, short_description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div className="text-xs">
              <label className="block font-semibold mb-1">Full Description</label>
              <textarea rows={3} value={editing.full_description} onChange={(e) => setEditing({ ...editing, full_description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Grades (comma-separated)</label>
                <input value={editing.gradesText} onChange={(e) => setEditing({ ...editing, gradesText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Packaging Options (comma-separated)</label>
                <input value={editing.packagingText} onChange={(e) => setEditing({ ...editing, packagingText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={editing.is_published} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} />
              Publish on public website
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-[#EAD9D6] text-xs">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">Save Product</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

// =======================================
// 3. INQUIRY & B2B CRM
// =======================================
export const AdminInquiriesPanel: React.FC<{
  apiFetch: ApiFetchFn;
  onCreateQuoteFromInquiry: (inq: any) => void;
}> = ({ apiFetch, onCreateQuoteFromInquiry }) => {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<{ inquiry: any; notes: any[] } | null>(null);
  const [newNote, setNewNote] = useState('');

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter !== 'All') qs.set('status', statusFilter);
    if (search.trim()) qs.set('q', search.trim());
    const res = await apiFetch(`/api/admin/inquiries?${qs.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setInquiries(json.inquiries || []);
      setTeam(json.team || []);
    }
  }, [apiFetch, statusFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (id: number) => {
    const res = await apiFetch(`/api/admin/inquiries/${id}`);
    if (res.ok) {
      setSelected(await res.json());
    }
  };

  const updateStatus = async (id: number, status: string, assigned_to?: number | null) => {
    await apiFetch(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, assigned_to }),
    });
    await load();
    if (selected?.inquiry.id === id) {
      await openDetail(id);
    }
  };

  const addNote = async () => {
    if (!selected || !newNote.trim()) return;
    await apiFetch(`/api/admin/inquiries/${selected.inquiry.id}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: newNote }),
    });
    setNewNote('');
    await openDetail(selected.inquiry.id);
  };

  const exportCsv = async () => {
    const res = await apiFetch('/api/admin/inquiries/export/csv');
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'theraya-inquiries.csv';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const STATUSES = ['New', 'Contacted', 'Qualified', 'Quotation Sent', 'Negotiation', 'Won', 'Lost'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">B2B Inquiries & CRM</h2>
          <p className="text-xs text-[#777174]">Track buyer quotes, internal notes, pipeline stages, and export records.</p>
        </div>
        <button
          type="button"
          onClick={() => void exportCsv()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#292426] hover:bg-[#FAF2F1]"
        >
          <Download className="w-4 h-4 text-[#6E202A]" /> Export CSV
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, buyer, company..."
            className="pl-9 pr-3 py-2 rounded-lg border border-[#EAD9D6] text-xs w-64 bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white"
        >
          <option value="All">All Pipeline Stages</option>
          {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Buyer / Company</th>
              <th className="px-4 py-3">Product & Qty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {inquiries.map((inq) => (
              <tr key={inq.id}>
                <td className="px-4 py-3 font-mono text-[#6E202A]">{inq.reference_code}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-[#292426]">{inq.full_name}</div>
                  <div className="text-[11px] text-[#777174]">{inq.company_name} · {inq.country}</div>
                </td>
                <td className="px-4 py-3">
                  <div>{inq.product_name || '-'}</div>
                  <div className="text-[11px] text-[#777174]">{inq.quantity_required}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Status for ${inq.reference_code}`}
                    value={inq.status}
                    onChange={(e) => void updateStatus(inq.id, e.target.value, inq.assigned_to)}
                    className="px-2 py-1 rounded border border-[#EAD9D6] bg-white text-xs"
                  >
                    {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button type="button" onClick={() => void openDetail(inq.id)} className="text-[#6E202A] hover:underline font-medium">
                    <Eye className="w-3.5 h-3.5 inline mr-1" /> Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateQuoteFromInquiry(inq)}
                    className="text-[#292426] hover:text-[#6E202A] font-medium"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 inline mr-1" /> Quote
                  </button>
                </td>
              </tr>
            ))}
            {inquiries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#777174]">No matching inquiries found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Inquiry Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full p-6 overflow-y-auto space-y-5 border-l border-[#EAD9D6]">
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-3">
              <div>
                <div className="font-mono text-xs text-[#6E202A]">{selected.inquiry.reference_code}</div>
                <h3 className="font-serif-display text-2xl font-semibold">{selected.inquiry.company_name || selected.inquiry.full_name}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close inquiry drawer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF2F1] p-4 rounded-xl">
              <div><strong>Buyer:</strong> {selected.inquiry.full_name}</div>
              <div><strong>Email:</strong> {selected.inquiry.business_email}</div>
              <div><strong>Phone:</strong> {selected.inquiry.phone_whatsapp || '-'}</div>
              <div><strong>Country:</strong> {selected.inquiry.country || '-'}</div>
              <div><strong>Product:</strong> {selected.inquiry.product_name || '-'}</div>
              <div><strong>Grade:</strong> {selected.inquiry.product_grade || '-'}</div>
              <div><strong>Quantity:</strong> {selected.inquiry.quantity_required || '-'}</div>
              <div><strong>Destination:</strong> {selected.inquiry.shipping_destination || '-'}</div>
              <div className="col-span-2"><strong>Packaging:</strong> {selected.inquiry.packaging_requirements || '-'}</div>
              <div className="col-span-2"><strong>Private Label:</strong> {selected.inquiry.private_label_required ? 'Yes' : 'No'}</div>
              <div className="col-span-2"><strong>Message:</strong> {selected.inquiry.additional_message || '-'}</div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <label className="font-semibold">Assign Team:</label>
              <select
                value={selected.inquiry.assigned_to || ''}
                onChange={(e) => void updateStatus(selected.inquiry.id, selected.inquiry.status, e.target.value ? Number(e.target.value) : null)}
                className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] bg-white"
              >
                <option value="">Unassigned</option>
                {team.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#EFE3E1]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">Internal CRM Notes</div>
              <div className="flex gap-2">
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add internal follow-up note..."
                  className="flex-1 px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs"
                />
                <button type="button" onClick={() => void addNote()} className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-medium">
                  Add Note
                </button>
              </div>
              <div className="space-y-2">
                {selected.notes.map((n) => (
                  <div key={n.id} className="p-3 rounded-lg bg-[#FAF2F1]/70 border border-[#EFE3E1] text-xs">
                    <div className="flex justify-between text-[11px] text-[#777174] mb-1">
                      <span className="font-semibold text-[#292426]">{n.author_name}</span>
                      <span className="tabular-nums">{n.created_at}</span>
                    </div>
                    <p>{n.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =======================================
// 4. QUOTATION MANAGEMENT + PDF
// =======================================
export const AdminQuotationsPanel: React.FC<{
  apiFetch: ApiFetchFn;
  prefillInquiry?: any | null;
  onClearPrefill?: () => void;
}> = ({ apiFetch, prefillInquiry, onClearPrefill }) => {
  const [quotations, setQuotations] = useState<any[]>([]);
  const [showBuilder, setShowBuilder] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    inquiry_id: null as number | null,
    buyer_name: '',
    buyer_company: '',
    buyer_email: '',
    buyer_country: '',
    currency: 'USD',
    incoterms: 'FOB Karachi',
    packaging_charges: 0,
    shipping_charges: 0,
    discount_amount: 0,
    payment_terms: '50% Advance TT, 50% Against Copy of B/L',
    validity_date: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
    notes: 'Moisture-barrier PE inner liners included. Batch COA furnished with shipping documents.',
    items: [{ product_name: 'Pink Salt Fine', grade: '20-50 Mesh', quantity: 24, unit: 'MT', unit_price: 290 }],
  });

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/quotations');
    if (res.ok) {
      const json = await res.json();
      setQuotations(json.quotations || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (prefillInquiry) {
      setDraft((prev) => ({
        ...prev,
        inquiry_id: prefillInquiry.id,
        buyer_name: prefillInquiry.full_name || '',
        buyer_company: prefillInquiry.company_name || '',
        buyer_email: prefillInquiry.business_email || '',
        buyer_country: prefillInquiry.country || '',
        items: [
          {
            product_name: prefillInquiry.product_name || 'Pink Salt Fine',
            grade: prefillInquiry.product_grade || 'Standard Export Grade',
            quantity: 24,
            unit: 'MT',
            unit_price: 295,
          },
        ],
      }));
      setShowBuilder(true);
      onClearPrefill?.();
    }
  }, [prefillInquiry, onClearPrefill]);

  const totals = computeQuotationTotals(
    draft.items.map((it) => ({
      productName: it.product_name,
      grade: it.grade,
      quantity: it.quantity,
      unit: it.unit,
      unitPrice: it.unit_price,
    })),
    draft.packaging_charges,
    draft.shipping_charges,
    draft.discount_amount
  );

  const createQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/quotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    });
    const json = await res.json();
    if (res.ok) {
      setNotice(`Quotation ${json.quoteNumber} created.`);
      setShowBuilder(false);
      await load();
    } else {
      setNotice(json.error || 'Unable to create quotation.');
    }
  };

  const markSent = async (id: number) => {
    const res = await apiFetch(`/api/admin/quotations/${id}/send`, { method: 'POST' });
    const json = await res.json();
    if (res.ok) {
      setNotice(json.message);
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Quotation Management</h2>
          <p className="text-xs text-[#777174]">Generate formal B2B PDF quotations with itemized shipping & packaging charges.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowBuilder(!showBuilder)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> {showBuilder ? 'Close Builder' : 'New Quotation'}
        </button>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{notice}</div>}

      {showBuilder && (
        <form onSubmit={createQuote} className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Buyer Name *</label>
              <input required value={draft.buyer_name} onChange={(e) => setDraft({ ...draft, buyer_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Company</label>
              <input value={draft.buyer_company} onChange={(e) => setDraft({ ...draft, buyer_company: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Buyer Email *</label>
              <input required type="email" value={draft.buyer_email} onChange={(e) => setDraft({ ...draft, buyer_email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Country</label>
              <input value={draft.buyer_country} onChange={(e) => setDraft({ ...draft, buyer_country: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Incoterms</label>
              <input value={draft.incoterms} onChange={(e) => setDraft({ ...draft, incoterms: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Valid Until</label>
              <input type="date" value={draft.validity_date} onChange={(e) => setDraft({ ...draft, validity_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    items: [...draft.items, { product_name: 'Pink Salt Chunks', grade: '2-5 cm', quantity: 10, unit: 'MT', unit_price: 310 }],
                  })
                }
                className="text-xs text-[#6E202A] font-medium"
              >
                + Add Item
              </button>
            </div>
            {draft.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs items-center">
                <input
                  value={it.product_name}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].product_name = e.target.value;
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Product"
                  className="sm:col-span-2 px-2.5 py-2 rounded border border-[#EAD9D6]"
                />
                <input
                  value={it.grade}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].grade = e.target.value;
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Grade"
                  className="px-2.5 py-2 rounded border border-[#EAD9D6]"
                />
                <input
                  type="number"
                  step="0.01"
                  value={it.quantity}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].quantity = Number(e.target.value);
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Qty"
                  className="px-2.5 py-2 rounded border border-[#EAD9D6] tabular-nums"
                />
                <input
                  type="number"
                  step="0.01"
                  value={it.unit_price}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].unit_price = Number(e.target.value);
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Unit $"
                  className="px-2.5 py-2 rounded border border-[#EAD9D6] tabular-nums"
                />
                <div className="text-right font-mono tabular-nums font-medium">
                  {formatMoney(computeLineTotal(it.quantity, it.unit_price), draft.currency)}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
            <div>
              <label className="block font-semibold mb-1">Packaging Charges ({draft.currency})</label>
              <input type="number" step="0.01" value={draft.packaging_charges} onChange={(e) => setDraft({ ...draft, packaging_charges: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] tabular-nums" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Shipping / Freight ({draft.currency})</label>
              <input type="number" step="0.01" value={draft.shipping_charges} onChange={(e) => setDraft({ ...draft, shipping_charges: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] tabular-nums" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Discount ({draft.currency})</label>
              <input type="number" step="0.01" value={draft.discount_amount} onChange={(e) => setDraft({ ...draft, discount_amount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] tabular-nums" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#EFE3E1]">
            <div className="text-sm font-semibold text-[#6E202A] tabular-nums">
              Total Quote: {formatMoney(totals.totalAmount, draft.currency)}
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">
              Save Quotation
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Quote #</th>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Incoterms</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {quotations.map((q) => (
              <tr key={q.id}>
                <td className="px-4 py-3 font-mono text-[#6E202A]">{q.quote_number}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-[#292426]">{q.buyer_company || q.buyer_name}</div>
                  <div className="text-[11px] text-[#777174]">{q.buyer_email}</div>
                </td>
                <td className="px-4 py-3">{q.incoterms}</td>
                <td className="px-4 py-3 font-mono tabular-nums font-semibold">{formatMoney(q.total_amount, q.currency)}</td>
                <td className="px-4 py-3">{q.status}</td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button
                    type="button"
                    onClick={() => downloadQuotationPdf(q)}
                    className="inline-flex items-center gap-1 text-[#6E202A] font-medium hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void markSent(q.id)}
                    className="inline-flex items-center gap-1 text-[#292426] font-medium hover:text-[#6E202A]"
                  >
                    <Mail className="w-3.5 h-3.5" /> Mark Sent
                  </button>
                </td>
              </tr>
            ))}
            {quotations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#777174]">No quotations generated yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// =======================================
// 5. EXPORT & PACKAGING MANAGEMENT
// =======================================
export const AdminExportPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const [destinations, setDestinations] = useState<any[]>([]);
  const [packaging, setPackaging] = useState<any[]>([]);
  const [newDest, setNewDest] = useState({ country_name: '', country_code: '', region: 'Europe', shipping_methods: 'Sea Freight (FCL/LCL)', transit_time_days: '20-26 Days', min_order_volume: '1 x 20ft FCL' });
  const [newPkg, setNewPkg] = useState({ name: '', category_type: 'Retail', sizes_available: '500g, 1kg', material: 'Kraft / PET Pouch', moq: '2,000 Units' });

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/export-management');
    if (res.ok) {
      const json = await res.json();
      setDestinations(json.destinations || []);
      setPackaging(json.packaging || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const addDest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/export-destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newDest),
    });
    if (res.ok) {
      setNewDest({ ...newDest, country_name: '', country_code: '' });
      await load();
    }
  };

  const addPkg = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/packaging-options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newPkg, private_label_supported: true }),
    });
    if (res.ok) {
      setNewPkg({ ...newPkg, name: '' });
      await load();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Export Destinations & Packaging</h2>
        <p className="text-xs text-[#777174]">Manage countries displayed on the Global Reach map and available packaging formats.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <h3 className="font-serif-display text-xl font-semibold">Export Destinations</h3>
          <form onSubmit={addDest} className="grid grid-cols-2 gap-2 text-xs">
            <input required placeholder="Country Name" value={newDest.country_name} onChange={(e) => setNewDest({ ...newDest, country_name: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="ISO Code (e.g. NL)" value={newDest.country_code} onChange={(e) => setNewDest({ ...newDest, country_code: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="Transit Days" value={newDest.transit_time_days} onChange={(e) => setNewDest({ ...newDest, transit_time_days: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <button type="submit" className="px-3 py-2 rounded bg-[#6E202A] text-white font-semibold">Add Destination</button>
          </form>
          <div className="divide-y divide-[#EFE3E1] text-xs">
            {destinations.map((d) => (
              <div key={d.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{d.country_name}</span> <span className="text-[#777174]">({d.region}) · {d.transit_time_days}</span>
                </div>
                <button type="button" onClick={() => apiFetch(`/api/admin/export-destinations/${d.id}`, { method: 'DELETE' }).then(() => load())} className="text-rose-600">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <h3 className="font-serif-display text-xl font-semibold">Packaging Formats</h3>
          <form onSubmit={addPkg} className="grid grid-cols-2 gap-2 text-xs">
            <input required placeholder="Format Name" value={newPkg.name} onChange={(e) => setNewPkg({ ...newPkg, name: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="Sizes (e.g. 25kg)" value={newPkg.sizes_available} onChange={(e) => setNewPkg({ ...newPkg, sizes_available: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="MOQ" value={newPkg.moq} onChange={(e) => setNewPkg({ ...newPkg, moq: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <button type="submit" className="px-3 py-2 rounded bg-[#6E202A] text-white font-semibold">Add Packaging</button>
          </form>
          <div className="divide-y divide-[#EFE3E1] text-xs">
            {packaging.map((pk) => (
              <div key={pk.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{pk.name}</span> <span className="text-[#777174]">· {pk.sizes_available}</span>
                </div>
                <button type="button" onClick={() => apiFetch(`/api/admin/packaging-options/${pk.id}`, { method: 'DELETE' }).then(() => load())} className="text-rose-600">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
