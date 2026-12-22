import { useState } from 'react';
import { ExternalLink, MapPin, ZoomIn, ZoomOut } from 'lucide-react';
import type { Lang, ParkingLocationItem } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';

interface Props {
  locations: ParkingLocationItem[];
  lang: Lang;
  onSelectBook: (location: ParkingLocationItem) => void;
}

// Project Bengaluru lat/lng (12.83..13.21 N, 77.51..77.75 E) onto a crisp 1000x580 SVG canvas
function projectBengaluru(lat: number, lng: number): { x: number; y: number } {
  const minLng = 77.51;
  const maxLng = 77.76;
  const minLat = 12.83;
  const maxLat = 13.21;

  const x = 80 + ((lng - minLng) / (maxLng - minLng)) * 840;
  const y = 520 - ((lat - minLat) / (maxLat - minLat)) * 450;
  return {
    x: Math.max(50, Math.min(950, x)),
    y: Math.max(40, Math.min(540, y)),
  };
}

export function BengaluruParkingMap({ locations, lang, onSelectBook }: Props) {
  const [selectedLoc, setSelectedLoc] = useState<ParkingLocationItem | null>(locations[0] ?? null);
  const [zoom, setZoom] = useState(1);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <MapPin className="w-4 h-4 text-emerald-700" />
          <span>{t(lang, 'mapViewTitle')}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono text-slate-600 tabular-nums">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 bg-slate-950 relative overflow-hidden h-[420px]">
          <svg
            viewBox="0 0 1000 580"
            className="w-full h-full select-none transition-transform duration-200"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            {/* Grid & Bengaluru Ring Roads */}
            <rect width="1000" height="580" fill="#0B1324" />
            <g stroke="#1E293B" strokeWidth="1">
              {[100, 200, 300, 400, 500].map((y) => (
                <line key={y} x1="0" y1={y} x2="1000" y2={y} />
              ))}
              {[150, 300, 450, 600, 750, 900].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="580" />
              ))}
            </g>

            {/* Outer Ring Road schematic */}
            <ellipse
              cx="450"
              cy="345"
              rx="290"
              ry="135"
              fill="none"
              stroke="#334155"
              strokeWidth="2.5"
              strokeDasharray="8 6"
            />
            {/* Namma Metro Purple Line schematic (West-East) */}
            <path
              d="M 120 355 Q 340 345 550 335 T 890 325"
              fill="none"
              stroke="#9333EA"
              strokeWidth="3"
              strokeOpacity="0.65"
            />
            {/* Namma Metro Green Line schematic (North-South) */}
            <path
              d="M 270 190 Q 290 320 330 445"
              fill="none"
              stroke="#10B981"
              strokeWidth="3"
              strokeOpacity="0.65"
            />

            {/* Corridor labels */}
            <text x="690" y="315" fill="#94A3B8" fontSize="11" fontFamily="DM Sans">
              Whitefield ITPL Corridor
            </text>
            <text x="610" y="510" fill="#94A3B8" fontSize="11" fontFamily="DM Sans">
              Electronic City &amp; Hosur Rd
            </text>
            <text x="515" y="195" fill="#94A3B8" fontSize="11" fontFamily="DM Sans">
              Indiranagar &amp; Metro Hub
            </text>

            {/* Location Pins */}
            {locations.map((loc) => {
              const { x, y } = projectBengaluru(loc.latitude, loc.longitude);
              const isSelected = selectedLoc?.id === loc.id;
              const fill =
                loc.availableSlots === 0
                  ? '#DC2626'
                  : loc.availableSlots <= 3
                    ? '#D97706'
                    : '#059669';

              return (
                <g
                  key={loc.id}
                  onClick={() => setSelectedLoc(loc)}
                  className="cursor-pointer"
                  transform={`translate(${x}, ${y})`}
                >
                  {isSelected && <circle r="22" fill={fill} fillOpacity="0.25" />}
                  <circle
                    r={isSelected ? 15 : 12}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                  <text
                    textAnchor="middle"
                    dy="4"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono"
                  >
                    {loc.availableSlots}
                  </text>
                  <text
                    y="24"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '500'}
                    fontFamily="DM Sans"
                  >
                    {loc.locality}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Hub Inspector */}
        <div className="lg:col-span-4 p-5 flex flex-col justify-between bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
          {selectedLoc ? (
            <div className="space-y-4">
              <div className="h-36 rounded-xl overflow-hidden border border-slate-200">
                <img
                  src={selectedLoc.imageUrl}
                  alt={selectedLoc.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  {selectedLoc.locality} · {selectedLoc.distanceKm} km
                </p>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {lang === 'kn' ? selectedLoc.nameKn : selectedLoc.nameEn}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'kn' ? selectedLoc.addressKn : selectedLoc.addressEn}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500 block">{t(lang, 'available')}</span>
                  <strong className="text-base text-emerald-700 tabular-nums">
                    {selectedLoc.availableSlots} / {selectedLoc.totalSlots}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">2W / 4W</span>
                  <strong className="text-sm text-slate-900 tabular-nums">
                    ₹{selectedLoc.twoWheelerRate} / ₹{selectedLoc.fourWheelerRate}
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedLoc.latitude},${selectedLoc.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t(lang, 'directions')}
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => onSelectBook(selectedLoc)}
                  className="flex-1 py-2 px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  {t(lang, 'bookNow')}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Select a Bengaluru pin to inspect slots.</p>
          )}
        </div>
      </div>
    </div>
  );
}
