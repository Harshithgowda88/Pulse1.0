/**
 * Pulse Voice Assistant Service (Section 21 Multilingual)
 * Supports English ('en-US') and Kannada ('kn-IN')
 * Uses Web Speech API (SpeechRecognition + SpeechSynthesis)
 */

export type VoiceLanguage = 'en' | 'kn';

export interface VoiceAssistantState {
  isSupported: boolean;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  language: VoiceLanguage;
  permissionState: 'prompt' | 'granted' | 'denied';
  transcript: string;
  assistantMessage: string;
}

export const VOICE_PROMPTS = {
  en: {
    ready: 'Press Start Voice Session or say your emergency requirements.',
    listening: 'Listening to driver... Report emergency condition (e.g. "Acute cardiac arrest, need ICU and ECG").',
    micDenied: 'Microphone permission denied.',
    searching: 'Searching matching trauma centers...',
    noMatch: 'No approved emergency centers matched these criteria.',
    matched: (count: number, name: string) => `Found ${count} matching trauma centers. Top recommendation is ${name}. Confirm dispatch?`,
    dispatched: (name: string) => `Emergency alert dispatched to ${name}. Route and ETA have been shared.`,
  },
  kn: {
    ready: 'ಧ್ವನಿ ಅಧಿವೇಶನ ಪ್ರಾರಂಭಿಸಲು ಬಟನ್ ಒತ್ತಿ ಅಥವಾ ನಿಮ್ಮ ತುರ್ತು ಅಗತ್ಯತೆಗಳನ್ನು ತಿಳಿಸಿ.',
    listening: 'ಚಾಲಕರ ಧ್ವನಿಯನ್ನು ಆಲಿಸಲಾಗುತ್ತಿದೆ... ತುರ್ತು ವಿವರಗಳನ್ನು ಹೇಳಿ (ಉದಾ: "ಹೃದಯಾಘಾತ, ತುರ್ತು ಐಸಿಯು ಮತ್ತು ಇಸಿಜಿ ಬೇಕಾಗಿದೆ").',
    micDenied: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ.',
    searching: 'ಹೊಂದಿಕೆಯಾಗುವ ಆಸ್ಪತ್ರೆಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ...',
    noMatch: 'ನಿಮ್ಮ ಅಗತ್ಯಕ್ಕೆ ತಕ್ಕಂತೆ ಅನುಮೋದಿತ ಆಸ್ಪತ್ರೆಗಳು ಲಭ್ಯವಿಲ್ಲ.',
    matched: (count: number, name: string) => `${count} ಸೂಕ್ತ ತುರ್ತು ಕೇಂದ್ರಗಳು ದೊರೆತಿವೆ. ಮೊದಲ ಆಯ್ಕೆ ${name}. ಅಲರ್ಟ್ ಕಳುಹಿಸುವುದೇ?`,
    dispatched: (name: string) => `${name} ಆಸ್ಪತ್ರೆಗೆ ತುರ್ತು ಮಾಹಿತಿ ಮತ್ತು ಮಾರ್ಗ ಕಳುಹಿಸಲಾಗಿದೆ.`,
  },
};

class PulseVoiceAssistant {
  private recognition: any = null;
  private synth: SpeechSynthesis | null = null;
  private stateChangeListeners: Set<(state: VoiceAssistantState) => void> = new Set();

  public state: VoiceAssistantState = {
    isSupported: false,
    isListening: false,
    isProcessing: false,
    isSpeaking: false,
    language: 'en',
    permissionState: 'prompt',
    transcript: '',
    assistantMessage: VOICE_PROMPTS.en.ready,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      this.state.isSupported = !!SpeechRecognitionClass;

      if (SpeechRecognitionClass) {
        this.recognition = new SpeechRecognitionClass();
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';

        this.recognition.onstart = () => {
          this.updateState({ isListening: true, permissionState: 'granted' });
        };

        this.recognition.onresult = (event: any) => {
          let current = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            current += event.results[i][0].transcript;
          }
          this.updateState({ transcript: current });
        };

        this.recognition.onerror = (event: any) => {
          const lang = this.state.language;
          if (event.error === 'not-allowed') {
            this.updateState({
              isListening: false,
              permissionState: 'denied',
              assistantMessage: VOICE_PROMPTS[lang].micDenied,
            });
          } else {
            this.updateState({ isListening: false });
          }
        };

        this.recognition.onend = () => {
          this.updateState({ isListening: false });
        };
      }

      if ('speechSynthesis' in window) {
        this.synth = window.speechSynthesis;
      }
    }
  }

  public setLanguage(lang: VoiceLanguage) {
    if (this.recognition) {
      this.recognition.lang = lang === 'kn' ? 'kn-IN' : 'en-US';
    }
    this.updateState({
      language: lang,
      assistantMessage: VOICE_PROMPTS[lang].ready,
    });
  }

  public subscribe(listener: (state: VoiceAssistantState) => void): () => void {
    this.stateChangeListeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.stateChangeListeners.delete(listener);
    };
  }

  private updateState(partial: Partial<VoiceAssistantState>) {
    this.state = { ...this.state, ...partial };
    this.stateChangeListeners.forEach(listener => listener({ ...this.state }));
  }

  public startListening() {
    if (!this.recognition) return;
    try {
      const lang = this.state.language;
      this.recognition.lang = lang === 'kn' ? 'kn-IN' : 'en-US';
      this.updateState({
        transcript: '',
        assistantMessage: VOICE_PROMPTS[lang].listening,
      });
      this.recognition.start();
    } catch (e) {
      // already started or aborted
    }
  }

  public stopListening() {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch (e) {
      // ignore
    }
    this.updateState({ isListening: false });
  }

  public speak(text: string, lang?: VoiceLanguage): Promise<void> {
    return new Promise((resolve) => {
      const activeLang = lang || this.state.language;
      if (!this.synth) {
        this.updateState({ assistantMessage: text });
        resolve();
        return;
      }

      this.synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = activeLang === 'kn' ? 'kn-IN' : 'en-US';
      utterance.rate = 0.95;
      utterance.pitch = 1.0;

      // Select matching voice if available in browser
      try {
        const voices = this.synth.getVoices();
        if (activeLang === 'kn') {
          const knVoice = voices.find(v => v.lang === 'kn-IN' || v.lang.toLowerCase().includes('kn') || v.name.toLowerCase().includes('kannada'));
          if (knVoice) {
            utterance.voice = knVoice;
          }
        } else {
          const enVoice = voices.find(v => v.lang.startsWith('en'));
          if (enVoice) {
            utterance.voice = enVoice;
          }
        }
      } catch (err) {
        // use default
      }

      utterance.onstart = () => {
        this.updateState({ isSpeaking: true, assistantMessage: text });
      };

      utterance.onend = () => {
        this.updateState({ isSpeaking: false });
        resolve();
      };

      utterance.onerror = () => {
        this.updateState({ isSpeaking: false });
        resolve();
      };

      this.synth.speak(utterance);
    });
  }

  public stopSpeaking() {
    if (this.synth) {
      this.synth.cancel();
    }
    this.updateState({ isSpeaking: false });
  }
}

export const pulseVoice = new PulseVoiceAssistant();
