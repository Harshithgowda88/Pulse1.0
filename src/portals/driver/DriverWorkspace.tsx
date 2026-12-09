import React, { useState, useEffect, useRef } from 'react';
import {
  DriverProfile,
  HospitalSearchResult,
  ActiveJourney,
  IncomingCaseNotification,
} from '../../types/pulse';
import { pulseApi } from '../../services/api';
import { pulseWs } from '../../services/websocket';
import { getCurrentLivePosition, watchLivePosition, reverseGeocodeCoords } from '../../services/location';
import { MapView } from '../../components/MapView';
import { VoiceAssistantModal } from '../../components/VoiceAssistantModal';

interface DriverWorkspaceProps {
  driver: DriverProfile;
  onLogout: () => void;
}

export const DriverWorkspace: React.FC<DriverWorkspaceProps> = ({ driver, onLogout }) => {
  // Device & Ambulance Location (Section 12)
  const [currentLat, setCurrentLat] = useState<number>(driver.currentLocation?.lat || 37.7749);
  const [currentLng, setCurrentLng] = useState<number>(driver.currentLocation?.lng || -122.4194);
  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(driver.currentLocation?.accuracy ?? null);
  const [isManualLocation, setIsManualLocation] = useState<boolean>(!!driver.currentLocation?.isManual);
  const [locationStatus, setLocationStatus] = useState<'loading' | 'success' | 'denied' | 'unavailable' | 'manual'>(
    driver.currentLocation?.isManual ? 'manual' : 'loading'
  );
  const [locationAddressLabel, setLocationAddressLabel] = useState<string | null>(null);
  const [locationErrorMsg, setLocationErrorMsg] = useState<string | null>(null);
  const [isManualPickMode, setIsManualPickMode] = useState<boolean>(false);
  const isManualRef = useRef<boolean>(!!driver.currentLocation?.isManual);

  // Search & Clinical Requirements (Section 11)
  const [searchQuery, setSearchQuery] = useState('');
  const [interpretedRequirements, setInterpretedRequirements] = useState<{ departments: string[]; facilities: string[]; explanation?: string }>({
    departments: [],
    facilities: [],
  });
  const [suggestedDepartment, setSuggestedDepartment] = useState<string | null>(null);
  const [suggestedExplanation, setSuggestedExplanation] = useState<string | null>(null);

  // Radius ON/OFF (Section 13)
  const [isRadiusOn, setIsRadiusOn] = useState<boolean>(false);
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number>(5);

  // Results & Selection
  const [hospitals, setHospitals] = useState<HospitalSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState<HospitalSearchResult | null>(null);

  // Road Routing & ETA (Section 14 & 15)
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const [remainingMinutes, setRemainingMinutes] = useState<number | null>(null);
  const [routingProvider, setRoutingProvider] = useState<string>('');
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [activeJourney, setActiveJourney] = useState<ActiveJourney | null>(null);

  // Incoming-Case Dispatch Modal (Section 16)
  const [isNotifyModalOpen, setIsNotifyModalOpen] = useState(false);
  const [reportedEmergencyText, setReportedEmergencyText] = useState('');
  const [isSendingNotification, setIsSendingNotification] = useState(false);
  const [notificationSuccess, setNotificationSuccess] = useState<IncomingCaseNotification | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  // Multilingual Voice Assistant Modal
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  // Request Browser Geolocation (with automatic high-accuracy -> standard fallback)
  const requestDeviceLocation = async () => {
    isManualRef.current = false;
    setIsManualLocation(false);
    setIsManualPickMode(false);
    setLocationStatus('loading');
    setLocationErrorMsg(null);

    const res = await getCurrentLivePosition();
    if (res.success && res.coords) {
      const { lat, lng, accuracy } = res.coords;
      setCurrentLat(lat);
      setCurrentLng(lng);
      setLocationAccuracy(accuracy);
      setLocationStatus('success');

      pulseApi.updateDriverLocation(driver.id, {
        lat,
        lng,
        accuracy,
        isManual: false,
      }).catch(() => {});
    } else {
      setLocationStatus(res.reason === 'denied' ? 'denied' : 'unavailable');
      setLocationErrorMsg(res.message || 'Unable to acquire live GPS signal.');
    }
  };

  // Automatically detect and continuously track live GPS coordinates on mount
  useEffect(() => {
    if (!isManualRef.current) {
      requestDeviceLocation();
    }

    const stopWatch = watchLivePosition(
      (coords) => {
        // Respect manual origin selection until driver clicks "Use Live GPS"
        if (isManualRef.current) return;

        setCurrentLat(coords.lat);
        setCurrentLng(coords.lng);
        setLocationAccuracy(coords.accuracy);
        setLocationStatus('success');
        setLocationErrorMsg(null);

        pulseApi.updateDriverLocation(driver.id, {
          lat: coords.lat,
          lng: coords.lng,
          accuracy: coords.accuracy,
          isManual: false,
        }).catch(() => {});
      },
      (reason, msg) => {
        if (isManualRef.current) return;
        if (reason === 'denied') {
          setLocationStatus('denied');
          setLocationErrorMsg(msg);
        }
      }
    );

    return () => {
      stopWatch();
    };
  }, [driver.id]);

  // Reverse geocode current coordinates into a human-readable street/city label
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const label = await reverseGeocodeCoords(currentLat, currentLng);
      if (active && label) {
        setLocationAddressLabel(label);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [currentLat, currentLng]);

  // Perform Hospital Search
  const performSearch = async () => {
    setIsSearching(true);
    try {
      const res = await pulseApi.searchHospitals({
        originLat: currentLat,
        originLng: currentLng,
        query: searchQuery.trim(),
        radiusKm: isRadiusOn ? selectedRadiusKm : null,
      });

      setHospitals(res.results);
      setSuggestedDepartment(res.suggestedDepartment || (res.interpretedRequirements?.departments?.[0] ?? null));
      setSuggestedExplanation(res.interpretedRequirements?.explanation || null);

      if (res.interpretedRequirements) {
        setInterpretedRequirements({
          departments: res.interpretedRequirements.departments || [],
          facilities: res.interpretedRequirements.facilities || [],
          explanation: res.interpretedRequirements.explanation,
        });
      }
    } catch (e) {
      console.error('Search error:', e);
    } finally {
      setIsSearching(false);
    }
  };

  // Real-time search update on query typing or filter changes
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, currentLat, currentLng, isRadiusOn, selectedRadiusKm]);

  // Connect WebSocket
  useEffect(() => {
    pulseWs.connect('driver', driver.id);
  }, [driver.id]);

  // Select Hospital & Calculate Real Road Route (Section 14 & 15)
  const handleSelectHospital = async (hosp: HospitalSearchResult) => {
    setSelectedHospital(hosp);
    setIsCalculatingRoute(true);

    try {
      const routeRes = await pulseApi.getRoute({
        originLat: currentLat,
        originLng: currentLng,
        destinationLat: hosp.location.lat,
        destinationLng: hosp.location.lng,
      });

      setRouteGeometry(routeRes.coordinates);
      setRoadDistanceKm(routeRes.distanceKm);
      setRemainingMinutes(routeRes.durationMinutes);
      setRoutingProvider(routeRes.provider);

      // Create Active Journey in database (Section 15)
      const journey = await pulseApi.createJourney({
        driverId: driver.id,
        hospitalId: hosp.id,
        driverName: driver.fullName,
        vehicleNumber: driver.vehicleNumber,
        driverPhone: driver.phoneNumber,
        originLat: currentLat,
        originLng: currentLng,
        destinationLat: hosp.location.lat,
        destinationLng: hosp.location.lng,
        roadDistanceKm: routeRes.distanceKm,
        durationMinutes: routeRes.durationMinutes,
        routeGeometry: routeRes.coordinates,
      });

      setActiveJourney(journey);
    } catch (e) {
      console.error('Route calculation error:', e);
    } finally {
      setIsCalculatingRoute(false);
    }
  };

  // Refresh Active Journey ETA
  const handleRefreshEta = async () => {
    if (!activeJourney) return;
    try {
      const updated = await pulseApi.refreshJourneyEta(activeJourney.id);
      setActiveJourney(updated.journey);
      setRemainingMinutes(updated.journey.remainingDurationMinutes);
    } catch (e) {
      console.error('Failed to refresh ETA:', e);
    }
  };

  // Send Incoming Case Notification (Section 16)
  const handleSendNotification = async () => {
    if (!selectedHospital || !reportedEmergencyText.trim()) {
      setNotificationError('Please describe the suspected emergency condition.');
      return;
    }

    setIsSendingNotification(true);
    setNotificationError(null);

    const clientRequestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date();
    const etaDate = new Date(now.getTime() + (remainingMinutes || 15) * 60000);

    try {
      const res = await pulseApi.sendNotification({
        journeyId: activeJourney?.id || `jrn_${Date.now()}`,
        driverAccountId: driver.id,
        destinationHospitalId: selectedHospital.id,
        driverName: driver.fullName,
        vehicleNumber: driver.vehicleNumber,
        contactNumber: driver.phoneNumber,
        reportedEmergency: reportedEmergencyText.trim(),
        availableEta: etaDate.toISOString(),
        remainingDurationMinutes: remainingMinutes || 15,
        clientRequestId,
      });

      setNotificationSuccess(res.notification);
    } catch (e: any) {
      setNotificationError(e.message || 'Failed to deliver notification. Please retry.');
    } finally {
      setIsSendingNotification(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6">
      {/* Top Driver Status Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1558C9] text-white flex items-center justify-center font-bold">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v9c0 .6.4 1 1 1h2m0 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0m6 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">{driver.fullName}</h2>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40">
                {driver.vehicleNumber}
              </span>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
              {driver.phoneNumber ? (
                <>
                  <span>{driver.phoneNumber}</span>
                  <span>·</span>
                </>
              ) : null}
              <span className="text-emerald-400">Active Dispatch Ready</span>
            </div>
          </div>
        </div>

        {/* Location & Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={requestDeviceLocation}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-white transition-colors flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5 text-[#1558C9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <circle cx="12" cy="12" r="3" strokeWidth="2.5" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2v3m0 14v3M2 12h3m14 0h3" />
            </svg>
            <span>{isManualLocation ? 'Use GPS' : 'Update GPS'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsManualPickMode(!isManualPickMode)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              isManualPickMode
                ? 'bg-[#1558C9] text-white border-[#1558C9]'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {isManualPickMode ? 'Cancel Pin Selection' : 'Select Origin on Map'}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-xs text-slate-400 hover:text-white transition-colors"
          >
            Exit Portal
          </button>
        </div>
      </div>

      {/* Live GPS Coordinates Banner (Section 12) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 text-xs shadow-lg">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              locationStatus === 'loading'
                ? 'bg-amber-400 animate-pulse'
                : locationStatus === 'denied' || locationStatus === 'unavailable'
                ? 'bg-red-400'
                : isManualLocation
                ? 'bg-[#1558C9]'
                : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
            }`}
          />
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold text-white">
                {locationStatus === 'loading'
                  ? 'Acquiring Live GPS Signal...'
                  : isManualLocation
                  ? 'Manual Starting Position Selected'
                  : locationStatus === 'denied'
                  ? 'Location Permission Needed'
                  : locationStatus === 'unavailable'
                  ? 'GPS Signal Unavailable (Using Fallback Origin)'
                  : 'Live GPS Location Active'}
              </span>
              <span className="text-slate-300 font-mono font-medium">
                {currentLat.toFixed(5)}, {currentLng.toFixed(5)}
              </span>
              {locationAccuracy && !isManualLocation && locationStatus === 'success' && (
                <span className="text-[11px] text-emerald-400 font-mono">
                  (±{locationAccuracy}m)
                </span>
              )}
            </div>
            {locationAddressLabel && (
              <div className="text-[11px] text-slate-400 mt-0.5">
                Area: <span className="text-slate-200">{locationAddressLabel}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {locationErrorMsg && (locationStatus === 'denied' || locationStatus === 'unavailable') && (
            <span className="text-amber-300 text-[11px] bg-amber-950/60 px-2.5 py-1 rounded border border-amber-800 max-w-sm">
              {locationErrorMsg}
            </span>
          )}
          <button
            type="button"
            onClick={requestDeviceLocation}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg border border-slate-700 font-medium transition-colors whitespace-nowrap"
          >
            {isManualLocation ? 'Switch to Live GPS' : 'Refresh GPS'}
          </button>
        </div>
      </div>

      {/* Main Grid: Search & Results (Left) + Leaflet Map & Selected Journey (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (5 cols): Search Controls & Hospital Cards */}
        <div className="lg:col-span-5 space-y-4">
          {/* Search Box */}
          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/70 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300">
                Hospital Search / Suspected Emergency
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. Cardiology and CT scan, Stroke, Trauma, Fracture..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && performSearch()}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={performSearch}
                  disabled={isSearching}
                  className="px-4 py-2 bg-[#1558C9] hover:bg-blue-600 text-xs font-semibold text-white rounded-xl transition-colors whitespace-nowrap shadow"
                >
                  {isSearching ? 'Searching...' : 'Search'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsVoiceModalOpen(true)}
                  title="Multilingual Voice Assistant (English / Kannada)"
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-[#D4FF24] border border-slate-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shadow active:scale-95"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                  </svg>
                  <span>Voice / ಧ್ವನಿ</span>
                </button>
              </div>
            </div>

            {/* Prominent Clinical Department Suggestion Banner */}
            {(suggestedDepartment || searchQuery.trim()) && (
              <div className="p-3.5 rounded-xl bg-blue-950/80 border border-[#1558C9] text-white space-y-2 shadow-lg shadow-blue-950/40 animate-in fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D4FF24] animate-pulse" />
                    <span className="text-xs font-semibold text-slate-300">Suggested Department:</span>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#1558C9] text-[#D4FF24] font-black text-xs uppercase tracking-wider shadow-sm">
                      {suggestedDepartment || (
                        searchQuery.toLowerCase().includes('heart') || searchQuery.toLowerCase().includes('cardio')
                          ? 'Cardiology'
                          : searchQuery.toLowerCase().includes('fracture') || searchQuery.toLowerCase().includes('bone') || searchQuery.toLowerCase().includes('ortho')
                          ? 'Orthopaedics'
                          : 'Emergency medicine'
                      )}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-blue-900/60 border border-blue-700/60 text-blue-200 font-mono">
                    Clinical Match
                  </span>
                </div>

                <p className="text-xs text-blue-100 leading-relaxed font-medium">
                  {suggestedExplanation || (
                    suggestedDepartment?.toLowerCase().includes('cardio') || searchQuery.toLowerCase().includes('heart')
                      ? 'Cardiology department suggested for acute heart attack & coronary care.'
                      : suggestedDepartment?.toLowerCase().includes('ortho') || searchQuery.toLowerCase().includes('fracture') || searchQuery.toLowerCase().includes('bone')
                      ? 'Orthopaedics (Orthopedic) department suggested for bone fractures & musculoskeletal trauma.'
                      : 'Emergency trauma centers matching your requirement.'
                  )}
                </p>
              </div>
            )}

            {/* Radius Switch (Section 13) */}
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="radiusToggle"
                  checked={isRadiusOn}
                  onChange={(e) => setIsRadiusOn(e.target.checked)}
                  className="w-4 h-4 rounded text-[#1558C9] bg-slate-950 border-slate-700 focus:ring-0"
                />
                <label htmlFor="radiusToggle" className="text-xs text-slate-300 font-medium cursor-pointer">
                  Limit search radius
                </label>
              </div>

              {isRadiusOn && (
                <div className="flex items-center gap-1">
                  {[2, 4, 5, 8, 10].map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setSelectedRadiusKm(km)}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                        selectedRadiusKm === km
                          ? 'bg-[#1558C9] text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {km} km
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Results List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>{hospitals.length} Matching Hospital{hospitals.length === 1 ? '' : 's'}</span>
              <span>Sorted nearest first</span>
            </div>

            {hospitals.length === 0 ? (
              <div className="p-8 rounded-2xl border border-slate-800 bg-slate-900/40 text-center space-y-2">
                <div className="text-slate-500 text-2xl">🏥</div>
                <h4 className="text-sm font-semibold text-slate-300">No matching hospitals found</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  {isRadiusOn
                    ? `No hospitals match inside ${selectedRadiusKm} km. Try turning radius OFF or selecting a wider distance.`
                    : 'No hospitals match these clinical requirements yet.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
                {hospitals.map((hosp) => {
                  const isSelected = selectedHospital?.id === hosp.id;
                  return (
                    <div
                      key={hosp.id}
                      className={`p-4 rounded-2xl border transition-all text-left space-y-3 ${
                        isSelected
                          ? 'border-[#1558C9] bg-slate-900/90 shadow-lg shadow-[#1558C9]/10'
                          : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-white leading-snug">
                            {hosp.hospitalName}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">{hosp.fullAddress}</p>
                        </div>
                        <div className="text-right whitespace-nowrap">
                          <span className="text-xs font-mono font-bold text-[#D4FF24]">
                            {hosp.distanceGeographicKm} km
                          </span>
                          <span className="block text-[10px] text-slate-500">as crow flies</span>
                        </div>
                      </div>

                      {/* Suggested Department Badge */}
                      {suggestedDepartment && (hosp.departments || []).some((d: string) =>
                        d.toLowerCase().includes(suggestedDepartment.toLowerCase().replace(/s$/, '')) ||
                        (suggestedDepartment.toLowerCase().includes('cardio') && d.toLowerCase().includes('cardio')) ||
                        (suggestedDepartment.toLowerCase().includes('ortho') && d.toLowerCase().includes('ortho'))
                      ) && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-950/90 border border-[#1558C9] text-[#D4FF24] text-xs font-bold shadow-sm">
                          <span>✦ Department Available: {suggestedDepartment}</span>
                        </div>
                      )}

                      {/* Departments list with highlighted primary match */}
                      <div className="space-y-1.5 text-left">
                        <span className="text-[11px] text-slate-400 font-medium block">
                          Departments Offered:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(hosp.departments || []).map((dept: string) => {
                            const isMatch = suggestedDepartment && (
                              dept.toLowerCase().includes(suggestedDepartment.toLowerCase().replace(/s$/, '')) ||
                              (suggestedDepartment.toLowerCase().includes('cardio') && dept.toLowerCase().includes('cardio')) ||
                              (suggestedDepartment.toLowerCase().includes('ortho') && dept.toLowerCase().includes('ortho'))
                            );
                            return (
                              <span
                                key={dept}
                                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                                  isMatch
                                    ? 'bg-[#1558C9] text-[#D4FF24] font-bold border border-[#D4FF24]/50 shadow-sm'
                                    : 'bg-slate-800 text-slate-300 border border-slate-700/60'
                                }`}
                              >
                                {dept}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      {/* Facilities metadata */}
                      <div className="text-[11px] text-slate-400 space-y-1">
                        <div>
                          <span className="text-slate-500 font-medium">Facilities: </span>
                          <span>{(hosp.facilities || []).join(', ')}</span>
                        </div>
                        {hosp.is24HourEmergency && (
                          <div className="text-emerald-400 font-medium">
                            ✓ 24-Hour Emergency Care Active
                          </div>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectHospital(hosp)}
                          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors ${
                            isSelected
                              ? 'bg-blue-900/50 text-blue-200 border border-blue-700'
                              : 'bg-[#1558C9] hover:bg-blue-600 text-white'
                          }`}
                        >
                          {isSelected ? 'Route Selected' : 'Show Route'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHospital(hosp);
                            setIsNotifyModalOpen(true);
                          }}
                          className="py-1.5 px-3 rounded-lg border border-[#D4FF24]/60 bg-[#D4FF24]/10 hover:bg-[#D4FF24]/20 text-[#D4FF24] text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          Notify Hospital
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (7 cols): Leaflet Map & Active Journey Card */}
        <div className="lg:col-span-7 space-y-4">
          <MapView
            ambulanceLocation={{
              lat: currentLat,
              lng: currentLng,
              accuracy: locationAccuracy ?? undefined,
              isManual: isManualLocation,
            }}
            hospitals={hospitals}
            selectedHospital={selectedHospital}
            onSelectHospital={handleSelectHospital}
            radiusKm={isRadiusOn ? selectedRadiusKm : null}
            routeGeometry={routeGeometry}
            isManualLocationMode={isManualPickMode}
            onManualLocationSelect={(lat, lng) => {
              isManualRef.current = true;
              setCurrentLat(lat);
              setCurrentLng(lng);
              setLocationAccuracy(null);
              setIsManualLocation(true);
              setLocationStatus('manual');
              setIsManualPickMode(false);
              pulseApi.updateDriverLocation(driver.id, { lat, lng, isManual: true }).catch(() => {});
            }}
            className="h-[460px] w-full"
          />

          {/* Active Selected Journey & Arrival Estimate (Section 15) */}
          {selectedHospital && (
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/80 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <span className="text-[10px] font-semibold tracking-wider uppercase text-slate-400">
                    Selected Emergency Destination
                  </span>
                  <h3 className="text-lg font-bold text-white">{selectedHospital.hospitalName}</h3>
                  <p className="text-xs text-slate-400">{selectedHospital.fullAddress}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsNotifyModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#D4FF24] hover:bg-lime-300 text-black font-bold text-xs transition-colors shadow-lg shadow-lime-400/10 flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4 text-black" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <span>Dispatch Incoming Case</span>
                </button>
              </div>

              {/* Estimate strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70">
                  <div className="text-[11px] text-slate-400">Road Distance</div>
                  <div className="text-lg font-mono font-bold text-white tabular-nums">
                    {roadDistanceKm ? `${roadDistanceKm} km` : 'Calculating...'}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70">
                  <div className="text-[11px] text-slate-400">Estimated Travel Time</div>
                  <div className="text-lg font-mono font-bold text-[#D4FF24] tabular-nums">
                    {remainingMinutes ? `About ${remainingMinutes} min` : 'Calculating...'}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70">
                  <div className="text-[11px] text-slate-400">Estimated Arrival (ETA)</div>
                  <div className="text-lg font-mono font-bold text-[#1558C9] tabular-nums">
                    {activeJourney?.estimatedArrivalTime
                      ? new Date(activeJourney.estimatedArrivalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : remainingMinutes
                      ? new Date(Date.now() + remainingMinutes * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : '--:--'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>Routing: {routingProvider || 'OSRM Real Road Routing Engine'}</span>
                <button
                  type="button"
                  onClick={handleRefreshEta}
                  className="text-blue-400 hover:text-blue-300 font-medium underline"
                >
                  Refresh ETA Estimate
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Incoming Case Dispatch Modal (Section 16) */}
      {isNotifyModalOpen && selectedHospital && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#070b14] p-6 shadow-2xl text-left space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-white">Send Incoming-Case Notification</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Direct dispatch alert to {selectedHospital.hospitalName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsNotifyModalOpen(false);
                  setNotificationSuccess(null);
                  setNotificationError(null);
                }}
                className="text-slate-400 hover:text-white p-1 text-lg"
              >
                ✕
              </button>
            </div>

            {notificationSuccess ? (
              <div className="space-y-4 py-4 text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                  <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-white">Notification Delivered</h4>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    {selectedHospital.hospitalName} emergency management has received this incoming alert over WebSocket.
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-left space-y-1 font-mono">
                  <div>Notification ID: {notificationSuccess.id}</div>
                  <div>Reported: {notificationSuccess.reportedEmergency}</div>
                  <div>Vehicle: {notificationSuccess.vehicleNumber}</div>
                  <div>Estimated Arrival: {new Date(notificationSuccess.availableEta).toLocaleTimeString()}</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsNotifyModalOpen(false);
                    setNotificationSuccess(null);
                  }}
                  className="px-6 py-2 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-semibold text-xs"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {notificationError && (
                  <div className="p-3 rounded-lg bg-red-950/50 border border-red-800 text-red-200 text-xs">
                    {notificationError}
                  </div>
                )}

                {/* Dispatch Details Review Card */}
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Destination:</span>
                    <span className="font-semibold text-white">{selectedHospital.hospitalName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ambulance Vehicle:</span>
                    <span className="font-mono text-[#D4FF24]">{driver.vehicleNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Driver Name:</span>
                    <span className="text-white">{driver.fullName}</span>
                  </div>
                  {driver.phoneNumber ? (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Driver Contact:</span>
                      <span className="text-white">{driver.phoneNumber}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span className="text-slate-400">Estimated Travel Time:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {remainingMinutes ? `About ${remainingMinutes} min` : '15 min'}
                    </span>
                  </div>
                </div>

                {/* Reported Emergency Input */}
                <div>
                  <label className="text-xs font-semibold text-slate-300">
                    Reported Emergency Condition & Patient Summary
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="e.g. 54-year-old male with severe chest pain radiating to left arm. Oxygen saturation 92%, BP 140/90. Requires urgent cardiac catheterization."
                    value={reportedEmergencyText}
                    onChange={(e) => setReportedEmergencyText(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNotifyModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-800 text-slate-400 hover:text-white text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSendNotification}
                    disabled={isSendingNotification || !reportedEmergencyText.trim()}
                    className="px-5 py-2.5 rounded-xl bg-[#D4FF24] hover:bg-lime-300 disabled:opacity-50 text-black font-bold text-xs transition-colors shadow-lg"
                  >
                    {isSendingNotification ? 'Sending to Hospital...' : 'Confirm & Send Notification'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Multilingual Voice Assistant Modal */}
      <VoiceAssistantModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        driver={driver}
        originLocation={{ lat: currentLat, lng: currentLng }}
        onHospitalSelected={(hosp) => {
          handleSelectHospital(hosp);
        }}
      />
    </div>
  );
};
