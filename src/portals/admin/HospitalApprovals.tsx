import React, { useState, useEffect } from 'react';
import { HospitalProfile } from '../../types/pulse';
import { pulseApi } from '../../services/api';
import { pulseWs } from '../../services/websocket';

export const HospitalApprovals: React.FC = () => {
  const [hospitals, setHospitals] = useState<HospitalProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchHospitals = async () => {
    setIsLoading(true);
    try {
      const list = await pulseApi.getHospitalApplications();
      setHospitals(list);
    } catch (e) {
      console.error('Failed to load active hospitals:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHospitals();

    const unsubNew = pulseWs.on('NEW_HOSPITAL_APPLICATION', (payload) => {
      if (payload.hospital) {
        setHospitals((prev) => [payload.hospital, ...prev.filter(h => h.id !== payload.hospital.id)]);
      }
    });

    const unsubReset = pulseWs.on('DATABASE_RESET', () => {
      setHospitals([]);
    });

    return () => {
      unsubNew();
      unsubReset();
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white">Active Emergency Hospitals</h3>
          <p className="text-xs text-slate-400">
            Live registry of participating emergency hospitals, ambulance bay locations, and clinical services.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchHospitals}
          className="text-xs text-blue-400 hover:text-white transition-colors"
        >
          Refresh Registry
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading hospitals...</div>
      ) : hospitals.length === 0 ? (
        <div className="p-8 rounded-2xl border border-slate-800 bg-slate-900/40 text-center text-xs text-slate-400">
          No hospitals in the registry yet.
        </div>
      ) : (
        <div className="space-y-4">
          {hospitals.map((h) => (
            <div
              key={h.id}
              className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 text-xs"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white">{h.hospitalName}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    Active
                  </span>
                  {h.is24HourEmergency && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40">
                      Emergency 24/7
                    </span>
                  )}
                </div>

                <div className="text-slate-400 flex flex-wrap items-center gap-2">
                  <span>Location: {h.fullAddress}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-300">
                  <span className="text-slate-500">Ambulance Entrance GPS:</span>
                  <span className="font-mono text-[#D4FF24]">
                    {h.location.lat.toFixed(5)}, {h.location.lng.toFixed(5)}
                  </span>
                  {h.location.originalLink && (
                    <span className="text-slate-500 truncate max-w-xs">(From {h.location.originalLink})</span>
                  )}
                </div>

                <div className="space-y-1 text-[11px] text-slate-400 pt-1">
                  <div>
                    <span className="text-slate-500 font-medium">Departments: </span>
                    <span>{(h.departments || []).join(', ')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Facilities: </span>
                    <span>{(h.facilities || []).join(', ')}</span>
                  </div>
                  <div className="text-slate-500">
                    Added: {new Date(h.submissionTime).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
