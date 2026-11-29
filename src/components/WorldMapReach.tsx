import React, { useState } from 'react';
import { Globe2, Ship, Clock, Package, CheckCircle2 } from 'lucide-react';
import type { ExportDestination } from '../types/raya';

interface WorldMapReachProps {
  destinations?: ExportDestination[];
  exportStat?: string;
}

interface DestinationCoord {
  x: number;
  y: number;
  code: string;
  name: string;
  pathD: string;
}

const DESTINATION_MAP: Record<string, DestinationCoord> = {
  AE: {
    x: 918,
    y: 344,
    code: 'AE',
    name: 'United Arab Emirates',
    pathD: 'M 1010 324 Q 964 312 918 344',
  },
  US: {
    x: 304,
    y: 266,
    code: 'US',
    name: 'United States',
    pathD: 'M 1010 324 Q 657 155 304 266',
  },
  GB: {
    x: 736,
    y: 192,
    code: 'GB',
    name: 'United Kingdom',
    pathD: 'M 1010 324 Q 873 138 736 192',
  },
  DE: {
    x: 766,
    y: 199,
    code: 'DE',
    name: 'Germany',
    pathD: 'M 1010 324 Q 888 158 766 199',
  },
  SA: {
    x: 873,
    y: 357,
    code: 'SA',
    name: 'Saudi Arabia',
    pathD: 'M 1010 324 Q 941 308 873 357',
  },
  JP: {
    x: 1248,
    y: 281,
    code: 'JP',
    name: 'Japan',
    pathD: 'M 1010 324 Q 1129 250 1248 281',
  },
  AU: {
    x: 1272,
    y: 590,
    code: 'AU',
    name: 'Australia',
    pathD: 'M 1010 324 C 1070 330 1150 370 1272 590',
  },
  CA: {
    x: 309,
    y: 192,
    code: 'CA',
    name: 'Canada',
    pathD: 'M 1010 324 Q 660 102 309 192',
  },
};

const DEFAULT_DESTINATIONS: ExportDestination[] = [
  {
    id: 1,
    country_name: 'United Arab Emirates',
    country_code: 'AE',
    region: 'Middle East',
    shipping_methods: 'Sea Freight (Jebel Ali), Air Freight',
    transit_time_days: '7–12 Days',
    min_order_volume: '1 x 20ft FCL / LCL',
    notes: 'GCC halal & municipality documentation supported.',
    map_x: 63,
    map_y: 46,
    is_active: 1,
  },
  {
    id: 2,
    country_name: 'United States',
    country_code: 'US',
    region: 'North America',
    shipping_methods: 'Sea Freight (FCL/LCL), Air Express',
    transit_time_days: '26–35 Days',
    min_order_volume: '1 x 20ft FCL (24 MT)',
    notes: 'FDA prior notice & US customs documentation ready.',
    map_x: 22,
    map_y: 38,
    is_active: 1,
  },
  {
    id: 3,
    country_name: 'United Kingdom',
    country_code: 'GB',
    region: 'Europe',
    shipping_methods: 'Sea Freight (Felixstowe/Southampton)',
    transit_time_days: '22–28 Days',
    min_order_volume: '1 x 20ft FCL / LCL',
    notes: 'UK port health & food-grade lab certificates.',
    map_x: 47,
    map_y: 28,
    is_active: 1,
  },
  {
    id: 4,
    country_name: 'Germany',
    country_code: 'DE',
    region: 'Europe',
    shipping_methods: 'Sea Freight (Hamburg/Bremerhaven)',
    transit_time_days: '21–27 Days',
    min_order_volume: '1 x 20ft FCL',
    notes: 'EU food safety & heavy-metal batch test sheets.',
    map_x: 51,
    map_y: 29,
    is_active: 1,
  },
  {
    id: 5,
    country_name: 'Saudi Arabia',
    country_code: 'SA',
    region: 'Middle East',
    shipping_methods: 'Sea Freight (Jeddah/Dammam)',
    transit_time_days: '9–14 Days',
    min_order_volume: '1 x 20ft FCL',
    notes: 'SFDA & SABER compliant packing lists.',
    map_x: 59,
    map_y: 47,
    is_active: 1,
  },
  {
    id: 6,
    country_name: 'Japan',
    country_code: 'JP',
    region: 'Asia Pacific',
    shipping_methods: 'Sea Freight (Tokyo/Osaka), Air',
    transit_time_days: '18–24 Days',
    min_order_volume: '10 MT LCL / FCL',
    notes: 'Optical color-sorted low-insoluble edible grades.',
    map_x: 84,
    map_y: 39,
    is_active: 1,
  },
  {
    id: 7,
    country_name: 'Australia',
    country_code: 'AU',
    region: 'Oceania',
    shipping_methods: 'Sea Freight (Sydney/Melbourne)',
    transit_time_days: '20–26 Days',
    min_order_volume: '1 x 20ft FCL',
    notes: 'Biosecurity & fumigation certificates included.',
    map_x: 84,
    map_y: 74,
    is_active: 1,
  },
  {
    id: 8,
    country_name: 'Canada',
    country_code: 'CA',
    region: 'North America',
    shipping_methods: 'Sea Freight (Vancouver/Montreal)',
    transit_time_days: '28–36 Days',
    min_order_volume: '1 x 20ft FCL',
    notes: 'CFIA-ready bilingual labeling for private label.',
    map_x: 21,
    map_y: 27,
    is_active: 1,
  },
];

export const WorldMapReach: React.FC<WorldMapReachProps> = ({
  destinations = [],
  exportStat = '40+',
}) => {
  const activeList = destinations && destinations.length > 0 ? destinations : DEFAULT_DESTINATIONS;
  const [selectedCode, setSelectedCode] = useState<string>(activeList[0]?.country_code || 'AE');

  const selected =
    activeList.find((d) => (d.country_code || '').toUpperCase() === selectedCode.toUpperCase()) ||
    activeList[0] ||
    DEFAULT_DESTINATIONS[0];

  const activeCoord = DESTINATION_MAP[selectedCode.toUpperCase()] || DESTINATION_MAP.AE;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Interactive Map Card */}
      <div className="lg:col-span-8 bg-[#FAF2F1] border border-[#EAD9D6] rounded-2xl p-4 sm:p-6 shadow-sm overflow-hidden flex flex-col justify-between">
        {/* Map Viewport Area */}
        <div className="relative aspect-[1536/700] w-full rounded-xl overflow-hidden select-none bg-[#FAF2F1]">
          {/* Base map illustration provided by user */}
          <img
            src="/assets/aistudio/file_00000000319c8211bf56f0a05d8ae57d_6c8a6e66.png"
            alt="THE RAYA Global Export Footprint and Shipping Corridors from Pakistan"
            className="absolute top-0 left-0 w-full h-[146.3%] object-cover object-top pointer-events-none select-none"
          />

          {/* Interactive SVG Animation and Hit Layer */}
          <svg
            viewBox="0 0 1536 700"
            className="absolute inset-0 w-full h-full pointer-events-auto"
            aria-label="Interactive shipping corridor map"
          >
            <defs>
              {/* Radial gradient for pulse halo */}
              <radialGradient id="pulse-gradient" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#6E202A" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#6E202A" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Continuous Pulse Waves at Pakistan Origin */}
            <g transform="translate(1010, 324)">
              <circle r="14" fill="none" stroke="#6E202A" strokeWidth="2" opacity="0.6">
                <animate attributeName="r" values="10;28;42" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.8;0.3;0" dur="2.4s" repeatCount="indefinite" />
              </circle>
              <circle r="20" fill="none" stroke="#6E202A" strokeWidth="1.5" opacity="0.4">
                <animate attributeName="r" values="16;34;48" dur="2.4s" begin="0.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6;0.2;0" dur="2.4s" begin="0.8s" repeatCount="indefinite" />
              </circle>
              <circle r="8" fill="#6E202A" />
              <circle r="12" fill="none" stroke="#6E202A" strokeWidth="1.8" />
            </g>

            {/* Active Shipping Corridor Glowing Beam and Animated Flow */}
            {activeCoord && (
              <g key={`active-corridor-${activeCoord.code}`}>
                {/* Glow aura */}
                <path
                  d={activeCoord.pathD}
                  fill="none"
                  stroke="#6E202A"
                  strokeWidth="6"
                  opacity="0.3"
                  strokeLinecap="round"
                />
                {/* Solid active line */}
                <path
                  d={activeCoord.pathD}
                  fill="none"
                  stroke="#6E202A"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                {/* Traveling laser beam animation from Pakistan to destination */}
                <path
                  d={activeCoord.pathD}
                  fill="none"
                  stroke="#FAF2F1"
                  strokeWidth="3.2"
                  strokeDasharray="24 140"
                  strokeLinecap="round"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    values="164;0"
                    dur="1.6s"
                    repeatCount="indefinite"
                  />
                </path>
              </g>
            )}

            {/* Active Destination Node Radar Animation */}
            {activeCoord && (
              <g key={`active-radar-${activeCoord.code}`} transform={`translate(${activeCoord.x}, ${activeCoord.y})`}>
                <circle r="10" fill="none" stroke="#6E202A" strokeWidth="2.5" opacity="0.7">
                  <animate attributeName="r" values="8;24;36" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.9;0.3;0" dur="1.8s" repeatCount="indefinite" />
                </circle>
                <circle r="14" fill="none" stroke="#6E202A" strokeWidth="1.5" opacity="0.9" />
                <circle r="8" fill="#6E202A" stroke="#FFFFFF" strokeWidth="2.5" />
              </g>
            )}

            {/* Interactive Click Targets for each destination on the map */}
            {Object.values(DESTINATION_MAP).map((dm) => {
              const isActive = (selected?.country_code || '').toUpperCase() === dm.code;
              return (
                <g
                  key={`target-${dm.code}`}
                  className="cursor-pointer group"
                  onClick={() => setSelectedCode(dm.code)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select corridor to ${dm.name}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedCode(dm.code);
                  }}
                >
                  {/* Generous touch / hover circle */}
                  <circle cx={dm.x} cy={dm.y} r="28" fill="transparent" />

                  {/* Marker enhancement on hover if not already active */}
                  {!isActive && (
                    <circle
                      cx={dm.x}
                      cy={dm.y}
                      r="6"
                      className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                      fill="#6E202A"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Dynamic Country Selector Buttons */}
        <div className="mt-5 pt-3 border-t border-[#EEDBD8]/70">
          <div className="flex flex-wrap gap-2.5 sm:gap-3 justify-center items-center">
            {activeList.map((d) => {
              const code = (d.country_code || '').toUpperCase();
              const isActive = (selected?.country_code || '').toUpperCase() === code;
              return (
                <button
                  key={d.id || code}
                  type="button"
                  onClick={() => setSelectedCode(code)}
                  className={`px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-all duration-200 ${
                    isActive
                      ? 'bg-[#6E202A] text-white border-[#6E202A] shadow-md shadow-[#6E202A]/20 scale-[1.02]'
                      : 'bg-white text-[#292426] border-[#E5D5D3] hover:border-[#6E202A] hover:bg-[#FAF2F1]/80 hover:text-[#6E202A]'
                  }`}
                >
                  {d.country_name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Corridor Details Panel */}
      <div className="lg:col-span-4 bg-white border border-[#EAD9D6] rounded-2xl p-6 space-y-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#F2E6E4] pb-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#BD7770] font-semibold">Active Trade Corridor</p>
            <h3 className="font-serif-display text-2xl font-semibold text-[#292426] mt-0.5">
              {selected ? selected.country_name : 'Global Export Network'}
            </h3>
          </div>
          <div className="text-right">
            <span className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums block">{exportStat}</span>
            <span className="text-[10px] text-[#777174] uppercase tracking-wider block">Destinations</span>
          </div>
        </div>

        {selected ? (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Globe2 className="w-4 h-4 text-[#6E202A] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-[#777174]">Region</div>
                <div className="font-medium text-[#292426]">{selected.region}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Ship className="w-4 h-4 text-[#6E202A] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-[#777174]">Shipping Methods</div>
                <div className="font-medium text-[#292426]">{selected.shipping_methods}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#6E202A] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-[#777174]">Estimated Transit Time</div>
                <div className="font-medium text-[#292426] tabular-nums">{selected.transit_time_days}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Package className="w-4 h-4 text-[#6E202A] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-[#777174]">Standard Order Volume</div>
                <div className="font-medium text-[#292426]">{selected.min_order_volume}</div>
              </div>
            </div>

            {selected.notes && (
              <div className="flex items-start gap-2.5 text-xs text-[#777174] bg-[#FAF2F1] p-3.5 rounded-xl border border-[#EED9D6] leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span>{selected.notes}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-[#777174]">Select any destination country on the map to inspect freight corridors.</p>
        )}
      </div>
    </div>
  );
};
