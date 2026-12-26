import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, Zap, LocateFixed, Loader2 } from 'lucide-react';
import { formatINR } from '../utils/pricing.js';

const BENGALURU_CENTER = [12.953, 77.641];

export default function MapView({
  chargers,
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
  const userLayerRef = useRef(null);
  const pickMarkerRef = useRef(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter =
      pickMode && pickedCoords ? [pickedCoords.lat, pickedCoords.lng] : BENGALURU_CENTER;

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

  // Render charger price markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer || pickMode) return;

    layer.clearLayers();

    chargers.forEach((charger) => {
      const isActive = charger.id === activeChargerId;
      const icon = L.divIcon({
        className: 'chargebnb-pin-wrapper',
        html: `<div class="chargebnb-pin ${isActive ? 'active' : ''} ${
          charger.availableNow ? '' : 'unavailable'
        }"><span>⚡</span><span>${formatINR(charger.pricePerHour)}</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([charger.lat, charger.lng], {
        icon,
        zIndexOffset: isActive ? 1000 : 0,
      });

      marker.on('mouseover', () => onHoverCharger?.(charger.id));
      marker.on('mouseout', () => onHoverCharger?.(null));
      marker.on('click', () => {
        onSelectCharger?.(charger);
      });

      const distLabel = charger.distanceIsLive ? ` · ${charger.distanceKm} km away` : '';
      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.3;padding:2px 4px;">
          <div style="font-weight:700;color:#0f172a;">${charger.neighborhood}${distLabel}</div>
          <div style="color:#059669;font-weight:600;">${charger.connectorType} · ${charger.powerKw} kW</div>
        </div>`,
        { direction: 'top', offset: [0, -18], opacity: 0.96 }
      );

      marker.addTo(layer);
    });
  }, [chargers, activeChargerId, onSelectCharger, onHoverCharger, pickMode]);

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
    const points = chargers.map((c) => [c.lat, c.lng]);
    if (userLocation?.lat && userLocation?.lng) {
      points.push([userLocation.lat, userLocation.lng]);
    }
    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 14 });
    } else {
      map.setView(BENGALURU_CENTER, 12);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[420px] bg-[#e9f1ee] overflow-hidden">
      <div
        ref={mapContainerRef}
        className="w-full h-full z-0"
        style={{ minHeight: '420px' }}
      />

      {/* Overlay header pill */}
      {!pickMode ? (
        <div className="absolute top-3 left-3 z-[400] flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur shadow-md border border-slate-200/80 text-xs font-semibold text-slate-800">
            <Zap className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
            <span>{chargers.length} chargers on map</span>
          </div>
          {userLocation && (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-blue-600 text-white shadow-md text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Live GPS
            </div>
          )}
        </div>
      ) : (
        <div className="absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-full bg-slate-900/90 text-white text-xs font-medium shadow">
          Click map or drag pin to place charger location
        </div>
      )}

      {/* Legend */}
      {!pickMode && (
        <div className="absolute bottom-4 left-3 z-[400] hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur shadow border border-slate-200/80 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white ring-1 ring-slate-400" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
            Selected
          </span>
          {userLocation && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              You
            </span>
          )}
        </div>
      )}

      {/* Top-right map action buttons */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRecenter}
          title="Fit all chargers"
          className="p-2 rounded-full bg-white/95 hover:bg-white shadow-md border border-slate-200/80 text-slate-700 transition-colors"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        {!pickMode && onLocateUser && (
          <button
            type="button"
            onClick={onLocateUser}
            disabled={locating}
            title={userLocation ? 'Refresh live location' : 'Center on my location'}
            className={`p-2 rounded-full shadow-md border transition-colors ${
              userLocation
                ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                : 'bg-white/95 hover:bg-white text-slate-700 border-slate-200/80'
            }`}
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
