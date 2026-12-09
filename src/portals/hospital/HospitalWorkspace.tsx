import React, { useState, useEffect } from 'react';
import { HospitalProfile, IncomingCaseNotification } from '../../types/pulse';
import { pulseApi } from '../../services/api';
import { pulseWs } from '../../services/websocket';
import { pulseAudio } from '../../services/audio';
import { LocationPicker } from '../../components/LocationPicker';

interface HospitalWorkspaceProps {
  hospital: HospitalProfile;
  onUpdateHospital: (hospital: HospitalProfile) => void;
  onLogout: () => void;
}

export const HospitalWorkspace: React.FC<HospitalWorkspaceProps> = ({
  hospital,
  onUpdateHospital,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'cases' | 'profile' | 'account'>('cases');

  // Notifications State (Section 17 & 18)
  const [notifications, setNotifications] = useState<IncomingCaseNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(pulseAudio.isEnabled());
  const [hasNewAlertBanner, setHasNewAlertBanner] = useState<boolean>(false);

  // Digital Hospital Booklet State (Section 7)
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [editPhone, setEditPhone] = useState(hospital.contactPhone);
  const [editAddress, setEditAddress] = useState(hospital.fullAddress);
  const [editLocation, setEditLocation] = useState(hospital.location);
  const [editDepartments, setEditDepartments] = useState<string[]>(hospital.departments || []);
  const [editFacilities, setEditFacilities] = useState<string[]>(hospital.facilities || []);
  const [editEmergencyHours, setEditEmergencyHours] = useState(hospital.emergencyHours || '24/7');
  const [editIs24h, setEditIs24h] = useState(hospital.is24HourEmergency);
  const [editDescription, setEditDescription] = useState(hospital.shortDescription || '');
  const [customDept, setCustomDept] = useState('');
  const [customFac, setCustomFac] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditingProfile) {
      setEditPhone(hospital.contactPhone);
      setEditAddress(hospital.fullAddress);
      setEditLocation(hospital.location);
      setEditDepartments(hospital.departments || []);
      setEditFacilities(hospital.facilities || []);
      setEditEmergencyHours(hospital.emergencyHours || '24/7');
      setEditIs24h(hospital.is24HourEmergency);
      setEditDescription(hospital.shortDescription || '');
    }
  }, [hospital, isEditingProfile]);

  // Load existing notifications strictly for this hospital
  const fetchNotifications = async () => {
    try {
      const items = await pulseApi.getHospitalNotifications(hospital.id);
      setNotifications(items);
      setUnreadCount(items.filter(n => !n.isRead).length);
    } catch (e) {
      console.error('Failed to load notifications:', e);
    }
  };

  useEffect(() => {
    fetchNotifications();

    // Connect WebSocket authorized for this specific hospital account (Section 18)
    pulseWs.connect('hospital', hospital.id);

    // Listen for live incoming case notifications
    const unsubCase = pulseWs.on('CASE_NOTIFICATION', (payload) => {
      if (payload.notification && payload.notification.destinationHospitalId === hospital.id) {
        // Add new case (idempotent check)
        setNotifications((prev) => {
          if (prev.some(n => n.id === payload.notification.id)) {
            return prev;
          }
          return [payload.notification, ...prev];
        });
        setUnreadCount((c) => c + 1);
        setHasNewAlertBanner(true);

        // Play hospital alert chime
        pulseAudio.playIncomingCaseAlert();
      }
    });

    // Listen for live ETA updates on existing cases (Section 17: update existing case rather than duplicate)
    const unsubEta = pulseWs.on('ETA_UPDATED', (payload) => {
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id === payload.notificationId || n.journeyId === payload.journeyId) {
            return {
              ...n,
              availableEta: payload.availableEta,
              remainingDurationMinutes: payload.remainingDurationMinutes,
              lastUpdated: payload.lastUpdated,
            };
          }
          return n;
        })
      );
    });

    return () => {
      unsubCase();
      unsubEta();
    };
  }, [hospital.id]);

  // Toggle audio chime (Section 17)
  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    pulseAudio.setEnabled(next);
    if (next) {
      pulseAudio.playIncomingCaseAlert();
    }
  };

  // Mark single notification read
  const handleMarkRead = async (notifId: string) => {
    try {
      await pulseApi.markNotificationRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (e) {
      // ignore
    }
  };

  // Profile Save
  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setProfileSuccessMsg(null);
    setProfileErrorMsg(null);
    try {
      const res = await pulseApi.updateHospitalProfile(hospital.id, {
        contactPhone: editPhone,
        fullAddress: editAddress,
        location: editLocation,
        departments: editDepartments,
        facilities: editFacilities,
        emergencyHours: editEmergencyHours,
        is24HourEmergency: editIs24h,
        shortDescription: editDescription,
      });

      onUpdateHospital(res.hospital);
      setIsEditingProfile(false);
      setProfileSuccessMsg('Hospital Profile Booklet successfully updated and published to driver dispatch.');
      setTimeout(() => setProfileSuccessMsg(null), 4000);
    } catch (e: any) {
      setProfileErrorMsg(e.message || 'Failed to save hospital profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCancelEdit = () => {
    setEditPhone(hospital.contactPhone);
    setEditAddress(hospital.fullAddress);
    setEditLocation(hospital.location);
    setEditDepartments(hospital.departments || []);
    setEditFacilities(hospital.facilities || []);
    setEditEmergencyHours(hospital.emergencyHours || '24/7');
    setEditIs24h(hospital.is24HourEmergency);
    setEditDescription(hospital.shortDescription || '');
    setIsEditingProfile(false);
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Hospital Workspace Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-sm shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#1558C9] text-white flex items-center justify-center font-bold shadow-lg">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white tracking-tight">{hospital.hospitalName}</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                Operational
              </span>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
              <span>GPS: <code className="text-slate-300 font-mono">{hospital.location.lat.toFixed(4)}, {hospital.location.lng.toFixed(4)}</code></span>
              {hospital.contactPhone ? (
                <>
                  <span>·</span>
                  <span>{hospital.contactPhone}</span>
                </>
              ) : null}
              <span>·</span>
              <span className="text-[#D4FF24]">{hospital.emergencyHours}</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation & Sound Toggle */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleToggleSound}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 ${
              soundEnabled
                ? 'border-[#D4FF24]/60 bg-[#D4FF24]/10 text-[#D4FF24]'
                : 'border-slate-800 bg-slate-900 text-slate-400'
            }`}
            title="Enable/Disable Web Audio alert chime for incoming ambulance notifications"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {soundEnabled ? (
                <path d="M11 5L6 9H2v6h4l5 4V5zm4.5 3c.8 1.2 1.3 2.5 1.3 4s-.5 2.8-1.3 4m2.8-10.8C19.5 7.2 20.2 9.5 20.2 12s-.7 4.8-1.9 6.8" />
              ) : (
                <path d="M11 5L6 9H2v6h4l5 4V5zm12 9l-6-6m0 6l6-6" />
              )}
            </svg>
            <span>{soundEnabled ? 'Alert Chime: ON' : 'Alert Chime: OFF'}</span>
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

      {/* Workspace Navigation Bar (Section 17: Incoming Cases, Hospital Profile, Account) */}
      <div className="flex border-b border-slate-800 text-xs font-semibold gap-6 px-1">
        <button
          type="button"
          onClick={() => setActiveTab('cases')}
          className={`py-3 border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'cases'
              ? 'border-[#1558C9] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Incoming Emergency Cases</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#D4FF24] text-black font-bold">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`py-3 border-b-2 transition-colors ${
            activeTab === 'profile'
              ? 'border-[#1558C9] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Hospital Profile & Digital Booklet
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('account')}
          className={`py-3 border-b-2 transition-colors ${
            activeTab === 'account'
              ? 'border-[#1558C9] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Facility & Location Details
        </button>
      </div>

      {/* New alert banner */}
      {hasNewAlertBanner && (
        <div className="p-4 rounded-xl bg-[#1558C9]/20 border border-[#1558C9] text-white flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4FF24] animate-ping" />
            <span className="text-xs font-semibold">New incoming ambulance case received in real time!</span>
          </div>
          <button
            type="button"
            onClick={() => setHasNewAlertBanner(false)}
            className="text-xs text-slate-300 hover:text-white px-2 py-1 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {profileSuccessMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800 text-emerald-200 text-xs">
          {profileSuccessMsg}
        </div>
      )}

      {profileErrorMsg && (
        <div className="p-3 rounded-xl bg-red-950/40 border border-red-800 text-red-200 text-xs flex items-center justify-between">
          <span>{profileErrorMsg}</span>
          <button type="button" onClick={() => setProfileErrorMsg(null)} className="text-red-300 hover:text-white">✕</button>
        </div>
      )}

      {/* TAB 1: Incoming Cases (Section 17) */}
      {activeTab === 'cases' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Live Case Dispatch Log ({notifications.length} Total)</span>
            <button
              type="button"
              onClick={fetchNotifications}
              className="hover:text-white text-blue-400 transition-colors"
            >
              Refresh Feed
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="p-12 rounded-2xl border border-slate-800 bg-slate-900/40 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400 text-xl">
                🚑
              </div>
              <h3 className="text-sm font-semibold text-white">No incoming emergency cases currently active</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                When an ambulance driver selects {hospital.hospitalName} and confirms dispatch, incoming notifications with real-time ETA and clinical reports will appear here instantly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notifications.map((notif) => {
                const etaTime = new Date(notif.availableEta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const sentTime = new Date(notif.timeSent).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

                return (
                  <div
                    key={notif.id}
                    onClick={() => !notif.isRead && handleMarkRead(notif.id)}
                    className={`p-5 rounded-2xl border transition-all text-left space-y-3 cursor-pointer ${
                      !notif.isRead
                        ? 'border-[#D4FF24] bg-slate-900 shadow-xl shadow-lime-400/5'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#1558C9]" />
                        <h4 className="text-sm font-bold text-white">{notif.driverName}</h4>
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-800 text-[#D4FF24] border border-slate-700">
                          {notif.vehicleNumber}
                        </span>
                      </div>

                      <div className="text-right">
                        {!notif.isRead ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#D4FF24] text-black">
                            Unread Alert
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">Acknowledged</span>
                        )}
                      </div>
                    </div>

                    {/* Reported Emergency Condition */}
                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-200">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Reported Emergency Condition:
                      </span>
                      {notif.reportedEmergency}
                    </div>

                    {/* ETA Metrics Strip */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl border border-slate-800/80 bg-slate-950/60">
                        <span className="text-[10px] text-slate-400 block">Estimated Arrival</span>
                        <span className="text-sm font-mono font-bold text-[#D4FF24]">
                          {etaTime}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          (~{notif.remainingDurationMinutes} min remaining)
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl border border-slate-800/80 bg-slate-950/60">
                        <span className="text-[10px] text-slate-400 block">Driver Contact</span>
                        <span className="text-xs text-white font-medium block mt-0.5">
                          {notif.contactNumber || 'On Comms'}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          Sent: {sentTime}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
                      <span>Case ID: <code className="font-mono">{notif.id}</code></span>
                      <span>Updated: {new Date(notif.lastUpdated).toLocaleTimeString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Hospital Profile & Digital Booklet (Section 7) */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-base font-bold text-white">Digital Hospital Booklet</h3>
              <p className="text-xs text-slate-400">
                Hospital-listed clinical departments, imaging facilities, and emergency operating hours.
              </p>
            </div>

            {!isEditingProfile ? (
              <button
                type="button"
                onClick={() => setIsEditingProfile(true)}
                className="px-4 py-2 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-semibold text-xs transition-colors shadow"
              >
                Edit Profile
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-3 py-1.5 rounded-xl border border-slate-700 text-slate-300 hover:text-white text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={isSavingProfile}
                  className="px-4 py-1.5 rounded-xl bg-[#D4FF24] hover:bg-lime-300 text-black font-bold text-xs transition-colors shadow"
                >
                  {isSavingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </div>

          {/* Departments Section */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Departments</h4>
              <span className="text-xs text-slate-400">{editDepartments.length} Active</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {editDepartments.map((dept) => (
                <div
                  key={dept}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-800 bg-slate-950 text-xs text-white"
                >
                  <span className="truncate">{dept}</span>
                  {isEditingProfile && (
                    <button
                      type="button"
                      onClick={() => setEditDepartments(editDepartments.filter(d => d !== dept))}
                      className="text-slate-500 hover:text-red-400 px-1 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            {isEditingProfile && (
              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  placeholder="Add another department..."
                  value={customDept}
                  onChange={(e) => setCustomDept(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customDept.trim() && !editDepartments.includes(customDept.trim())) {
                      setEditDepartments([...editDepartments, customDept.trim()]);
                      setCustomDept('');
                    }
                  }}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs rounded-xl"
                >
                  + Add
                </button>
              </div>
            )}
          </div>

          {/* Facilities & Services Section */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Facilities & Diagnostic Services</h4>
              <span className="text-xs text-slate-400">{editFacilities.length} Active</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {editFacilities.map((fac) => (
                <div
                  key={fac}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-800 bg-slate-950 text-xs text-white"
                >
                  <span className="truncate">{fac}</span>
                  {isEditingProfile && (
                    <button
                      type="button"
                      onClick={() => setEditFacilities(editFacilities.filter(f => f !== fac))}
                      className="text-slate-500 hover:text-red-400 px-1 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            {isEditingProfile && (
              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  placeholder="Add another facility or service..."
                  value={customFac}
                  onChange={(e) => setCustomFac(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customFac.trim() && !editFacilities.includes(customFac.trim())) {
                      setEditFacilities([...editFacilities, customFac.trim()]);
                      setCustomFac('');
                    }
                  }}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs rounded-xl"
                >
                  + Add
                </button>
              </div>
            )}
          </div>

          {/* Operational Hours & Description */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
            <h4 className="text-sm font-bold text-white">Emergency Hours & Capabilities</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Emergency Hours</label>
                {isEditingProfile ? (
                  <input
                    type="text"
                    value={editEmergencyHours}
                    onChange={(e) => setEditEmergencyHours(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                  />
                ) : (
                  <div className="text-white font-semibold">{hospital.emergencyHours}</div>
                )}
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Contact Phone</label>
                {isEditingProfile ? (
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                  />
                ) : (
                  <div className="text-white font-semibold">{hospital.contactPhone || 'Not specified'}</div>
                )}
              </div>
            </div>

            <div>
              <label className="text-slate-400 block mb-1 text-xs">Short Description</label>
              {isEditingProfile ? (
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                />
              ) : (
                <p className="text-xs text-slate-300">{hospital.shortDescription || 'No description provided.'}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Facility & Location Details */}
      {activeTab === 'account' && (
        <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4 text-xs">
          <h3 className="text-base font-bold text-white">Hospital Location & Operational Summary</h3>

          <div className="space-y-3 pt-2">
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Hospital Name</span>
              <span className="font-semibold text-white">{hospital.hospitalName}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Ambulance Entrance GPS</span>
              <span className="font-mono text-[#D4FF24]">
                {hospital.location.lat.toFixed(5)}, {hospital.location.lng.toFixed(5)}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Listed Departments</span>
              <span className="text-white font-semibold">{(hospital.departments || []).length} Active</span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Listed Facilities</span>
              <span className="text-white font-semibold">{(hospital.facilities || []).length} Active</span>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <span className="text-slate-400">Dispatch Status</span>
              <span className="text-emerald-400 font-semibold uppercase">Operational</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-400">Entry Timestamp</span>
              <span className="text-slate-400">{new Date(hospital.submissionTime).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
