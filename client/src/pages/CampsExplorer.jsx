import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import MapContainer from '../components/MapContainer';
import LocationPicker from '../components/LocationPicker';
import { 
  Tent, MapPin, Calendar, Users, Filter, Plus, 
  Compass, Eye, Heart, ShieldCheck, AlertCircle, ArrowRight 
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const CATEGORIES = ['All', 'Blood Donation', 'Eye Checkup', 'Vaccination', 'General Health'];

const PRESETS = [
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194 },
  { name: 'New York', lat: 40.7128, lon: -74.0060 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
  { name: 'Bangalore', lat: 12.9716, lon: 77.5946 }
];

const CampsExplorer = () => {
  const { user, api } = useAuth();
  const navigate = useNavigate();

  // Search Center Coordinates
  const [coords, setCoords] = useState({ latitude: 37.7749, longitude: -122.4194 });
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  const [camps, setCamps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detecting, setDetecting] = useState(false);

  // Organizer Posting Modal Form State
  const [showPostModal, setShowPostModal] = useState(false);
  const [campTitle, setCampTitle] = useState('');
  const [campCategory, setCampCategory] = useState('Blood Donation');
  const [campCoords, setCampCoords] = useState({ latitude: 37.7749, longitude: -122.4194 });
  const [campAddress, setCampAddress] = useState('');
  const [campDateTime, setCampDateTime] = useState('');
  const [campDescription, setCampDescription] = useState('');
  const [campCapacity, setCampCapacity] = useState(100);
  const [postError, setPostError] = useState('');
  const [posting, setPosting] = useState(false);

  const fetchCamps = async (lat, lon, cat) => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/camps/nearby', {
        params: {
          latitude: lat,
          longitude: lon,
          category: cat,
          maxDistance: 50000 // 50km
        }
      });
      setCamps(response.data);
    } catch (err) {
      console.error(err);
      setError('Failed to retrieve nearby health camps.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCamps(coords.latitude, coords.longitude, selectedCategory);
  }, [coords, selectedCategory]);

  const handleGPSDetect = () => {
    setDetecting(true);
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation not supported by browser.');
      setDetecting(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setDetecting(false);
      },
      () => {
        setError('Could not access GPS coordinate. Select a preset city below.');
        setDetecting(false);
      }
    );
  };

  // Submit new Health Camp
  const handlePostCamp = async (e) => {
    e.preventDefault();
    setPostError('');

    if (!campTitle || !campAddress || !campDateTime || !campDescription || !campCapacity) {
      setPostError('Please fill in all health camp fields.');
      return;
    }

    setPosting(true);
    try {
      const response = await api.post('/camps', {
        title: campTitle,
        category: campCategory,
        longitude: campCoords.longitude,
        latitude: campCoords.latitude,
        address: campAddress,
        dateTime: campDateTime,
        description: campDescription,
        capacity: campCapacity
      });
      
      // Close modal and add to local state
      setShowPostModal(false);
      setCamps(prev => [response.data, ...prev]);

      // Reset form fields
      setCampTitle('');
      setCampAddress('');
      setCampDateTime('');
      setCampDescription('');
    } catch (err) {
      console.error(err);
      setPostError(err.response?.data?.error || 'Failed to register health camp.');
    } finally {
      setPosting(false);
    }
  };

  // Format markers list for MapContainer
  const campMarkers = [
    {
      latitude: coords.latitude,
      longitude: coords.longitude,
      title: 'Your Location',
      description: 'Searching health camps around this coordinate.',
      isUser: true
    },
    ...camps.map(c => ({
      latitude: c.location.coordinates[1],
      longitude: c.location.coordinates[0],
      title: c.title,
      description: `${c.category} • Organizer: ${c.organizerName}`,
      type: 'camp',
      id: c._id || c.id
    }))
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* Upper Panel Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Tent className="text-indigo-500 w-5 h-5" />
            Discover Community Health Camps
          </h1>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            Discover free vaccination programs, eye tests, and blood donation drives.
          </p>
        </div>

        {/* Post Camp button (accessible if user role is organizer or admin) */}
        {user && (user.role === 'organizer' || user.role === 'admin') && (
          <button
            onClick={() => {
              setCampCoords(coords);
              setShowPostModal(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-2xl shadow-md shadow-indigo-150 transition-all border border-indigo-500 hover:scale-[1.01]"
          >
            <Plus className="w-4 h-4" />
            <span>Host Health Camp</span>
          </button>
        )}
      </div>

      {/* Categories Tabs row */}
      <div className="flex overflow-x-auto gap-1.5 pb-2.5 border-b border-slate-100 mb-6 scrollbar-hide">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap border ${
              selectedCategory === cat
                ? 'bg-slate-900 text-white border-slate-950 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-14rem)]">
        
        {/* Left Side: Listing & Presets */}
        <div className="w-full lg:w-[40%] flex flex-col h-full bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium overflow-hidden">
          
          {/* Coordinates preset locator controls */}
          <div className="shrink-0 space-y-3.5">
            <div className="flex gap-2">
              <button
                onClick={handleGPSDetect}
                disabled={detecting}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 bg-slate-100 hover:bg-slate-200/60 text-slate-700 disabled:opacity-50 text-xs font-bold rounded-2xl border border-slate-200 transition-all shadow-sm"
              >
                <Compass className={`w-4 h-4 ${detecting ? 'animate-spin' : ''}`} />
                {detecting ? 'Detecting GPS...' : 'Detect Coordinates'}
              </button>
            </div>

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
                        ? 'bg-indigo-500 text-white shadow-sm' 
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {city.name}
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="my-4 border-slate-100 shrink-0" />

          {/* Camps Card list scroll wrapper */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className="h-48 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
              </div>
            ) : camps.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center text-slate-400 px-4">
                <Tent className="w-8 h-8 text-slate-300 mb-2" />
                <p className="text-xs font-semibold">No health camps located in this region.</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Try shifting map center coordinates or selecting another filter.</p>
              </div>
            ) : (
              camps.map((camp) => (
                <div
                  key={camp._id || camp.id}
                  onClick={() => navigate(`/camps/${camp._id || camp.id}`)}
                  className="p-4 border border-slate-100 hover:border-indigo-200 bg-slate-50/50 hover:bg-white rounded-2xl cursor-pointer hover:shadow-premium transition-all duration-200 group flex flex-col justify-between"
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-[9px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded">
                      {camp.category}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">
                      {camp.interestedUsers ? camp.interestedUsers.length : 0} RSVP'd
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors mt-3">
                    {camp.title}
                  </h3>
                  
                  <div className="flex flex-col gap-1 mt-2.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate max-w-[200px]">{camp.address}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{new Date(camp.dateTime).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] text-slate-400 font-semibold">
                      Organizer: {camp.organizerName}
                    </span>
                    <span className="text-[10px] text-indigo-600 font-bold hover:underline flex items-center gap-0.5">
                      View Event <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Side: Interactive Maps panel */}
        <div className="flex-1 h-full min-h-[300px] lg:min-h-0 rounded-3xl overflow-hidden shadow-premium">
          <MapContainer
            center={coords}
            zoom={12}
            markers={campMarkers}
          />
        </div>

      </div>

      {/* POST NEW CAMP OVERLAY MODAL FORM */}
      {showPostModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-[2000] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl space-y-6 animate-slide-up">
            
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h2 className="text-base font-extrabold text-slate-950 flex items-center gap-2">
                <Tent className="text-indigo-500 w-5 h-5" />
                Register New Health Camp Event
              </h2>
              <button 
                onClick={() => setShowPostModal(false)}
                className="text-slate-400 hover:text-slate-900 font-bold text-xs p-1 hover:bg-slate-50 rounded"
              >
                Cancel
              </button>
            </div>

            {postError && (
              <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span>{postError}</span>
              </div>
            )}

            <form onSubmit={handlePostCamp} className="space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Camp Title *</label>
                  <input
                    type="text"
                    value={campTitle}
                    onChange={(e) => setCampTitle(e.target.value)}
                    placeholder="e.g. Free Eye Screening Drive"
                    className="block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-indigo-500 focus:bg-white outline-none transition-all text-slate-800 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Category *</label>
                  <select
                    value={campCategory}
                    onChange={(e) => setCampCategory(e.target.value)}
                    className="block w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-2xl outline-none focus:border-indigo-500 focus:bg-white transition-all"
                  >
                    {CATEGORIES.slice(1).map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Date & Time *</label>
                  <input
                    type="datetime-local"
                    value={campDateTime}
                    onChange={(e) => setCampDateTime(e.target.value)}
                    className="block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-indigo-500 focus:bg-white outline-none transition-all text-slate-800 font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Total Capacity (slots) *</label>
                  <input
                    type="number"
                    value={campCapacity}
                    onChange={(e) => setCampCapacity(parseInt(e.target.value) || 100)}
                    min={1}
                    className="block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-indigo-500 focus:bg-white outline-none transition-all text-slate-800 font-semibold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Camp Location Address *</label>
                <input
                  type="text"
                  value={campAddress}
                  onChange={(e) => setCampAddress(e.target.value)}
                  placeholder="e.g. Central Community Hall, Room 102"
                  className="block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-indigo-500 focus:bg-white outline-none transition-all text-slate-800 font-semibold"
                  required
                />
              </div>

              {/* Pin Camp coordinates on submap picker */}
              <div className="bg-slate-50 p-4 border border-slate-100 rounded-3xl">
                <LocationPicker 
                  value={campCoords}
                  onChange={(c) => setCampCoords(c)}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Description & Guidelines *</label>
                <textarea
                  value={campDescription}
                  onChange={(e) => setCampDescription(e.target.value)}
                  placeholder="Provide instructions, registration protocols, or parking details..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-2.5 px-4 text-xs outline-none focus:border-indigo-500 focus:bg-white transition-all text-slate-800 resize-none h-20"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={posting}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-xs uppercase"
              >
                {posting ? (
                  <>
                    <LoadingSpinner size="small" color="white" />
                    <span>Registering Health Camp...</span>
                  </>
                ) : (
                  <span>Register & Publish Camp</span>
                )}
              </button>

            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default CampsExplorer;
