import React, { useState } from 'react';
import { pulseApi } from '../../services/api';
import { getCurrentLivePosition, reverseGeocodeCoords } from '../../services/location';
import { HospitalProfile } from '../../types/pulse';
import { MapView } from '../../components/MapView';

interface HospitalAuthProps {
  onAuthenticated: (hospital: HospitalProfile) => void;
}

const DEFAULT_DEPARTMENTS = [
  'Cardiology',
  'Neurology',
  'Orthopaedics',
  'Ophthalmology',
  'Gynaecology and obstetrics',
  'Andrology',
  'General medicine',
  'Gastroenterology',
  'Urology',
  'Oncology',
  'General surgery',
  'Paediatrics',
  'Emergency medicine',
];

const DEFAULT_FACILITIES = [
  'X-ray',
  'CT scan',
  'MRI',
  'Ultrasound',
  'ECG',
  'Laboratory testing',
  'ICU',
  'Operation theatre',
  '24-hour emergency care',
];

export const HospitalAuth: React.FC<HospitalAuthProps> = ({ onAuthenticated }) => {
  // Hospital Name
  const [hospitalName, setHospitalName] = useState('');

  // Hospital Location (Paste location link, Resolve Link, Use Live GPS, Interactive Map)
  const [locationLink, setLocationLink] = useState('');
  const [isResolving, setIsResolving] = useState(false);
  const [resolvedCoords, setResolvedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [resolveFeedback, setResolveFeedback] = useState<string | null>(null);

  // Available Services: Departments, Facilities, and 24/7 Emergency
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([
    'Emergency medicine',
    'Cardiology',
    'General surgery',
  ]);
  const [customDepartment, setCustomDepartment] = useState('');
  const [allDepartments, setAllDepartments] = useState<string[]>(DEFAULT_DEPARTMENTS);

  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([
    'CT scan',
    'X-ray',
    'ICU',
    '24-hour emergency care',
  ]);
  const [customFacility, setCustomFacility] = useState('');
  const [allFacilities, setAllFacilities] = useState<string[]>(DEFAULT_FACILITIES);

  const [is24HourEmergency, setIs24HourEmergency] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Resolve Link handler (reads Google Maps / OpenStreetMap link or coordinates)
  const handleResolveLink = async () => {
    if (!locationLink.trim()) {
      setResolveFeedback('Please paste a Google Maps location link or coordinates first.');
      return;
    }

    setIsResolving(true);
    setResolveFeedback(null);

    try {
      const res = await pulseApi.resolveLocationLink(locationLink.trim());
      if (res.success && res.candidateLocation) {
        setResolvedCoords(res.candidateLocation);
        setLocationConfirmed(true);
        setResolveFeedback(
          `Location Confirmed: ${res.candidateLocation.lat.toFixed(5)}, ${res.candidateLocation.lng.toFixed(5)}`
        );
      } else {
        setResolveFeedback(
          res.message || 'Could not parse exact coordinates from link. Use Live GPS or click on the map preview.'
        );
      }
    } catch (e: any) {
      setResolveFeedback(e.message || 'Could not resolve link. Please use Live GPS or click on the map.');
    } finally {
      setIsResolving(false);
    }
  };

  // Detect Live GPS for Hospital Location
  const handleUseLiveGps = async () => {
    setIsResolving(true);
    setResolveFeedback('Detecting live device GPS coordinates...');
    try {
      const res = await getCurrentLivePosition();
      if (res.success && res.coords) {
        const { lat, lng, accuracy } = res.coords;
        setResolvedCoords({ lat, lng });
        setLocationConfirmed(true);
        const area = await reverseGeocodeCoords(lat, lng);
        setResolveFeedback(
          `Live GPS Confirmed: ${lat.toFixed(5)}, ${lng.toFixed(5)} (±${accuracy}m)${area ? ` · ${area}` : ''}`
        );
      } else {
        setResolveFeedback(res.message || 'Unable to detect GPS. Please paste a Google Maps link and click Resolve Link.');
      }
    } finally {
      setIsResolving(false);
    }
  };

  // Department Toggle
  const toggleDepartment = (dept: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const handleAddCustomDepartment = () => {
    if (!customDepartment.trim()) return;
    const name = customDepartment.trim();
    if (!allDepartments.includes(name)) {
      setAllDepartments([...allDepartments, name]);
      setSelectedDepartments([...selectedDepartments, name]);
    }
    setCustomDepartment('');
  };

  // Facility Toggle
  const toggleFacility = (fac: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  const handleAddCustomFacility = () => {
    if (!customFacility.trim()) return;
    const name = customFacility.trim();
    if (!allFacilities.includes(name)) {
      setAllFacilities([...allFacilities, name]);
      setSelectedFacilities([...selectedFacilities, name]);
    }
    setCustomFacility('');
  };

  // Direct Entry: Enter as Hospital
  const handleEnterAsHospital = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hospitalName.trim()) {
      setError('Please enter your Hospital Name.');
      return;
    }

    if (!resolvedCoords || !locationConfirmed) {
      setError('Please set your Hospital Location using "Use Live GPS" or by resolving a Google Maps link.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const res = await pulseApi.registerHospital({
        hospitalName: hospitalName.trim(),
        location: {
          lat: resolvedCoords.lat,
          lng: resolvedCoords.lng,
          originalLink: locationLink.trim(),
          confirmedAt: new Date().toISOString(),
        },
        departments: selectedDepartments,
        facilities: selectedFacilities,
        emergencyHours: is24HourEmergency ? '24/7 Emergency Care' : 'Standard Emergency Hours',
        is24HourEmergency,
      });

      onAuthenticated(res.hospital);
    } catch (e: any) {
      setError(e.message || 'Unable to enter hospital dashboard. Please check your information.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 shadow-2xl backdrop-blur-sm">
        {/* Header */}
        <div className="text-center space-y-2 mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#1558C9]/20 text-[#1558C9] border border-[#1558C9]/40 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 9h6M9 13h6M12 9v8" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Hospital Portal</h2>
          <p className="text-xs text-slate-400">
            Enter your hospital name, location, and available services to open the emergency dashboard immediately.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/50 border border-red-800/80 text-red-200 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleEnterAsHospital} className="space-y-5">
          {/* 1. Hospital Name */}
          <div>
            <label className="text-xs font-semibold text-slate-300">Hospital Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Apex Metropolitan Trauma & Emergency Hospital"
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
            />
          </div>

          {/* 2. Hospital Location (Paste link, Resolve Link, Live GPS, Interactive Map) */}
          <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/70 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-200">
                Hospital Location
              </label>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Use your live GPS location or paste a Google Maps link to your ambulance-accessible entrance.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="https://maps.app.goo.gl/... or https://maps.google.com/?q=..."
                value={locationLink}
                onChange={(e) => {
                  setLocationLink(e.target.value);
                  setLocationConfirmed(false);
                }}
                className="flex-1 min-w-[200px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleResolveLink}
                disabled={isResolving || !locationLink.trim()}
                className="px-4 py-2 bg-[#1558C9] hover:bg-blue-600 disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors whitespace-nowrap shadow"
              >
                {isResolving ? 'Resolving...' : 'Resolve Link'}
              </button>
              <button
                type="button"
                onClick={handleUseLiveGps}
                disabled={isResolving}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-[#D4FF24] border border-slate-700 font-semibold text-xs rounded-xl transition-colors whitespace-nowrap flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
                </svg>
                <span>Use Live GPS</span>
              </button>
            </div>

            {/* Location Confirmed Indicator & Map Preview */}
            {resolveFeedback && (
              <div
                className={`p-2.5 rounded-lg text-xs flex items-center justify-between gap-2 ${
                  locationConfirmed
                    ? 'bg-emerald-950/40 border border-emerald-800 text-emerald-300'
                    : 'bg-blue-950/40 border border-blue-800 text-blue-200'
                }`}
              >
                <span>{resolveFeedback}</span>
                {locationConfirmed && (
                  <span className="font-bold text-xs bg-emerald-500 text-black px-2 py-0.5 rounded shrink-0">
                    Location Confirmed
                  </span>
                )}
              </div>
            )}

            {/* Map Preview when coordinates resolved */}
            {resolvedCoords && (
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Ambulance Bay Entrance Pin:</span>
                  <span className="font-mono text-[#D4FF24]">
                    {resolvedCoords.lat.toFixed(5)}, {resolvedCoords.lng.toFixed(5)}
                  </span>
                </div>
                <MapView
                  ambulanceLocation={{ lat: resolvedCoords.lat, lng: resolvedCoords.lng, isManual: true }}
                  isManualLocationMode={true}
                  onManualLocationSelect={(lat, lng) => {
                    setResolvedCoords({ lat, lng });
                    setLocationConfirmed(true);
                    setResolveFeedback(`Pin adjusted: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                  }}
                  className="h-[200px] w-full rounded-lg"
                />
                <p className="text-[10px] text-slate-500">
                  Tip: Click anywhere on the preview map above to fine-tune the exact ambulance gate position.
                </p>
              </div>
            )}
          </div>

          {/* 3. Available Services: Hospital Listed Departments */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Available Services — Departments
              </label>
              <span className="text-[11px] text-[#D4FF24]">{selectedDepartments.length} selected</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allDepartments.map((dept) => {
                const isChecked = selectedDepartments.includes(dept);
                return (
                  <label
                    key={dept}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-[#1558C9] bg-[#1558C9]/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleDepartment(dept)}
                      className="rounded text-[#1558C9] bg-slate-900 border-slate-700 focus:ring-0"
                    />
                    <span className="truncate">{dept}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="Add another department..."
                value={customDepartment}
                onChange={(e) => setCustomDepartment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomDepartment())}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomDepartment}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs rounded-lg transition-colors whitespace-nowrap"
              >
                + Add Department
              </button>
            </div>
          </div>

          {/* Facilities */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Available Services — Facilities
              </label>
              <span className="text-[11px] text-[#D4FF24]">{selectedFacilities.length} selected</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allFacilities.map((fac) => {
                const isChecked = selectedFacilities.includes(fac);
                return (
                  <label
                    key={fac}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-[#1558C9] bg-[#1558C9]/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleFacility(fac)}
                      className="rounded text-[#1558C9] bg-slate-900 border-slate-700 focus:ring-0"
                    />
                    <span className="truncate">{fac}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="Add another facility..."
                value={customFacility}
                onChange={(e) => setCustomFacility(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomFacility())}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomFacility}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs rounded-lg transition-colors whitespace-nowrap"
              >
                + Add Facility
              </button>
            </div>
          </div>

          {/* Emergency 24/7 */}
          <div className="pt-2 border-t border-slate-800">
            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-800 bg-slate-950/80 cursor-pointer">
              <input
                type="checkbox"
                checked={is24HourEmergency}
                onChange={(e) => setIs24HourEmergency(e.target.checked)}
                className="w-4 h-4 rounded text-[#1558C9] bg-slate-900 border-slate-700 focus:ring-0"
              />
              <div>
                <span className="text-xs font-bold text-white block">Emergency 24/7</span>
                <span className="text-[11px] text-slate-400">
                  24-hour continuous emergency care, trauma reception, and triage active
                </span>
              </div>
            </label>
          </div>

          {/* Primary Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="mt-6 w-full py-3 px-4 rounded-xl bg-[#1558C9] hover:bg-blue-600 disabled:opacity-50 text-white font-bold text-xs transition-colors shadow-lg shadow-[#1558C9]/20"
          >
            {isLoading ? 'Opening Hospital Dashboard...' : 'Enter as Hospital'}
          </button>
        </form>
      </div>
    </div>
  );
};
