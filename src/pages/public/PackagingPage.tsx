import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Package } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { SafeImage } from '../../components/SafeImage';

export const PackagingPage: React.FC = () => {
  const { data } = useSite();
  const options = data?.packagingOptions || [];
  const [brandPreview, setBrandPreview] = useState('YOUR BRAND');
  const [formatPreview, setFormatPreview] = useState<'pouch' | 'grinder' | 'bulk'>('pouch');
  const [weightPreview, setWeightPreview] = useState('500g');

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">PACKAGING & OEM</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            Retail, Bulk & Private Label Solutions
          </h1>
          <p className="text-base text-[#777174] max-w-2xl mx-auto">
            Launch your own Himalayan Pink Salt brand or import moisture-protected 25 kg & 1,000 kg industrial sacks
            custom-packed at source in Pakistan.
          </p>
        </div>
      </section>

      {/* Interactive Private Label Packaging Previewer */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14">
        <div className="bg-[#FAF2F1]/70 border border-[#EAD9D6] rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">INTERACTIVE MOCKUP</p>
            <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">
              Preview Your Private-Label Format
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="pl-brand" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  Brand Name Preview
                </label>
                <input
                  id="pl-brand"
                  type="text"
                  maxLength={24}
                  value={brandPreview}
                  onChange={(e) => setBrandPreview(e.target.value || 'YOUR BRAND')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-sm"
                />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider mb-1.5">Packaging Format</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['pouch', 'Stand-Up Pouch'],
                    ['grinder', 'Glass Grinder'],
                    ['bulk', '25 kg Export Sack'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setFormatPreview(id as 'pouch' | 'grinder' | 'bulk');
                        setWeightPreview(id === 'bulk' ? '25 kg' : id === 'grinder' ? '200g' : '500g');
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-medium border ${
                        formatPreview === id
                          ? 'bg-[#6E202A] text-white border-[#6E202A]'
                          : 'bg-white text-[#292426] border-[#EAD9D6]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="pl-weight" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  Net Weight
                </label>
                <input
                  id="pl-weight"
                  type="text"
                  maxLength={14}
                  value={weightPreview}
                  onChange={(e) => setWeightPreview(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to={`/private-label?packaging=${encodeURIComponent(
                  formatPreview === 'bulk'
                    ? '25 kg Bulk Bag (Custom Branded)'
                    : formatPreview === 'grinder'
                    ? 'Salt Shaker Bottle / Grinder'
                    : 'Stand-up Zipper Pouch'
                )}&size=${encodeURIComponent(weightPreview)}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#6E202A] text-white text-sm font-medium hover:bg-[#581820]"
              >
                Submit Private Label Brief & Artwork <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={`/quote?product=${encodeURIComponent('Pink Salt Edible')}&grade=${encodeURIComponent(
                  `Private Label ${formatPreview} (${weightPreview})`
                )}`}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#EAD9D6] bg-white text-[#292426] text-sm font-medium hover:bg-[#FAF2F1]"
              >
                Quick B2B Quote
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="w-72 bg-white border-2 border-[#EAD9D6] rounded-2xl p-6 shadow-sm text-center space-y-4">
              <div className="text-[11px] uppercase tracking-[0.22em] text-[#BD7770] font-semibold">
                {formatPreview === 'bulk' ? 'INDUSTRIAL EXPORT SACK' : formatPreview === 'grinder' ? 'CERAMIC MILL JAR' : 'RESEALABLE POUCH'}
              </div>
              <div className="py-6 px-4 rounded-xl bg-gradient-to-b from-[#FAF2F1] to-[#F3DFDC] border border-[#EAD9D6] space-y-2">
                <div className="font-serif-display text-2xl font-bold text-[#6E202A] tracking-wide truncate">
                  {brandPreview}
                </div>
                <div className="text-xs uppercase tracking-widest text-[#292426]">Himalayan Pink Salt</div>
                <div className="w-10 h-0.5 bg-[#BD7770] mx-auto my-2" />
                <div className="text-[11px] text-[#777174]">100% Natural · Origin: Pakistan</div>
                <div className="pt-3 font-mono text-sm font-semibold text-[#6E202A] tabular-nums">
                  NET WT. {weightPreview}
                </div>
              </div>
              <div className="text-xs text-[#777174]">Includes custom nutrition panel, barcode & multi-language print.</div>
            </div>
          </div>
        </div>
      </section>

      {/* DB Packaging Options Grid */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {options.map((pk) => (
            <div key={pk.id} className="border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col sm:flex-row">
              <div className="sm:w-44 aspect-[4/3] sm:aspect-auto bg-[#FAF2F1] shrink-0">
                <SafeImage src={pk.image_url} alt={pk.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-6 space-y-2 flex-1">
                <div className="text-xs text-[#BD7770] font-medium">
                  {pk.category_type} {pk.moq && `· MOQ: ${pk.moq}`}
                </div>
                <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">{pk.name}</h3>
                <p className="text-sm text-[#777174] leading-relaxed">{pk.description}</p>
                <div className="pt-2 text-xs text-[#292426] space-y-1">
                  <div><strong>Sizes:</strong> {pk.sizes_available}</div>
                  <div><strong>Material:</strong> {pk.material}</div>
                  {pk.private_label_supported === 1 && (
                    <div className="inline-flex items-center gap-1 text-[#6E202A] font-medium pt-1">
                      <Check className="w-3.5 h-3.5" /> Private Label Artwork Supported
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        {options.length === 0 && (
          <div className="text-center py-12 text-[#777174]">
            <Package className="w-8 h-8 mx-auto mb-2 text-[#BD7770]" />
            Packaging specifications can be managed in Admin &gt; Export Management.
          </div>
        )}
      </section>
    </div>
  );
};
