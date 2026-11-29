import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  FileText,
  History,
  Monitor,
  Plus,
  RotateCcw,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import type { DesignTokens } from '../../types/raya';

interface ApiFetchFn {
  (url: string, init?: RequestInit): Promise<Response>;
}

// =======================================
// 6 & 7. CONTENT MANAGER & PAGE BUILDER
// =======================================
export const AdminContentBuilderPanel: React.FC<{ apiFetch: ApiFetchFn; mode: 'content' | 'builder' }> = ({
  apiFetch,
  mode,
}) => {
  const { refreshBootstrap } = useSite();
  const [sections, setSections] = useState<any[]>([]);
  const [pages, setPages] = useState<any[]>([]);
  const [selectedPage, setSelectedPage] = useState<any | null>(null);
  const [navigation, setNavigation] = useState<any[]>([]);
  const [testimonials, setTestimonials] = useState<any[]>([]);
  const [newTestimonial, setNewTestimonial] = useState({
    customer_name: '',
    company_name: '',
    country: '',
    quote_text: '',
    rating: 5,
    is_sample: false,
  });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cmsRes, testRes] = await Promise.all([
      apiFetch('/api/admin/cms/overview'),
      apiFetch('/api/admin/testimonials'),
    ]);
    if (cmsRes.ok) {
      const json = await cmsRes.json();
      setSections(json.draftSections || []);
      setPages(json.pages || []);
      setNavigation(json.navigation || []);
      if (json.pages?.[0] && !selectedPage) {
        setSelectedPage(json.pages[0]);
      }
    }
    if (testRes.ok) {
      const tj = await testRes.json();
      setTestimonials(tj.testimonials || []);
    }
  }, [apiFetch, selectedPage]);

  useEffect(() => {
    void load();
  }, [load]);

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    setSections(next);
  };

  const addCustomSection = () => {
    setSections((prev) => [
      ...prev,
      {
        section_key: `custom_banner_${Date.now().toString().slice(-4)}`,
        section_type: 'custom_banner',
        title: 'Custom B2B Export Announcement',
        subtitle: 'HIGHLIGHTED OFFER',
        content_json: JSON.stringify({
          body: 'Direct factory dispatch from Khewra Salt Range to international container ports.',
          ctaLabel: 'Request Quote',
          ctaUrl: '/quote',
        }),
        layout_variant: 'default',
        is_enabled: 1,
      },
    ]);
  };

  const saveSections = async (publish: boolean) => {
    setMsg(null);
    const res = await apiFetch('/api/admin/cms/sections', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sections, publish }),
    });
    if (res.ok) {
      setMsg(publish ? 'Homepage sections published live.' : 'Homepage draft saved.');
      if (publish) await refreshBootstrap();
    } else {
      setMsg('Failed to save homepage sections.');
    }
  };

  const savePageContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage) return;
    const res = await apiFetch(`/api/admin/cms/pages/${selectedPage.page_slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(selectedPage),
    });
    if (res.ok) {
      setMsg(`Saved page "${selectedPage.page_title}".`);
      await load();
    }
  };

  const saveNavigation = async () => {
    const res = await apiFetch('/api/admin/cms/navigation', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: navigation }),
    });
    if (res.ok) {
      setMsg('Navigation menu updated.');
      await refreshBootstrap();
    }
  };

  const addTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/testimonials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTestimonial),
    });
    if (res.ok) {
      setNewTestimonial({
        customer_name: '',
        company_name: '',
        country: '',
        quote_text: '',
        rating: 5,
        is_sample: false,
      });
      await load();
      await refreshBootstrap();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
            {mode === 'builder' ? 'Homepage Section & Page Builder' : 'CMS Pages, Navigation & Testimonials'}
          </h2>
          <p className="text-xs text-[#777174]">
            {mode === 'builder'
              ? 'Reorder sections, toggle visibility, edit headlines, save drafts, or publish live.'
              : 'Edit page SEO & body copy, navigation links, and client testimonials.'}
          </p>
        </div>
        {mode === 'builder' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={addCustomSection}
              className="px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Banner Section
            </button>
            <button
              type="button"
              onClick={() => void saveSections(false)}
              className="px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={() => void saveSections(true)}
              className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
            >
              Publish Live
            </button>
          </div>
        )}
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {mode === 'builder' ? (
        <div className="space-y-3">
          {sections.map((sec, idx) => (
            <div key={`${sec.section_key}-${idx}`} className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#FAF2F1] text-[#6E202A]">
                    #{idx + 1} · {sec.section_key}
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={sec.is_enabled === 1 || sec.is_enabled === true}
                      onChange={(e) => {
                        const next = [...sections];
                        next[idx] = { ...sec, is_enabled: e.target.checked ? 1 : 0 };
                        setSections(next);
                      }}
                    />
                    Visible
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Move section up"
                    onClick={() => moveSection(idx, -1)}
                    className="p-1.5 rounded border border-[#EAD9D6] hover:bg-[#FAF2F1]"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move section down"
                    onClick={() => moveSection(idx, 1)}
                    className="p-1.5 rounded border border-[#EAD9D6] hover:bg-[#FAF2F1]"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium mb-1">Eyebrow / Subtitle</label>
                  <input
                    value={sec.subtitle || ''}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx] = { ...sec, subtitle: e.target.value };
                      setSections(next);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Section Title</label>
                  <input
                    value={sec.title || ''}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx] = { ...sec, title: e.target.value };
                      setSections(next);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          {/* CMS Pages */}
          <div className="lg:col-span-7 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-xl font-semibold">Static & Legal Pages</h3>
              <select
                value={selectedPage?.page_slug || ''}
                onChange={(e) => setSelectedPage(pages.find((p) => p.page_slug === e.target.value) || null)}
                className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] bg-white"
              >
                {pages.map((p) => (
                  <option key={p.page_slug} value={p.page_slug}>
                    /{p.page_slug} — {p.page_title}
                  </option>
                ))}
              </select>
            </div>
            {selectedPage && (
              <form onSubmit={savePageContent} className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">Page Title</label>
                  <input
                    value={selectedPage.page_title || ''}
                    onChange={(e) => setSelectedPage({ ...selectedPage, page_title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Meta Title</label>
                  <input
                    value={selectedPage.seo_title || ''}
                    onChange={(e) => setSelectedPage({ ...selectedPage, seo_title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Meta Description</label>
                  <textarea
                    rows={2}
                    value={selectedPage.seo_description || ''}
                    onChange={(e) => setSelectedPage({ ...selectedPage, seo_description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Content JSON</label>
                  <textarea
                    rows={5}
                    value={selectedPage.content_json || '{}'}
                    onChange={(e) => setSelectedPage({ ...selectedPage, content_json: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] font-mono text-[11px]"
                  />
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">
                  Update Page Content
                </button>
              </form>
            )}
          </div>

          {/* Navigation + Testimonials */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-display text-xl font-semibold">Header Navigation</h3>
                <button type="button" onClick={() => void saveNavigation()} className="px-3 py-1.5 rounded bg-[#6E202A] text-white font-semibold">
                  Save Nav
                </button>
              </div>
              {navigation.map((n, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <input
                    value={n.label}
                    onChange={(e) => {
                      const next = [...navigation];
                      next[idx] = { ...n, label: e.target.value };
                      setNavigation(next);
                    }}
                    className="px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <input
                    value={n.url}
                    onChange={(e) => {
                      const next = [...navigation];
                      next[idx] = { ...n, url: e.target.value };
                      setNavigation(next);
                    }}
                    className="px-2.5 py-1.5 rounded border border-[#EAD9D6] font-mono"
                  />
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
              <h3 className="font-serif-display text-xl font-semibold">Buyer Testimonials</h3>
              <form onSubmit={addTestimonial} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input required placeholder="Buyer Name" value={newTestimonial.customer_name} onChange={(e) => setNewTestimonial({ ...newTestimonial, customer_name: e.target.value })} className="px-2.5 py-1.5 rounded border border-[#EAD9D6]" />
                  <input placeholder="Company / Country" value={newTestimonial.country} onChange={(e) => setNewTestimonial({ ...newTestimonial, country: e.target.value })} className="px-2.5 py-1.5 rounded border border-[#EAD9D6]" />
                </div>
                <textarea required rows={2} placeholder="Verified testimonial quote..." value={newTestimonial.quote_text} onChange={(e) => setNewTestimonial({ ...newTestimonial, quote_text: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-[#EAD9D6]" />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5">
                    <input type="checkbox" checked={newTestimonial.is_sample} onChange={(e) => setNewTestimonial({ ...newTestimonial, is_sample: e.target.checked })} />
                    Mark as illustrative sample
                  </label>
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#292426] text-white font-semibold">Add</button>
                </div>
              </form>
              <div className="divide-y divide-[#EFE3E1] pt-2">
                {testimonials.map((t) => (
                  <div key={t.id} className="py-2 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {t.customer_name} {t.is_sample ? <span className="text-[10px] text-[#777174]">(Sample)</span> : null}
                      </div>
                      <p className="text-[#777174] line-clamp-2">{t.quote_text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => apiFetch(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' }).then(() => load())}
                      className="text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
// 8. DESIGN CUSTOMIZER (DRAFT / PUBLISH / ROLLBACK)
// =======================================
const DEFAULT_TOKENS: DesignTokens = {
  primaryColor: '#6E202A',
  secondaryColor: '#BD7770',
  accentPink: '#D98594',
  blushSurface: '#FAF2F1',
  canvasBg: '#FFFFFF',
  textCharcoal: '#292426',
  mutedText: '#777174',
  headingFont: 'Cormorant Garamond',
  bodyFont: 'Plus Jakarta Sans',
  headingScale: 'standard',
  sectionSpacing: 'comfortable',
  containerWidth: '1280px',
  buttonRadius: '8px',
  cardBorderStyle: 'hairline',
};

export const AdminDesignCustomizerPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const { refreshBootstrap } = useSite();
  const [tokens, setTokens] = useState<DesignTokens>(DEFAULT_TOKENS);
  const [revisions, setRevisions] = useState<any[]>([]);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/cms/overview');
    if (res.ok) {
      const json = await res.json();
      setTokens({ ...DEFAULT_TOKENS, ...(json.draftDesign || json.publishedDesign || {}) });
      setRevisions((json.revisions || []).filter((r: any) => r.entity_type === 'design_settings' || r.entity_type === 'home_sections'));
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveDesign = async (publish: boolean) => {
    setMsg(null);
    const res = await apiFetch('/api/admin/cms/design', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokens, publish }),
    });
    if (res.ok) {
      setMsg(publish ? 'Design theme published live.' : 'Design draft saved.');
      await load();
      if (publish) await refreshBootstrap();
    }
  };

  const restoreRevision = async (id: number) => {
    const res = await apiFetch(`/api/admin/cms/restore/${id}`, { method: 'POST' });
    if (res.ok) {
      setMsg('Previous revision restored.');
      await load();
      await refreshBootstrap();
    }
  };

  const previewWidthClass =
    previewDevice === 'mobile' ? 'max-w-[360px]' : previewDevice === 'tablet' ? 'max-w-[720px]' : 'w-full';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Design Customizer</h2>
          <p className="text-xs text-[#777174]">Customize brand tokens, typography, spacing, and preview across breakpoints.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setTokens(DEFAULT_TOKENS)} className="px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs">
            Reset Palette
          </button>
          <button type="button" onClick={() => void saveDesign(false)} className="px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold">
            Save Draft
          </button>
          <button type="button" onClick={() => void saveDesign(true)} className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">
            Publish Theme
          </button>
        </div>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4 text-xs">
          <h3 className="font-semibold uppercase text-[#6E202A]">Brand Palette & Typography</h3>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['primaryColor', 'Primary Burgundy'],
                ['secondaryColor', 'Secondary Rose Gold'],
                ['accentPink', 'Accent Pink'],
                ['blushSurface', 'Blush Surface'],
                ['canvasBg', 'Canvas Background'],
                ['textCharcoal', 'Heading Text'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block font-medium mb-1">{label}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={tokens[key]}
                    onChange={(e) => setTokens({ ...tokens, [key]: e.target.value })}
                    className="w-8 h-8 rounded border border-[#EAD9D6] cursor-pointer"
                  />
                  <input
                    value={tokens[key]}
                    onChange={(e) => setTokens({ ...tokens, [key]: e.target.value })}
                    className="flex-1 px-2 py-1.5 rounded border border-[#EAD9D6] font-mono"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFE3E1]">
            <div>
              <label className="block font-medium mb-1">Heading Font</label>
              <select
                value={tokens.headingFont}
                onChange={(e) => setTokens({ ...tokens, headingFont: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-[#EAD9D6] bg-white"
              >
                <option value="Cormorant Garamond">Cormorant Garamond</option>
                <option value="Playfair Display">Playfair Display</option>
                <option value="Georgia">Georgia Serif</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Button Radius</label>
              <select
                value={tokens.buttonRadius}
                onChange={(e) => setTokens({ ...tokens, buttonRadius: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-[#EAD9D6] bg-white"
              >
                <option value="6px">6px Crisp</option>
                <option value="8px">8px Editorial</option>
                <option value="12px">12px Soft</option>
              </select>
            </div>
          </div>

          {revisions.length > 0 && (
            <div className="pt-3 border-t border-[#EFE3E1] space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[#6E202A]">
                <History className="w-3.5 h-3.5" /> Revision History
              </div>
              {revisions.slice(0, 5).map((r) => (
                <div key={r.id} className="flex items-center justify-between py-1.5 border-b border-[#F4EAE8] last:border-0">
                  <div>
                    <div className="font-medium">{r.summary}</div>
                    <div className="text-[11px] text-[#777174] font-mono">{r.created_at}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void restoreRevision(r.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#EAD9D6] hover:bg-[#FAF2F1]"
                  >
                    <RotateCcw className="w-3 h-3" /> Rollback
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Responsive Preview */}
        <div className="lg:col-span-7 bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">Live Style Preview</span>
            <div className="flex gap-1 bg-white p-1 rounded-lg border border-[#EAD9D6]">
              <button type="button" onClick={() => setPreviewDevice('desktop')} aria-label="Desktop preview" className={`p-1.5 rounded ${previewDevice === 'desktop' ? 'bg-[#6E202A] text-white' : ''}`}>
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setPreviewDevice('tablet')} aria-label="Tablet preview" className={`p-1.5 rounded ${previewDevice === 'tablet' ? 'bg-[#6E202A] text-white' : ''}`}>
                <Tablet className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setPreviewDevice('mobile')} aria-label="Mobile preview" className={`p-1.5 rounded ${previewDevice === 'mobile' ? 'bg-[#6E202A] text-white' : ''}`}>
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className={`${previewWidthClass} mx-auto rounded-xl overflow-hidden border border-[#EAD9D6] transition-all`}
            style={{ backgroundColor: tokens.canvasBg, color: tokens.textCharcoal }}
          >
            <div className="p-6 space-y-4" style={{ backgroundColor: tokens.blushSurface }}>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: tokens.secondaryColor }}>
                100% NATURAL · KHEWRA ORIGIN
              </div>
              <h4 className="text-3xl font-semibold leading-tight" style={{ fontFamily: `"${tokens.headingFont}", Georgia, serif` }}>
                THE RAYA Himalayan Pink Salt <span style={{ color: tokens.accentPink }}>Pure. Natural.</span>
              </h4>
              <p className="text-xs" style={{ color: tokens.mutedText }}>
                Direct mine-to-port wholesale export with custom private-label packaging.
              </p>
              <div className="flex gap-2">
                <span
                  className="inline-block px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: tokens.primaryColor, borderRadius: tokens.buttonRadius }}
                >
                  Explore Products
                </span>
                <span
                  className="inline-block px-4 py-2 text-xs font-semibold border bg-white"
                  style={{ borderColor: tokens.primaryColor, color: tokens.primaryColor, borderRadius: tokens.buttonRadius }}
                >
                  Get a Quote
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =======================================
// 9. BLOG / RESOURCES CRUD
// =======================================
export const AdminBlogPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const [posts, setPosts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/blog');
    if (res.ok) {
      const json = await res.json();
      setPosts(json.posts || []);
      setCategories(json.categories || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const url = editing.id ? `/api/admin/blog/${editing.id}` : '/api/admin/blog';
    const method = editing.id ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing),
    });
    if (res.ok) {
      setMsg(editing.id ? 'Article updated.' : 'Article published.');
      setEditing(null);
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Blog & Export Resources</h2>
          <p className="text-xs text-[#777174]">Manage buyer guides, compliance insights, and scheduled articles.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              title: '',
              category_id: categories[0]?.id || '',
              excerpt: '',
              content: '',
              featured_image: '/src/assets/images/himalayan_salt_mine_1795883456622.jpg',
              status: 'published',
              author_name: 'THE RAYA Export Desk',
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> New Article
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {editing && (
        <form onSubmit={save} className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Article Title *</label>
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <select value={editing.category_id || ''} onChange={(e) => setEditing({ ...editing, category_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Featured Image URL</label>
              <input value={editing.featured_image || ''} onChange={(e) => setEditing({ ...editing, featured_image: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Excerpt</label>
            <textarea rows={2} value={editing.excerpt || ''} onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Full Article Body</label>
            <textarea rows={5} value={editing.content || ''} onChange={(e) => setEditing({ ...editing, content: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-[#EAD9D6]">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">Save Article</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Published</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {posts.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium">{p.title}</td>
                <td className="px-4 py-3 text-[#777174]">{p.category_name || '-'}</td>
                <td className="px-4 py-3">{p.status}</td>
                <td className="px-4 py-3 font-mono text-[#777174]">{p.published_at || '-'}</td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button type="button" onClick={() => setEditing(p)} className="text-[#6E202A] hover:underline">Edit</button>
                  <button
                    type="button"
                    onClick={() => apiFetch(`/api/admin/blog/${p.id}`, { method: 'DELETE' }).then(() => load())}
                    className="text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// =======================================
// 10. MEDIA LIBRARY & CERTIFICATIONS
// =======================================
export const AdminMediaPanel: React.FC<{ apiFetch: ApiFetchFn; token: string }> = ({ apiFetch, token }) => {
  const [files, setFiles] = useState<any[]>([]);
  const [folder, setFolder] = useState('general');
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/media');
    if (res.ok) setFiles((await res.json()).files || []);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    const res = await fetch('/api/admin/media/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const json = await res.json();
    setUploading(false);
    if (res.ok) {
      setMsg(`Uploaded ${json.original_name} to ${json.url}`);
      await load();
    } else {
      setMsg(json.error || 'Upload failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Media Library</h2>
          <p className="text-xs text-[#777174]">Upload product photography, certificate PDFs, and editorial media (max 10 MB).</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <select value={folder} onChange={(e) => setFolder(e.target.value)} className="px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
            <option value="general">general</option>
            <option value="products">products</option>
            <option value="certificates">certificates</option>
            <option value="blog">blog</option>
          </select>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold cursor-pointer">
            <Upload className="w-4 h-4" /> {uploading ? 'Uploading...' : 'Upload File'}
            <input type="file" accept="image/*,application/pdf" onChange={handleUpload} className="hidden" />
          </label>
        </div>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {files.map((f) => (
          <div key={f.id} className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col">
            <div className="h-36 bg-[#FAF2F1] flex items-center justify-center overflow-hidden">
              {String(f.mime_type).startsWith('image/') ? (
                <img src={f.url} alt={f.alt_text || f.original_name} className="w-full h-full object-cover" />
              ) : (
                <FileText className="w-10 h-10 text-[#6E202A]" />
              )}
            </div>
            <div className="p-3 space-y-2 text-xs flex-1 flex flex-col justify-between">
              <div>
                <div className="font-medium truncate">{f.original_name}</div>
                <div className="text-[11px] text-[#777174]">{f.folder} · {(f.size_bytes / 1024).toFixed(1)} KB</div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#EFE3E1]">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(f.url);
                    setMsg(`Copied ${f.url}`);
                  }}
                  className="inline-flex items-center gap-1 text-[#6E202A] hover:underline"
                >
                  <Copy className="w-3 h-3" /> Copy URL
                </button>
                <button
                  type="button"
                  onClick={() => apiFetch(`/api/admin/media/${f.id}`, { method: 'DELETE' }).then(() => load())}
                  className="text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {files.length === 0 && (
          <div className="col-span-full bg-white border border-[#EAD9D6] rounded-xl p-10 text-center text-xs text-[#777174]">
            No uploaded files yet. Upload an image or PDF above to use across products and certifications.
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminCertificationsPanel: React.FC<{ apiFetch: ApiFetchFn; token: string }> = ({ apiFetch, token }) => {
  const { refreshBootstrap } = useSite();
  const [certs, setCerts] = useState<any[]>([]);
  const [form, setForm] = useState({
    title: '',
    issuing_organization: '',
    certificate_number: '',
    issue_date: '',
    expiry_date: '',
    file_url: '',
    doc_type: 'ISO / Food Safety',
    is_verified: true,
    is_published: true,
  });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/certifications');
    if (res.ok) setCerts((await res.json()).certifications || []);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const uploadCertDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'certificates');
    const res = await fetch('/api/admin/media/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const json = await res.json();
    if (res.ok) {
      setForm((f) => ({ ...f, file_url: json.url }));
      setMsg(`Uploaded certificate file: ${json.url}`);
    }
  };

  const saveCert = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/certifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (res.ok) {
      setForm({
        title: '',
        issuing_organization: '',
        certificate_number: '',
        issue_date: '',
        expiry_date: '',
        file_url: '',
        doc_type: 'ISO / Food Safety',
        is_verified: true,
        is_published: true,
      });
      setMsg('Verification certificate added.');
      await load();
      await refreshBootstrap();
    } else {
      setMsg(json.error || 'Unable to save certificate.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Certifications & Lab Reports</h2>
        <p className="text-xs text-[#777174]">Upload authentic scanned certificates or batch COAs. Only uploaded documents appear publicly.</p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <form onSubmit={saveCert} className="bg-white border border-[#EAD9D6] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input required placeholder="Certificate Title (e.g. ISO 22000:2018)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input placeholder="Issuing Organization" value={form.issuing_organization} onChange={(e) => setForm({ ...form, issuing_organization: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input placeholder="Certificate Number" value={form.certificate_number} onChange={(e) => setForm({ ...form, certificate_number: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input placeholder="Document URL or upload →" required value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#EAD9D6] bg-[#FAF2F1] cursor-pointer font-medium">
          <Upload className="w-3.5 h-3.5 text-[#6E202A]" /> Upload Scan / PDF
          <input type="file" accept="image/*,application/pdf" onChange={uploadCertDoc} className="hidden" />
        </label>
        <div className="sm:col-span-3 flex justify-end">
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">Publish Certificate</button>
        </div>
      </form>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Certificate</th>
              <th className="px-4 py-3">Issuer & No.</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {certs.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium">{c.title}</td>
                <td className="px-4 py-3 text-[#777174]">{c.issuing_organization} · {c.certificate_number}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {c.is_published ? 'Published' : 'Hidden'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-3">
                  <a href={c.file_url} target="_blank" rel="noreferrer" className="text-[#6E202A] underline">View File</a>
                  <button
                    type="button"
                    onClick={() => apiFetch(`/api/admin/certifications/${c.id}`, { method: 'DELETE' }).then(() => load())}
                    className="text-rose-600"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {certs.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-[#777174]">No certificates uploaded yet. Public site honestly displays "Verified Documents Available Upon Request".</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
