import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

function getSpeechConstructor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as SpeechCtor | null;
}

export function useVoiceInput(
  lang: 'bn' | 'en',
  onFinalTranscript: (text: string) => void,
  onError?: (msg: string) => void,
) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isSupported = Boolean(getSpeechConstructor());

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors on already-stopped recognition instances
      }
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      onError?.(
        lang === 'bn'
          ? 'আপনার ব্রাউজারে ভয়েস সার্চ সাপোর্ট নেই (Chrome/Edge ব্যবহার করুন)।'
          : 'Voice input is not supported in this browser (try Chrome or Edge).',
      );
      return;
    }

    if (isListening) {
      stopListening();
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      let latestFinal = '';

      rec.onresult = (event) => {
        let interim = '';
        let finals = '';
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item[0]?.transcript ?? '';
          if (item.isFinal) finals += text + ' ';
          else interim += text;
        }
        if (finals.trim()) latestFinal = finals.trim();
        setInterimText(latestFinal || interim.trim());
      };

      rec.onerror = (ev) => {
        setIsListening(false);
        setInterimText('');
        if (ev?.error && ev.error !== 'aborted') {
          onError?.(
            ev.error === 'not-allowed'
              ? lang === 'bn'
                ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি।'
                : 'Microphone permission denied.'
              : lang === 'bn'
                ? 'ভয়েস শনাক্ত করা যায়নি, আবার চেষ্টা করুন।'
                : 'Could not capture voice cleanly. Please try again.',
          );
        }
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
        if (latestFinal.trim()) {
          onFinalTranscript(latestFinal.trim());
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      setInterimText('');
      rec.start();
    } catch {
      setIsListening(false);
      onError?.(
        lang === 'bn'
          ? 'ভয়েস ইনপুট চালু করা যায়নি।'
          : 'Unable to start voice recognition.',
      );
    }
  }, [isListening, lang, onError, onFinalTranscript, stopListening]);

  return {
    isSupported,
    isListening,
    interimText,
    startListening,
    stopListening,
  };
}
