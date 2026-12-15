import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';
import LocationPicker from '../components/LocationPicker';
import MapContainer from '../components/MapContainer';
import StatusBadge from '../components/StatusBadge';
import { 
  HeartPulse, Phone, AlertTriangle, Compass, MapPin, 
  ShieldAlert, User, Star, Plus, CheckCircle, Crosshair
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const EMERGENCY_TYPES = [
  'Cardiac Arrest / Chest Pain',
  'Severe Breathing Difficulty',
  'Heavy Bleeding / Trauma',
  'Unconsciousness / Stroke Symptoms',
  'Accident / Fracture',
  'Choking / Blocked Airway',
  'Severe Burn / Scald',
  'Other Medical Emergency'
];

const SEVERITY_LEVELS = [
  { value: 'mild', label: 'Mild (Stable, non-urgent)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'moderate', label: 'Moderate (Requires attention)', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'severe', label: 'Severe (Urgent, painful)', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'critical', label: 'Critical (Life-threatening)', color: 'bg-rose-50 text-rose-700 border-rose-200' }
];

const AmbulanceRequest = () => {
  const { user, api } = useAuth();
  const [searchParams] = useSearchParams();
  const activeRequestIdFromUrl = searchParams.get('id');

  const [activeRequest, setActiveRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requestError, setRequestError] = useState('');
  const [wsConnected, setWsConnected] = useState(false);

  // Form Fields
  const [coords, setCoords] = useState({ latitude: 30.7333, longitude: 76.7794 });
  const [address, setAddress] = useState('');
  const [emergencyType, setEmergencyType] = useState(EMERGENCY_TYPES[0]);
  const [severity, setSeverity] = useState('severe');
  const [contactNumber, setContactNumber] = useState(user?.phone || '');
  const [booking, setBooking] = useState(false);

  // Reference Hospitals List
  const [hospitals, setHospitals] = useState([]);
  const [hospitalsLoading, setHospitalsLoading] = useState(false);
  const [activeRoute, setActiveRoute] = useState([]);
  const [routeInfo, setRouteInfo] = useState(null);

  const socketRef = useRef(null);
  const lastRoutedCoordinatesRef = useRef(null);

  // 1. Check for any active requests on mount
  const checkActiveRequests = async () => {
    try {
      const response = await api.get('/ambulance');
      // If we have an ID from URL, load that. Otherwise, load the first incomplete request.
      let request = null;
      if (activeRequestIdFromUrl) {
        request = response.data.find(r => r._id === activeRequestIdFromUrl || r.id === activeRequestIdFromUrl);
      } else {
        request = response.data.find(r => r.status !== 'completed');
      }

      if (request) {
        setActiveRequest(request);
        setCoords({
          latitude: request.location.coordinates[1],
          longitude: request.location.coordinates[0]
        });
        loadNearbyHospitals(request.location.coordinates[1], request.location.coordinates[0]);
      } else {
        setActiveRequest(null);
        // Fallback default coordinates (reads from browser GPS, or default)
        detectDefaultLocation();
      }
    } catch (err) {
      console.warn('Could not inspect ambulance dispatches', err);
    } finally {
      setLoading(false);
    }
  };

  const detectDefaultLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setCoords(c);
          loadNearbyHospitals(c.latitude, c.longitude);
        },
        () => {
          loadNearbyHospitals(30.7333, 76.7794);
        }
      );
    } else {
      loadNearbyHospitals(30.7333, 76.7794);
    }
  };

  const loadNearbyHospitals = async (lat, lon) => {
    setHospitalsLoading(true);
    try {
      const res = await api.get('/locations/nearby', {
        params: { latitude: lat, longitude: lon, radius: 20000, category: 'medical' }
      });
      setHospitals(res.data.places || []);
    } catch (e) {
      console.warn('Could not fetch hospitals directory', e);
    } finally {
      setHospitalsLoading(false);
    }
  };

  useEffect(() => {
    checkActiveRequests();
  }, [activeRequestIdFromUrl, api]);

  // 2. Ask OSRM for the actual road route between the ambulance and pickup.
  useEffect(() => {
    const driverLocation = activeRequest?.assignedDriver?.location;
    const pickup = activeRequest?.location?.coordinates;
    if (!driverLocation || !Number.isFinite(driverLocation.latitude) ||
        !Number.isFinite(driverLocation.longitude) || !pickup || pickup.length !== 2) {
      setActiveRoute([]);
      setRouteInfo(null);
      lastRoutedCoordinatesRef.current = null;
      return;
    }

    const routeCoordinates = {
      startLat: driverLocation.latitude,
      startLon: driverLocation.longitude,
      endLat: pickup[1],
      endLon: pickup[0]
    };
    const previous = lastRoutedCoordinatesRef.current;
    const startMoved = !previous ||
      Math.abs(previous.startLat - routeCoordinates.startLat) > 0.001 ||
      Math.abs(previous.startLon - routeCoordinates.startLon) > 0.001;
    const destinationChanged = !previous ||
      previous.endLat !== routeCoordinates.endLat ||
      previous.endLon !== routeCoordinates.endLon;
    if (!startMoved && !destinationChanged) return;

    let cancelled = false;
    lastRoutedCoordinatesRef.current = routeCoordinates;
    api.get('/locations/route', {
      params: routeCoordinates
    }).then(response => {
      if (cancelled) return;
      setActiveRoute(response.data.route.coordinates || []);
      setRouteInfo(response.data.route);
    }).catch(error => {
      if (cancelled) return;
      console.warn('Could not calculate road route:', error.message);
      setActiveRoute([]);
      setRouteInfo(null);
    });

    return () => { cancelled = true; };
  }, [
    api,
    activeRequest?._id,
    activeRequest?.assignedDriver?.location?.latitude,
    activeRequest?.assignedDriver?.location?.longitude,
    activeRequest?.location?.coordinates?.[0],
    activeRequest?.location?.coordinates?.[1]
  ]);

  // 3. Setup WS listeners for active request
  useEffect(() => {
    if (!activeRequest) return;

    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';
    socketRef.current = io(socketUrl);

    const reqId = activeRequest._id || activeRequest.id;

    socketRef.current.on('connect', () => {
      setWsConnected(true);
      socketRef.current.emit('join_ambulance', reqId);
    });

    socketRef.current.on('ambulanceStatusUpdate', (updatedRequest) => {
      console.log('WS Ambulance Update Received:', updatedRequest.status);
      setActiveRequest(updatedRequest);
    });

    socketRef.current.on('disconnect', () => {
      setWsConnected(false);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [activeRequest?._id, activeRequest?.id, api]);

  // Submit Ambulance Booking
  const handleBookAmbulance = async (e) => {
    e.preventDefault();
    setRequestError('');
    
    if (!contactNumber.trim()) {
      setRequestError('Emergency contact number is required.');
      return;
    }

    setBooking(true);
    try {
      const res = await api.post('/ambulance', {
        longitude: coords.longitude,
        latitude: coords.latitude,
        address: address || 'User coordinates marker',
        emergencyType,
        severity,
        contactNumber
      });
      
      setActiveRequest(res.data);
      loadNearbyHospitals(coords.latitude, coords.longitude);
    } catch (err) {
      console.error(err);
      setRequestError(err.response?.data?.error || 'Failed to dispatch ambulance request. Please try dialling 911.');
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  // Define markers for the live tracking map view
  const activeMarkers = [];

  if (activeRequest) {
    // Patient Location Marker
    const reqLat = activeRequest.location.coordinates[1];
    const reqLon = activeRequest.location.coordinates[0];
    
    activeMarkers.push({
      latitude: reqLat,
      longitude: reqLon,
      title: 'Emergency Scene (You)',
      description: activeRequest.address,
      isUser: true
    });

    // Driver Location Marker (if dispatched)
    if (
      activeRequest.assignedDriver && 
      activeRequest.assignedDriver.location && 
      Number.isFinite(activeRequest.assignedDriver.location.latitude)
    ) {
      const drvLat = activeRequest.assignedDriver.location.latitude;
      const drvLon = activeRequest.assignedDriver.location.longitude;

      activeMarkers.push({
        latitude: drvLat,
        longitude: drvLon,
        title: `Ambulance: ${activeRequest.assignedDriver.vehicleNo}`,
        description: `Driver: ${activeRequest.assignedDriver.name}`,
        type: 'ambulance'
      });

    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* CASE A: Active Request in Progress (Dispatched / Arriving / Completed) */}
      {activeRequest ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Tracking Map View Column */}
          <div className="lg:col-span-2 space-y-6">
            <div className="h-[450px] rounded-3xl overflow-hidden relative shadow-premium border border-slate-200/50 bg-white p-3">
              <MapContainer
                center={coords}
                zoom={14}
                markers={mapMarkersForLive(activeMarkers, hospitals)}
                routeCoords={activeRoute}
              />
              {routeInfo && (
                <div className="absolute top-6 left-6 z-[500] rounded-xl bg-white/95 px-3 py-2 text-xs font-bold text-slate-700 shadow">
                  Road route: {routeInfo.distanceKm} km · approx. {routeInfo.durationMinutes} min
                </div>
              )}
            </div>

            {/* Emergency Reference Hospitals directory list */}
            <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium">
              <h2 className="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-1.5">
                <ShieldAlert className="w-5 h-5 text-rose-500" />
                Backup Hospital Help Desk
              </h2>
              <p className="text-xs text-slate-500 font-semibold mb-4 leading-relaxed">
                If the dispatch team faces road delays, coordinate directly with these nearest clinical emergency units:
              </p>

              {hospitalsLoading ? (
                <LoadingSpinner size="medium" />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {hospitals.map((h) => (
                    <div key={h.id} className="p-4 border border-slate-100 bg-slate-50 rounded-2xl flex justify-between items-start gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 leading-snug">{h.name}</h4>
                        <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">{h.address}</span>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {(h.specialties || []).map((s, idx) => (
                            <span key={idx} className="bg-white border border-slate-200 text-slate-600 text-[8px] font-bold px-1.5 py-0.5 rounded">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="text-[9px] font-extrabold text-slate-400">{h.distance}</span>
                        {h.phone ? (
                          <a href={`tel:${h.phone}`} aria-label={`Call ${h.name}`} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100 transition-colors">
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="text-[9px] text-slate-400">Phone not listed</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Booking / Dispatch details column */}
          <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium space-y-6">
            <div className="border-b border-slate-100 pb-5">
              <span className="bg-rose-100 text-rose-700 text-[9px] font-extrabold px-2.5 py-1 rounded-full border border-rose-200 uppercase tracking-wide">
                Live Medical Dispatch
              </span>
              <h1 className="text-xl font-extrabold text-slate-900 mt-3 leading-tight">
                Emergency Dispatch Detail
              </h1>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Request Status: <StatusBadge status={activeRequest.status} />
              </p>
            </div>

            {/* Drivers Card Details */}
            {activeRequest.assignedDriver?.name ? (
              <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Assigned Ambulance:
                </h3>
                
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 text-sm font-extrabold">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{activeRequest.assignedDriver.name}</h4>
                    <p className="text-[10px] text-slate-500 font-semibold">{activeRequest.assignedDriver.vehicleNo} (EMT Unit)</p>
                  </div>
                </div>

                <a
                  href={`tel:${activeRequest.assignedDriver.phone}`}
                  className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 text-xs"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call Ambulance Driver
                </a>
              </div>
            ) : (
              <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-3xl text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-amber-600 mx-auto mb-2"></div>
                <p className="text-xs font-bold text-amber-800">Assigning Driver & Vehicle...</p>
                <p className="text-[10px] text-amber-600/80 font-medium mt-0.5">Please stay close to your contact number: {activeRequest.contactNumber}</p>
              </div>
            )}

            {/* Request Summary card */}
            <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 space-y-3.5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Emergency Information:
              </h3>
              
              <div className="text-xs font-semibold text-slate-700 space-y-2">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">CASE TYPE</span>
                  {activeRequest.emergencyType}
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">SEVERITY LEVEL</span>
                  <span className="capitalize">{activeRequest.severity}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">PICKUP POINT</span>
                  {activeRequest.address}
                </div>
              </div>
            </div>

            {/* If completed request display restart prompt */}
            {activeRequest.status === 'completed' && (
              <button
                onClick={() => {
                  setActiveRequest(null);
                  detectDefaultLocation();
                }}
                className="w-full py-3 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-2xl transition-all"
              >
                Book a New Emergency Request
              </button>
            )}

          </div>
        </div>
      ) : (
        /* CASE B: Form View (No Active Emergency requests) */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* Geolocation selector map column */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium">
              <h2 className="text-base font-extrabold text-slate-900 mb-4 flex items-center gap-1.5">
                <Compass className="w-5 h-5 text-primary-500" />
                Select Emergency Pickup Coordinate
              </h2>
              
              <LocationPicker 
                value={coords} 
                onChange={(c) => {
                  setCoords(c);
                  loadNearbyHospitals(c.latitude, c.longitude);
                }}
              />
            </div>
            
            {/* Nearby backup hospital card list */}
            <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium">
              <h2 className="text-base font-extrabold text-slate-900 mb-1.5 flex items-center gap-1.5">
                <ShieldAlert className="w-5 h-5 text-rose-500" />
                Nearest Hospitals Reference
              </h2>
              <p className="text-xs text-slate-500 font-semibold mb-4 leading-relaxed">
                Emergency units closest to your selected coordinate point on the map.
              </p>

              {hospitalsLoading ? (
                <LoadingSpinner size="medium" />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {hospitals.map((h) => (
                    <div key={h.id} className="p-4 border border-slate-100 bg-slate-50 rounded-2xl flex justify-between items-start gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 leading-snug">{h.name}</h4>
                        <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">{h.address}</span>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {(h.specialties || []).map((s, idx) => (
                            <span key={idx} className="bg-white border border-slate-200 text-slate-600 text-[8px] font-bold px-1.5 py-0.5 rounded">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="text-[9px] font-extrabold text-slate-400">{h.distance}</span>
                        {h.phone ? (
                          <a href={`tel:${h.phone}`} aria-label={`Call ${h.name}`} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100 transition-colors">
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="text-[9px] text-slate-400">Phone not listed</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Form parameters selection column */}
          <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500 flex items-center justify-center text-white shadow-md shadow-rose-200 shrink-0">
                <HeartPulse className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">Request Ambulance</h1>
                <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">Triage Dispatch</p>
              </div>
            </div>

            {requestError && (
              <div className="mb-4 flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{requestError}</span>
              </div>
            )}

            <form onSubmit={handleBookAmbulance} className="space-y-4">
              
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Emergency Case Type</label>
                <select
                  value={emergencyType}
                  onChange={(e) => setEmergencyType(e.target.value)}
                  className="block w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-2xl px-3.5 py-3 outline-none focus:border-rose-500 focus:bg-white transition-all"
                >
                  {EMERGENCY_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Severity Classification</label>
                <div className="space-y-2">
                  {SEVERITY_LEVELS.map(level => {
                    const isSel = severity === level.value;
                    return (
                      <button
                        key={level.value}
                        type="button"
                        onClick={() => setSeverity(level.value)}
                        className={`w-full text-left p-3 rounded-2xl border text-xs font-semibold transition-all flex justify-between items-center ${
                          isSel 
                            ? 'bg-rose-50 border-rose-300 text-rose-700 font-bold ring-2 ring-rose-50 shadow-sm' 
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span>{level.label}</span>
                        {isSel && <CheckCircle className="w-4 h-4 text-rose-500" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Contact Call Number *</label>
                <input
                  type="tel"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder="Provide immediate contact number..."
                  className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-rose-500 focus:bg-white focus:ring-1 focus:ring-rose-500 outline-none transition-all text-slate-800 font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Pickup Location Note</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Apartment 405, Lobby Entrance..."
                  className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-rose-500 focus:bg-white focus:ring-1 focus:ring-rose-500 outline-none transition-all text-slate-800 font-semibold"
                />
              </div>

              <button
                type="submit"
                disabled={booking}
                className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl shadow-lg shadow-rose-100 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-wide"
              >
                {booking ? (
                  <>
                    <LoadingSpinner size="small" color="white" />
                    <span>Dispatching Ambulance Unit...</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-white" />
                    <span>Request Emergency Dispatch</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

// Custom markers generator adding hospital markers onto live view
function mapMarkersForLive(activeMarkers, hospitals) {
  const hosps = hospitals.map(h => ({
    latitude: h.coordinates.latitude,
    longitude: h.coordinates.longitude,
    title: h.name,
    description: `Specialties: ${h.specialties.join(', ')}`,
    type: h.category === 'hospital' ? 'hospital' : 'clinic'
  }));
  return [...activeMarkers, ...hosps];
}

export default AmbulanceRequest;
