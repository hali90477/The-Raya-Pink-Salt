import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  FileText,
  Monitor,
  Plus,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { DEFAULT_DESIGN_TOKENS } from '../../data/defaultSiteData';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import {
  deleteBlogPostFromFirestore,
  deleteCertificationFromFirestore,
  deleteMediaItemFromFirestore,
  deleteTestimonialFromFirestore,
  fetchDesignSettingsForAdmin,
  listAllBlogPostsForAdmin,
  listAllCategoriesForAdmin,
  listAllCertificationsForAdmin,
  listAllCmsPagesFromFirestore,
  listAllPageSectionsForAdmin,
  listAllTestimonialsForAdmin,
  listMediaItemsFromFirestore,
  saveBlogPostToFirestore,
  saveCertificationToFirestore,
  saveCmsPageToFirestore,
  saveDesignSettingsToFirestore,
  saveMediaItemToFirestore,
  savePageSectionToFirestore,
  saveTestimonialToFirestore,
  type CmsPageRecord,
  type MediaItemRecord,
} from '../../services/firestoreBackend';
import type { DesignTokens, PageSection, Testimonial } from '../../types/raya';

// =======================================
// 6 & 7. CONTENT MANAGER & PAGE BUILDER
// =======================================
export const AdminContentBuilderPanel: React.FC<{ mode: 'content' | 'builder' }> = ({ mode }) => {
  const { refreshBootstrap } = useSite();
  const { isRootAdmin } = useFirebase();
  const [sections, setSections] = useState<PageSection[]>([]);
  const [pages, setPages] = useState<CmsPageRecord[]>([]);
  const [selectedPage, setSelectedPage] = useState<(CmsPageRecord & { contentText: string }) | null>(null);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [newTestimonial, setNewTestimonial] = useState({
    customer_name: '',
    company_name: '',
    country: '',
    quote_text: '',
    rating: 5,
    is_sample: false,
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [secList, pageList, testList] = await Promise.all([
      listAllPageSectionsForAdmin(isRootAdmin),
      listAllCmsPagesFromFirestore(),
      listAllTestimonialsForAdmin(isRootAdmin),
    ]);
    setSections(secList);
    setPages(pageList);
    setTestimonials(testList);
    if (pageList[0] && !selectedPage) {
      setSelectedPage({
        ...pageList[0],
        contentText: JSON.stringify(pageList[0].content || {}, null, 2),
      });
    }
  }, [isRootAdmin, selectedPage]);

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
        id: Date.now(),
        section_key: `custom_banner_${Date.now().toString().slice(-4)}`,
        section_type: 'custom_banner',
        title: 'Custom B2B Export Announcement',
        subtitle: 'HIGHLIGHTED OFFER',
        content_json: JSON.stringify({
          description: 'Direct factory dispatch from Khewra Salt Range to international container ports.',
          ctaLabel: 'Request Quote',
          ctaUrl: '/quote',
        }),
        layout_variant: 'default',
        sort_order: prev.length + 1,
        is_enabled: 1,
      },
    ]);
  };

  const saveSections = async () => {
    setMsg(null);
    setErrMsg(null);
    try {
      for (let i = 0; i < sections.length; i += 1) {
        const s = sections[i];
        let parsedContent: Record<string, unknown> = {};
        try {
          parsedContent = JSON.parse(s.content_json || '{}') as Record<string, unknown>;
        } catch {
          parsedContent = {};
        }
        await savePageSectionToFirestore({
          sectionKey: s.section_key,
          pageSlug: 'home',
          sectionType: s.section_type,
          title: s.title,
          subtitle: s.subtitle,
          content: parsedContent,
          layoutVariant: s.layout_variant,
          sortOrder: i + 1,
          isEnabled: s.is_enabled === 1,
        });
      }
      setMsg('Homepage sections published permanently to Cloud Firestore.');
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save homepage sections.');
    }
  };

  const savePageContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage) return;
    setMsg(null);
    setErrMsg(null);
    try {
      const parsed = JSON.parse(selectedPage.contentText || '{}') as Record<string, unknown>;
      await saveCmsPageToFirestore({
        slug: selectedPage.slug,
        pageTitle: selectedPage.page_title,
        seoTitle: selectedPage.seo_title,
        seoDescription: selectedPage.seo_description,
        content: parsed,
      });
      setMsg(`Saved page "${selectedPage.page_title}" to Cloud Firestore.`);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Invalid JSON or unable to save CMS page.');
    }
  };

  const addTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    try {
      await saveTestimonialToFirestore({
        customerName: newTestimonial.customer_name,
        companyName: newTestimonial.company_name,
        country: newTestimonial.country,
        quoteText: newTestimonial.quote_text,
        rating: newTestimonial.rating,
        isSample: newTestimonial.is_sample,
      });
      setNewTestimonial({
        customer_name: '',
        company_name: '',
        country: '',
        quote_text: '',
        rating: 5,
        is_sample: false,
      });
      setMsg('Testimonial saved to Cloud Firestore.');
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to add testimonial.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
            {mode === 'builder' ? 'Homepage Section & Page Builder' : 'CMS Pages & Buyer Testimonials'}
          </h2>
          <p className="text-xs text-[#777174]">
            {mode === 'builder'
              ? 'Reorder sections, toggle visibility, edit headlines, and publish live to Cloud Firestore.'
              : 'Edit page SEO & body copy and verified client testimonials in Cloud Firestore.'}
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
              onClick={() => void saveSections()}
              className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
            >
              Publish Sections Live
            </button>
          </div>
        )}
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errMsg}
        </div>
      )}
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
                      checked={sec.is_enabled === 1}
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
              <h3 className="font-serif-display text-xl font-semibold">Static &amp; Legal Pages</h3>
              <select
                value={selectedPage?.slug || ''}
                onChange={(e) => {
                  const found = pages.find((p) => p.slug === e.target.value) || null;
                  setSelectedPage(
                    found
                      ? { ...found, contentText: JSON.stringify(found.content || {}, null, 2) }
                      : null
                  );
                }}
                className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] bg-white"
              >
                {pages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    /{p.slug} — {p.page_title}
                  </option>
                ))}
              </select>
            </div>
            {selectedPage && (
              <form onSubmit={savePageContent} className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">Page Title</label>
                  <input
                    value={selectedPage.page_title}
                    onChange={(e) => setSelectedPage({ ...selectedPage, page_title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Meta Title</label>
                  <input
                    value={selectedPage.seo_title}
                    onChange={(e) => setSelectedPage({ ...selectedPage, seo_title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Meta Description</label>
                  <textarea
                    rows={2}
                    value={selectedPage.seo_description}
                    onChange={(e) => setSelectedPage({ ...selectedPage, seo_description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Structured Content Map</label>
                  <textarea
                    rows={6}
                    value={selectedPage.contentText}
                    onChange={(e) => setSelectedPage({ ...selectedPage, contentText: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] font-mono text-[11px]"
                  />
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">
                  Update Page Content
                </button>
              </form>
            )}
          </div>

          {/* Testimonials */}
          <div className="lg:col-span-5 space-y-6">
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
                  <div key={t.slug || t.id} className="py-2 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {t.customer_name} {t.is_sample ? <span className="text-[10px] text-[#777174]">(Sample)</span> : null}
                      </div>
                      <p className="text-[#777174] line-clamp-2">{t.quote_text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteTestimonialFromFirestore(t.slug || t.customer_name.toLowerCase()).then(async () => {
                          await load();
                          await refreshBootstrap();
                        })
                      }
                      aria-label={`Delete testimonial by ${t.customer_name}`}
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
// 8. DESIGN CUSTOMIZER (DRAFT / PUBLISH)
// =======================================
export const AdminDesignCustomizerPanel: React.FC = () => {
  const { refreshBootstrap } = useSite();
  const [tokens, setTokens] = useState<DesignTokens>(DEFAULT_DESIGN_TOKENS);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetchDesignSettingsForAdmin();
    setTokens(res.draft || res.published);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveDesign = async (publish: boolean) => {
    setMsg(null);
    await saveDesignSettingsToFirestore(tokens, publish ? 'published' : 'draft');
    setMsg(publish ? 'Design theme published live to Cloud Firestore.' : 'Design draft saved to Cloud Firestore.');
    await load();
    if (publish) await refreshBootstrap();
  };

  const previewWidthClass =
    previewDevice === 'mobile' ? 'max-w-[360px]' : previewDevice === 'tablet' ? 'max-w-[720px]' : 'w-full';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Design Customizer</h2>
          <p className="text-xs text-[#777174]">Customize brand tokens, typography, spacing, and publish live to Cloud Firestore.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTokens(DEFAULT_DESIGN_TOKENS)}
            className="px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs"
          >
            Reset Palette
          </button>
          <button
            type="button"
            onClick={() => void saveDesign(false)}
            className="px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => void saveDesign(true)}
            className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
          >
            Publish Theme
          </button>
        </div>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4 text-xs">
          <h3 className="font-semibold uppercase text-[#6E202A]">Brand Palette &amp; Typography</h3>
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
        </div>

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
                <span className="inline-block px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: tokens.primaryColor, borderRadius: tokens.buttonRadius }}>
                  Explore Products
                </span>
                <span className="inline-block px-4 py-2 text-xs font-semibold border bg-white" style={{ borderColor: tokens.primaryColor, color: tokens.primaryColor, borderRadius: tokens.buttonRadius }}>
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
export const AdminBlogPanel: React.FC = () => {
  const { refreshBootstrap } = useSite();
  const { isRootAdmin } = useFirebase();
  const [posts, setPosts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [postList, catList] = await Promise.all([
      listAllBlogPostsForAdmin(isRootAdmin),
      listAllCategoriesForAdmin(isRootAdmin),
    ]);
    setPosts(postList);
    setCategories(catList);
  }, [isRootAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const cat = categories.find((c) => c.slug === editing.category_slug);
      await saveBlogPostToFirestore({
        slug: editing.slug,
        title: editing.title,
        excerpt: editing.excerpt,
        content: editing.content,
        featuredImage: editing.featured_image,
        authorName: editing.author_name || 'THE RAYA Export Desk',
        categorySlug: cat?.slug || editing.category_slug || 'export-logistics',
        categoryName: cat?.name || editing.category_name || 'Export & Logistics',
        status: editing.status || 'published',
        publishedAt: editing.published_at || new Date().toISOString().slice(0, 10),
      });
      setMsg(
        editing.isNew
          ? 'Article permanently created in Firebase Firestore.'
          : 'Article permanently updated in Firebase Firestore.'
      );
      setEditing(null);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save article.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Blog &amp; Export Resources</h2>
          <p className="text-xs text-[#777174]">Manage buyer guides, compliance insights, and scheduled articles on Firestore.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              isNew: true,
              title: '',
              slug: '',
              category_slug: categories[0]?.slug || 'export-logistics',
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

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          {errMsg}
        </div>
      )}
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
              <select value={editing.category_slug || ''} onChange={(e) => setEditing({ ...editing, category_slug: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                <option value="export-logistics">Export &amp; Logistics</option>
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
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#6E202A] text-white font-semibold disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Article'}
            </button>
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
              <tr key={p.slug}>
                <td className="px-4 py-3 font-medium">{p.title}</td>
                <td className="px-4 py-3 text-[#777174]">{p.category_name || '-'}</td>
                <td className="px-4 py-3">{p.status}</td>
                <td className="px-4 py-3 font-mono text-[#777174]">{p.published_at || '-'}</td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button type="button" onClick={() => setEditing({ ...p, isNew: false })} className="text-[#6E202A] hover:underline">Edit</button>
                  <button
                    type="button"
                    onClick={() =>
                      void deleteBlogPostFromFirestore(p.slug).then(async () => {
                        await load();
                        await refreshBootstrap();
                      })
                    }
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
export const AdminMediaPanel: React.FC = () => {
  const [files, setFiles] = useState<MediaItemRecord[]>([]);
  const [title, setTitle] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [folder, setFolder] = useState('general');
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const items = await listMediaItemsFromFirestore();
      setFiles(items);
    } catch {
      setFiles([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !fileUrl.trim()) return;
    setMsg(null);
    const saved = await saveMediaItemToFirestore({ title, fileUrl, folder, mimeType });
    setTitle('');
    setFileUrl('');
    setMsg(`Saved media item "${saved.title}" to Cloud Firestore.`);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Media Library</h2>
        <p className="text-xs text-[#777174]">Register and organize product photography, certificate PDFs, and asset URLs in Cloud Firestore.</p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <form onSubmit={handleSaveMedia} className="bg-white border border-[#EAD9D6] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <input required placeholder="Asset Title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input required placeholder="Image / PDF URL or /assets/..." value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <div className="flex gap-2">
          <select value={folder} onChange={(e) => setFolder(e.target.value)} className="flex-1 px-2.5 py-2 rounded-lg border border-[#EAD9D6] bg-white">
            <option value="general">general</option>
            <option value="products">products</option>
            <option value="certificates">certificates</option>
            <option value="blog">blog</option>
          </select>
          <select value={mimeType} onChange={(e) => setMimeType(e.target.value)} className="px-2.5 py-2 rounded-lg border border-[#EAD9D6] bg-white">
            <option value="image/jpeg">Image</option>
            <option value="application/pdf">PDF</option>
          </select>
        </div>
        <div className="sm:col-span-4 flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">
            Save Media Reference
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {files.map((f) => (
          <div key={f.id} className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col">
            <div className="h-36 bg-[#FAF2F1] flex items-center justify-center overflow-hidden">
              {String(f.mimeType).startsWith('image/') ? (
                <img src={f.fileUrl} alt={f.title} className="w-full h-full object-cover" />
              ) : (
                <FileText className="w-10 h-10 text-[#6E202A]" />
              )}
            </div>
            <div className="p-3 space-y-2 text-xs flex-1 flex flex-col justify-between">
              <div>
                <div className="font-medium truncate">{f.title}</div>
                <div className="text-[11px] text-[#777174]">{f.folder}</div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#EFE3E1]">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(f.fileUrl);
                    setMsg(`Copied ${f.fileUrl}`);
                  }}
                  className="inline-flex items-center gap-1 text-[#6E202A] hover:underline"
                >
                  <Copy className="w-3 h-3" /> Copy URL
                </button>
                <button
                  type="button"
                  onClick={() => void deleteMediaItemFromFirestore(f.slug).then(() => load())}
                  aria-label={`Delete ${f.title}`}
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
            No media items registered yet. Add an image or certificate PDF URL above.
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminCertificationsPanel: React.FC = () => {
  const { refreshBootstrap } = useSite();
  const { isRootAdmin } = useFirebase();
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
    const list = await listAllCertificationsForAdmin(isRootAdmin);
    setCerts(list);
  }, [isRootAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveCert = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCertificationToFirestore({
      title: form.title,
      issuingOrganization: form.issuing_organization,
      certificateNumber: form.certificate_number,
      issueDate: form.issue_date,
      expiryDate: form.expiry_date,
      fileUrl: form.file_url,
      docType: form.doc_type,
      isVerified: form.is_verified,
      isPublished: form.is_published,
    });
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
    setMsg('Verification certificate saved to Cloud Firestore.');
    await load();
    await refreshBootstrap();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Certifications &amp; Lab Reports</h2>
        <p className="text-xs text-[#777174]">Publish authentic ISO, HACCP, Halal, or batch COA links directly in Cloud Firestore.</p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <form onSubmit={saveCert} className="bg-white border border-[#EAD9D6] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input required placeholder="Certificate Title (e.g. ISO 22000:2018)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input placeholder="Issuing Organization" value={form.issuing_organization} onChange={(e) => setForm({ ...form, issuing_organization: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input placeholder="Certificate Number" value={form.certificate_number} onChange={(e) => setForm({ ...form, certificate_number: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input placeholder="Document URL (PDF or scanned image)" required value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <div className="sm:col-span-3 flex justify-end">
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">Publish Certificate</button>
        </div>
      </form>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Certificate</th>
              <th className="px-4 py-3">Issuer &amp; No.</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {certs.map((c) => (
              <tr key={c.slug || c.id}>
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
                    onClick={() =>
                      void deleteCertificationFromFirestore(c.slug || c.title.toLowerCase()).then(async () => {
                        await load();
                        await refreshBootstrap();
                      })
                    }
                    className="text-rose-600"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {certs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-[#777174]">
                  No certificates uploaded yet. Public site displays &ldquo;Verified Documents Available Upon Request&rdquo;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
