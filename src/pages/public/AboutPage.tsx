import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Globe, Mountain, ShieldCheck } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { fetchCmsPageFromFirestore } from '../../services/firestoreBackend';

export const AboutPage: React.FC = () => {
  const [cms, setCms] = useState<Record<string, any>>({});

  useEffect(() => {
    fetchCmsPageFromFirestore('about')
      .then((page) => {
        if (page) {
          setCms(page.content || {});
          if (page.seo_title) document.title = page.seo_title;
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
            {cms.heroSubtitle || 'ABOUT THE RAYA'}
          </p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            {cms.heroTitle || 'Pure Origins. Global Quality.'}
          </h1>
          <p className="text-base text-[#777174] max-w-2xl mx-auto leading-relaxed">
            {cms.intro ||
              'THE RAYA is a Pakistani international Himalayan Pink Salt export brand delivering consistent food-grade, wellness, and bulk mineral products worldwide.'}
          </p>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#EAD9D6] aspect-[16/10]">
            <SafeImage
              src="/src/assets/images/himalayan_salt_mine_1795883456622.jpg"
              alt="Khewra Salt Range Mine Pakistan"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">PAKISTAN ORIGIN & HERITAGE</p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
              From Khewra’s Ancient Salt Seams to Global Ports
            </h2>
            <p className="text-sm sm:text-base text-[#777174] leading-relaxed">
              {cms.story ||
                'Sourced directly from the historic Salt Range in Punjab, Pakistan, every crystal we export reflects 250 million years of natural geological preservation paired with modern food-grade sorting, washing, and export logistics.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-5 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6] space-y-2">
                <h3 className="font-serif-display text-xl font-semibold text-[#6E202A]">Our Mission</h3>
                <p className="text-xs text-[#777174] leading-relaxed">{cms.mission}</p>
              </div>
              <div className="p-5 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6] space-y-2">
                <h3 className="font-serif-display text-xl font-semibold text-[#6E202A]">Our Vision</h3>
                <p className="text-xs text-[#777174] leading-relaxed">{cms.vision}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#FAF2F1] border-y border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: <Mountain className="w-6 h-6 text-[#6E202A]" />, title: 'Direct Mine Sourcing', desc: 'Traceable raw rock blocks from licensed Pakistani salt seams.' },
            { icon: <ShieldCheck className="w-6 h-6 text-[#6E202A]" />, title: 'Hygienic Processing', desc: 'Stainless-steel milling, optical sorting, and magnetic separation.' },
            { icon: <Globe className="w-6 h-6 text-[#6E202A]" />, title: 'Global Port Coverage', desc: 'FOB Karachi/Port Qasim and CIF shipments to 40+ markets.' },
            { icon: <Award className="w-6 h-6 text-[#6E202A]" />, title: 'Export Documentation', desc: 'Batch COA, Certificate of Origin, Packing List & Customs support.' },
          ].map((c, i) => (
            <div key={i} className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-2">
              {c.icon}
              <h3 className="font-serif-display text-xl font-semibold text-[#292426]">{c.title}</h3>
              <p className="text-sm text-[#777174]">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="py-16 text-center max-w-2xl mx-auto px-4 space-y-5">
        <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
          Partner Directly With a Trusted Pakistani Exporter
        </h2>
        <p className="text-sm text-[#777174]">
          Request commercial samples, lab specifications, or a tailored container quotation from our export desk.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/quote" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
            Request a Quote <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/products" className="px-6 py-3 rounded-lg border border-[#EAD9D6] text-sm font-medium text-[#292426] hover:bg-[#FAF2F1]">
            Explore Products
          </Link>
        </div>
      </section>
    </div>
  );
};
