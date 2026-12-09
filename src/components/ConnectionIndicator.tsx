import React, { useState, useEffect } from 'react';
import { pulseApi } from '../services/api';
import { pulseWs } from '../services/websocket';
import { BackendStatus } from '../types/pulse';

interface ConnectionIndicatorProps {
  onOpenTestRunner?: () => void;
}

export const ConnectionIndicator: React.FC<ConnectionIndicatorProps> = ({ onOpenTestRunner }) => {
  const [status, setStatus] = useState<BackendStatus | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(pulseWs.isConnected);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const checkConnection = async () => {
    setIsChecking(true);
    try {
      const s = await pulseApi.checkHealth();
      setStatus(s);
    } catch (e) {
      setStatus({
        online: false,
        mode: 'central-server',
        apiBaseUrl: window.location.origin,
        wsBaseUrl: '',
        wsConnected: false,
        latencyMs: 0,
        dbType: 'in-memory-central',
        stats: { driversCount: 0, hospitalsCount: 0, notificationsCount: 0, activeJourneysCount: 0 },
      });
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    checkConnection();
    const interval = setInterval(checkConnection, 15000);
    const unsubWs = pulseWs.onConnectionChange((connected) => {
      setWsConnected(connected);
    });

    return () => {
      clearInterval(interval);
      unsubWs();
    };
  }, []);

  const isHealthy = status?.online && wsConnected;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:bg-slate-800 hover:border-slate-700 transition-colors text-xs"
        title="Click to view Backend & Database Status"
      >
        <span
          className={`w-2 h-2 rounded-full ${
            isHealthy ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : status?.online ? 'bg-amber-400' : 'bg-red-400'
          }`}
        />
        <span className="text-slate-300 font-mono text-[11px] whitespace-nowrap hidden sm:inline">
          {isHealthy ? 'Central Server Live' : status?.online ? 'Connecting WS...' : 'Server Offline'}
        </span>
        {status?.online && (
          <span className="text-[10px] font-mono text-slate-500 tabular-nums">
            {status.latencyMs}ms
          </span>
        )}
      </button>

      {/* Backend & Deployment Status Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#070b14] p-6 shadow-2xl text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isHealthy ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <h3 className="text-base font-semibold text-white">Pulse Backend Connection & Diagnostics</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg p-1"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60">
                  <div className="text-slate-400">Server Status</div>
                  <div className="mt-1 font-semibold text-white flex items-center gap-1.5">
                    <span className="text-emerald-400">●</span> {status?.online ? 'Online (Responding)' : 'Offline'}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60">
                  <div className="text-slate-400">WebSocket Dispatch Feed</div>
                  <div className="mt-1 font-semibold text-white flex items-center gap-1.5">
                    <span className={wsConnected ? 'text-emerald-400' : 'text-amber-400'}>●</span>
                    {wsConnected ? 'Authorized & Connected' : 'Connecting...'}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2">
                <div className="text-slate-400 font-medium">Live Telemetry & Shared Database</div>
                <div className="grid grid-cols-4 gap-2 text-center pt-1">
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Drivers</div>
                    <div className="text-base font-mono font-bold text-white tabular-nums">
                      {status?.stats.driversCount ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Hospitals</div>
                    <div className="text-base font-mono font-bold text-white tabular-nums">
                      {status?.stats.hospitalsCount ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Alerts</div>
                    <div className="text-base font-mono font-bold text-[#D4FF24] tabular-nums">
                      {status?.stats.notificationsCount ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Journeys</div>
                    <div className="text-base font-mono font-bold text-[#1558C9] tabular-nums">
                      {status?.stats.activeJourneysCount ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1.5 text-slate-300">
                <div className="text-slate-400 font-medium">Architecture & Deployment</div>
                <div>• Mode: Central Integrated Dispatch Server (Port 3000)</div>
                <div>• Database: Central persistent store with PostgreSQL migrations in <code className="text-[#D4FF24]">/backend</code></div>
                <div>• Live WebSocket Route: <code className="text-blue-400">/ws</code></div>
                <div>• Python FastAPI Service: Complete source in <code className="text-blue-400">/backend/main.py</code></div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={checkConnection}
                  disabled={isChecking}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors"
                >
                  {isChecking ? 'Checking...' : 'Refresh Status'}
                </button>

                {onOpenTestRunner && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      onOpenTestRunner();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1558C9] hover:bg-blue-600 text-white font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <span>Run Section 24 E2E Test Suite</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
