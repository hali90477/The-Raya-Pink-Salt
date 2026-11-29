import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { fetchWithRetry } from '../../utils/safeFetch';

interface DynamicCmsPageProps {
  slug: string;
  fallbackTitle: string;
}

export const DynamicCmsPage: React.FC<DynamicCmsPageProps> = ({ slug, fallbackTitle }) => {
  const [pageTitle, setPageTitle] = useState(fallbackTitle);
  const [content, setContent] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchWithRetry(`/api/public/pages/${encodeURIComponent(slug)}`, { signal: controller.signal });
        if (res.ok && !controller.signal.aborted) {
          const json = await res.json();
          setPageTitle(json.page?.page_title || fallbackTitle);
          if (json.page?.seo_title) document.title = json.page.seo_title;
          setContent(json.page?.content_json ? JSON.parse(json.page.content_json) : {});
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => {
      controller.abort();
    };
  }, [slug, fallbackTitle]);

  const faqs: { q: string; a: string }[] = Array.isArray(content.faqs) ? content.faqs : [];

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-2">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">THE RAYA INFORMATION</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">{pageTitle}</h1>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        {loading ? (
          <p className="text-sm text-[#777174]">Loading page content...</p>
        ) : (
          <>
            {content.body && (
              <div className="text-sm sm:text-base text-[#292426] leading-relaxed whitespace-pre-line">
                {content.body}
              </div>
            )}

            {faqs.length > 0 && (
              <div className="space-y-3">
                {faqs.map((item, idx) => (
                  <div key={idx} className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={openFaq === idx}
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-sm text-[#292426]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                    </button>
                    {openFaq === idx && (
                      <div className="px-5 pb-4 text-sm text-[#777174] leading-relaxed">{item.a}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-6 border-t border-[#EFE3E1] flex flex-wrap gap-3">
              <Link to="/quote" className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
                Request a Quote
              </Link>
              <Link to="/contact" className="px-5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm font-medium text-[#292426]">
                Contact Export Desk
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
