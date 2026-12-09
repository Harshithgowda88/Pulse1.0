import React, { useState, useEffect } from 'react';
import { DriverProfile } from '../../types/pulse';
import { pulseApi } from '../../services/api';
import { pulseWs } from '../../services/websocket';

export const DriverApprovals: React.FC = () => {
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchDrivers = async () => {
    setIsLoading(true);
    try {
      const list = await pulseApi.getDriverApplications();
      setDrivers(list);
    } catch (e) {
      console.error('Failed to load active drivers:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();

    const unsubNew = pulseWs.on('NEW_DRIVER_APPLICATION', (payload) => {
      if (payload.driver) {
        setDrivers((prev) => [payload.driver, ...prev.filter(d => d.id !== payload.driver.id)]);
      }
    });

    const unsubReset = pulseWs.on('DATABASE_RESET', () => {
      setDrivers([]);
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
          <h3 className="text-base font-bold text-white">Active Ambulance Drivers</h3>
          <p className="text-xs text-slate-400">
            Live registry of ambulance units connected to the emergency dispatch network.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDrivers}
          className="text-xs text-blue-400 hover:text-white transition-colors"
        >
          Refresh Registry
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading active drivers...</div>
      ) : drivers.length === 0 ? (
        <div className="p-8 rounded-2xl border border-slate-800 bg-slate-900/40 text-center text-xs text-slate-400">
          No ambulance drivers in the registry yet.
        </div>
      ) : (
        <div className="space-y-3">
          {drivers.map((d) => (
            <div
              key={d.id}
              className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">{d.fullName}</span>
                  <span className="font-mono px-2 py-0.5 rounded bg-slate-800 text-[#D4FF24] border border-slate-700">
                    {d.vehicleNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    Active
                  </span>
                </div>

                <div className="text-slate-400 flex flex-wrap items-center gap-2">
                  {d.currentLocation ? (
                    <span className="font-mono">
                      GPS: {d.currentLocation.lat.toFixed(5)}, {d.currentLocation.lng.toFixed(5)}
                    </span>
                  ) : null}
                  {d.currentLocation ? <span>·</span> : null}
                  <span>Entered: {new Date(d.submissionTime).toLocaleString()}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
