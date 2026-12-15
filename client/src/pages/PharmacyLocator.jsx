import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import MapContainer from '../components/MapContainer';
import { Pill, Search, MapPin, Star, Phone, Compass, AlertCircle } from 'lucide-react';

const PRESETS = [
  { name: 'Chandigarh', lat: 30.7333, lon: 76.7794 },
  { name: 'Rajpura', lat: 30.4833, lon: 76.5933 },
  { name: 'Ambala', lat: 30.3782, lon: 76.7767 },
  { name: 'New York', lat: 40.7128, lon: -74.0060 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
  { name: 'Bangalore', lat: 12.9716, lon: 77.5946 }
];

const PharmacyLocator = () => {
  const { api } = useAuth();
  const navigate = useNavigate();

  // Default coordinate (San Francisco center)
  const [coords, setCoords] = useState({ latitude: 30.7333, longitude: 76.7794 });
  const [radius, setRadius] = useState(10000); // 10km
  const [pharmacies, setPharmacies] = useState([]);
  const [osmPharmacies, setOsmPharmacies] = useState([]);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmError, setOsmError] = useState('');
  const [selectedRoute, setSelectedRoute] = useState([]);
  const [routeInfo, setRouteInfo] = useState(null);
  const [routingId, setRoutingId] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [loading, setLoading] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState('');

  // Fetch pharmacies near coords
  const fetchPharmacies = async (lat, lon, rad) => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/pharmacies/nearby', {
        params: {
          latitude: lat,
          longitude: lon,
          maxDistance: rad
        }
      });
      setPharmacies(response.data);
    } catch (err) {
      console.error(err);
      setError('Could not locate nearby pharmacies. Please verify backend connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    // Debounce location/radius changes so rapid UI updates do not trigger
    // multiple expensive Overpass searches.
    const timer = setTimeout(async () => {
      fetchPharmacies(coords.latitude, coords.longitude, radius);
      setOsmLoading(true);
      setOsmError('');

      try {
        const response = await api.get('/locations/nearby', {
          params: {
            latitude: coords.latitude,
            longitude: coords.longitude,
            radius,
            category: 'pharmacy'
          }
        });
        if (!cancelled) setOsmPharmacies(response.data.places || []);
      } catch (err) {
        console.warn('Could not fetch OpenStreetMap pharmacies:', err.message);
        if (!cancelled) {
          setOsmError(err.response?.data?.error || 'Nearby community pharmacy data is temporarily unavailable.');
        }
      } finally {
        if (!cancelled) setOsmLoading(false);
      }
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [coords.latitude, coords.longitude, radius, api]);

  const handleDirections = async (place) => {
    setRoutingId(place.id);
    setRouteError('');
    try {
      const response = await api.get('/locations/route', {
        params: {
          startLat: coords.latitude,
          startLon: coords.longitude,
          endLat: place.latitude,
          endLon: place.longitude
        }
      });
      setSelectedRoute(response.data.route.coordinates || []);
      setRouteInfo({
        name: place.name,
        distanceKm: response.data.route.distanceKm,
        durationMinutes: response.data.route.durationMinutes
      });
    } catch (err) {
      setRouteError(err.response?.data?.error || 'Could not calculate directions right now.');
      setSelectedRoute([]);
      setRouteInfo(null);
    } finally {
      setRoutingId(null);
    }
  };

  // Handle GPS location lookup
  const handleGPSDetect = () => {
    setDetecting(true);
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation not supported by browser.');
      setDetecting(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const detected = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        setCoords(detected);
        setDetecting(false);
      },
      (err) => {
        console.warn('Geolocation error', err);
        setError('GPS permission denied. Please choose a city preset below.');
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  // Convert pharmacy records to MapContainer markers format
  const mapMarkers = [
    {
      latitude: coords.latitude,
      longitude: coords.longitude,
      title: 'Your Location',
      description: 'Searching pharmacies around this point.',
      isUser: true
    },
    ...pharmacies.map(p => ({
      latitude: p.location.coordinates[1],
      longitude: p.location.coordinates[0],
      title: p.name,
      description: `${p.address} • Rating: ${p.rating}★`,
      type: 'pharmacy',
      id: p._id || p.id
    })),
    ...osmPharmacies.map(p => ({
      latitude: p.latitude,
      longitude: p.longitude,
      title: p.name,
      description: `${p.address} • OpenStreetMap listing`,
      type: 'pharmacy',
      id: p.id
    }))
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-10rem)]">
        
        {/* Left column: List and Controls */}
        <div className="w-full lg:w-[40%] flex flex-col h-full bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium overflow-hidden">
          <div className="shrink-0">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Pill className="text-emerald-500 w-5 h-5" />
              Locate Nearby Pharmacies
            </h1>
            <p className="text-xs text-slate-500 font-semibold mt-1">
              Select or detect a coordinate center to discover local drugstores.
            </p>

            {/* Geolocation Controls */}
            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                <button
                  onClick={handleGPSDetect}
                  disabled={detecting}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 bg-primary-50 hover:bg-primary-100/80 text-primary-700 disabled:opacity-50 text-xs font-bold rounded-2xl border border-primary-200 transition-all shadow-sm"
                >
                  <Compass className={`w-4 h-4 ${detecting ? 'animate-spin' : ''}`} />
                  {detecting ? 'Accessing GPS...' : 'Detect My GPS'}
                </button>

                <select
                  value={radius}
                  onChange={(e) => setRadius(parseInt(e.target.value))}
                  className="bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-2xl px-3 py-2 outline-none focus:border-primary-500 transition-all"
                >
                  <option value={5000}>5 km Range</option>
                  <option value={10000}>10 km Range</option>
                  <option value={20000}>20 km Range</option>

                </select>
              </div>

              {/* City Presets selection */}
              <div className="flex flex-wrap gap-1.5 items-center bg-slate-50 p-2 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase ml-1">Cities:</span>
                {PRESETS.map((city) => {
                  const isSel = Math.abs(coords.latitude - city.lat) < 0.01;
                  return (
                    <button
                      key={city.name}
                      onClick={() => setCoords({ latitude: city.lat, longitude: city.lon })}
                      className={`text-xs px-2.5 py-1 rounded-xl font-medium transition-all ${
                        isSel 
                          ? 'bg-primary-500 text-white shadow-sm' 
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {city.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <hr className="my-4 border-slate-100 shrink-0" />

          {/* Pharmacy Cards List Container */}
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className="h-48 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : pharmacies.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center text-slate-400 px-4">
                <MapPin className="w-8 h-8 text-slate-300 mb-2" />
                <p className="text-xs font-semibold">No pharmacies found in this range.</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Try expanding the range filter or selecting another preset city.</p>
              </div>
            ) : (
              pharmacies.map((pharmacy) => (
                <div
                  key={pharmacy._id || pharmacy.id}
                  onClick={() => navigate(`/pharmacies/${pharmacy._id || pharmacy.id}`)}
                  className="p-4 border border-slate-100 hover:border-primary-200 bg-slate-50/50 hover:bg-white rounded-2xl cursor-pointer hover:shadow-premium transition-all duration-200 group flex justify-between items-start"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-primary-600 transition-colors">
                      {pharmacy.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate max-w-[200px]">{pharmacy.address}</span>
                    </div>
                    {pharmacy.distance !== undefined && (
                      <span className="inline-block text-[10px] bg-slate-100 text-slate-600 font-extrabold px-2 py-0.5 rounded border border-slate-200 mt-1.5">
                        Distance: {(pharmacy.distance / 1000).toFixed(2)} km
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="flex items-center gap-0.5 bg-amber-50 text-amber-600 text-xs font-extrabold px-2 py-0.5 rounded border border-amber-200 shadow-sm">
                      <Star className="w-3 h-3 fill-current" />
                      {pharmacy.rating.toFixed(1)}
                    </span>
                    <span className="text-[10px] text-primary-600 font-bold hover:underline">
                      Order Meds &rarr;
                    </span>
                  </div>
                </div>
              ))
            )}

            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-extrabold text-slate-700">Other nearby pharmacies</h2>
                <span className="text-[9px] text-slate-400">OpenStreetMap</span>
              </div>
              <p className="text-[10px] text-slate-500 mb-2">
                Community-mapped places. These listings are for discovery and do not have MediAssist medicine inventory.
              </p>
              {routeInfo && (
                <div className="mb-3 rounded-xl bg-primary-50 border border-primary-100 p-3 text-xs text-primary-800">
                  <strong>Route to {routeInfo.name}</strong>
                  <div className="mt-1">{routeInfo.distanceKm} km by road · approximately {routeInfo.durationMinutes} minutes</div>
                </div>
              )}
              {routeError && <p className="text-xs text-rose-600 mb-2">{routeError}</p>}
              {osmLoading ? (
                <p className="text-xs text-slate-400 py-2">Searching OpenStreetMap…</p>
              ) : osmPharmacies.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  {osmError || 'No additional mapped pharmacies found in this range.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {osmPharmacies.map(place => (
                    <div key={place.id} className="p-3 border border-slate-100 rounded-xl flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-800">{place.name}</h3>
                        <p className="text-[10px] text-slate-500 mt-1">{place.address}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{place.distance}</p>
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleDirections(place)}
                          disabled={routingId === place.id}
                          className="text-[10px] font-bold text-primary-700 hover:underline disabled:opacity-50"
                        >
                          {routingId === place.id ? 'Routing…' : 'Directions'}
                        </button>
                        <a
                          href={place.osmUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] font-semibold text-slate-500 hover:underline"
                        >
                          View OSM
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Interactive MapContainer */}
        <div className="flex-1 h-full min-h-[300px] lg:min-h-0 rounded-3xl overflow-hidden shadow-premium">
          <MapContainer
            center={coords}
            zoom={12}
            markers={mapMarkers}
            routeCoords={selectedRoute}
          />
        </div>

      </div>
    </div>
  );
};

export default PharmacyLocator;
