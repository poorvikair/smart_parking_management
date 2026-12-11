import { useCallback, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import type { Lang, ParkingLocationItem } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';

interface Props {
  locations: ParkingLocationItem[];
  lang: Lang;
  quotaExceeded: boolean;
  onSelectBook: (location: ParkingLocationItem) => void;
}

type MarkerAnchor = ReturnType<typeof useAdvancedMarkerRef>[1];

interface MarkerWithInfoProps {
  location: ParkingLocationItem;
  lang: Lang;
  isSelected: boolean;
  onSelect: (loc: ParkingLocationItem | null, marker: MarkerAnchor) => void;
}

function ParkingLocationMarker({ location, lang, isSelected, onSelect }: MarkerWithInfoProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const avail = location.availableSlots;
  const pinColor = avail === 0 ? '#DC2626' : avail <= 3 ? '#D97706' : '#059669';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: location.latitude, lng: location.longitude }}
      title={lang === 'kn' ? location.nameKn : location.nameEn}
      onClick={() => onSelect(isSelected ? null : location, marker)}
    >
      <Pin background={pinColor} borderColor="#0F172A" glyphColor="#FFFFFF" scale={1.1}>
        <span className="text-[11px] font-bold font-mono">{avail}</span>
      </Pin>
    </AdvancedMarker>
  );
}

export function BengaluruParkingMap({ locations, lang, quotaExceeded, onSelectBook }: Props) {
  const apiKey = import.meta.env['VITE_GOOGLE_MAPS_API_KEY'] as string | undefined;
  const [selectedLoc, setSelectedLoc] = useState<ParkingLocationItem | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<MarkerAnchor>(null);

  const handleMarkerSelect = useCallback(
    (loc: ParkingLocationItem | null, marker: MarkerAnchor) => {
      setSelectedLoc(loc);
      setSelectedMarker(marker);
    },
    []
  );

  if (!apiKey || quotaExceeded) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <MapPin className="w-5 h-5 text-emerald-700" />
            <span>{t(lang, 'mapViewTitle')}</span>
          </div>
          <span className="text-xs text-slate-500">
            12.9716° N, 77.5946° E · Bengaluru Metropolitan Grid
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {lang === 'kn' ? loc.nameKn : loc.nameEn}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {loc.locality} · <span className="tabular-nums">{loc.availableSlots}/{loc.totalSlots}</span>
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-emerald-700"
                >
                  {t(lang, 'directions')}
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  onClick={() => onSelectBook(loc)}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                >
                  {t(lang, 'bookNow')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="h-[460px] w-full relative">
        <APIProvider apiKey={apiKey} language={lang} region="IN" libraries={['marker']}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: 12.9716, lng: 77.5946 }}
            defaultZoom={12}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {locations.map((loc) => (
              <ParkingLocationMarker
                key={loc.id}
                location={loc}
                lang={lang}
                isSelected={selectedLoc?.id === loc.id}
                onSelect={handleMarkerSelect}
              />
            ))}

            {selectedLoc && selectedMarker && (
              <InfoWindow
                anchor={selectedMarker}
                maxWidth={280}
                onCloseClick={() => {
                  setSelectedLoc(null);
                  setSelectedMarker(null);
                }}
              >
                <div className="p-1 text-slate-900 space-y-2">
                  <div>
                    <p className="font-semibold text-sm leading-snug">
                      {lang === 'kn' ? selectedLoc.nameKn : selectedLoc.nameEn}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{selectedLoc.locality}</p>
                  </div>
                  <div className="text-xs text-slate-700 flex items-center gap-2 tabular-nums">
                    <span className="font-semibold text-emerald-700">
                      {selectedLoc.availableSlots}/{selectedLoc.totalSlots} {t(lang, 'slotsFree')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>2W ₹{selectedLoc.twoWheelerRate}</span>
                    <span aria-hidden="true">·</span>
                    <span>4W ₹{selectedLoc.fourWheelerRate}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => onSelectBook(selectedLoc)}
                      className="px-3 py-1.5 rounded-md bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap"
                    >
                      {t(lang, 'bookNow')}
                    </button>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedLoc.latitude},${selectedLoc.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {t(lang, 'directions')}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>
    </div>
  );
}
