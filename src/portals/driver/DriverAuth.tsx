import React, { useState } from 'react';
import { pulseApi } from '../../services/api';
import { DriverProfile } from '../../types/pulse';

interface DriverAuthProps {
  onAuthenticated: (driver: DriverProfile) => void;
}

export const DriverAuth: React.FC<DriverAuthProps> = ({ onAuthenticated }) => {
  const [fullName, setFullName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEnterAsDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !vehicleNumber.trim()) {
      setError('Please enter both Driver Name and Ambulance Vehicle Number.');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const res = await pulseApi.registerDriver({
        fullName: fullName.trim(),
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
      });
      onAuthenticated(res.driver);
    } catch (e: any) {
      setError(e.message || 'Unable to enter driver dashboard. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-10 px-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 shadow-2xl backdrop-blur-sm">
        {/* Header */}
        <div className="text-center space-y-2 mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#1558C9]/20 text-[#1558C9] border border-[#1558C9]/40 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v9c0 .6.4 1 1 1h2m0 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0m6 0a2 2 0 1 0 4 0m-4 0a2 2 0 1 1 4 0" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Ambulance Driver Portal</h2>
          <p className="text-xs text-slate-400">
            Enter your name and vehicle number to open the live dispatch dashboard immediately.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/50 border border-red-800/80 text-red-200 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleEnterAsDriver} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-300">Driver Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Johnathan Walker"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300">Ambulance Vehicle Number</label>
            <input
              type="text"
              required
              placeholder="e.g. AMB-7701 or KA-01-AB-1234"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white uppercase placeholder-slate-500 focus:border-[#1558C9] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="mt-6 w-full py-3 px-4 rounded-xl bg-[#1558C9] hover:bg-blue-600 disabled:opacity-50 text-white font-bold text-xs transition-colors shadow-lg shadow-[#1558C9]/20"
          >
            {isLoading ? 'Opening Driver Dashboard...' : 'Enter as Driver'}
          </button>
        </form>
      </div>
    </div>
  );
};
