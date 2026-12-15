import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import MapContainer from '../components/MapContainer';
import { 
  Tent, ChevronLeft, Calendar, MapPin, Users, Info, 
  CheckCircle, ShieldCheck, AlertCircle, Sparkles 
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const CampDetail = () => {
  const { id } = useParams();
  const { user, api } = useAuth();

  const [camp, setCamp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [rsvpError, setRsvpError] = useState('');

  const fetchCampDetails = async () => {
    try {
      const response = await api.get(`/camps/${id}`);
      setCamp(response.data);
    } catch (err) {
      console.error(err);
      setError('Could not retrieve event details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampDetails();
  }, [id, api]);

  const handleRSVP = async () => {
    if (!user) return;
    
    setRsvpLoading(true);
    setRsvpError('');
    try {
      const response = await api.post(`/camps/${id}/rsvp`);
      // Update camp in local state
      setCamp(response.data.camp);
    } catch (err) {
      console.error(err);
      setRsvpError(err.response?.data?.error || 'Failed to update RSVP.');
    } finally {
      setRsvpLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  if (error || !camp) {
    return (
      <div className="max-w-md mx-auto my-12 text-center p-6 bg-white border border-slate-200 rounded-3xl shadow-premium">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-slate-900">Event Error</h3>
        <p className="text-slate-500 text-sm mt-1">{error || 'Could not fetch health camp details.'}</p>
        <Link to="/camps" className="mt-5 inline-block text-xs font-bold text-indigo-600 hover:underline">
          &larr; Back to Explorer
        </Link>
      </div>
    );
  }

  const isRsvped = user && camp.interestedUsers?.includes(user.id);
  const spotsLeft = Math.max(0, camp.capacity - (camp.interestedUsers?.length || 0));
  const fillPercentage = Math.min(100, ((camp.interestedUsers?.length || 0) / camp.capacity) * 100);

  const campCoords = {
    latitude: camp.location.coordinates[1],
    longitude: camp.location.coordinates[0]
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      
      {/* Breadcrumb */}
      <Link 
        to="/camps" 
        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Explorer
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Left Column: Camp Detail Parameters */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200/60 rounded-3xl p-6 sm:p-8 shadow-premium space-y-6">
            
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
              <span className="bg-indigo-50 text-indigo-700 text-[10px] font-extrabold px-3 py-1 rounded-full border border-indigo-200 uppercase tracking-wide">
                {camp.category}
              </span>
              <span className="text-[10px] text-slate-400 font-extrabold uppercase">
                Hosted by: {camp.organizerName}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {camp.title}
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                <Calendar className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block">DATE & TIME</span>
                  <span className="text-xs font-bold text-slate-800">
                    {new Date(camp.dateTime).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">
                    {new Date(camp.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                <MapPin className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block">VENUE ADDRESS</span>
                  <span className="text-xs font-bold text-slate-800 leading-snug">{camp.address}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">About the Camp</h3>
              <p className="text-xs text-slate-600 font-medium leading-relaxed whitespace-pre-line bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                {camp.description}
              </p>
            </div>

            {/* Visual location reference map */}
            <div className="h-60 rounded-3xl overflow-hidden border border-slate-200">
              <MapContainer
                center={campCoords}
                zoom={14}
                markers={[
                  {
                    latitude: campCoords.latitude,
                    longitude: campCoords.longitude,
                    title: camp.title,
                    description: camp.address,
                    type: 'camp'
                  }
                ]}
              />
            </div>

          </div>
        </div>

        {/* Right Column: RSVP registration controls */}
        <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium space-y-6 shrink-0">
          <h2 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-slate-600" />
            RSVP Registration
          </h2>

          {rsvpError && (
            <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <span>{rsvpError}</span>
            </div>
          )}

          {/* Slots meter bar */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-slate-500">Capacity slots filled:</span>
              <span className="text-slate-900">{camp.interestedUsers?.length || 0} / {camp.capacity}</span>
            </div>
            
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div 
                className="h-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${fillPercentage}%` }}
              />
            </div>

            <div className="flex justify-between items-center text-[10px] font-semibold text-slate-500 pt-1">
              <span>{spotsLeft} slot(s) remaining</span>
              <span>{Math.round(fillPercentage)}% Full</span>
            </div>
          </div>

          <hr className="border-slate-100" />

          {user ? (
            isRsvped ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 p-4 rounded-3xl text-emerald-800">
                  <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
                  <div className="text-xs font-bold leading-normal">
                    <span>You are registered!</span>
                    <p className="text-[10px] text-emerald-600/90 font-semibold mt-0.5">Your spot has been reserved. Simply present your user profile phone details at check-in.</p>
                  </div>
                </div>
                
                <button
                  onClick={handleRSVP}
                  disabled={rsvpLoading}
                  className="w-full py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold rounded-2xl transition-all"
                >
                  {rsvpLoading ? 'Updating RSVP...' : 'Cancel RSVP Reservation'}
                </button>
              </div>
            ) : spotsLeft > 0 ? (
              <button
                onClick={handleRSVP}
                disabled={rsvpLoading}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-2xl shadow-md transition-all flex items-center justify-center gap-1.5 text-xs"
              >
                {rsvpLoading ? (
                  <LoadingSpinner size="small" color="white" />
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-white" />
                    <span>Register RSVP Spot</span>
                  </>
                )}
              </button>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-3xl text-center text-slate-400 font-bold text-xs">
                Registration Closed (Full Capacity)
              </div>
            )
          ) : (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-3xl text-center">
              <p className="text-xs font-semibold text-slate-500">Sign in to book slots</p>
              <Link to="/login" className="inline-block mt-2 px-4 py-1.5 bg-indigo-500 text-white text-xs font-bold rounded-xl">
                Login
              </Link>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-100 rounded-3xl p-4 flex items-start gap-2.5">
            <Info className="w-4.5 h-4.5 text-indigo-500 shrink-0 mt-0.5" />
            <span className="text-[10px] leading-relaxed text-slate-500 font-semibold">
              <strong>Vaccination/Blood Guidelines</strong>: Please bring valid identity documentation and avoid food consumption 1 hour prior to blood donations.
            </span>
          </div>

        </div>

      </div>
    </div>
  );
};

export default CampDetail;
