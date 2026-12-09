import React, { useState, useEffect } from 'react';
import { pulseVoice, VoiceAssistantState, VoiceLanguage, VOICE_PROMPTS } from '../services/voice';
import { pulseApi } from '../services/api';
import { DriverProfile, HospitalSearchResult } from '../types/pulse';

interface VoiceAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  driver?: DriverProfile | null;
  originLocation?: { lat: number; lng: number } | null;
  onHospitalSelected?: (hospital: HospitalSearchResult) => void;
}

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  isOpen,
  onClose,
  driver,
  originLocation,
  onHospitalSelected,
}) => {
  const [voiceState, setVoiceState] = useState<VoiceAssistantState>(pulseVoice.state);
  const [selectedLang, setSelectedLang] = useState<VoiceLanguage>(pulseVoice.state.language || 'en');
  const [manualInput, setManualInput] = useState<string>('');
  const [step, setStep] = useState<'idle' | 'interpreting' | 'searching' | 'options' | 'confirm_dispatch' | 'dispatched'>('idle');
  const [interpretedDepts, setInterpretedDepts] = useState<string[]>([]);
  const [interpretedFacs, setInterpretedFacs] = useState<string[]>([]);
  const [searchResults, setSearchResults] = useState<HospitalSearchResult[]>([]);
  const [chosenHospital, setChosenHospital] = useState<HospitalSearchResult | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = pulseVoice.subscribe((s) => {
      setVoiceState(s);
      setSelectedLang(s.language);
      if (s.transcript) {
        setManualInput(s.transcript);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (isOpen) {
      setVoiceError(null);
      if (step === 'dispatched') {
        setStep('idle');
        setChosenHospital(null);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeTranscript = (manualInput || voiceState.transcript).trim();

  const handleLanguageChange = (lang: VoiceLanguage) => {
    setSelectedLang(lang);
    pulseVoice.setLanguage(lang);
  };

  const handleStartVoice = () => {
    setVoiceError(null);
    if (!voiceState.isSupported) {
      setVoiceError(
        selectedLang === 'kn'
          ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಬಳಸಿ.'
          : 'Live microphone speech recognition is unavailable in this browser. Type or tap a sample emergency below.'
      );
      return;
    }
    setStep('interpreting');
    pulseVoice.startListening();
  };

  const handleStopVoice = () => {
    pulseVoice.stopListening();
  };

  // Process spoken or typed transcript
  const handleProcessSpokenTranscript = async (overrideText?: string) => {
    const textToProcess = (overrideText ?? activeTranscript).trim();
    if (!textToProcess) return;

    if (overrideText !== undefined) {
      setManualInput(overrideText);
    }

    pulseVoice.stopListening();
    setVoiceError(null);
    setStep('searching');

    try {
      const res = await pulseApi.interpretVoiceTranscript(textToProcess, selectedLang);
      setInterpretedDepts(res.requiredDepartments);
      setInterpretedFacs(res.requiredFacilities);

      const searchRes = await pulseApi.searchHospitals({
        originLat: originLocation?.lat,
        originLng: originLocation?.lng,
        query: textToProcess,
        departments: res.requiredDepartments,
        facilities: res.requiredFacilities,
        limit: 3,
      });

      setSearchResults(searchRes.results);
      setStep('options');

      const isKn = selectedLang === 'kn';
      let speechPrompt = '';

      if (searchRes.results.length > 0) {
        const topHosp = searchRes.results[0].hospitalName;
        speechPrompt = isKn
          ? VOICE_PROMPTS.kn.matched(searchRes.results.length, topHosp)
          : VOICE_PROMPTS.en.matched(searchRes.results.length, topHosp);
      } else {
        speechPrompt = isKn ? VOICE_PROMPTS.kn.noMatch : VOICE_PROMPTS.en.noMatch;
      }

      await pulseVoice.speak(speechPrompt, selectedLang);
    } catch (e: any) {
      setStep('idle');
      setVoiceError(e.message || 'Voice processing error.');
    }
  };

  // Dispatch via voice
  const handleConfirmVoiceDispatch = async (hospital: HospitalSearchResult) => {
    setVoiceError(null);
    const isKn = selectedLang === 'kn';

    try {
      await pulseApi.sendNotification({
        destinationHospitalId: hospital.id,
        driverAccountId: driver?.id || 'voice_dispatch',
        driverName: driver?.fullName || 'Voice Command Dispatch',
        vehicleNumber: driver?.vehicleNumber || 'AMB-VOICE',
        contactNumber: driver?.phoneNumber || 'On Dispatch Radio',
        reportedEmergency: isKn
          ? `ಧ್ವನಿ ರವಾನೆ: ${activeTranscript}`
          : `Voice Dispatched: ${activeTranscript}`,
        remainingDurationMinutes: hospital.estimatedDurationMinutes || 12,
        availableEta: new Date(Date.now() + (hospital.estimatedDurationMinutes || 12) * 60000).toISOString(),
      });

      setChosenHospital(hospital);
      setStep('dispatched');

      const confirmationSpeech = isKn
        ? VOICE_PROMPTS.kn.dispatched(hospital.hospitalName)
        : VOICE_PROMPTS.en.dispatched(hospital.hospitalName);

      await pulseVoice.speak(confirmationSpeech, selectedLang);

      if (onHospitalSelected) {
        onHospitalSelected(hospital);
      }
    } catch (e: any) {
      setVoiceError(e.message || 'Dispatch notification failed.');
    }
  };

  const isKn = selectedLang === 'kn';

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#070b14] p-6 shadow-2xl text-left space-y-4">
        {/* Header with Title and Language Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1558C9] text-white flex items-center justify-center font-black text-base shadow-sm">
              P
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                {isKn ? 'ಪಲ್ಸ್ ಧ್ವನಿ ಸಹಾಯಕ' : 'Pulse Voice Assistant'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isKn ? 'ತುರ್ತು ಧ್ವನಿ ಸಂಯೋಜನೆ ಮತ್ತು ರವಾನೆ' : 'Hands-Free Emergency Voice Coordination'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Language Selection Segmented Control */}
            <div className="inline-flex rounded-lg p-0.5 bg-slate-900 border border-slate-700/80">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  selectedLang === 'en'
                    ? 'bg-[#1558C9] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('kn')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  selectedLang === 'kn'
                    ? 'bg-[#D4FF24] text-black shadow-sm font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ಕನ್ನಡ (Kannada)
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                pulseVoice.stopListening();
                pulseVoice.stopSpeaking();
                onClose();
              }}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Dynamic Voice Status Banner */}
        <div className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-mono">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-3 h-3 rounded-full ${
                voiceState.isListening
                  ? 'bg-red-500 animate-ping'
                  : voiceState.isSpeaking
                  ? 'bg-[#D4FF24] animate-pulse'
                  : 'bg-[#1558C9]'
              }`}
            />
            <span className="text-white font-medium">
              {voiceState.isListening
                ? isKn
                  ? 'ಚಾಲಕರ ಧ್ವನಿಯನ್ನು ಆಲಿಸಲಾಗುತ್ತಿದೆ...'
                  : 'Listening to driver microphone...'
                : voiceState.isSpeaking
                ? isKn
                  ? 'ಪಲ್ಸ್ ಮಾತನಾಡುತ್ತಿದೆ...'
                  : 'Pulse Speaking...'
                : isKn
                ? 'ಸಹಾಯಕ ಸಿದ್ಧವಾಗಿದೆ'
                : 'Assistant Ready'}
            </span>
          </div>

          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
            {voiceState.permissionState === 'granted'
              ? isKn
                ? 'ಮೈಕ್ ಸಕ್ರಿಯವಾಗಿದೆ'
                : 'Mic Granted'
              : isKn
              ? 'ಮೈಕ್ ಅನುಮತಿ ಬೇಕು'
              : 'Mic Required'}
          </span>
        </div>

        {/* Spoken / Typed Transcript Area */}
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {isKn ? 'ಮಾತನಾಡಿದ / ಟೈಪ್ ಮಾಡಿದ ವಿವರ (Transcript):' : 'Voice Transcript / Command Input:'}
            </label>
            <span className="text-[10px] font-mono text-[#D4FF24]">
              {selectedLang === 'kn' ? 'ಭಾಷೆ: ಕನ್ನಡ (kn-IN)' : 'Lang: English (en-US)'}
            </span>
          </div>

          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleProcessSpokenTranscript()}
            placeholder={
              isKn
                ? 'ಉದಾ: "ಹೃದಯಾಘಾತವಾಗಿದೆ, ಐಸಿಯು ಬೇಕು" ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ...'
                : 'Speak or type: e.g. "Heart attack, need ICU and ECG"...'
            }
            className="w-full text-xs text-white font-medium bg-black/50 px-3 py-2.5 rounded-lg border border-slate-800 focus:border-[#1558C9] focus:outline-none placeholder-slate-500"
          />

          <div className="flex flex-wrap gap-1.5">
            {(isKn
              ? ['ಹೃದಯಾಘಾತ, ಐಸಿಯು ಬೇಕು', 'ಮೂಳೆ ಮುರಿತ, ಎಕ್ಸ್‌ರೇ ಬೇಕು']
              : ['Heart attack, need ICU', 'Bone fracture, need X-ray']
            ).map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => handleProcessSpokenTranscript(sample)}
                className="text-[10px] px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 hover:text-white hover:border-[#1558C9] transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {voiceError && (
          <div className="p-3 rounded-xl bg-red-950/50 border border-red-800 text-red-200 text-xs">
            {voiceError}
          </div>
        )}

        {/* Assistant Response Message */}
        <div className="text-xs text-blue-200 bg-blue-950/40 border border-blue-900/70 p-3 rounded-xl flex items-start gap-2">
          <span className="text-[#D4FF24] font-bold">Pulse:</span>
          <span className="flex-1">{voiceState.assistantMessage}</span>
        </div>

        {step === 'dispatched' && chosenHospital && (
          <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800 text-emerald-200 text-xs font-semibold">
            ✓ {isKn ? `${chosenHospital.hospitalName} ಗೆ ರವಾನಿಸಲಾಗಿದೆ` : `Emergency notification dispatched to ${chosenHospital.hospitalName}`}
          </div>
        )}

        {/* Interpreted Clinical Requirements if extracted */}
        {(interpretedDepts.length > 0 || interpretedFacs.length > 0) && (
          <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap gap-1.5 items-center text-[11px]">
            <span className="text-slate-400 font-medium">
              {isKn ? 'ಗುರುತಿಸಲಾದ ಅವಶ್ಯಕತೆಗಳು:' : 'Identified Requirements:'}
            </span>
            {interpretedDepts.map((d) => (
              <span key={d} className="px-2 py-0.5 rounded bg-blue-950 border border-blue-800 text-blue-200 font-semibold">
                {d}
              </span>
            ))}
            {interpretedFacs.map((f) => (
              <span key={f} className="px-2 py-0.5 rounded bg-lime-950/70 border border-lime-800 text-[#D4FF24] font-semibold">
                {f}
              </span>
            ))}
          </div>
        )}

        {/* Interpreted Options if found */}
        {searchResults.length > 0 && (
          <div className="space-y-2 pt-1">
            <label className="text-[11px] font-semibold text-slate-300">
              {isKn ? 'ಧ್ವನಿ ರವಾನೆಗೆ ಹೊಂದಾಣಿಕೆಯಾದ ಆಸ್ಪತ್ರೆಗಳು:' : 'Matched Centers for Voice Dispatch:'}
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1 text-xs">
              {searchResults.map((hosp) => (
                <div
                  key={hosp.id}
                  className="p-3 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-between gap-3 hover:border-slate-700 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <h5 className="font-bold text-white truncate">{hosp.hospitalName}</h5>
                    <p className="text-[11px] text-slate-400 truncate">{hosp.fullAddress}</p>
                    <div className="flex gap-2 text-[10px] text-slate-400 mt-1">
                      {hosp.is24HourEmergency && (
                        <span className="text-[#D4FF24] font-semibold">24/7 Emergency</span>
                      )}
                      {typeof hosp.distanceGeographicKm === 'number' && hosp.distanceGeographicKm > 0 && (
                        <span>{hosp.distanceGeographicKm} km away</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleConfirmVoiceDispatch(hosp)}
                    className="px-3.5 py-2 rounded-lg bg-[#D4FF24] hover:bg-lime-300 text-black font-bold text-xs shadow-sm transition-all whitespace-nowrap active:scale-95"
                  >
                    {isKn ? 'ರವಾನೆ ದೃಢೀಕರಿಸಿ' : 'Confirm Dispatch'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-800 gap-2">
          <div className="flex items-center gap-2">
            {!voiceState.isListening ? (
              <button
                type="button"
                onClick={handleStartVoice}
                className="px-4 py-2.5 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-semibold text-xs transition-all flex items-center gap-2 shadow-md active:scale-95"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                  <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                </svg>
                <span>{isKn ? 'ಧ್ವನಿ ಆರಂಭಿಸಿ' : 'Start Voice Session'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopVoice}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-md active:scale-95"
              >
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>{isKn ? 'ನಿಲ್ಲಿಸಿ' : 'Stop Listening'}</span>
              </button>
            )}

            {activeTranscript && (
              <button
                type="button"
                onClick={() => handleProcessSpokenTranscript()}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700 transition-colors shadow-sm"
              >
                {isKn ? 'ಹುಡುಕಿ ಮತ್ತು ಹೊಂದಿಸಿ' : 'Search Hospitals'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              pulseVoice.stopListening();
              pulseVoice.stopSpeaking();
              onClose();
            }}
            className="px-3 py-2 text-xs text-slate-400 hover:text-white transition-colors"
          >
            {isKn ? 'ಮುಚ್ಚಿ' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
