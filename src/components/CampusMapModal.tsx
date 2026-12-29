import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Navigation, Search, X } from 'lucide-react';
import { LANDMARKS } from '../game/campusData.ts';

interface CampusPlaceResult {
  id: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
}

interface CampusMapInnerProps {
  query: string;
  mapTypeId: 'satellite' | 'roadmap';
  onResultCount: (count: number) => void;
  onError: (msg: string | null) => void;
  selectedPlace: CampusPlaceResult | null;
  onSelectPlace: (p: CampusPlaceResult | null) => void;
  places: CampusPlaceResult[];
  onPlacesChange: (list: CampusPlaceResult[]) => void;
}

function CampusMapInner({
  query,
  mapTypeId,
  onResultCount,
  onError,
  selectedPlace,
  onSelectPlace,
  places,
  onPlacesChange,
}: CampusMapInnerProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const lastKeyRef = useRef<string>('');
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const onResultCountRef = useRef(onResultCount);
  const onErrorRef = useRef(onError);
  const onPlacesChangeRef = useRef(onPlacesChange);
  const onSelectPlaceRef = useRef(onSelectPlace);

  onResultCountRef.current = onResultCount;
  onErrorRef.current = onError;
  onPlacesChangeRef.current = onPlacesChange;
  onSelectPlaceRef.current = onSelectPlace;

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapTypeId);
  }, [map, mapTypeId]);

  useEffect(() => {
    if (!placesLib || !map) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const requestKey = `places:${trimmed}`;
    if (lastKeyRef.current === requestKey) return;
    if (inFlightRef.current?.key === requestKey) return;

    let cancelled = false;
    onErrorRef.current(null);

    const run = async () => {
      try {
        const { places: found } = await placesLib.Place.searchByText({
          textQuery: trimmed,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          maxResultCount: 10,
        });
        if (cancelled) return;
        lastKeyRef.current = requestKey;
        type PlaceLite = {
          id?: string;
          displayName?: string | null;
          formattedAddress?: string | null;
          location?: { lat: () => number; lng: () => number } | null;
        };
        const list = (found ?? []) as PlaceLite[];
        const mapped: CampusPlaceResult[] = list
          .filter((p) => Boolean(p.location))
          .map((p, idx) => ({
            id: p.id || `place-${idx}`,
            name: p.displayName ?? 'Campus Place',
            address: p.formattedAddress ?? undefined,
            lat: p.location!.lat(),
            lng: p.location!.lng(),
          }));
        onPlacesChangeRef.current(mapped);
        onResultCountRef.current(mapped.length);
        if (mapped.length > 0) {
          map.panTo({ lat: mapped[0].lat, lng: mapped[0].lng });
          map.setZoom(16);
          onSelectPlaceRef.current(mapped[0]);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        lastKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onErrorRef.current('Unable to fetch campus locations right now. You can still browse voxel landmarks on the right.');
      } finally {
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
      }
    };

    const promise = run();
    inFlightRef.current = { key: requestKey, promise };
    return () => {
      cancelled = true;
    };
  }, [placesLib, map, query]);

  return (
    <GoogleMap
      defaultZoom={16}
      defaultCenter={{ lat: 31.47, lng: 74.41 }}
      mapId="DEMO_MAP_ID"
      mapTypeId={mapTypeId}
      gestureHandling="greedy"
      disableDefaultUI={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%' }}
    >
      {places.map((p) => {
        const isSelected = selectedPlace?.id === p.id;
        return (
          <AdvancedMarker
            key={p.id}
            position={{ lat: p.lat, lng: p.lng }}
            title={p.name}
            onClick={() => onSelectPlace(p)}
          >
            <Pin
              background={isSelected ? '#B44332' : '#0F172A'}
              glyphColor="#FFFFFF"
              borderColor="#FFFFFF"
              scale={isSelected ? 1.2 : 0.95}
            />
          </AdvancedMarker>
        );
      })}
    </GoogleMap>
  );
}

interface CampusMapModalProps {
  open: boolean;
  onClose: () => void;
  visitedLandmarks: string[];
  onTeleport: (landmarkId: string) => void;
}

export function CampusMapModal({
  open,
  onClose,
  visitedLandmarks,
  onTeleport,
}: CampusMapModalProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [searchInput, setSearchInput] = useState('Lahore University of Management Sciences');
  const [activeQuery, setActiveQuery] = useState('Lahore University of Management Sciences');
  const [mapTypeId, setMapTypeId] = useState<'satellite' | 'roadmap'>('satellite');
  const [places, setPlaces] = useState<CampusPlaceResult[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<CampusPlaceResult | null>(null);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="animate-modal-in flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Real-World LUMS Map</h2>
            <p className="text-xs text-slate-400">
              Compare the live Google Maps campus layout and jump directly into any 3D building.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-slate-800 p-0.5 text-xs">
              <button
                onClick={() => setMapTypeId('satellite')}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  mapTypeId === 'satellite' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Satellite
              </button>
              <button
                onClick={() => setMapTypeId('roadmap')}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  mapTypeId === 'roadmap' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Roads
              </button>
            </div>
            <button
              onClick={onClose}
              aria-label="Close campus map"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-[1fr_320px]">
          {/* Google Maps Pane */}
          <div className="relative flex min-h-[320px] flex-col bg-slate-950">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchInput.trim()) setActiveQuery(searchInput.trim());
              }}
              className="flex items-center gap-2 border-b border-slate-800 bg-slate-900/95 px-4 py-2.5"
            >
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search LUMS buildings..."
                className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 whitespace-nowrap"
              >
                Search
              </button>
            </form>

            {error && (
              <div className="border-b border-amber-500/30 bg-amber-950/60 px-4 py-2 text-xs text-amber-200">
                {error}
              </div>
            )}

            <div className="relative flex-1 min-h-0">
              {apiKey ? (
                <APIProvider apiKey={apiKey} language="en" region="PK">
                  <CampusMapInner
                    query={activeQuery}
                    mapTypeId={mapTypeId}
                    onResultCount={setResultCount}
                    onError={setError}
                    selectedPlace={selectedPlace}
                    onSelectPlace={setSelectedPlace}
                    places={places}
                    onPlacesChange={setPlaces}
                  />
                </APIProvider>
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-slate-400">
                  <p className="font-medium text-slate-200">Google Maps API key not configured</p>
                  <p className="mt-1 max-w-xs text-xs">
                    Set <span className="font-mono-num text-amber-300">VITE_GOOGLE_MAPS_API_KEY</span>{' '}
                    in your environment to view the live satellite overlay.
                  </p>
                </div>
              )}

              {selectedPlace && (
                <div className="absolute bottom-3 left-3 right-3 max-w-sm rounded-lg border border-slate-700 bg-slate-900/95 p-3 shadow-lg">
                  <div className="text-sm font-semibold text-white">{selectedPlace.name}</div>
                  {selectedPlace.address && (
                    <div className="mt-0.5 text-xs text-slate-300">{selectedPlace.address}</div>
                  )}
                  <div className="mt-1 text-[11px] font-mono-num text-slate-400">
                    {selectedPlace.lat.toFixed(5)}, {selectedPlace.lng.toFixed(5)}
                    {resultCount !== null ? ` · ${resultCount} result${resultCount === 1 ? '' : 's'}` : ''}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3D Voxel Landmarks Fast-Travel List */}
          <div className="lums-scroll flex flex-col overflow-y-auto border-t border-slate-800 bg-slate-900 md:border-l md:border-t-0">
            <div className="border-b border-slate-800 px-4 py-3 text-xs font-medium text-slate-400">
              Campus Landmarks · {visitedLandmarks.length}/{LANDMARKS.length} visited
            </div>
            <div className="divide-y divide-slate-800/80">
              {LANDMARKS.map((lm) => {
                const visited = visitedLandmarks.includes(lm.id);
                return (
                  <div key={lm.id} className="px-4 py-3 hover:bg-slate-800/50">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => {
                          setSearchInput(lm.mapQuery);
                          setActiveQuery(lm.mapQuery);
                        }}
                        className="text-left"
                      >
                        <div className="text-sm font-semibold text-slate-100">{lm.shortName}</div>
                        <div className="mt-0.5 text-xs text-slate-400 line-clamp-2">
                          {lm.description}
                        </div>
                      </button>
                      <button
                        onClick={() => {
                          onTeleport(lm.id);
                          onClose();
                        }}
                        className="flex shrink-0 items-center gap-1 rounded-md bg-[#B44332] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#993627] whitespace-nowrap"
                      >
                        <Navigation className="h-3 w-3" />
                        Go
                      </button>
                    </div>
                    <div className="mt-1.5 text-[11px] text-slate-500">
                      {visited ? 'Visited' : 'Undiscovered'} · {lm.zone}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
