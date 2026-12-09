import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { HospitalSearchResult, TrafficSignalJunction } from '../types/pulse';

interface MapViewProps {
  ambulanceLocation?: { lat: number; lng: number; accuracy?: number; isManual?: boolean };
  hospitals?: HospitalSearchResult[];
  selectedHospital?: HospitalSearchResult | null;
  onSelectHospital?: (hospital: HospitalSearchResult) => void;
  radiusKm?: number | null;
  routeGeometry?: [number, number][];
  signals?: TrafficSignalJunction[];
  activeSignalId?: string | null;
  isManualLocationMode?: boolean;
  onManualLocationSelect?: (lat: number, lng: number) => void;
  simulatedAmbulancePos?: [number, number] | null;
  className?: string;
}

export const MapView: React.FC<MapViewProps> = ({
  ambulanceLocation,
  hospitals = [],
  selectedHospital,
  onSelectHospital,
  radiusKm,
  routeGeometry,
  signals = [],
  activeSignalId,
  isManualLocationMode = false,
  onManualLocationSelect,
  simulatedAmbulancePos,
  className = 'h-[500px] w-full',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  // Layer groups for clean updates
  const ambulanceMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const simulatedMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const hospitalMarkersLayerRef = useRef<L.LayerGroup | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const signalsLayerRef = useRef<L.LayerGroup | null>(null);

  const prevLocRef = useRef<{ lat: number; lng: number } | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const defaultCenter: [number, number] = ambulanceLocation
      ? [ambulanceLocation.lat, ambulanceLocation.lng]
      : [37.7749, -122.4194];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 14,
      zoomControl: true,
    });

    // 100% Free & Open-Source OpenStreetMap Standard Tiles (Zero API Key Required)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    hospitalMarkersLayerRef.current = L.layerGroup().addTo(map);
    signalsLayerRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    // Ensure Leaflet recalculates dimensions reliably inside flex containers / modals
    const invalidateTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      clearTimeout(invalidateTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Handle map click for manual location selection
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (isManualLocationMode && onManualLocationSelect) {
        onManualLocationSelect(e.latlng.lat, e.latlng.lng);
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [isManualLocationMode, onManualLocationSelect]);

  // Update Ambulance Marker & GPS Accuracy Ring
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (ambulanceLocation) {
      const pos: [number, number] = [ambulanceLocation.lat, ambulanceLocation.lng];
      const isManual = !!ambulanceLocation.isManual;

      const iconHtml = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-9 h-9 rounded-full ${isManual ? 'bg-[#1558C9]/30' : 'bg-[#D4FF24]/40'} animate-ping"></div>
          <div class="relative w-7 h-7 rounded-full ${isManual ? 'bg-[#1558C9]' : 'bg-[#1558C9] border-2 border-[#D4FF24]'} flex items-center justify-center shadow-xl">
            <svg class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v9c0 .6.4 1 1 1h2m0 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0m6 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0" />
            </svg>
          </div>
        </div>
      `;

      const ambulanceIcon = L.divIcon({
        className: 'custom-ambulance-icon',
        html: iconHtml,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      if (!ambulanceMarkerRef.current) {
        ambulanceMarkerRef.current = L.marker(pos, { icon: ambulanceIcon, zIndexOffset: 1000 })
          .addTo(map)
          .bindPopup(`<strong>${isManual ? 'Manual Ambulance Position' : 'Live GPS Ambulance Location'}</strong><br/>${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}${ambulanceLocation.accuracy ? `<br/>Accuracy: ±${ambulanceLocation.accuracy}m` : ''}`);
      } else {
        ambulanceMarkerRef.current.setLatLng(pos);
        ambulanceMarkerRef.current.setIcon(ambulanceIcon);
        ambulanceMarkerRef.current.setPopupContent(`<strong>${isManual ? 'Manual Ambulance Position' : 'Live GPS Ambulance Location'}</strong><br/>${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}${ambulanceLocation.accuracy ? `<br/>Accuracy: ±${ambulanceLocation.accuracy}m` : ''}`);
      }

      // GPS Accuracy Ring
      if (ambulanceLocation.accuracy && ambulanceLocation.accuracy > 0 && !isManual) {
        if (!accuracyCircleRef.current) {
          accuracyCircleRef.current = L.circle(pos, {
            radius: Math.max(10, ambulanceLocation.accuracy),
            color: '#1558C9',
            fillColor: '#1558C9',
            fillOpacity: 0.12,
            weight: 1,
            dashArray: '3, 3',
          }).addTo(map);
        } else {
          accuracyCircleRef.current.setLatLng(pos);
          accuracyCircleRef.current.setRadius(Math.max(10, ambulanceLocation.accuracy));
        }
      } else if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }

      // Pan only on first fix or significant location jump (> ~500m) when no route bounds are fitted
      const prev = prevLocRef.current;
      const movedFar =
        !prev ||
        Math.abs(prev.lat - ambulanceLocation.lat) > 0.005 ||
        Math.abs(prev.lng - ambulanceLocation.lng) > 0.005;

      if (movedFar) {
        if (!routeGeometry || routeGeometry.length === 0) {
          map.setView(pos, 15, { animate: true });
        }
        prevLocRef.current = { lat: ambulanceLocation.lat, lng: ambulanceLocation.lng };
      }
    } else {
      if (ambulanceMarkerRef.current) {
        ambulanceMarkerRef.current.remove();
        ambulanceMarkerRef.current = null;
      }
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
    }
  }, [ambulanceLocation, routeGeometry]);

  // Update Simulated Ambulance Movement (Signal demonstration)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (simulatedAmbulancePos) {
      const iconHtml = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-10 h-10 rounded-full bg-[#D4FF24]/40 animate-ping"></div>
          <div class="relative w-8 h-8 rounded-full bg-[#030407] border-2 border-[#D4FF24] flex items-center justify-center shadow-xl">
            <svg class="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v9c0 .6.4 1 1 1h2m0 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0m6 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0" />
            </svg>
          </div>
        </div>
      `;

      const simIcon = L.divIcon({
        className: 'simulated-ambulance-icon',
        html: iconHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      if (!simulatedMarkerRef.current) {
        simulatedMarkerRef.current = L.marker(simulatedAmbulancePos, { icon: simIcon, zIndexOffset: 2000 })
          .addTo(map)
          .bindPopup('<strong>Simulated Ambulance Trajectory</strong><br/>Testing Traffic Signal Intersections');
      } else {
        simulatedMarkerRef.current.setLatLng(simulatedAmbulancePos);
      }
    } else if (simulatedMarkerRef.current) {
      simulatedMarkerRef.current.remove();
      simulatedMarkerRef.current = null;
    }
  }, [simulatedAmbulancePos]);

  // Update Radius Circle (Section 13)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (ambulanceLocation && radiusKm && radiusKm > 0) {
      const center: [number, number] = [ambulanceLocation.lat, ambulanceLocation.lng];
      const radiusMeters = radiusKm * 1000;

      if (!radiusCircleRef.current) {
        radiusCircleRef.current = L.circle(center, {
          radius: radiusMeters,
          color: '#1558C9',
          fillColor: '#1558C9',
          fillOpacity: 0.08,
          weight: 2,
          dashArray: '6, 6',
        }).addTo(map);
      } else {
        radiusCircleRef.current.setLatLng(center);
        radiusCircleRef.current.setRadius(radiusMeters);
      }
    } else if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
      radiusCircleRef.current = null;
    }
  }, [ambulanceLocation, radiusKm]);

  // Update Hospital Markers
  useEffect(() => {
    const layer = hospitalMarkersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    hospitals.forEach((hosp) => {
      if (typeof hosp.location?.lat !== 'number' || typeof hosp.location?.lng !== 'number') return;

      const isSelected = selectedHospital?.id === hosp.id;
      const markerColor = isSelected ? '#D4FF24' : '#1558C9';
      const textColor = isSelected ? '#030407' : '#ffffff';

      const iconHtml = `
        <div class="cursor-pointer transition-transform hover:scale-110 flex flex-col items-center">
          <div class="px-2 py-0.5 rounded text-[10px] font-bold tracking-tight shadow-md whitespace-nowrap mb-1" style="background: ${markerColor}; color: ${textColor};">
            ${hosp.hospitalName.slice(0, 18)}
          </div>
          <div class="w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-lg" style="background: ${markerColor};">
            <svg class="w-3.5 h-3.5" style="color: ${textColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </div>
        </div>
      `;

      const hospIcon = L.divIcon({
        className: 'custom-hospital-icon',
        html: iconHtml,
        iconSize: [120, 48],
        iconAnchor: [60, 42],
      });

      const marker = L.marker([hosp.location.lat, hosp.location.lng], {
        icon: hospIcon,
        zIndexOffset: isSelected ? 500 : 100,
      });

      marker.on('click', () => {
        if (onSelectHospital) {
          onSelectHospital(hosp);
        }
      });

      layer.addLayer(marker);
    });
  }, [hospitals, selectedHospital, onSelectHospital]);

  // Update Road Polyline (Section 14)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeGeometry && routeGeometry.length > 1) {
      if (!routePolylineRef.current) {
        routePolylineRef.current = L.polyline(routeGeometry, {
          color: '#1558C9',
          weight: 5,
          opacity: 0.9,
          lineJoin: 'round',
        }).addTo(map);
      } else {
        routePolylineRef.current.setLatLngs(routeGeometry);
      }

      // Fit map bounds to show route
      const bounds = L.latLngBounds(routeGeometry);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    } else if (routePolylineRef.current) {
      routePolylineRef.current.remove();
      routePolylineRef.current = null;
    }
  }, [routeGeometry]);

  // Update Traffic Signals (Section 19)
  useEffect(() => {
    const layer = signalsLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    signals.forEach((sig) => {
      const isActive = activeSignalId === sig.id || sig.status === 'activated';
      const isApproaching = sig.status === 'approaching';

      let bg = '#1e293b';
      let border = '#475569';
      let pulse = '';

      if (isActive) {
        bg = '#D4FF24';
        border = '#030407';
        pulse = 'animate-bounce';
      } else if (isApproaching) {
        bg = '#eab308';
        border = '#ca8a04';
      }

      const iconHtml = `
        <div class="flex flex-col items-center ${pulse}">
          <div class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold tracking-tight shadow text-white bg-slate-900 border border-slate-700 whitespace-nowrap mb-0.5">
            ${sig.label}
          </div>
          <div class="w-5 h-5 rounded-full flex items-center justify-center border-2 shadow" style="background: ${bg}; border-color: ${border};">
            <svg class="w-3 h-3 ${isActive ? 'text-black' : 'text-white'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </svg>
          </div>
        </div>
      `;

      const signalIcon = L.divIcon({
        className: 'custom-signal-icon',
        html: iconHtml,
        iconSize: [60, 40],
        iconAnchor: [30, 36],
      });

      const marker = L.marker([sig.lat, sig.lng], { icon: signalIcon, zIndexOffset: 300 });
      marker.bindPopup(`
        <strong>${sig.label}: ${sig.name}</strong><br/>
        Road: ${sig.roadName || 'Intersection'}<br/>
        Status: <span class="uppercase font-bold">${sig.status}</span><br/>
        Approach Sensor Radius: ${sig.approachRadiusMeters}m
      `);

      layer.addLayer(marker);
    });
  }, [signals, activeSignalId]);

  const handleCenterOnLocation = () => {
    if (ambulanceLocation && mapRef.current) {
      mapRef.current.setView([ambulanceLocation.lat, ambulanceLocation.lng], 16, { animate: true });
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-xl border border-slate-800 bg-[#030407] ${className}`}>
      <div
        ref={mapContainerRef}
        className={`w-full h-full z-0 ${isManualLocationMode ? 'cursor-crosshair' : ''}`}
      />

      {/* Recenter on Live Location Button */}
      {ambulanceLocation && (
        <button
          type="button"
          onClick={handleCenterOnLocation}
          className="absolute top-3 right-3 z-[1000] px-3 py-1.5 rounded-lg bg-slate-900/95 hover:bg-slate-800 text-white border border-slate-700 shadow-xl flex items-center gap-1.5 text-xs font-semibold backdrop-blur-sm transition-transform active:scale-95"
          title="Center Map on Live Location"
        >
          <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
          </svg>
          <span>Center on My Location</span>
        </button>
      )}

      {/* Manual Selection Overlay Banner */}
      {isManualLocationMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-slate-900/90 backdrop-blur border border-[#1558C9] px-4 py-2 rounded-lg text-xs text-white shadow-xl flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-[#1558C9] animate-ping" />
          <span>Click anywhere on the map to set manual ambulance position</span>
        </div>
      )}

      {/* Map Legend */}
      <div className="absolute bottom-3 left-3 z-[1000] bg-slate-950/90 backdrop-blur border border-slate-800/80 px-3 py-2 rounded-lg text-[11px] text-slate-300 shadow-lg space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1558C9] border border-[#D4FF24]" />
          <span>My Ambulance Live Location</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D4FF24]" />
          <span>Selected Hospital / Signal Active</span>
        </div>
        {routeGeometry && routeGeometry.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-4 h-1 bg-[#1558C9] rounded" />
            <span>Emergency Road Corridor</span>
          </div>
        )}
      </div>
    </div>
  );
};
