import React, { useState, useEffect } from 'react';
import { pulseWs } from '../../services/websocket';
import { DriverApprovals } from './DriverApprovals';
import { HospitalApprovals } from './HospitalApprovals';
import { SignalDemonstration } from './SignalDemonstration';
import { RoadsideAdapterDoc } from './RoadsideAdapterDoc';

interface AdminPortalProps {
  onLogout: () => void;
  onAdminAuthenticated?: (authenticated: boolean) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ onLogout, onAdminAuthenticated }) => {
  const [activeTab, setActiveTab] = useState<'drivers' | 'hospitals' | 'signals' | 'adapter'>('drivers');

  // Connect Admin WebSocket channel immediately so live units & signals stream in real time
  useEffect(() => {
    pulseWs.connect('admin', 'admin-1');
    onAdminAuthenticated?.(true);
  }, [onAdminAuthenticated]);

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-sm shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#1558C9] text-white flex items-center justify-center font-bold shadow-lg">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white tracking-tight">Municipal Administration & Dispatch Oversight</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40">
                Live Console
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Monitor active ambulance drivers, view emergency hospitals, and audit corridor preemption hardware.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-xs text-slate-400 hover:text-white transition-colors"
        >
          Exit Portal
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 text-xs font-semibold gap-6 px-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('drivers')}
          className={`py-3 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'drivers'
              ? 'border-[#1558C9] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Active Drivers Registry
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('hospitals')}
          className={`py-3 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'hospitals'
              ? 'border-[#1558C9] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Active Hospitals Registry
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('signals')}
          className={`py-3 border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'signals'
              ? 'border-[#1558C9] text-[#D4FF24]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF24]" />
          <span>Traffic Signal Demonstration (Section 19)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('adapter')}
          className={`py-3 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'adapter'
              ? 'border-[#1558C9] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Roadside Device Hardware Specification (Section 20)
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'drivers' && <DriverApprovals />}
      {activeTab === 'hospitals' && <HospitalApprovals />}
      {activeTab === 'signals' && <SignalDemonstration />}
      {activeTab === 'adapter' && <RoadsideAdapterDoc />}
    </div>
  );
};
