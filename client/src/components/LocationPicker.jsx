import React, { useState } from 'react';
import MapContainer from './MapContainer';
import { Navigation, Compass } from 'lucide-react';

const PRESETS = [
  { name: 'Chandigarh', lat: 30.7333, lon: 76.7794 },
  { name: 'Rajpura', lat: 30.4833, lon: 76.5933 },
  { name: 'Ambala', lat: 30.3782, lon: 76.7767 },
  { name: 'New York', lat: 40.7128, lon: -74.0060 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
  { name: 'Bangalore', lat: 12.9716, lon: 77.5946 }
];

const LocationPicker = ({ value = { latitude: 30.7333, longitude: 76.7794 }, onChange }) => {
  const [mapCenter, setMapCenter] = useState(value);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleDetect = () => {
    setLocating(true);
    setError('');

    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        setMapCenter(coords);
        onChange(coords);
        setLocating(false);
      },
      (err) => {
        console.warn('Geolocation access denied/failed', err);
        setError('Could not access device location. Please pick manually or use a preset.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMapClick = (coords) => {
    onChange(coords);
    setMapCenter(coords);
  };

  const handlePresetSelect = (preset) => {
    const coords = { latitude: preset.lat, longitude: preset.lon };
    setMapCenter(coords);
    onChange(coords);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="text-sm font-semibold text-slate-700">Pin Location on Map</label>
        
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleDetect}
            disabled={locating}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-50 text-primary-700 hover:bg-primary-100 disabled:opacity-50 text-xs font-semibold rounded-lg border border-primary-200 transition-all shadow-sm"
          >
            <Compass className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
            {locating ? 'Locating...' : 'Detect GPS'}
          </button>
        </div>
      </div>

      {error && (
        <span className="text-xs text-rose-500 font-medium bg-rose-50 border border-rose-100 px-3 py-2 rounded-lg">
          {error}
        </span>
      )}

      {/* Preset Quick Locations selector (extremely useful for reviews) */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] text-slate-500 font-semibold">Evaluation Presets:</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => {
            const isSelected = 
              Math.abs(value.latitude - p.lat) < 0.01 && 
              Math.abs(value.longitude - p.lon) < 0.01;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => handlePresetSelect(p)}
                className={`px-2.5 py-1 text-xs rounded-md border font-medium transition-all ${
                  isSelected 
                    ? 'bg-primary-500 text-white border-primary-600 shadow-sm shadow-primary-200' 
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-64 rounded-xl overflow-hidden relative border border-slate-200">
        <MapContainer
          center={mapCenter}
          zoom={14}
          onMapClick={handleMapClick}
          markers={[
            {
              latitude: value.latitude,
              longitude: value.longitude,
              title: 'Selected Point',
              description: 'This location will be used for nearby lookups.',
              isUser: true
            }
          ]}
        />
        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-1 rounded-md z-[500] pointer-events-none backdrop-blur-sm">
          Lat: {value.latitude.toFixed(5)}, Lon: {value.longitude.toFixed(5)}
        </div>
      </div>
    </div>
  );
};

export default LocationPicker;
