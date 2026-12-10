export interface SpeechRecognitionResultLike {
  transcript: string;
}

// Browser Web Speech API definitions for TypeScript
type SpeechRecognitionType = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function getSpeechRecognitionClass(): SpeechRecognitionType | undefined {
  if (typeof window === 'undefined') return undefined;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionType;
    webkitSpeechRecognition?: SpeechRecognitionType;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionClass() !== undefined;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function listenOnce(
  lang: string,
  onResult: (transcript: string) => void,
  onError?: () => void,
  onEnd?: (heardSomething: boolean) => void,
): () => void {
  const SpeechClass = getSpeechRecognitionClass();
  if (!SpeechClass) {
    onError?.();
    return () => {};
  }

  const recognition = new SpeechClass();
  // Match standard Indian speech recognition tags
  recognition.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
  recognition.continuous = false;
  recognition.interimResults = false;

  let settled = false;
  const finish = (heardSomething: boolean): void => {
    if (settled) return;
    settled = true;
    onEnd?.(heardSomething);
  };

  recognition.onresult = (event) => {
    const results = event.results as unknown as ArrayLike<ArrayLike<{ transcript: string }>>;
    const transcript = Array.from({ length: results.length }, (_, i) => results[i]?.[0]?.transcript ?? '')
      .join(' ')
      .trim();
    if (transcript) {
      settled = true;
      onResult(transcript);
      onEnd?.(true);
    }
  };

  recognition.onerror = () => {
    onError?.();
    finish(false);
  };

  // Silence, a denied microphone or a lost network all end here with nothing heard.
  recognition.onend = () => {
    finish(false);
  };

  try {
    recognition.start();
  } catch {
    onError?.();
  }

  return () => {
    try {
      recognition.abort();
    } catch {
      // Ignore abort errors if already stopped
    }
  };
}

let speechSession = 0;

function scoreVoice(voice: SpeechSynthesisVoice, targetLang: string): number {
  const voiceLang = voice.lang.toLowerCase();
  const target = targetLang.toLowerCase();
  const shortTarget = target.split('-')[0] ?? target;

  if (voiceLang !== target && !voiceLang.startsWith(`${shortTarget}-`) && voiceLang !== shortTarget) {
    return -1;
  }

  let score = voiceLang === target ? 50 : 20;
  const name = voice.name.toLowerCase();
  // Prefer neural/natural cloud voices over legacy robotic OS voices.
  if (name.includes('natural')) score += 40;
  if (name.includes('online')) score += 30;
  if (name.includes('google')) score += 25;
  if (name.includes('swara') || name.includes('madhur') || name.includes('neerja') || name.includes('prabhat')) {
    score += 20;
  }
  if (!voice.localService) score += 10;
  return score;
}

function pickBestVoice(targetLang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = -1;
  for (const voice of voices) {
    const s = scoreVoice(voice, targetLang);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best;
}

function splitIntoPhrases(text: string): string[] {
  const chunks = text
    .split(/(?<=[।.?!])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return chunks.length > 0 ? chunks : [text];
}

export function speak(text: string, lang: string, onEnd?: () => void): void {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return;
  }

  speechSession += 1;
  const currentSession = speechSession;
  window.speechSynthesis.cancel();

  const targetLang = lang === 'en' ? 'en-IN' : 'hi-IN';
  const voice = pickBestVoice(targetLang);
  const phrases = splitIntoPhrases(text);

  const speakPhrase = (index: number): void => {
    if (currentSession !== speechSession) return;
    if (index >= phrases.length) {
      onEnd?.();
      return;
    }

    const phrase = phrases[index];
    if (!phrase) {
      speakPhrase(index + 1);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = targetLang;
    if (voice) utterance.voice = voice;
    utterance.rate = lang === 'en' ? 0.98 : 0.96;
    utterance.pitch = 1.04;

    utterance.onend = () => {
      if (currentSession !== speechSession) return;
      if (index + 1 < phrases.length) {
        window.setTimeout(() => speakPhrase(index + 1), 110);
      } else {
        onEnd?.();
      }
    };
    // A missing voice or a blocked autoplay path still has to hand control back.
    utterance.onerror = () => {
      if (currentSession === speechSession) onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  };

  speakPhrase(0);
}

export function stopSpeaking(): void {
  speechSession += 1;
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}
