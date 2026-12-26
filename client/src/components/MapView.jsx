import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, Zap } from 'lucide-react';
import { formatINR } from '../utils/pricing.js';

const BENGALURU_CENTER = [12.953, 77.641];

export default function MapView({
  chargers,
  activeChargerId,
  onSelectCharger,
  onHoverCharger,
  pickMode = false,
  pickedCoords = null,
  onPickCoords = null,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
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

    // Clean light map tiles (CARTO Voyager) with OpenStreetMap fallback styling
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (pickMode && onPickCoords) {
      map.on('click', (e) => {
        onPickCoords({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      });
    }

    // Ensure crisp layout after modal/tab reveal
    setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.3;padding:2px 4px;">
          <div style="font-weight:700;color:#0f172a;">${charger.neighborhood}</div>
          <div style="color:#059669;font-weight:600;">${charger.connectorType} · ${charger.powerKw} kW</div>
        </div>`,
        { direction: 'top', offset: [0, -18], opacity: 0.96 }
      );

      marker.addTo(layer);
    });
  }, [chargers, activeChargerId, onSelectCharger, onHoverCharger, pickMode]);

  // Fit bounds when charger count changes (not on every hover)
  const chargersKey = chargers.map((c) => c.id).join(',');
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pickMode || chargers.length === 0) return;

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
    if (chargers.length > 0) {
      const bounds = L.latLngBounds(chargers.map((c) => [c.lat, c.lng]));
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
    } else {
      map.setView(BENGALURU_CENTER, 12);
    }
  };

  return (
    <div className="relative w-full h-full bg-[#e9f1ee] overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Overlay header pill */}
      {!pickMode ? (
        <div className="absolute top-3 left-3 z-[400] flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur shadow-md border border-slate-200/80 text-xs font-semibold text-slate-800">
            <Zap className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
            <span>{chargers.length} chargers on map</span>
          </div>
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
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-200 ring-1 ring-slate-400" />
            Busy now
          </span>
        </div>
      )}

      {/* Recenter button */}
      <button
        type="button"
        onClick={handleRecenter}
        title="Fit all chargers"
        className="absolute top-3 right-3 z-[400] p-2 rounded-full bg-white/95 hover:bg-white shadow-md border border-slate-200/80 text-slate-700 transition-colors"
      >
        <Crosshair className="w-4 h-4" />
      </button>
    </div>
  );
}
