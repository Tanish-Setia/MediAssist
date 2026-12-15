
const GEOAPIFY_URL = 'https://api.geoapify.com/v2/places';
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';

const nearbyCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function isValidCoordinate(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 && lat <= 90 &&
    lon >= -180 && lon <= 180
  );
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = value => value * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
    Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizePlace(feature, userLat, userLon) {
  const p = feature.properties || {};

  const latitude = Number(p.lat);
  const longitude = Number(p.lon);

  if (!isValidCoordinate(latitude, longitude)) {
    return null;
  }

  const distanceKm = haversineKm(
    userLat, userLon, latitude, longitude
  );

  const categories = p.categories || [];

  return {
    id: p.place_id || `geoapify-${latitude}-${longitude}`,
    name: p.name || p.address_line1 || 'Unnamed pharmacy',
    category: categories.includes('healthcare.pharmacy')
      ? 'pharmacy'
      : 'chemist',
    address: p.formatted ||
      [p.address_line1, p.address_line2].filter(Boolean).join(', ') ||
      'Address not available',
    phone: p.datasource?.raw?.phone ||
      p.datasource?.raw?.['contact:phone'] || '',
    latitude,
    longitude,
    coordinates: {
      latitude,
      longitude
    },
    distanceKm: Number(distanceKm.toFixed(2)),
    distance: `${distanceKm.toFixed(1)} km straight-line`,
    source: 'Geoapify',
    osmUrl: ''
  };
}

async function findNearbyPlaces({
  latitude,
  longitude,
  radius = 10000,
  category = 'pharmacy'
}) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const distance = Math.min(
    Math.max(Number(radius) || 10000, 250),
    20000
  );

  if (!isValidCoordinate(lat, lon)) {
    const error = new Error(
      'Valid latitude and longitude are required.'
    );
    error.status = 400;
    throw error;
  }

  const apiKey = process.env.GEOAPIFY_API_KEY;

  if (!apiKey) {
    const error = new Error(
      'Geoapify API key is missing. Check server/.env.'
    );
    error.status = 500;
    throw error;
  }

  const cacheKey =
    `${lat.toFixed(4)}:${lon.toFixed(4)}:${distance}:${category}`;

  const cached = nearbyCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.places;
  }

  let categories;

  if (category === 'pharmacy') {
    categories = [
      'healthcare.pharmacy',
      'commercial.health_and_beauty.pharmacy'
    ];
  } else if (category === 'medical') {
    categories = [
      'healthcare',
      'healthcare.hospital'
    ];
  } else {
    categories = [
      'healthcare',
      'healthcare.pharmacy',
      'healthcare.hospital',
      'commercial.health_and_beauty.pharmacy'
    ];
  }

  const params = new URLSearchParams({
    categories: categories.join(','),
    filter: `circle:${lon},${lat},${distance}`,
    bias: `proximity:${lon},${lat}`,
    limit: '100',
    lang: 'en',
    apiKey
  });

  const url = `${GEOAPIFY_URL}?${params.toString()}`;

  let response;

  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      },
      signal: AbortSignal.timeout(20000)
    });
  } catch (err) {
    const error = new Error(
      'Unable to connect to Geoapify. Check your internet connection.'
    );
    error.status = 503;
    throw error;
  }

  if (!response.ok) {
    const responseText = await response.text();

    console.error(
      'Geoapify API error:',
      response.status,
      responseText
    );

    const error = new Error(
      response.status === 401 || response.status === 403
        ? 'Geoapify API key is invalid or not authorized.'
        : response.status === 429
          ? 'Geoapify request limit reached. Please try again later.'
          : `Geoapify returned HTTP ${response.status}.`
    );

    error.status = response.status;
    throw error;
  }

  const data = await response.json();

  if (!Array.isArray(data.features)) {
    const error = new Error(
      'Geoapify returned an unexpected response.'
    );
    error.status = 502;
    throw error;
  }

  const places = data.features
    .map(feature => normalizePlace(feature, lat, lon))
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  nearbyCache.set(cacheKey, {
    places,
    expiresAt: Date.now() + CACHE_TTL_MS
  });

  if (nearbyCache.size > 100) {
    const oldestKey = nearbyCache.keys().next().value;
    nearbyCache.delete(oldestKey);
  }

  return places;
}

// Existing OSRM routing functionality is preserved.
async function getDrivingRoute({
  startLat,
  startLon,
  endLat,
  endLon
}) {
  const values = [
    startLat, startLon, endLat, endLon
  ].map(Number);

  const [fromLat, fromLon, toLat, toLon] = values;

  if (
    !isValidCoordinate(fromLat, fromLon) ||
    !isValidCoordinate(toLat, toLon)
  ) {
    const error = new Error(
      'Valid start and destination coordinates are required.'
    );
    error.status = 400;
    throw error;
  }

  const url =
    `${OSRM_URL}/${fromLon},${fromLat};${toLon},${toLat}` +
    '?overview=full&geometries=geojson&steps=false';

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'MediAssist/1.0 (route lookup)'
    },
    signal: AbortSignal.timeout(20000)
  });

  if (!response.ok) {
    const error = new Error(
      `Routing service returned ${response.status}.`
    );
    error.status = 502;
    throw error;
  }

  const data = await response.json();

  if (data.code !== 'Ok' || !data.routes?.length) {
    const error = new Error(
      'No driving route could be found.'
    );
    error.status = 404;
    throw error;
  }

  const route = data.routes[0];

  return {
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    distanceKm: Number((route.distance / 1000).toFixed(2)),
    durationMinutes: Math.round(route.duration / 60),
    coordinates: route.geometry.coordinates.map(
      ([lon, lat]) => [lat, lon]
    )
  };
}

module.exports = {
  findNearbyPlaces,
  getDrivingRoute
};
