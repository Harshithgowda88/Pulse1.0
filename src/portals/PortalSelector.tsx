import React from 'react';
import { UserRole } from '../types/pulse';

interface PortalSelectorProps {
  onSelectRole: (role: UserRole) => void;
  onOpenTestRunner: () => void;
  onSeedSample: () => void;
}

export const PortalSelector: React.FC<PortalSelectorProps> = ({
  onSelectRole,
  onOpenTestRunner,
  onSeedSample,
}) => {
  return (
    <div className="max-w-5xl mx-auto py-12 px-4 space-y-10">
      {/* Hero Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1558C9]/10 border border-[#1558C9]/30 text-xs font-medium text-[#1558C9]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF24]" />
          Emergency Response Coordination Network
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
          Pulse Emergency Dispatch
        </h1>
        <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto">
          Connecting ambulance drivers, hospital emergency management, and municipal traffic administrators
          in one synchronized real-time web platform.
        </p>
      </div>

      {/* 3 Portal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Portal 1: Ambulance Driver */}
        <div className="group relative rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-[#1558C9] hover:bg-slate-900/80 transition-all flex flex-col justify-between shadow-xl">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#1558C9]/15 border border-[#1558C9]/30 flex items-center justify-center text-[#1558C9] group-hover:bg-[#1558C9] group-hover:text-white transition-colors">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v9c0 .6.4 1 1 1h2m0 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0m6 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Driver Portal</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Emergency vehicle operators: enter Driver Name and Vehicle Number to search trauma centers, calculate real road routes with live ETA, and dispatch incoming-case alerts.
              </p>
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 pt-2 border-t border-slate-800/80">
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Instant Vehicle Unit Entry
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Clinical Search & Radius Filter
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Real Road Routing & Arrival ETA
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onSelectRole('driver')}
            className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-semibold text-xs transition-colors shadow-lg shadow-[#1558C9]/20"
          >
            Open Driver Portal
          </button>
        </div>

        {/* Portal 2: Hospital Management */}
        <div className="group relative rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-[#1558C9] hover:bg-slate-900/80 transition-all flex flex-col justify-between shadow-xl">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#1558C9]/15 border border-[#1558C9]/30 flex items-center justify-center text-[#1558C9] group-hover:bg-[#1558C9] group-hover:text-white transition-colors">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 9h6M9 13h6M12 9v8" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Hospital Portal</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Emergency departments & care centers: enter hospital name, ambulance bay location, and available services to manage your profile and receive live dispatches.
              </p>
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 pt-2 border-t border-slate-800/80">
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Instant Hospital Setup & Entry
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Entrance Pin & Facility Booklet
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Live WebSocket Incoming Alerts & Chime
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onSelectRole('hospital')}
            className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-semibold text-xs transition-colors shadow-lg shadow-[#1558C9]/20"
          >
            Open Hospital Portal
          </button>
        </div>

        {/* Portal 3: Administrator */}
        <div className="group relative rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-[#1558C9] hover:bg-slate-900/80 transition-all flex flex-col justify-between shadow-xl">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#1558C9]/15 border border-[#1558C9]/30 flex items-center justify-center text-[#1558C9] group-hover:bg-[#1558C9] group-hover:text-white transition-colors">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Administrator</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Municipal dispatch oversight: monitor active drivers & hospital emergency centers, test corridor traffic signal preemptions, and audit roadside events.
              </p>
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 pt-2 border-t border-slate-800/80">
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Active Drivers & Hospitals Registry
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> OSM Overpass Signal Demonstration
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#D4FF24]">✓</span> Virtual Roadside Device Adapter
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onSelectRole('admin')}
            className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-semibold text-xs transition-colors shadow-lg shadow-[#1558C9]/20"
          >
            Open Administrator Portal
          </button>
        </div>
      </div>

      {/* Quick Test / Fixture Action Banner */}
      <div className="rounded-2xl border border-slate-800/90 bg-gradient-to-r from-slate-900/80 via-slate-900/40 to-slate-900/80 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Full Workflow Verification & Testing</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Run the automated 16-step scenario test or seed standard hospital/ambulance test fixtures.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSeedSample}
            className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-white text-xs font-medium transition-colors"
          >
            Load Sample Fixture
          </button>
          <button
            type="button"
            onClick={onOpenTestRunner}
            className="px-4 py-2 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white text-xs font-semibold transition-colors shadow-md flex items-center gap-1.5"
          >
            <span>Section 24 E2E Test Suite</span>
          </button>
        </div>
      </div>
    </div>
  );
};
