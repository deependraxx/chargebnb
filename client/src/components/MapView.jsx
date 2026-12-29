import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, LocateFixed, Loader2 } from 'lucide-react';
import { formatINR } from '../utils/pricing.js';

const DEFAULT_CENTER = [26.8467, 80.9462]; // Lucknow fallback when no chargers/GPS yet

function buildPublicStationPopup(station, onHostNearby) {
  const wrap = document.createElement('div');
  wrap.className = 'chargebnb-station-popup';

  const header = document.createElement('div');
  header.className = 'csp-header';

  const badge = document.createElement('span');
  badge.className = 'csp-badge';
  badge.textContent = station.provider === 'ocm' ? 'Public · OCM' : 'Public · OSM';
  header.appendChild(badge);

  if (Number.isFinite(station.distanceKm)) {
    const dist = document.createElement('span');
    dist.className = 'csp-dist';
    dist.textContent = `${station.distanceKm} km`;
    header.appendChild(dist);
  }
  wrap.appendChild(header);

  const title = document.createElement('div');
  title.className = 'csp-title';
  title.textContent = station.title || 'Public EV Charging Station';
  wrap.appendChild(title);

  if (station.operator && station.operator !== station.title) {
    const op = document.createElement('div');
    op.className = 'csp-meta';
    op.textContent = station.operator;
    wrap.appendChild(op);
  }

  const specParts = [station.connectorType];
  if (station.powerKw) specParts.push(`${station.powerKw} kW`);
  const spec = document.createElement('div');
  spec.className = 'csp-spec';
  spec.textContent = specParts.filter(Boolean).join(' · ');
  wrap.appendChild(spec);

  if (station.address) {
    const addr = document.createElement('div');
    addr.className = 'csp-address';
    addr.textContent = station.address;
    wrap.appendChild(addr);
  }

  const actions = document.createElement('div');
  actions.className = 'csp-actions';

  const dirLink = document.createElement('a');
  dirLink.className = 'csp-dir-btn';
  dirLink.href = station.directionsUrl;
  dirLink.target = '_blank';
  dirLink.rel = 'noopener noreferrer';
  dirLink.textContent = 'Directions ↗';
  actions.appendChild(dirLink);

  if (onHostNearby) {
    const hostBtn = document.createElement('button');
    hostBtn.type = 'button';
    hostBtn.className = 'csp-host-btn';
    hostBtn.textContent = 'Host nearby?';
    hostBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onHostNearby();
    });
    actions.appendChild(hostBtn);
  }

  wrap.appendChild(actions);
  return wrap;
}

export default function MapView({
  chargers,
  publicStations = [],
  loadingPublicStations = false,
  stationFilter = 'all', // 'all' | 'hosts' | 'public'
  onStationFilterChange = null,
  onHostNearby = null,
  activeChargerId,
  onSelectCharger,
  onHoverCharger,
  userLocation = null,
  locating = false,
  onLocateUser = null,
  pickMode = false,
  pickedCoords = null,
  onPickCoords = null,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const publicLayerRef = useRef(null);
  const userLayerRef = useRef(null);
  const pickMarkerRef = useRef(null);

  const showHosts = stationFilter === 'all' || stationFilter === 'hosts';
  const showPublic = stationFilter === 'all' || stationFilter === 'public';

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter =
      pickMode && pickedCoords ? [pickedCoords.lat, pickedCoords.lng] : DEFAULT_CENTER;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: pickMode ? 13 : 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Keyless OpenStreetMap primary tiles (no API key required)
    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Fallback to Esri World Street Map if OSM tiles fail
    let switchedToFallback = false;
    osmLayer.on('tileerror', () => {
      if (switchedToFallback) return;
      switchedToFallback = true;
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxZoom: 19,
        }
      ).addTo(map);
    });

    publicLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (pickMode && onPickCoords) {
      map.on('click', (e) => {
        onPickCoords({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      });
    }

    // Re-measure map whenever container resizes or becomes visible (e.g. List/Map tab switch)
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    if (resizeObserver && mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    const t1 = setTimeout(() => map.invalidateSize(), 120);
    const t2 = setTimeout(() => map.invalidateSize(), 450);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render live user GPS marker + accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!userLocation?.lat || !userLocation?.lng) return;

    if (userLocation.accuracy && userLocation.accuracy < 5000) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: Math.max(40, userLocation.accuracy),
        color: '#2563eb',
        weight: 1,
        opacity: 0.35,
        fillColor: '#3b82f6',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(layer);
    }

    const userIcon = L.divIcon({
      className: 'chargebnb-user-dot-wrap',
      html: '<div class="chargebnb-user-dot"></div>',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    L.marker([userLocation.lat, userLocation.lng], {
      icon: userIcon,
      zIndexOffset: 1500,
    })
      .bindTooltip(
        `<div style="font-size:11px;font-weight:700;color:#1d4ed8;">Your live location${
          userLocation.accuracy ? ` (±${userLocation.accuracy}m)` : ''
        }</div>`,
        { direction: 'top', offset: [0, -14] }
      )
      .addTo(layer);

    if (!pickMode) {
      map.flyTo([userLocation.lat, userLocation.lng], Math.max(map.getZoom(), 13), {
        duration: 0.7,
      });
    }
  }, [userLocation, pickMode]);

  // Render subtle public EV charging station markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = publicLayerRef.current;
    if (!map || !layer || pickMode) return;

    layer.clearLayers();
    if (!showPublic) return;

    publicStations.forEach((station) => {
      const icon = L.divIcon({
        className: 'chargebnb-pin-wrapper',
        html: '<div class="chargebnb-public-pin" aria-label="Public charging station">⚡</div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([station.lat, station.lng], {
        icon,
        zIndexOffset: -50,
      });

      marker.bindTooltip(`${station.title} · Public`, {
        className: 'chargebnb-tooltip',
        direction: 'top',
        offset: [0, -14],
        opacity: 1,
      });

      marker.bindPopup(() => buildPublicStationPopup(station, onHostNearby), {
        closeButton: true,
        maxWidth: 260,
      });

      marker.addTo(layer);
    });
  }, [publicStations, showPublic, pickMode, onHostNearby]);

  // Render ChargeBnB host charger price markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer || pickMode) return;

    layer.clearLayers();
    if (!showHosts) return;

    chargers.forEach((charger) => {
      const isActive = charger.id === activeChargerId;
      const icon = L.divIcon({
        className: 'chargebnb-pin-wrapper',
        html: `<div class="chargebnb-pin ${isActive ? 'active' : ''} ${
          charger.availableNow ? '' : 'unavailable'
        }">${formatINR(charger.pricePerHour)}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([charger.lat, charger.lng], {
        icon,
        zIndexOffset: isActive ? 1000 : 100,
      });

      marker.on('mouseover', () => onHoverCharger?.(charger.id));
      marker.on('mouseout', () => onHoverCharger?.(null));
      marker.on('click', () => {
        onSelectCharger?.(charger);
      });

      const distLabel = charger.distanceIsLive ? ` · ${charger.distanceKm} km` : '';
      marker.bindTooltip(
        `${charger.neighborhood} · ${charger.powerKw} kW${distLabel}`,
        {
          className: 'chargebnb-tooltip',
          direction: 'top',
          offset: [0, -16],
          opacity: 1,
        }
      );

      marker.addTo(layer);
    });
  }, [chargers, showHosts, activeChargerId, onSelectCharger, onHoverCharger, pickMode]);

  // Fit bounds when charger count changes (skip when user location zoomed in)
  const chargersKey = chargers.map((c) => c.id).join(',');
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pickMode || chargers.length === 0 || userLocation) return;

    const bounds = L.latLngBounds(chargers.map((c) => [c.lat, c.lng]));
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chargersKey, pickMode]);

  // Pick mode marker (for Host onboarding)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickMode || !pickedCoords) return;

    if (pickMarkerRef.current) {
      pickMarkerRef.current.setLatLng([pickedCoords.lat, pickedCoords.lng]);
      map.panTo([pickedCoords.lat, pickedCoords.lng], { animate: true });
    } else {
      const icon = L.divIcon({
        className: 'chargebnb-pin-wrapper',
        html: `<div class="chargebnb-pin active"><span>📍</span><span>Your Charger</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      pickMarkerRef.current = L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon,
        draggable: true,
      }).addTo(map);
      pickMarkerRef.current.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        onPickCoords?.({
          lat: Number(pos.lat.toFixed(5)),
          lng: Number(pos.lng.toFixed(5)),
        });
      });
    }
  }, [pickMode, pickedCoords, onPickCoords]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (pickMode && pickedCoords) {
      map.setView([pickedCoords.lat, pickedCoords.lng], 14);
      return;
    }
    const points = [];
    if (showHosts) {
      chargers.forEach((c) => points.push([c.lat, c.lng]));
    }
    if (showPublic) {
      publicStations.forEach((s) => points.push([s.lat, s.lng]));
    }
    if (userLocation?.lat && userLocation?.lng) {
      points.push([userLocation.lat, userLocation.lng]);
    }
    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 14 });
    } else {
      map.setView(DEFAULT_CENTER, 12);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[420px] bg-slate-100 overflow-hidden">
      <div
        ref={mapContainerRef}
        className="w-full h-full z-0"
        style={{ minHeight: '420px' }}
      />

      {/* Minimal Overlay Pills */}
      {!pickMode ? (
        <div className="absolute top-3.5 left-3.5 z-[400] flex flex-wrap items-center gap-1.5">
          {onStationFilterChange && (
            <div
              className="inline-flex items-center p-0.5 rounded-full bg-white/90 backdrop-blur-md shadow-xs border border-slate-200/80 text-[11px] font-medium"
              role="group"
              aria-label="Map marker filter"
            >
              {[
                { key: 'all', label: 'All' },
                { key: 'hosts', label: `Hosts (${chargers.length})` },
                {
                  key: 'public',
                  label: loadingPublicStations
                    ? 'Public…'
                    : `Public (${publicStations.length})`,
                },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onStationFilterChange(opt.key)}
                  className={`px-2.5 py-1 rounded-full transition-colors tabular-nums ${
                    stationFilter === opt.key
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {userLocation && (
            <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/90 backdrop-blur-md shadow-xs border border-slate-200/80 text-[10.5px] font-medium text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              GPS
            </div>
          )}
        </div>
      ) : (
        <div className="absolute top-3.5 left-3.5 z-[400] px-3 py-1 rounded-full bg-slate-900/85 text-white text-[11px] font-medium backdrop-blur-md">
          Click or drag pin
        </div>
      )}

      {/* Minimal combined action pill */}
      <div className="absolute top-3.5 right-3.5 z-[400] flex flex-col rounded-full bg-white/90 backdrop-blur-md shadow-xs border border-slate-200/80 overflow-hidden">
        <button
          type="button"
          onClick={handleRecenter}
          title="Fit all chargers"
          aria-label="Fit all chargers"
          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 transition-colors"
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>

        {!pickMode && onLocateUser && (
          <button
            type="button"
            onClick={onLocateUser}
            disabled={locating}
            title={userLocation ? 'Refresh live location' : 'My location'}
            aria-label="My location"
            className={`p-2 border-t border-slate-200/80 transition-colors ${
              userLocation
                ? 'text-emerald-600 bg-emerald-50/70 hover:bg-emerald-50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
            }`}
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
