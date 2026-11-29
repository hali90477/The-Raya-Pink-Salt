import React, { useState } from 'react';
import { Globe2, Ship, Clock, Package } from 'lucide-react';
import type { ExportDestination } from '../types/raya';

interface WorldMapReachProps {
  destinations: ExportDestination[];
  exportStat?: string;
}

export const WorldMapReach: React.FC<WorldMapReachProps> = ({ destinations, exportStat = '40+' }) => {
  const [selected, setSelected] = useState<ExportDestination | null>(destinations[0] || null);
  const origin = { x: 68, y: 43 }; // Pakistan (Khewra / Karachi corridor)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      {/* Interactive SVG Corridor Map */}
      <div className="lg:col-span-8 bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-4 sm:p-6 relative overflow-hidden">
        <svg
          viewBox="0 0 100 56"
          className="w-full h-auto"
          role="img"
          aria-label="THE RAYA global shipping corridors from Pakistan"
        >
          {/* Subtle simplified continent silhouettes */}
          <g fill="#EAD9D6" opacity="0.85">
            {/* North America */}
            <path d="M8,10 L28,10 L32,20 L25,29 L17,29 L12,21 Z" />
            {/* South America */}
            <path d="M24,31 L34,33 L32,48 L25,52 L22,42 Z" />
            {/* Europe */}
            <path d="M44,11 L60,11 L62,21 L45,22 Z" />
            {/* Africa */}
            <path d="M44,24 L59,25 L61,39 L52,48 L45,38 Z" />
            {/* Asia */}
            <path d="M60,11 L90,12 L92,30 L76,34 L64,29 L60,22 Z" />
            {/* Oceania */}
            <path d="M77,38 L91,39 L91,49 L78,49 Z" />
          </g>

          {/* Shipping arcs from Pakistan */}
          {destinations.map((d) => {
            const x2 = d.map_x;
            const y2 = d.map_y * 0.56;
            const cx = (origin.x + x2) / 2;
            const cy = Math.min(origin.y * 0.56, y2) - 6;
            const active = selected?.id === d.id;
            return (
              <path
                key={`arc-${d.id}`}
                d={`M ${origin.x} ${origin.y * 0.56} Q ${cx} ${cy} ${x2} ${y2}`}
                fill="none"
                stroke={active ? '#6E202A' : '#BD7770'}
                strokeWidth={active ? 0.5 : 0.25}
                strokeDasharray={active ? undefined : '0.8 0.8'}
                opacity={active ? 1 : 0.6}
              />
            );
          })}

          {/* Pakistan Origin Node */}
          <g>
            <circle cx={origin.x} cy={origin.y * 0.56} r="1.5" fill="#6E202A" />
            <circle cx={origin.x} cy={origin.y * 0.56} r="2.6" fill="none" stroke="#6E202A" strokeWidth="0.3" />
            <text x={origin.x + 2.2} y={origin.y * 0.56 + 0.8} fontSize="2.2" fontWeight="600" fill="#6E202A">
              Pakistan (Origin)
            </text>
          </g>

          {/* Destination Markers */}
          {destinations.map((d) => {
            const dx = d.map_x;
            const dy = d.map_y * 0.56;
            const active = selected?.id === d.id;
            return (
              <g
                key={d.id}
                onClick={() => setSelected(d)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Inspect export details for ${d.country_name}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelected(d);
                }}
              >
                <circle
                  cx={dx}
                  cy={dy}
                  r={active ? 1.5 : 1.05}
                  fill={active ? '#6E202A' : '#D98594'}
                  stroke="#FFFFFF"
                  strokeWidth="0.35"
                />
                <text
                  x={dx}
                  y={dy - 2}
                  textAnchor="middle"
                  fontSize="1.9"
                  fontWeight={active ? '700' : '500'}
                  fill="#292426"
                >
                  {d.country_code || d.country_name}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="mt-4 flex flex-wrap gap-2">
          {destinations.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelected(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                selected?.id === d.id
                  ? 'bg-[#6E202A] text-white border-[#6E202A]'
                  : 'bg-white text-[#292426] border-[#EAD9D6] hover:border-[#BD7770]'
              }`}
            >
              {d.country_name}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Corridor Details Panel */}
      <div className="lg:col-span-4 bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#F2E6E4] pb-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#BD7770] font-semibold">Active Trade Corridor</p>
            <h3 className="font-serif-display text-2xl font-semibold text-[#292426] mt-0.5">
              {selected ? selected.country_name : 'Global Export Network'}
            </h3>
          </div>
          <span className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums">{exportStat}</span>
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
              <p className="text-xs text-[#777174] bg-[#FAF2F1] p-3 rounded-lg leading-relaxed">{selected.notes}</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-[#777174]">Select any destination country on the map to inspect freight corridors.</p>
        )}
      </div>
    </div>
  );
};
