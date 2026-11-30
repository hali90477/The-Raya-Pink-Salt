import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Gem, ArrowRight } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { fetchCmsPageFromFirestore } from '../../services/firestoreBackend';

export const WhyPinkSaltPage: React.FC = () => {
  const [cms, setCms] = useState<Record<string, any>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    fetchCmsPageFromFirestore('why-pink-salt')
      .then((page) => {
        if (page) {
          setCms(page.content || {});
          if (page.seo_title) document.title = page.seo_title;
        }
      })
      .catch(() => {});
  }, []);

  const faqs: { q: string; a: string }[] = Array.isArray(cms.faqs) ? cms.faqs : [];

  const mineralProfile = [
    { element: 'Sodium Chloride (NaCl)', range: '97.2% – 98.6%', role: 'Primary natural mineral crystal lattice' },
    { element: 'Potassium (K)', range: '~3.5 g/kg', role: 'Naturally occurring electrolyte mineral' },
    { element: 'Calcium (Ca)', range: '~1.6 g/kg', role: 'Trace earth mineral present in Khewra halite' },
    { element: 'Magnesium (Mg)', range: '~1.06 g/kg', role: 'Naturally occurring mineral trace component' },
    { element: 'Iron (Fe)', range: '~38.9 mg/kg', role: 'Responsible for signature rose-pink crystal coloration' },
    { element: 'Moisture Content', range: '< 0.25%', role: 'Controlled drying for stable bulk shelf life' },
  ];

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">GEOLOGY & MINERAL PROFILE</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            {cms.heroTitle || 'Why Authentic Pakistani Himalayan Pink Salt'}
          </h1>
          <p className="text-base text-[#777174] max-w-2xl mx-auto leading-relaxed">
            {cms.intro ||
              'Formed over 250 million years ago beneath the Himalayan foothills in Pakistan, unrefined pink halite retains naturally occurring trace minerals without synthetic bleaching.'}
          </p>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">Laboratory Mineral Composition</h2>
          <p className="text-sm text-[#777174] leading-relaxed">
            Below are representative laboratory ranges for Khewra food-grade pink salt. Exact batch values are
            verified per shipment via Certificate of Analysis (COA).
          </p>
          <div className="border border-[#EAD9D6] rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF2F1] text-left text-xs uppercase tracking-wider text-[#6E202A]">
                <tr>
                  <th className="px-4 py-3">Component</th>
                  <th className="px-4 py-3">Typical Range</th>
                  <th className="px-4 py-3">Characteristic</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE3E1]">
                {mineralProfile.map((m, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3 font-medium text-[#292426]">{m.element}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#6E202A] tabular-nums">{m.range}</td>
                    <td className="px-4 py-3 text-xs text-[#777174]">{m.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-xl overflow-hidden border border-[#EAD9D6] aspect-[4/3]">
            <SafeImage
              src="/src/assets/images/salt_fine_granules_1795883456404.jpg"
              alt="Fine and granular Himalayan Pink Salt"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-[#6E202A] font-semibold text-sm">
              <Gem className="w-4 h-4" /> Commercial Applications
            </div>
            <p className="text-sm text-[#777174]">
              Widely specified across gourmet food manufacturing, retail grinders, culinary searing slabs, spa
              halotherapy rooms, bath salts, and agricultural mineral nutrition.
            </p>
          </div>
        </div>
      </section>

      {faqs.length > 0 && (
        <section className="bg-[#FAF2F1]/60 border-t border-[#EFE3E1] py-14">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
            <h2 className="font-serif-display text-3xl font-semibold text-[#292426] text-center">
              Frequently Asked Questions
            </h2>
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
                  {openFaq === idx && <div className="px-5 pb-4 text-sm text-[#777174] leading-relaxed">{item.a}</div>}
                </div>
              ))}
            </div>
            <div className="text-center pt-4">
              <Link to="/quote" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
                Request Batch Lab Analysis & Quote <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
