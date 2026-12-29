import { createTTLCache } from './cache.js';
import { config } from './config.js';

const stationsCache = createTTLCache({ ttlMs: 20 * 60 * 1000, maxEntries: 200 });
const UPSTREAM_TIMEOUT_MS = 7000;
const MAX_STATIONS = 30;

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function buildDirectionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

function inferConnectorFromOsmTags(tags = {}) {
  const parts = [];
  if (tags['socket:type2_combo'] || tags['socket:ccs']) parts.push('CCS2');
  if (tags['socket:type2']) parts.push('Type 2');
  if (tags['socket:chademo']) parts.push('CHAdeMO');
  if (tags['socket:type1']) parts.push('Type 1');
  if (tags['socket:schuko'] || tags['socket:indian_3_pin'] || tags['socket:bs546']) {
    parts.push('15A / 2W');
  }
  if (tags['socket:gbt']) parts.push('GB/T');
  return parts.length > 0 ? parts.slice(0, 2).join(' · ') : 'Public EV Socket';
}

function parsePowerKw(raw) {
  if (!raw) return null;
  const match = String(raw).match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function parseOverpassElements(elements, originLat, originLng) {
  const seen = new Set();
  const list = [];

  for (const el of elements || []) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const tags = el.tags || {};
    const title = (tags.name || tags.brand || tags.operator || 'Public EV Charging Station').trim();
    const dedupeKey = `${lat.toFixed(4)}:${lng.toFixed(4)}:${title.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const addrParts = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
    const powerKw =
      parsePowerKw(tags['socket:type2_combo:output']) ||
      parsePowerKw(tags['socket:type2:output']) ||
      parsePowerKw(tags.capacity_kw) ||
      parsePowerKw(tags.output);

    list.push({
      id: `osm-${el.type || 'node'}-${el.id}`,
      source: 'public',
      provider: 'osm',
      title,
      operator: (tags.operator || tags.brand || tags.network || '').trim() || 'Public network',
      address: addrParts.join(', ') || (tags.description || '').trim() || 'Nearby public station',
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      connectorType: inferConnectorFromOsmTags(tags),
      powerKw,
      access: tags.access || 'public',
      fee: tags.fee || '',
      openingHours: tags.opening_hours || '',
      distanceKm: haversineKm(originLat, originLng, lat, lng),
      directionsUrl: buildDirectionsUrl(lat, lng),
    });
  }

  return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, MAX_STATIONS);
}

export function parseOcmPois(pois, originLat, originLng) {
  const list = [];
  for (const poi of pois || []) {
    const info = poi.AddressInfo;
    if (!info || !Number.isFinite(info.Latitude) || !Number.isFinite(info.Longitude)) continue;

    const conns = Array.isArray(poi.Connections) ? poi.Connections : [];
    const connTitles = [
      ...new Set(
        conns
          .map((c) => c.ConnectionType?.Title)
          .filter(Boolean)
          .map((s) => s.replace(/\s*\(.*?\)\s*/g, '').trim())
      ),
    ];
    const maxPower = conns.reduce(
      (max, c) => (Number(c.PowerKW) > max ? Number(c.PowerKW) : max),
      0
    );
    const addrParts = [info.AddressLine1, info.Town, info.StateOrProvince].filter(Boolean);

    list.push({
      id: `ocm-${poi.ID}`,
      source: 'public',
      provider: 'ocm',
      title: (info.Title || 'Public EV Charging Station').trim(),
      operator: (poi.OperatorInfo?.Title || '').trim() || 'Public network',
      address: addrParts.join(', ') || 'Nearby public station',
      lat: Number(info.Latitude.toFixed(6)),
      lng: Number(info.Longitude.toFixed(6)),
      connectorType: connTitles.slice(0, 2).join(' · ') || 'Public EV Socket',
      powerKw: maxPower > 0 ? maxPower : null,
      access: poi.UsageType?.Title || 'Public',
      fee: poi.UsageCost || '',
      openingHours: '',
      distanceKm: haversineKm(originLat, originLng, info.Latitude, info.Longitude),
      directionsUrl: buildDirectionsUrl(info.Latitude, info.Longitude),
    });
  }

  return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, MAX_STATIONS);
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'ChargeBnB/1.0 (https://chargebnb.onrender.com)',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromOpenChargeMap(lat, lng, radiusKm) {
  const url = new URL('https://api.openchargemap.io/v3/poi/');
  url.searchParams.set('output', 'json');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lng));
  url.searchParams.set('distance', String(radiusKm));
  url.searchParams.set('distanceunit', 'KM');
  url.searchParams.set('maxresults', String(MAX_STATIONS));
  url.searchParams.set('compact', 'true');
  url.searchParams.set('verbose', 'false');
  url.searchParams.set('key', config.ocmApiKey);

  const res = await fetchWithTimeout(url.toString());
  if (!res.ok) throw new Error(`OCM HTTP ${res.status}`);
  const data = await res.json();
  return parseOcmPois(Array.isArray(data) ? data : [], lat, lng);
}

async function fetchFromOverpass(lat, lng, radiusKm) {
  const radiusMeters = Math.round(radiusKm * 1000);
  const query = `[out:json][timeout:6];(nwr["amenity"="charging_station"](around:${radiusMeters},${lat},${lng}););out center tags ${MAX_STATIONS};`;
  const res = await fetchWithTimeout('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
  const data = await res.json();
  return parseOverpassElements(data?.elements || [], lat, lng);
}

export async function getNearbyPublicStations({ lat, lng, radiusKm = 12 }) {
  const safeRadius = Math.max(1, Math.min(50, Number(radiusKm) || 12));
  // Round coords to ~1.1km grid cells for high cache hit rate
  const cellKey = `${lat.toFixed(2)}:${lng.toFixed(2)}:${Math.round(safeRadius)}`;
  const cached = stationsCache.get(cellKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  let stations = [];
  let provider = 'none';

  // Prefer Open Charge Map when configured (richer connector/kW metadata)
  if (config.ocmApiKey) {
    try {
      stations = await fetchFromOpenChargeMap(lat, lng, safeRadius);
      provider = 'ocm';
    } catch (err) {
      console.warn('[stations] Open Charge Map failed, falling back to OSM:', err.message);
    }
  }

  // Automatic keyless fallback to OpenStreetMap Overpass API
  if (provider === 'none') {
    try {
      stations = await fetchFromOverpass(lat, lng, safeRadius);
      provider = 'osm';
    } catch (err) {
      console.warn('[stations] Overpass API unavailable:', err.message);
      return {
        stations: [],
        provider: 'unavailable',
        cached: false,
        warning: 'Public station feed is temporarily busy. ChargeBnB host chargers are unaffected.',
      };
    }
  }

  const result = { stations, provider, radiusKm: safeRadius };
  stationsCache.set(cellKey, result);
  return { ...result, cached: false };
}
