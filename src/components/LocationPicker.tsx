import React, { useState } from 'react';
import { pulseApi } from '../services/api';
import { getCurrentLivePosition, reverseGeocodeCoords } from '../services/location';
import { MapView } from './MapView';

interface LocationPickerProps {
  initialLocation?: {
    lat: number;
    lng: number;
    originalLink?: string;
  };
  address: string;
  onAddressChange: (address: string) => void;
  onConfirmLocation: (location: {
    lat: number;
    lng: number;
    originalLink?: string;
    confirmedAt: string;
  }) => void;
  isEditing?: boolean;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  initialLocation,
  address,
  onAddressChange,
  onConfirmLocation,
}) => {
  const [activeTab, setActiveTab] = useState<'link' | 'map' | 'manual'>('map');
  const [linkInput, setLinkInput] = useState(initialLocation?.originalLink || '');
  const [isResolving, setIsResolving] = useState(false);
  const [resolveMessage, setResolveMessage] = useState<string | null>(null);

  const [currentLat, setCurrentLat] = useState<number>(initialLocation?.lat ?? 37.7749);
  const [currentLng, setCurrentLng] = useState<number>(initialLocation?.lng ?? -122.4194);
  const [isConfirmed, setIsConfirmed] = useState(initialLocation?.lat != null);

  // Method A: Link Resolution
  const handleResolveLink = async () => {
    if (!linkInput.trim()) return;
    setIsResolving(true);
    setResolveMessage(null);

    try {
      const res = await pulseApi.resolveLocationLink(linkInput.trim());
      if (res.success && res.candidateLocation) {
        setCurrentLat(res.candidateLocation.lat);
        setCurrentLng(res.candidateLocation.lng);
        setResolveMessage('Location candidate found. Please verify the pin at the ambulance entrance and confirm.');
        setIsConfirmed(false);
      } else {
        setResolveMessage(res.message || 'Could not parse exact coordinates. Please click on the map to place your entrance pin.');
      }
    } catch (e: any) {
      setResolveMessage(e.message || 'Resolution failed. Please choose your location on the map.');
    } finally {
      setIsResolving(false);
    }
  };

  // Method B: Map Click Pin
  const handleMapPinSelect = (lat: number, lng: number) => {
    setCurrentLat(lat);
    setCurrentLng(lng);
    setIsConfirmed(false);
    setResolveMessage('Entrance pin updated. Click "Confirm Location" below to save.');
  };

  // Method D: Live Device GPS
  const handleUseCurrentLocation = async () => {
    setResolveMessage('Fetching live device GPS coordinates...');
    const res = await getCurrentLivePosition();
    if (res.success && res.coords) {
      const { lat, lng, accuracy } = res.coords;
      setCurrentLat(lat);
      setCurrentLng(lng);
      setIsConfirmed(false);
      const area = await reverseGeocodeCoords(lat, lng);
      setResolveMessage(
        `Detected live location: ${lat.toFixed(5)}, ${lng.toFixed(5)} (±${accuracy}m)${area ? ` · ${area}` : ''}`
      );
      if (!address.trim() && area) {
        onAddressChange(area);
      }
    } else {
      setResolveMessage(res.message || 'Unable to retrieve device GPS. Please check browser permissions or select on the map.');
    }
  };

  // Save / Confirm
  const handleConfirm = () => {
    setIsConfirmed(true);
    onConfirmLocation({
      lat: currentLat,
      lng: currentLng,
      originalLink: linkInput.trim() || undefined,
      confirmedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-100">Ambulance-Accessible Hospital Entrance</h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Place the pin directly at the emergency vehicle bay / ambulance entrance for exact dispatch routing.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
          </svg>
          <span>Use Current GPS Location</span>
        </button>
      </div>

      {/* Method Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors ${
            activeTab === 'map' ? 'bg-[#1558C9] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Select on Map
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('link')}
          className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors ${
            activeTab === 'link' ? 'bg-[#1558C9] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Paste Location Link
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('manual')}
          className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors ${
            activeTab === 'manual' ? 'bg-[#1558C9] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Manual Coordinates
        </button>
      </div>

      {/* Tab A: Link Entry */}
      {activeTab === 'link' && (
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300">
            Google Maps or OpenStreetMap URL
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              placeholder="https://maps.google.com/?q=..."
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleResolveLink}
              disabled={isResolving || !linkInput.trim()}
              className="px-4 py-2 bg-[#1558C9] hover:bg-blue-600 disabled:opacity-50 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap"
            >
              {isResolving ? 'Resolving...' : 'Resolve Link'}
            </button>
          </div>
        </div>
      )}

      {/* Tab C: Manual Coordinates */}
      {activeTab === 'manual' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-300">Latitude</label>
            <input
              type="number"
              step="any"
              value={currentLat}
              onChange={(e) => {
                setCurrentLat(parseFloat(e.target.value) || 0);
                setIsConfirmed(false);
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-[#1558C9] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Longitude</label>
            <input
              type="number"
              step="any"
              value={currentLng}
              onChange={(e) => {
                setCurrentLng(parseFloat(e.target.value) || 0);
                setIsConfirmed(false);
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-[#1558C9] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Interactive Map Preview & Pin Placement */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Click anywhere on the preview map to move the entrance pin</span>
          <span className="font-mono text-slate-300">
            {currentLat.toFixed(5)}, {currentLng.toFixed(5)}
          </span>
        </div>

        <MapView
          ambulanceLocation={{ lat: currentLat, lng: currentLng, isManual: true }}
          isManualLocationMode={true}
          onManualLocationSelect={handleMapPinSelect}
          className="h-[280px] w-full"
        />
      </div>

      {resolveMessage && (
        <div className="text-xs p-2.5 rounded-lg bg-blue-950/40 border border-blue-800/60 text-blue-200">
          {resolveMessage}
        </div>
      )}

      {/* Confirmation & Address input */}
      <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="w-full sm:w-2/3">
          <input
            type="text"
            placeholder="Full physical street address & ambulance gate notes"
            value={address}
            onChange={(e) => onAddressChange(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          className={`w-full sm:w-auto px-5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
            isConfirmed
              ? 'bg-emerald-600/90 text-white hover:bg-emerald-600'
              : 'bg-[#1558C9] text-white hover:bg-blue-600'
          }`}
        >
          {isConfirmed ? (
            <>
              <svg className="w-4 h-4 text-emerald-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
              </svg>
              Location Confirmed
            </>
          ) : (
            'Confirm Entrance Coordinates'
          )}
        </button>
      </div>
    </div>
  );
};
