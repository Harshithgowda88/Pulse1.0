import React, { useState, useEffect } from 'react';
import { UserRole, DriverProfile, HospitalProfile } from './types/pulse';
import { Header } from './components/Header';
import { PortalSelector } from './portals/PortalSelector';
import { DriverAuth } from './portals/driver/DriverAuth';
import { DriverWorkspace } from './portals/driver/DriverWorkspace';
import { HospitalAuth } from './portals/hospital/HospitalAuth';
import { HospitalWorkspace } from './portals/hospital/HospitalWorkspace';
import { AdminPortal } from './portals/admin/AdminPortal';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { E2ETestRunnerModal } from './components/E2ETestRunnerModal';
import { pulseApi } from './services/api';
import { pulseWs } from './services/websocket';
import { getCurrentLivePosition } from './services/location';

export default function App() {
  const [activePortal, setActivePortal] = useState<'select' | UserRole>('select');

  // Authenticated states
  const [currentDriver, setCurrentDriver] = useState<DriverProfile | null>(null);
  const [currentHospital, setCurrentHospital] = useState<HospitalProfile | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [liveOrigin, setLiveOrigin] = useState<{ lat: number; lng: number } | null>(null);

  // Toast feedback (replaces window.alert)
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);
  const [isE2ETestModalOpen, setIsE2ETestModalOpen] = useState<boolean>(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Restore saved session cleanly on mount and verify it still exists in central DB
  useEffect(() => {
    let connected = false;
    try {
      const preferredPortal = localStorage.getItem('pulse_active_portal') as UserRole | null;
      const savedDriverRaw = localStorage.getItem('pulse_driver_session');
      const savedHospitalRaw = localStorage.getItem('pulse_hospital_session');

      if (savedDriverRaw && (preferredPortal === 'driver' || !savedHospitalRaw)) {
        const d: DriverProfile = JSON.parse(savedDriverRaw);
        setCurrentDriver(d);
        setActivePortal('driver');
        pulseWs.connect('driver', d.id);
        connected = true;

        pulseApi.getDriver(d.id).then((fresh) => {
          setCurrentDriver(fresh);
          localStorage.setItem('pulse_driver_session', JSON.stringify(fresh));
        }).catch(() => {
          localStorage.removeItem('pulse_driver_session');
          setCurrentDriver(null);
          pulseWs.connect('guest', 'visitor');
        });
      } else if (savedHospitalRaw) {
        const h: HospitalProfile = JSON.parse(savedHospitalRaw);
        setCurrentHospital(h);
        setActivePortal('hospital');
        pulseWs.connect('hospital', h.id);
        connected = true;

        pulseApi.getHospital(h.id).then((fresh) => {
          setCurrentHospital(fresh);
          localStorage.setItem('pulse_hospital_session', JSON.stringify(fresh));
        }).catch(() => {
          localStorage.removeItem('pulse_hospital_session');
          setCurrentHospital(null);
          pulseWs.connect('guest', 'visitor');
        });
      }
    } catch {
      // ignore corrupted storage
    }

    if (!connected) {
      pulseWs.connect('guest', 'visitor');
    }

    // Grab lightweight initial GPS for Voice Assistant / landing origin
    getCurrentLivePosition().then((res) => {
      if (res.success && res.coords) {
        setLiveOrigin({ lat: res.coords.lat, lng: res.coords.lng });
      }
    });
  }, []);

  // Handle Driver Authentication
  const handleDriverAuth = (driver: DriverProfile) => {
    setCurrentHospital(null);
    localStorage.removeItem('pulse_hospital_session');
    setCurrentDriver(driver);
    localStorage.setItem('pulse_driver_session', JSON.stringify(driver));
    localStorage.setItem('pulse_active_portal', 'driver');
    pulseWs.connect('driver', driver.id);
  };

  // Handle Hospital Authentication
  const handleHospitalAuth = (hospital: HospitalProfile) => {
    setCurrentDriver(null);
    localStorage.removeItem('pulse_driver_session');
    setCurrentHospital(hospital);
    localStorage.setItem('pulse_hospital_session', JSON.stringify(hospital));
    localStorage.setItem('pulse_active_portal', 'hospital');
    pulseWs.connect('hospital', hospital.id);
  };

  // Navigate between portals cleanly while keeping WS role synchronized
  const handleNavigatePortal = (portal: 'select' | UserRole) => {
    setActivePortal(portal);
    if (portal === 'admin') {
      pulseWs.connect('admin', 'admin-1');
    } else if (portal === 'driver' && currentDriver) {
      pulseWs.connect('driver', currentDriver.id);
    } else if (portal === 'hospital' && currentHospital) {
      pulseWs.connect('hospital', currentHospital.id);
    }
  };

  // Logout (Section 9: ends session, clears private state, resets to guest WS, returns to selector)
  const handleLogout = () => {
    localStorage.removeItem('pulse_driver_session');
    localStorage.removeItem('pulse_hospital_session');
    localStorage.removeItem('pulse_active_portal');
    setCurrentDriver(null);
    setCurrentHospital(null);
    setIsAdminLoggedIn(false);
    pulseWs.connect('guest', 'visitor');
    setActivePortal('select');
  };

  // Seed sample data helper
  const handleSeedSample = async () => {
    try {
      await pulseApi.seedSample();
      showToast('success', 'Sample fixtures seeded: Apex Metropolitan Emergency Hospital and Driver AMB-7701.');
    } catch (e: any) {
      showToast('error', e.message || 'Failed to seed sample fixtures.');
    }
  };

  // Current user summary for Header
  const authenticatedUser = currentDriver
    ? { role: 'driver' as UserRole, name: currentDriver.fullName, identifier: currentDriver.vehicleNumber }
    : currentHospital
    ? { role: 'hospital' as UserRole, name: currentHospital.hospitalName, identifier: currentHospital.identificationNumber || undefined }
    : isAdminLoggedIn && activePortal === 'admin'
    ? { role: 'admin' as UserRole, name: 'Administrator' }
    : null;

  return (
    <div className="min-h-screen bg-[#030407] text-slate-100 flex flex-col font-sans selection:bg-[#1558C9] selection:text-white">
      {/* Top Bar Header */}
      <Header
        activePortal={activePortal}
        onNavigatePortal={handleNavigatePortal}
        authenticatedUser={authenticatedUser}
        onLogout={handleLogout}
        onOpenVoiceAssistant={() => setIsVoiceModalOpen(true)}
        onOpenE2ETestModal={() => setIsE2ETestModalOpen(true)}
      />

      {toastMessage && (
        <div className="max-w-5xl mx-auto w-full px-4 pt-4">
          <div
            className={`p-3 rounded-xl border text-xs flex items-center justify-between shadow-lg ${
              toastMessage.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
                : 'bg-red-950/60 border-red-800 text-red-200'
            }`}
          >
            <span>{toastMessage.text}</span>
            <button type="button" onClick={() => setToastMessage(null)} className="ml-3 text-slate-300 hover:text-white">✕</button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {/* Portal Selection Screen (Default) */}
        {activePortal === 'select' && (
          <PortalSelector
            onSelectRole={handleNavigatePortal}
            onOpenTestRunner={() => setIsE2ETestModalOpen(true)}
            onSeedSample={handleSeedSample}
          />
        )}

        {/* 1. Driver Portal */}
        {activePortal === 'driver' && (
          <>
            {!currentDriver ? (
              <DriverAuth onAuthenticated={handleDriverAuth} />
            ) : (
              <DriverWorkspace driver={currentDriver} onLogout={handleLogout} />
            )}
          </>
        )}

        {/* 2. Hospital Portal */}
        {activePortal === 'hospital' && (
          <>
            {!currentHospital ? (
              <HospitalAuth onAuthenticated={handleHospitalAuth} />
            ) : (
              <HospitalWorkspace
                hospital={currentHospital}
                onUpdateHospital={(updated) => {
                  setCurrentHospital(updated);
                  localStorage.setItem('pulse_hospital_session', JSON.stringify(updated));
                }}
                onLogout={handleLogout}
              />
            )}
          </>
        )}

        {/* 3. Administrator Portal */}
        {activePortal === 'admin' && (
          <AdminPortal
            onLogout={handleLogout}
            onAdminAuthenticated={(auth) => setIsAdminLoggedIn(auth)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-[#020305] py-6 px-4 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300">Pulse.</span>
            <span>Emergency Ambulance & Hospital Dispatch Network</span>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <button
              type="button"
              onClick={() => setIsE2ETestModalOpen(true)}
              className="hover:text-white transition-colors underline"
            >
              Run E2E Tests
            </button>
            <button
              type="button"
              onClick={() => setIsVoiceModalOpen(true)}
              className="hover:text-white transition-colors underline"
            >
              Voice Assistant
            </button>
            <span>Central Node v1.0 & Python FastAPI</span>
          </div>
        </div>
      </footer>

      {/* Voice Assistant Modal */}
      <VoiceAssistantModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        driver={currentDriver}
        originLocation={
          currentDriver?.currentLocation
            ? { lat: currentDriver.currentLocation.lat, lng: currentDriver.currentLocation.lng }
            : liveOrigin
        }
      />

      {/* Section 24 E2E Test Suite Modal */}
      <E2ETestRunnerModal
        isOpen={isE2ETestModalOpen}
        onClose={() => setIsE2ETestModalOpen(false)}
        onTestComplete={() => {
          showToast('success', 'Section 24 16-Step Verification Passed Successfully.');
        }}
      />
    </div>
  );
}
