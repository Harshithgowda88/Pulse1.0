import React from 'react';
import { ConnectionIndicator } from './ConnectionIndicator';
import { UserRole } from '../types/pulse';

interface HeaderProps {
  activePortal: 'select' | UserRole;
  onNavigatePortal: (portal: 'select' | UserRole) => void;
  authenticatedUser: { role: UserRole; name: string; identifier?: string } | null;
  onLogout: () => void;
  onOpenVoiceAssistant: () => void;
  onOpenE2ETestModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activePortal,
  onNavigatePortal,
  authenticatedUser,
  onLogout,
  onOpenVoiceAssistant,
  onOpenE2ETestModal,
}) => {
  return (
    <header className="sticky top-0 z-[100] w-full border-b border-slate-800/80 bg-[#030407]/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8">
      {/* Zone 1: Brand wordmark (single text element) */}
      <button
        type="button"
        onClick={() => onNavigatePortal('select')}
        className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group focus:outline-none"
      >
        <div className="w-8 h-8 rounded-lg bg-[#1558C9] flex items-center justify-center text-white font-bold text-lg shadow-[0_0_15px_rgba(21,88,201,0.5)] group-hover:bg-blue-600 transition-colors">
          P
        </div>
        <div>
          <span className="text-xl font-bold tracking-tight text-white">
            Pulse<span className="text-[#D4FF24]">.</span>
          </span>
        </div>
      </button>

      {/* Zone 2: Clean navigation links */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
        <button
          type="button"
          onClick={() => onNavigatePortal('driver')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 ${
            activePortal === 'driver' ? 'text-[#D4FF24] border-b-2 border-[#D4FF24]' : ''
          }`}
        >
          Driver Portal
        </button>

        <button
          type="button"
          onClick={() => onNavigatePortal('hospital')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 ${
            activePortal === 'hospital' ? 'text-[#D4FF24] border-b-2 border-[#D4FF24]' : ''
          }`}
        >
          Hospital Portal
        </button>

        <button
          type="button"
          onClick={() => onNavigatePortal('admin')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 ${
            activePortal === 'admin' ? 'text-[#D4FF24] border-b-2 border-[#D4FF24]' : ''
          }`}
        >
          Administrator
        </button>

        <button
          type="button"
          onClick={onOpenVoiceAssistant}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 text-slate-400 flex items-center gap-1.5"
        >
          <svg className="w-3.5 h-3.5 text-[#1558C9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
          Voice Assistant
        </button>

        <button
          type="button"
          onClick={onOpenE2ETestModal}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 text-slate-400"
        >
          E2E Verification
        </button>
      </nav>

      {/* Zone 3: Connection status and primary action */}
      <div className="flex items-center gap-3 shrink-0">
        <ConnectionIndicator onOpenTestRunner={onOpenE2ETestModal} />

        {authenticatedUser ? (
          <div className="flex items-center gap-2">
            <span className="hidden lg:inline text-xs text-slate-400 max-w-[140px] truncate">
              {authenticatedUser.name}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-800 rounded-lg hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Exit Portal
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onNavigatePortal('select')}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1558C9] rounded-lg hover:bg-blue-600 transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            Switch Portal
          </button>
        )}
      </div>
    </header>
  );
};
