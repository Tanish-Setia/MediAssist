import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const getCustomIcon = (type, isUser) => {
  let bgColor = '#10b981';
  let iconSvg = '💊';
  if (isUser) {
    bgColor = '#3b82f6';
    iconSvg = '📍';
  } else if (type === 'ambulance') {
    bgColor = '#f43f5e';
    iconSvg = '🚑';
  } else if (['camp', 'hospital', 'clinic'].includes(type)) {
    bgColor = '#6366f1';
    iconSvg = '🏥';
  }

  return L.divIcon({
    className: 'custom-map-marker',
    html: `<div style="background:${bgColor};color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 4px 10px rgba(0,0,0,.25);border:2px solid #fff">${iconSvg}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
};

const MapContainer = ({
  center = { latitude: 30.7333, longitude: 76.7794 },
  markers = [],
  zoom = 13,
  onMapClick = null,
  routeCoords = null
}) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const onMapClickRef = useRef(onMapClick);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      scrollWheelZoom: true
    }).setView([center.latitude, center.longitude], zoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
      maxZoom: 19
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', event => {
      onMapClickRef.current?.({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng
      });
    });

    mapInstanceRef.current = map;
    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current || !Number.isFinite(center?.latitude) || !Number.isFinite(center?.longitude)) return;
    mapInstanceRef.current.panTo([center.latitude, center.longitude]);
  }, [center?.latitude, center?.longitude]);

  useEffect(() => {
    if (!markersLayerRef.current) return;
    markersLayerRef.current.clearLayers();

    markers.forEach(marker => {
      if (!Number.isFinite(marker.latitude) || !Number.isFinite(marker.longitude)) return;
      const leafletMarker = L.marker(
        [marker.latitude, marker.longitude],
        { icon: getCustomIcon(marker.type, marker.isUser) }
      );

      if (marker.title || marker.description) {
        const title = escapeHtml(marker.title || '');
        const description = escapeHtml(marker.description || '');
        leafletMarker.bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:150px">
            <div style="font-weight:700;font-size:14px;margin-bottom:4px;color:#0f172a">${title}</div>
            ${description ? `<div style="font-size:12px;color:#64748b;line-height:1.4">${description}</div>` : ''}
          </div>`
        );
      }
      markersLayerRef.current.addLayer(leafletMarker);
    });
  }, [markers]);

  useEffect(() => {
    if (!routeLayerRef.current) return;
    routeLayerRef.current.clearLayers();

    if (routeCoords?.length > 1) {
      const latLngs = routeCoords.map(point =>
        Array.isArray(point) ? point : [point.latitude, point.longitude]
      );
      const polyline = L.polyline(latLngs, {
        color: '#2563eb',
        weight: 5,
        opacity: 0.9
      });
      routeLayerRef.current.addLayer(polyline);
      mapInstanceRef.current?.fitBounds(polyline.getBounds(), { padding: [35, 35], maxZoom: 15 });
    }
  }, [routeCoords]);

  return (
    <div className="relative w-full h-full min-h-[350px] rounded-2xl overflow-hidden shadow-inner border border-slate-200">
      <div ref={mapContainerRef} className="w-full h-full min-h-[350px]" />
      <div className="absolute bottom-2 left-2 z-[500] rounded bg-white/90 px-2 py-1 text-[10px] text-slate-600 shadow">
        © OpenStreetMap contributors
      </div>
    </div>
  );
};

export default MapContainer;
