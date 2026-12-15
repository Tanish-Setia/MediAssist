const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter'
];
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';

// Keep successful results for 10 minutes and briefly suppress repeat failures.
// This protects shared public Overpass instances from duplicate requests.
const nearbyCache = new Map();
const inFlightRequests = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
const FAILURE_CACHE_TTL_MS = 20 * 1000;
const OVERPASS_TIMEOUT_MS = 15000;

function isValidCoordinate(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = value => value * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildOverpassQuery(lat, lon, radius, category) {
  const tags = category === 'pharmacy'
    ? [['amenity', 'pharmacy'], ['shop', 'chemist']]
    : category === 'medical'
      ? [['amenity', 'hospital'], ['amenity', 'clinic'], ['amenity', 'doctors'], ['amenity', 'dentist']]
      : [['amenity', 'hospital'], ['amenity', 'clinic'], ['amenity', 'doctors'], ['amenity', 'dentist'], ['amenity', 'pharmacy'], ['shop', 'chemist']];

  const statements = tags.flatMap(([key, value]) => [
    `node["${key}"="${value}"](around:${radius},${lat},${lon});`,
    `way["${key}"="${value}"](around:${radius},${lat},${lon});`,
    `relation["${key}"="${value}"](around:${radius},${lat},${lon});`
  ]);

  return `[out:json][timeout:20];\n(\n${statements.join('\n')}\n);\nout center tags;`;
}

function normalizePlace(element, userLat, userLon) {
  const tags = element.tags || {};
  const latitude = element.lat ?? element.center?.lat;
  const longitude = element.lon ?? element.center?.lon;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const amenity = tags.amenity || tags.shop || 'medical';
  const addressParts = [
    tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'],
    tags['addr:city'], tags['addr:postcode']
  ].filter(Boolean);
  const distanceKm = haversineKm(userLat, userLon, latitude, longitude);
  const specialties = [
    tags.healthcare,
    tags.emergency ? `Emergency: ${tags.emergency}` : null,
    tags['healthcare:speciality']
  ].filter(Boolean);

  return {
    id: `osm-${element.type}-${element.id}`,
    osmType: element.type,
    osmId: element.id,
    name: tags.name || tags.brand || (amenity === 'pharmacy' || amenity === 'chemist' ? 'Unnamed pharmacy' : 'Unnamed medical facility'),
    category: amenity,
    address: tags['addr:full'] || addressParts.join(', ') || 'Address not listed in OpenStreetMap',
    phone: tags.phone || tags['contact:phone'] || '',
    latitude,
    longitude,
    coordinates: { latitude, longitude },
    specialties: specialties.length ? specialties : [amenity.replace(/^\w/, c => c.toUpperCase())],
    distanceKm: Number(distanceKm.toFixed(2)),
    distance: `${distanceKm.toFixed(1)} km straight-line`,
    source: 'OpenStreetMap',
    osmUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryOverpass(endpoint, query) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'User-Agent': 'MediAssist/1.0 (nearby healthcare discovery)'
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS)
  });

  if (!response.ok) {
    const error = new Error(`Overpass returned HTTP ${response.status}`);
    error.status = response.status;
    error.retryable = [429, 500, 502, 503, 504].includes(response.status);
    throw error;
  }

  const data = await response.json();
  if (!Array.isArray(data.elements)) {
    throw new Error('Overpass returned an unexpected response format.');
  }
  return data;
}

async function fetchFromAvailableOverpass(query) {
  const failures = [];

  for (let index = 0; index < OVERPASS_ENDPOINTS.length; index += 1) {
    const endpoint = OVERPASS_ENDPOINTS[index];
    try {
      return await queryOverpass(endpoint, query);
    } catch (error) {
      const timedOut = error.name === 'TimeoutError' || error.name === 'AbortError';
      const retryable = error.retryable || timedOut || !Number.isInteger(error.status);
      failures.push(`${new URL(endpoint).host}: ${error.message}`);

      // Don't send the same invalid query to every mirror.
      if (!retryable) break;
      if (index < OVERPASS_ENDPOINTS.length - 1) await sleep(500 * (index + 1));
    }
  }

  const error = new Error(
    `Nearby pharmacy data is temporarily unavailable from the public OpenStreetMap services. ${failures.join(' | ')}`
  );
  error.status = 503;
  throw error;
}

async function findNearbyPlaces({ latitude, longitude, radius = 5000, category = 'all' }) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const distance = Math.min(Math.max(Number(radius) || 5000, 250), 20000);

  if (!isValidCoordinate(lat, lon)) {
    const error = new Error('Valid latitude and longitude are required.');
    error.status = 400;
    throw error;
  }

  const cacheKey = `${lat.toFixed(3)}:${lon.toFixed(3)}:${distance}:${category}`;
  const cached = nearbyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (cached.error) throw cached.error;
    return cached.places;
  }

  if (inFlightRequests.has(cacheKey)) return inFlightRequests.get(cacheKey);

  const request = (async () => {
    try {
      const query = buildOverpassQuery(lat, lon, distance, category);
      const data = await fetchFromAvailableOverpass(query);
      const places = data.elements
        .map(element => normalizePlace(element, lat, lon))
        .filter(Boolean)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      nearbyCache.set(cacheKey, { places, expiresAt: Date.now() + CACHE_TTL_MS });
      return places;
    } catch (error) {
      nearbyCache.set(cacheKey, { error, expiresAt: Date.now() + FAILURE_CACHE_TTL_MS });
      throw error;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, request);
  return request;
}

async function getDrivingRoute({ startLat, startLon, endLat, endLon }) {
  const values = [startLat, startLon, endLat, endLon].map(Number);
  const [fromLat, fromLon, toLat, toLon] = values;
  if (!isValidCoordinate(fromLat, fromLon) || !isValidCoordinate(toLat, toLon)) {
    const error = new Error('Valid start and destination coordinates are required.');
    error.status = 400;
    throw error;
  }

  const url = `${OSRM_URL}/${fromLon},${fromLat};${toLon},${toLat}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'MediAssist/1.0 (route lookup)' },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    const error = new Error(`Routing service returned ${response.status}.`);
    error.status = 502;
    throw error;
  }

  const data = await response.json();
  if (data.code !== 'Ok' || !data.routes?.length) {
    const error = new Error('No driving route could be found for these coordinates.');
    error.status = 404;
    throw error;
  }

  const route = data.routes[0];
  return {
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    distanceKm: Number((route.distance / 1000).toFixed(2)),
    durationMinutes: Math.round(route.duration / 60),
    coordinates: route.geometry.coordinates.map(([lon, lat]) => [lat, lon])
  };
}

module.exports = { findNearbyPlaces, getDrivingRoute };