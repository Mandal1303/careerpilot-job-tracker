import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Check,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Search,
  Star,
} from 'lucide-react';
import { SEARCH_CATEGORIES, TERRITORY_HUBS, TerritoryHub } from '../data/growthosData';
import {
  computePlaceFitScore,
  PlaceLeadInput,
  QueuedCrmLead,
} from '../utils/spatialMath';

interface DiscoveredPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
  fitScore: number;
  priorityTier: 'Hot' | 'Warm' | 'Nurture';
}

interface TerritoryMapSectionProps {
  selectedHubId: string;
  onSelectHub: (hubId: string) => void;
  crmQueue: QueuedCrmLead[];
  onQueueLead: (lead: PlaceLeadInput) => void;
  onOpenQueueDrawer: () => void;
}

function isQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object' && err !== null
        ? JSON.stringify(err)
        : String(err);
  return (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('429')
  );
}

interface MerchantMarkerProps {
  place: DiscoveredPlace;
  isSelected: boolean;
  isQueued: boolean;
  onSelect: () => void;
  onClose: () => void;
  onQueue: () => void;
}

function MerchantMarker({
  place,
  isSelected,
  isQueued,
  onSelect,
  onClose,
  onQueue,
}: MerchantMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinBg = isSelected
    ? '#ffd60a'
    : place.priorityTier === 'Hot'
      ? '#10b981'
      : '#262626';
  const pinBorder = isSelected ? '#080808' : '#ffd60a';
  const pinGlyph = isSelected ? '#080808' : '#f7f3df';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.displayName}
        onClick={onSelect}
      >
        <Pin
          background={pinBg}
          borderColor={pinBorder}
          glyphColor={pinGlyph}
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={280}>
          <div className="p-3.5 text-left bg-surface text-ivory">
            <div className="flex items-start justify-between gap-2 pr-4">
              <h4 className="font-display text-sm font-bold text-ivory leading-snug">
                {place.displayName}
              </h4>
              <span className="font-mono text-xs font-semibold tabular-nums text-gold shrink-0">
                {place.fitScore}/100
              </span>
            </div>
            <p className="mt-1.5 text-xs text-sand leading-relaxed">
              {place.formattedAddress}
            </p>
            <div className="mt-2.5 flex items-center gap-2 text-xs text-sand">
              {place.rating !== null ? (
                <span className="inline-flex items-center gap-1 text-ivory font-mono tabular-nums">
                  <Star className="w-3 h-3 text-gold fill-gold" aria-hidden="true" />
                  {place.rating.toFixed(1)}
                  {place.userRatingCount !== null ? ` (${place.userRatingCount})` : ''}
                </span>
              ) : (
                <span>No rating listed</span>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-emerald font-medium">{place.priorityTier} priority</span>
            </div>
            <button
              type="button"
              onClick={onQueue}
              disabled={isQueued}
              className={`mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isQueued
                  ? 'bg-emerald/20 text-emerald border border-emerald/40 cursor-default'
                  : 'bg-gold text-black hover:bg-gold-hover'
              }`}
            >
              {isQueued ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Queued in WhatsApp CRM</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Queue for WhatsApp CRM</span>
                </>
              )}
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface MapWorkspaceInnerProps {
  activeHub: TerritoryHub;
  selectedCategoryId: string;
  keyword: string;
  searchNonce: number;
  crmQueueIds: Record<string, boolean>;
  onPlacesChange: (places: DiscoveredPlace[]) => void;
  onStatusChange: (status: {
    loading: boolean;
    error: string | null;
    hasSearched: boolean;
  }) => void;
  selectedPlaceId: string | null;
  onSelectPlaceId: (id: string | null) => void;
  onQueuePlace: (place: DiscoveredPlace) => void;
}

function MapWorkspaceInner({
  activeHub,
  selectedCategoryId,
  keyword,
  searchNonce,
  crmQueueIds,
  onPlacesChange,
  onStatusChange,
  selectedPlaceId,
  onSelectPlaceId,
  onQueuePlace,
}: MapWorkspaceInnerProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const apiStatus = useApiLoadingStatus();
  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);

  // Center map smoothly when active hub changes
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: activeHub.lat, lng: activeHub.lng });
    map.setZoom(activeHub.defaultZoom);
  }, [map, activeHub]);

  // Execute live Places API (New) Text Search whenever hub, category, or search button triggers
  const runLivePlacesSearch = useCallback(async () => {
    if (!placesLib || !map) return;

    const category =
      SEARCH_CATEGORIES.find((c) => c.id === selectedCategoryId) ?? SEARCH_CATEGORIES[0];
    const textQuery = keyword.trim()
      ? `${keyword.trim()} in ${activeHub.city}, ${activeHub.state}, India`
      : `${category.queryTerm} in ${activeHub.city}, ${activeHub.state}, India`;

    onStatusChange({ loading: true, error: null, hasSearched: true });

    try {
      const request: google.maps.places.SearchByTextRequest = {
        textQuery,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'businessStatus',
        ],
        locationBias: { lat: activeHub.lat, lng: activeHub.lng },
        language: 'en',
        region: 'IN',
        maxResultCount: 10,
      };

      if (!keyword.trim() && category.includedType) {
        request.includedType = category.includedType;
      }

      const response = await placesLib.Place.searchByText(request);
      const rawPlaces = response?.places ?? [];

      const mapped: DiscoveredPlace[] = rawPlaces
        .filter((p) => p.location != null)
        .map((p) => {
          const lat =
            typeof p.location!.lat === 'function'
              ? p.location!.lat()
              : (p.location as unknown as google.maps.LatLngLiteral).lat;
          const lng =
            typeof p.location!.lng === 'function'
              ? p.location!.lng()
              : (p.location as unknown as google.maps.LatLngLiteral).lng;
          const { score, tier } = computePlaceFitScore({
            rating: p.rating ?? null,
            userRatingCount: p.userRatingCount ?? null,
            businessStatus: p.businessStatus ?? null,
          });
          return {
            id: p.id,
            displayName: p.displayName ?? 'Verified Local Business',
            formattedAddress: p.formattedAddress ?? `${activeHub.city}, ${activeHub.state}`,
            location: { lat, lng },
            rating: typeof p.rating === 'number' ? p.rating : null,
            userRatingCount:
              typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            businessStatus: p.businessStatus ?? null,
            fitScore: score,
            priorityTier: tier,
          };
        })
        .sort((a, b) => b.fitScore - a.fitScore);

      setPlaces(mapped);
      onPlacesChange(mapped);
      onSelectPlaceId(mapped[0]?.id ?? null);
      onStatusChange({ loading: false, error: null, hasSearched: true });

      if (mapped.length > 0 && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
        const bounds = new google.maps.LatLngBounds();
        mapped.forEach((m) => bounds.extend(m.location));
        map.fitBounds(bounds, 56);
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setPlaces([]);
      onPlacesChange([]);
      onStatusChange({
        loading: false,
        error: 'Unable to load live Google Places for this query. Try another city or retry shortly.',
        hasSearched: true,
      });
    }
  }, [
    placesLib,
    map,
    activeHub,
    selectedCategoryId,
    keyword,
    onPlacesChange,
    onSelectPlaceId,
    onStatusChange,
  ]);

  useEffect(() => {
    if (!placesLib || !map) return;
    void runLivePlacesSearch();
  }, [placesLib, map, activeHub.id, selectedCategoryId, searchNonce, runLivePlacesSearch]);

  // Focus selected marker cleanly when clicked from sidebar list
  useEffect(() => {
    if (!map || !selectedPlaceId) return;
    const match = places.find((p) => p.id === selectedPlaceId);
    if (match) {
      map.panTo(match.location);
    }
  }, [map, selectedPlaceId, places]);

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[520px] w-full flex items-center justify-center bg-obsidian px-6 text-center">
        <div className="max-w-md">
          <p className="font-display text-base font-bold text-ivory">
            Google Maps could not initialize
          </p>
          <p className="mt-2 text-xs text-sand">
            Check your Google Maps Platform API key configuration or network access and reload.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[520px] w-full relative" data-testid="google-map-container">
      <GoogleMap
        defaultCenter={{ lat: activeHub.lat, lng: activeHub.lng }}
        defaultZoom={activeHub.defaultZoom}
        mapId="DEMO_MAP_ID"
        colorScheme="DARK"
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {places.map((place) => (
          <MerchantMarker
            key={place.id}
            place={place}
            isSelected={place.id === selectedPlaceId}
            isQueued={Boolean(crmQueueIds[place.id])}
            onSelect={() => onSelectPlaceId(place.id)}
            onClose={() => onSelectPlaceId(null)}
            onQueue={() => onQueuePlace(place)}
          />
        ))}
      </GoogleMap>
    </div>
  );
}

export function TerritoryMapSection({
  selectedHubId,
  onSelectHub,
  crmQueue,
  onQueueLead,
  onOpenQueueDrawer,
}: TerritoryMapSectionProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [selectedCategoryId, setSelectedCategoryId] = useState(SEARCH_CATEGORIES[0].id);
  const [keyword, setKeyword] = useState('');
  const [searchNonce, setSearchNonce] = useState(0);
  const [discoveredPlaces, setDiscoveredPlaces] = useState<DiscoveredPlace[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    loading: boolean;
    error: string | null;
    hasSearched: boolean;
  }>({ loading: false, error: null, hasSearched: false });

  const activeHub = useMemo(
    () => TERRITORY_HUBS.find((h) => h.id === selectedHubId) ?? TERRITORY_HUBS[0],
    [selectedHubId],
  );
  const activeCategory = useMemo(
    () => SEARCH_CATEGORIES.find((c) => c.id === selectedCategoryId) ?? SEARCH_CATEGORIES[0],
    [selectedCategoryId],
  );

  // Use plain Record<string, boolean> (avoid shadowing global Map constructor)
  const crmQueueIds = useMemo(() => {
    const lookup: Record<string, boolean> = {};
    for (const item of crmQueue) {
      lookup[item.placeId] = true;
    }
    return lookup;
  }, [crmQueue]);

  const handleQueuePlace = useCallback(
    (place: DiscoveredPlace) => {
      onQueueLead({
        placeId: place.id,
        displayName: place.displayName,
        formattedAddress: place.formattedAddress,
        rating: place.rating,
        userRatingCount: place.userRatingCount,
        businessStatus: place.businessStatus,
        city: activeHub.city,
        category: activeCategory.label,
      });
    },
    [onQueueLead, activeHub.city, activeCategory.label],
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchNonce((n) => n + 1);
  };

  return (
    <section
      id="territory-map"
      aria-labelledby="territory-map-heading"
      className="relative px-5 sm:px-8 py-20 sm:py-24 border-b border-carbon bg-obsidian"
    >
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-gold tracking-wide">
              Live Territory Intelligence · Google Maps Platform
            </p>
            <h2
              id="territory-map-heading"
              className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-ivory [text-wrap:balance]"
            >
              Discover real merchants.{' '}
              <span className="text-sand">Queue them straight to WhatsApp.</span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-sand leading-relaxed">
              Synced with the 3D Spatial Core above. Select an Indian commercial hub or business category to query live Google Places data, inspect readiness scores, and add verified merchants to your CRM pipeline.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenQueueDrawer}
            className="self-start lg:self-end inline-flex items-center gap-2 rounded-xl border border-carbon bg-surface px-4 py-2.5 text-sm font-semibold text-ivory hover:border-gold/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>WhatsApp CRM Queue</span>
            <span className="font-mono text-xs tabular-nums text-gold">
              ({crmQueue.length})
            </span>
          </button>
        </div>

        {/* Interactive Search & Filter Toolbar */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_auto] gap-3 rounded-2xl border border-carbon bg-surface p-4"
        >
          <div>
            <label
              htmlFor="territory-hub-select"
              className="block text-xs font-medium text-sand mb-1.5"
            >
              Commercial Hub
            </label>
            <select
              id="territory-hub-select"
              value={selectedHubId}
              onChange={(e) => onSelectHub(e.target.value)}
              className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
            >
              {TERRITORY_HUBS.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.city}, {hub.state}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="territory-category-select"
              className="block text-xs font-medium text-sand mb-1.5"
            >
              Merchant Category
            </label>
            <select
              id="territory-category-select"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
            >
              {SEARCH_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="territory-keyword-input"
              className="block text-xs font-medium text-sand mb-1.5"
            >
              Custom Keyword (Optional)
            </label>
            <input
              id="territory-keyword-input"
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={`e.g. wholesale electronics in ${activeHub.city}`}
              className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-sand/60 focus:border-gold focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={status.loading || !apiKey}
              className="w-full lg:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gold hover:bg-gold-hover disabled:opacity-50 px-6 py-2.5 h-[42px] text-sm font-semibold text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {status.loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{status.loading ? 'Scanning…' : 'Scan Territory'}</span>
            </button>
          </div>
        </form>

        {/* Split Stage: Live Google Map + Real-Time Merchant Discovery List */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-5 items-stretch">
          {/* Map Frame */}
          <div className="rounded-2xl border border-carbon bg-surface overflow-hidden">
            {apiKey ? (
              <APIProvider
                apiKey={apiKey}
                language="en"
                region="IN"
                libraries={['places', 'marker']}
              >
                <MapWorkspaceInner
                  activeHub={activeHub}
                  selectedCategoryId={selectedCategoryId}
                  keyword={keyword}
                  searchNonce={searchNonce}
                  crmQueueIds={crmQueueIds}
                  onPlacesChange={setDiscoveredPlaces}
                  onStatusChange={setStatus}
                  selectedPlaceId={selectedPlaceId}
                  onSelectPlaceId={setSelectedPlaceId}
                  onQueuePlace={handleQueuePlace}
                />
              </APIProvider>
            ) : (
              <div className="h-[520px] w-full flex flex-col items-center justify-center bg-obsidian px-6 text-center">
                <MapPin className="w-8 h-8 text-gold mb-3" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-ivory">
                  Google Maps Platform Key Pending
                </h3>
                <p className="mt-2 max-w-md text-sm text-sand leading-relaxed">
                  Configure <code className="font-mono text-xs text-ivory">VITE_GOOGLE_MAPS_API_KEY</code> in your environment to render live Google Maps tiles and real-time Places API (New) merchant discovery for {activeHub.city}.
                </p>
              </div>
            )}
          </div>

          {/* Live Google Places Results Panel */}
          <div className="rounded-2xl border border-carbon bg-surface flex flex-col h-[520px]">
            <div className="px-5 py-4 border-b border-carbon flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-ivory truncate">
                  {activeHub.city} · {activeCategory.label}
                </h3>
                <p className="text-xs text-sand mt-0.5">
                  {status.loading
                    ? 'Querying Places API (New)…'
                    : `${discoveredPlaces.length} live verified places`}
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-sand shrink-0">
                {activeHub.lat.toFixed(2)}°N, {activeHub.lng.toFixed(2)}°E
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-carbon/80">
              {status.loading && (
                <div className="p-8 flex flex-col items-center justify-center text-center text-sand">
                  <Loader2 className="w-6 h-6 text-gold animate-spin mb-3" aria-hidden="true" />
                  <p className="text-sm font-medium text-ivory">
                    Scanning {activeHub.city} commercial corridors…
                  </p>
                  <p className="mt-1 text-xs text-sand">
                    Fetching verified addresses and ratings from Google Places
                  </p>
                </div>
              )}

              {!status.loading && status.error && (
                <div className="p-6 text-sm text-sand">
                  <p className="font-semibold text-ivory">Search paused</p>
                  <p className="mt-1.5 text-xs leading-relaxed">{status.error}</p>
                </div>
              )}

              {!status.loading && !status.error && discoveredPlaces.length === 0 && (
                <div className="p-8 text-center text-sand">
                  <p className="text-sm font-medium text-ivory">
                    {apiKey
                      ? 'No matching businesses returned for this query'
                      : 'Waiting for Google Maps Platform connection'}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed">
                    {apiKey
                      ? 'Try broadening your keyword or switching to another Indian hub.'
                      : 'All displayed merchant records originate live from Google Maps Platform once enabled.'}
                  </p>
                </div>
              )}

              {!status.loading &&
                discoveredPlaces.map((place) => {
                  const isSelected = place.id === selectedPlaceId;
                  const isQueued = Boolean(crmQueueIds[place.id]);
                  return (
                    <article
                      key={place.id}
                      className={`p-4 transition-colors ${
                        isSelected ? 'bg-[#1d1c17]' : 'hover:bg-[#191919]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedPlaceId(place.id)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <h4 className="font-display text-sm font-bold text-ivory truncate">
                            {place.displayName}
                          </h4>
                          <p className="mt-1 text-xs text-sand line-clamp-2 leading-relaxed">
                            {place.formattedAddress}
                          </p>
                        </button>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-sm font-bold tabular-nums text-gold block">
                            {place.fitScore}
                          </span>
                          <span className="text-[11px] text-sand">{place.priorityTier}</span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-sand min-w-0 truncate">
                          {place.rating !== null ? (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-ivory">
                              <Star
                                className="w-3 h-3 text-gold fill-gold"
                                aria-hidden="true"
                              />
                              {place.rating.toFixed(1)}
                            </span>
                          ) : (
                            <span>Unrated</span>
                          )}
                          {place.userRatingCount !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {place.userRatingCount} reviews
                              </span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleQueuePlace(place)}
                          disabled={isQueued}
                          aria-label={
                            isQueued
                              ? `${place.displayName} queued in CRM`
                              : `Queue ${place.displayName} for WhatsApp CRM`
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isQueued
                              ? 'bg-emerald/15 text-emerald border border-emerald/30 cursor-default'
                              : 'border border-gold/40 bg-gold/10 text-gold hover:bg-gold hover:text-black'
                          }`}
                        >
                          {isQueued ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Queued</span>
                            </>
                          ) : (
                            <span>Queue CRM</span>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
