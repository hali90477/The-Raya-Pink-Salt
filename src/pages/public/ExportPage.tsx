import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, FileText, Plane, Ship } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { WorldMapReach } from '../../components/WorldMapReach';
import { SafeImage } from '../../components/SafeImage';

export const ExportPage: React.FC = () => {
  const { data } = useSite();
  const destinations = data?.destinations || [];
  const settings = data?.settings || {};

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">EXPORT LOGISTICS & TRADE</p>
            <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
              Global Export Capabilities From Pakistan
            </h1>
            <p className="text-base text-[#777174] leading-relaxed">
              From trial LCL pallets to recurring 20ft and 40ft container programs, THE RAYA manages export packing,
              customs documentation, and port dispatch from Karachi & Port Qasim.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/quote" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
                Start Export Inquiry <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/packaging" className="px-6 py-3 rounded-lg border border-[#EAD9D6] bg-white text-sm font-medium text-[#292426]">
                Packaging Options
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#EAD9D6] aspect-[16/10]">
            <SafeImage
              src="/src/assets/images/cargo_export_ship_1795883457344.jpg"
              alt="Ocean freight container ship"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">ACTIVE DESTINATIONS</p>
          <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">Interactive Trade Corridors</h2>
        </div>
        <WorldMapReach destinations={destinations} exportStat={settings.export_countries_stat || '40+'} />
      </section>

      <section className="bg-[#FAF2F1]/70 border-y border-[#EFE3E1] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-3">
            <Ship className="w-6 h-6 text-[#6E202A]" />
            <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">Sea Freight (FCL & LCL)</h3>
            <p className="text-sm text-[#777174]">
              20ft FCL carries 24–26 MT loose or 20–22 MT on ISPM-15 heat-treated pallets. FOB, CFR, and CIF terms
              available.
            </p>
          </div>
          <div className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-3">
            <Plane className="w-6 h-6 text-[#6E202A]" />
            <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">Air Cargo & Samples</h3>
            <p className="text-sm text-[#777174]">
              Commercial courier and air freight dispatches for pre-shipment evaluation samples and urgent retail stock.
            </p>
          </div>
          <div className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-3">
            <FileText className="w-6 h-6 text-[#6E202A]" />
            <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">Full Documentation</h3>
            <ul className="space-y-1.5 text-sm text-[#777174]">
              {['Commercial Invoice & Packing List', 'Bill of Lading / Air Waybill', 'Certificate of Origin (Chamber)', 'Batch Certificate of Analysis (COA)'].map((d) => (
                <li key={d} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#6E202A]" /> {d}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
