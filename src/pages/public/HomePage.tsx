import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  FileCheck2,
  FlaskConical,
  Gem,
  Globe,
  Leaf,
  Mountain,
  Package,
  Quote as QuoteIcon,
  Search,
  ShieldCheck,
  Ship,
  Sparkles,
  Star,
  Sun,
  Tag,
  Truck,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { SafeImage } from '../../components/SafeImage';
import { WorldMapReach } from '../../components/WorldMapReach';
import { LoadingScreen } from '../../components/LoadingScreen';
import type { PageSection } from '../../types/raya';

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const HIGHLIGHT_ICONS: Record<string, React.ReactNode> = {
  leaf: <Leaf className="w-5 h-5 text-[#BD7770]" strokeWidth={1.5} />,
  gem: <Gem className="w-5 h-5 text-[#BD7770]" strokeWidth={1.5} />,
  flask: <FlaskConical className="w-5 h-5 text-[#BD7770]" strokeWidth={1.5} />,
  shield: <ShieldCheck className="w-5 h-5 text-[#BD7770]" strokeWidth={1.5} />,
  package: <Package className="w-5 h-5 text-[#BD7770]" strokeWidth={1.5} />,
  tag: <Tag className="w-5 h-5 text-[#BD7770]" strokeWidth={1.5} />,
};

const PROCESS_ICONS: Record<string, React.ReactNode> = {
  mountain: <Mountain className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
  truck: <Truck className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
  droplets: <Droplets className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
  sun: <Sun className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
  search: <Search className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
  box: <Package className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
  ship: <Ship className="w-5 h-5 text-[#6E202A]" strokeWidth={1.5} />,
};

export const HomePage: React.FC = () => {
  const { data, loading, t } = useSite();
  const [testimonialIdx, setTestimonialIdx] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<{ ok?: boolean; message?: string } | null>(null);
  const [submittingNews, setSubmittingNews] = useState(false);

  if (loading && !data) {
    return <LoadingScreen label="Loading THE RAYA export catalog..." fullScreen />;
  }

  const sections = (data?.homeSections || []).filter((s) => s.is_enabled === 1);
  const settings = data?.settings || {};
  const products = data?.products || [];
  const certifications = data?.certifications || [];
  const testimonials = data?.testimonials || [];
  const destinations = data?.destinations || [];
  const blogPosts = data?.blogPosts || [];
  const partners = parseJsonSafe<{ name: string; url?: string }[]>(settings.trusted_partners_json || '[]', []);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingNews(true);
    setNewsletterStatus(null);
    try {
      const res = await fetch('/api/public/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail, sourcePage: '/' }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNewsletterStatus({ ok: false, message: json.error || 'Subscription failed.' });
      } else {
        setNewsletterStatus({ ok: true, message: json.message || 'Subscribed successfully.' });
        setNewsletterEmail('');
      }
    } catch {
      setNewsletterStatus({ ok: false, message: 'Network error. Please try again.' });
    } finally {
      setSubmittingNews(false);
    }
  };

  const renderSection = (section: PageSection) => {
    const content = parseJsonSafe<Record<string, any>>(section.content_json, {});

    switch (section.section_type) {
      case 'hero': {
        const highlights = Array.isArray(content.highlights) ? content.highlights : [];
        return (
          <section key={section.id} className="relative overflow-hidden bg-[#FAF2F1]">
            {/* Background Image with Smokey Fade Edges */}
            <div className="absolute inset-0 z-0 select-none pointer-events-none">
              <SafeImage
                src={content.image}
                alt="Himalayan pink salt crystals and mountains background"
                className="w-full h-full object-cover object-center opacity-85"
              />
              {/* Smokey fade / radial gradient overlay to seamlessly mix left text and right background */}
              <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent sm:via-white/70" />
            </div>

            <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-14 lg:py-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                {/* Left Column */}
                <div className="lg:col-span-6 space-y-6">
                  <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                    {content.kicker || '100% NATURAL | PREMIUM QUALITY'}
                  </p>
                  <div className="space-y-1">
                    <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] font-semibold text-[#292426]">
                      {section.title || 'Pakistan Pink Salt'}
                    </h1>
                    <p className="font-serif-display text-3xl sm:text-4xl lg:text-[2.8rem] leading-[1.12] font-semibold text-[#D98594]">
                      {section.subtitle || 'Pure. Natural. Powerful.'}
                    </p>
                  </div>
                  <p className="text-base text-[#777174] max-w-lg leading-relaxed">
                    {content.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <Link
                      to={content.primaryCtaUrl || '/products'}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-[var(--raya-radius)] bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-medium transition-colors whitespace-nowrap shadow-sm"
                    >
                      {content.primaryCtaLabel || t('exploreProducts')}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to={content.secondaryCtaUrl || '/quote'}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-[var(--raya-radius)] bg-white/90 backdrop-blur-xs border border-[#BD7770] text-[#6E202A] hover:bg-[#FAF2F1] text-sm font-medium transition-colors whitespace-nowrap shadow-xs"
                    >
                      {content.secondaryCtaLabel || t('getQuote')}
                    </Link>
                  </div>

                  {/* Supporting Trust Highlights with Pakistan Flag icon for Proudly From Pakistan */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#EAD9D6]/80">
                    {highlights.map((h: { title: string; subtitle: string }, idx: number) => (
                      <div key={idx} className="flex items-start gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-white border border-[#EAD9D6] flex items-center justify-center shrink-0 text-[#6E202A] overflow-hidden shadow-xs">
                          {idx === 0 ? (
                            <span className="text-sm select-none" role="img" aria-label="Pakistan Flag">🇵🇰</span>
                          ) : idx === 1 ? (
                            <Globe className="w-4 h-4" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                        </span>
                        <div>
                          <div className="text-xs font-semibold text-[#292426]">{h.title}</div>
                          <div className="text-[11px] text-[#777174]">{h.subtitle}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Column: Seamless background blend */}
                <div className="lg:col-span-6 hidden lg:block" />
              </div>
            </div>
          </section>
        );
      }

      case 'feature_strip': {
        const items = Array.isArray(content.items) ? content.items : [];
        return (
          <section key={section.id} className="bg-white border-y border-[#EFE3E1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
                {items.map((item: { title: string; subtitle: string; icon: string }, idx: number) => (
                  <div key={idx} className="flex flex-col items-center text-center space-y-2">
                    <div className="w-11 h-11 rounded-full bg-[#FAF2F1] border border-[#EAD9D6] flex items-center justify-center">
                      {HIGHLIGHT_ICONS[item.icon] || <Sparkles className="w-5 h-5 text-[#BD7770]" />}
                    </div>
                    <div className="text-sm font-semibold text-[#292426]">{item.title}</div>
                    <div className="text-xs text-[#777174]">{item.subtitle}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'products': {
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-white">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="text-center max-w-xl mx-auto mb-12 space-y-2">
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                  {section.subtitle || 'OUR PRODUCTS'}
                </p>
                <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
                  {section.title || 'Premium Pink Salt Range'}
                </h2>
                <div className="w-16 h-0.5 bg-[#D98594] mx-auto mt-3" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-5">
                {products.slice(0, 6).map((p) => {
                  const grades = parseJsonSafe<string[]>(p.grades_json, []);
                  return (
                    <article
                      key={p.id}
                      className="group bg-white border border-[#EFE3E1] rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                    >
                      <div className="aspect-[4/3] bg-[#FAF2F1] overflow-hidden">
                        <SafeImage
                          src={p.primary_image}
                          alt={p.name}
                          className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1.5">
                          <h3 className="font-semibold text-sm text-[#292426] leading-snug">{p.name}</h3>
                          <p className="text-xs text-[#777174] line-clamp-2 leading-relaxed">{p.short_description}</p>
                          {grades[0] && (
                            <p className="text-[11px] text-[#BD7770] font-medium truncate">{grades[0]}</p>
                          )}
                        </div>
                        <Link
                          to={`/products/${p.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E202A] hover:underline pt-1"
                        >
                          {t('viewDetails')}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="text-center mt-10">
                <Link
                  to={content.ctaUrl || '/products'}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[var(--raya-radius)] border border-[#D98594] text-[#6E202A] hover:bg-[#FAF2F1] text-sm font-medium transition-colors"
                >
                  {content.ctaLabel || t('viewAllProducts')}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </section>
        );
      }

      case 'export_solutions': {
        const bullets = Array.isArray(content.bullets) ? content.bullets : [];
        return (
          <section key={section.id} className="relative py-[var(--raya-section-py)] bg-[#FAF2F1] overflow-hidden border-y border-[#EFE3E1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left Content */}
                <div className="lg:col-span-5 space-y-5">
                  <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                    {section.subtitle || 'EXPORT SOLUTIONS'}
                  </p>
                  <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426] leading-tight">
                    Delivering Quality to {settings.export_countries_stat || '40+'} Countries Worldwide
                  </h2>
                  <p className="text-sm text-[#777174] leading-relaxed">{content.description}</p>
                  <ul className="space-y-2.5">
                    {bullets.map((b: string, i: number) => (
                      <li key={i} className="flex items-center gap-2.5 text-sm text-[#292426]">
                        <span className="w-5 h-5 rounded-full bg-white border border-[#EAD9D6] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 text-[#6E202A]" />
                        </span>
                        {b}
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2">
                    <Link
                      to={content.ctaUrl || '/export'}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[var(--raya-radius)] bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-medium transition-colors"
                    >
                      {content.ctaLabel || t('exportInfo')}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                {/* Center Visual */}
                <div className="lg:col-span-4">
                  <div className="rounded-xl overflow-hidden border border-[#EAD9D6] aspect-[4/3] shadow-sm">
                    <SafeImage
                      src={content.image}
                      alt="International container cargo ship delivering THE RAYA Himalayan Pink Salt"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Right Certifications Panel (Strictly Real Uploaded Certificates Only) */}
                <div className="lg:col-span-3 bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-4 shadow-xs">
                  <h3 className="font-serif-display text-xl font-semibold text-[#292426] text-center">
                    Our Certifications
                  </h3>
                  {certifications.length > 0 ? (
                    <div className="space-y-3">
                      {certifications.slice(0, 3).map((cert) => (
                        <a
                          key={cert.id}
                          href={cert.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-3 p-2.5 rounded-lg border border-[#EFE3E1] hover:border-[#BD7770] transition-colors"
                        >
                          <FileCheck2 className="w-5 h-5 text-[#6E202A] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#292426] truncate">{cert.title}</div>
                            <div className="text-[11px] text-[#777174] truncate">{cert.issuing_organization}</div>
                          </div>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-[#FAF2F1] rounded-lg p-4 text-center space-y-2">
                      <ShieldCheck className="w-7 h-7 text-[#BD7770] mx-auto" strokeWidth={1.5} />
                      <p className="text-xs text-[#292426] font-medium">Verified Export Documentation</p>
                      <p className="text-[11px] text-[#777174] leading-relaxed">
                        Batch COAs and compliance certificates are uploaded by THE RAYA Compliance Desk and shared per shipment.
                      </p>
                    </div>
                  )}
                  <Link
                    to="/quality"
                    className="block w-full text-center py-2 px-3 rounded-lg border border-[#EAD9D6] text-xs font-medium text-[#6E202A] hover:bg-[#FAF2F1]"
                  >
                    View Quality & Compliance
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'minerals': {
        const minerals = Array.isArray(content.minerals) ? content.minerals : [];
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-white">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-4 space-y-3">
                  <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                    {section.subtitle || 'WHY PINK SALT?'}
                  </p>
                  <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">
                    {section.title}
                  </h2>
                  <p className="text-sm text-[#777174] leading-relaxed">{content.description}</p>
                </div>
                <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-5 gap-4">
                  {minerals.map((m: { name: string; value: string; note: string }, idx: number) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#FAF2F1]/60 border border-[#EFE3E1] text-center space-y-1.5"
                    >
                      <div className="w-9 h-9 rounded-full bg-white border border-[#EAD9D6] flex items-center justify-center mx-auto text-[#BD7770]">
                        <Gem className="w-4 h-4" />
                      </div>
                      <div className="text-sm font-semibold text-[#292426]">{m.name}</div>
                      <div className="text-xs font-mono text-[#6E202A] tabular-nums">{m.value}</div>
                      <div className="text-[11px] text-[#777174]">{m.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'timeline': {
        const steps = Array.isArray(content.steps) ? content.steps : [];
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-[#FAF2F1]/60 border-y border-[#EFE3E1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="text-center mb-12 space-y-2">
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                  {section.subtitle || 'OUR PROCESS'}
                </p>
                <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
                  {section.title || 'From Mine to Your Table'}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 relative">
                {steps.map((st: { step: string; title: string; icon: string }, idx: number) => (
                  <div key={idx} className="flex flex-col items-center text-center space-y-3 relative">
                    <div className="w-13 h-13 rounded-full bg-white border border-[#D98594] flex items-center justify-center shadow-xs z-10">
                      {PROCESS_ICONS[st.icon] || <Mountain className="w-5 h-5 text-[#6E202A]" />}
                    </div>
                    <div className="text-[11px] font-mono text-[#BD7770] tabular-nums">{st.step}</div>
                    <div className="text-xs font-medium text-[#292426] leading-snug">{st.title}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'split_story': {
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-white">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#EAD9D6] aspect-[16/10]">
                  <SafeImage
                    src={content.image}
                    alt="Inside Khewra Himalayan Rock Salt Mine in Pakistan"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="lg:col-span-6 space-y-5">
                  <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                    {section.subtitle || 'ABOUT THE RAYA'}
                  </p>
                  <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
                    {section.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#777174] leading-relaxed">{content.description}</p>
                  <Link
                    to={content.ctaUrl || '/about'}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[var(--raya-radius)] bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-medium transition-colors"
                  >
                    {content.ctaLabel || t('learnMore')}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'feature_grid': {
        const items = Array.isArray(content.items) ? content.items : [];
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-[#FAF2F1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="text-center max-w-xl mx-auto mb-12 space-y-2">
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                  {section.subtitle || 'OUR COMMITMENT'}
                </p>
                <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
                  {section.title}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {items.map((item: { title: string; description: string }, idx: number) => (
                  <div key={idx} className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-2">
                    <span className="text-xs font-mono text-[#BD7770] tabular-nums">0{idx + 1}</span>
                    <h3 className="font-serif-display text-xl font-semibold text-[#292426]">{item.title}</h3>
                    <p className="text-sm text-[#777174] leading-relaxed">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'testimonials': {
        const activeTestimonial = testimonials[testimonialIdx] || testimonials[0];
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-white">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Slider Card */}
                <div className="lg:col-span-6 bg-[#FAF2F1]/70 border border-[#EAD9D6] rounded-xl p-7 relative">
                  <QuoteIcon className="w-8 h-8 text-[#D98594] mb-4" />
                  {activeTestimonial ? (
                    <div className="space-y-4">
                      <p className="text-sm sm:text-base text-[#292426] leading-relaxed italic">
                        "{activeTestimonial.quote_text}"
                      </p>
                      <div className="flex items-center gap-1 text-[#D98594]">
                        {Array.from({ length: activeTestimonial.rating || 5 }).map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-current" />
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#EAD9D6]">
                        <div>
                          <div className="text-sm font-semibold text-[#292426]">{activeTestimonial.customer_name}</div>
                          <div className="text-xs text-[#777174]">
                            {activeTestimonial.company_name} · {activeTestimonial.country}
                          </div>
                        </div>
                        {testimonials.length > 1 && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label="Previous testimonial"
                              onClick={() =>
                                setTestimonialIdx((prev) => (prev - 1 + testimonials.length) % testimonials.length)
                              }
                              className="w-9 h-9 rounded-full bg-white border border-[#EAD9D6] flex items-center justify-center hover:bg-[#FAF2F1]"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Next testimonial"
                              onClick={() => setTestimonialIdx((prev) => (prev + 1) % testimonials.length)}
                              className="w-9 h-9 rounded-full bg-white border border-[#EAD9D6] flex items-center justify-center hover:bg-[#FAF2F1]"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-[#777174]">Verified buyer references can be published from Admin.</p>
                  )}
                </div>

                {/* Stats Summary */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="text-center lg:text-left space-y-2">
                    <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                      TRUSTED BY BUYERS GLOBALLY
                    </p>
                    <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">
                      Reliable Supply Across Continents
                    </h2>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="p-5 rounded-xl bg-[#FAF2F1]/50 border border-[#EFE3E1] text-center">
                      <Globe className="w-5 h-5 text-[#BD7770] mx-auto mb-2" />
                      <div className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums">
                        {settings.export_countries_stat || '40+'}
                      </div>
                      <div className="text-xs text-[#777174] mt-1">Countries Worldwide</div>
                    </div>
                    <div className="p-5 rounded-xl bg-[#FAF2F1]/50 border border-[#EFE3E1] text-center">
                      <ShieldCheck className="w-5 h-5 text-[#BD7770] mx-auto mb-2" />
                      <div className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums">
                        {settings.satisfaction_stat || '100%'}
                      </div>
                      <div className="text-xs text-[#777174] mt-1">Batch Traceability</div>
                    </div>
                    <div className="p-5 rounded-xl bg-[#FAF2F1]/50 border border-[#EFE3E1] text-center">
                      <Award className="w-5 h-5 text-[#BD7770] mx-auto mb-2" />
                      <div className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums">
                        {settings.experience_stat || '10+'}
                      </div>
                      <div className="text-xs text-[#777174] mt-1">Years Export Experience</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'global_reach': {
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-[#FAF2F1]/40 border-t border-[#EFE3E1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                  {section.subtitle || 'WORLDWIDE LOGISTICS'}
                </p>
                <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
                  {section.title || 'Global Export Footprint'}
                </h2>
                <p className="text-sm text-[#777174]">{content.description}</p>
              </div>
              <WorldMapReach destinations={destinations} exportStat={settings.export_countries_stat || '40+'} />
            </div>
          </section>
        );
      }

      case 'blog_preview': {
        return (
          <section key={section.id} className="py-[var(--raya-section-py)] bg-white">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                    {section.subtitle || 'FROM OUR BLOG'}
                  </p>
                  <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426] mt-1">
                    {section.title || 'Latest Insights & Updates'}
                  </h2>
                </div>
                <Link
                  to={content.ctaUrl || '/resources'}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6E202A] hover:underline whitespace-nowrap"
                >
                  {content.ctaLabel || t('viewAllArticles')}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {blogPosts.slice(0, 3).map((post) => (
                  <article
                    key={post.id}
                    className="bg-[#FAF2F1]/50 border border-[#EFE3E1] rounded-xl overflow-hidden flex flex-col hover:shadow-sm transition-shadow"
                  >
                    <div className="aspect-[16/10] bg-[#FAF2F1] overflow-hidden">
                      <SafeImage src={post.featured_image} alt={post.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs text-[#777174]">
                          <span>{post.category_name || 'Trade Insights'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{post.published_at}</span>
                        </div>
                        <h3 className="font-serif-display text-xl font-semibold text-[#292426] leading-snug">
                          {post.title}
                        </h3>
                        <p className="text-xs text-[#777174] line-clamp-2 leading-relaxed">{post.excerpt}</p>
                      </div>
                      <Link
                        to={`/resources/${post.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E202A] hover:underline pt-1"
                      >
                        {t('readMore')}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'newsletter': {
        return (
          <section key={section.id} className="relative py-14 bg-[#6E202A] text-white overflow-hidden">
            <div className="absolute inset-0 opacity-20">
              <SafeImage src={content.image} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-6 space-y-2">
                  <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold">
                    {section.title || "Let's Build a Healthy Business Together"}
                  </h2>
                  <p className="text-sm text-white/85">{section.subtitle}</p>
                </div>
                <div className="lg:col-span-6">
                  <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3">
                    <label htmlFor="home-newsletter-email" className="sr-only">
                      Business Email Address
                    </label>
                    <input
                      id="home-newsletter-email"
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="Enter your business email address"
                      className="flex-1 px-4 py-3 rounded-lg bg-white text-[#292426] placeholder-[#777174] text-sm focus:outline-none focus:ring-2 focus:ring-[#D98594]"
                    />
                    <button
                      type="submit"
                      disabled={submittingNews}
                      className="px-6 py-3 rounded-lg bg-[#292426] hover:bg-black text-white text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      {submittingNews ? 'Subscribing...' : content.buttonLabel || t('subscribe')}
                    </button>
                  </form>
                  {newsletterStatus && (
                    <p
                      role="status"
                      className={`mt-2 text-xs ${newsletterStatus.ok ? 'text-emerald-200' : 'text-rose-200'}`}
                    >
                      {newsletterStatus.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'partners': {
        return (
          <section key={section.id} className="py-10 bg-white border-b border-[#EFE3E1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-5">
              <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
                {section.subtitle || 'TRUSTED PARTNERS'}
              </p>
              {partners.length > 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12">
                  {partners.map((pt, idx) => (
                    <span key={idx} className="text-sm font-semibold tracking-wider text-[#777174] uppercase">
                      {pt.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#777174]">
                  Serving international importers, food processors, specialty grocers, and private-label distributors worldwide.
                </p>
              )}
            </div>
          </section>
        );
      }

      default: {
        // Custom Page Builder sections added from Admin
        return (
          <section key={section.id} className="py-12 bg-white border-b border-[#EFE3E1]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
              {section.subtitle && (
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">{section.subtitle}</p>
              )}
              <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">{section.title}</h2>
              {content.description && (
                <p className="text-sm text-[#777174] max-w-2xl mx-auto leading-relaxed">{content.description}</p>
              )}
            </div>
          </section>
        );
      }
    }
  };

  return <>{sections.map((section) => renderSection(section))}</>;
};
