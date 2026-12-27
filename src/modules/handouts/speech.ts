import { useEffect, useState } from 'react';
import { sound } from '@/core/sound';
import type { Voice } from './dialogue';

export const VOICE: Voice = { pitch: 1, rate: 1 };
const has = () => typeof speechSynthesis !== 'undefined';
export function useVoices(): SpeechSynthesisVoice[] {
  const [v, setV] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => { if (!has()) return; const f = () => setV(speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().startsWith('de'))); f(); speechSynthesis.addEventListener('voiceschanged', f); return () => speechSynthesis.removeEventListener('voiceschanged', f); }, []);
  return v;
}
/** Reads aloud with a German voice, music goes down meanwhile. */
export function speak(text: string, v: Voice = VOICE, onEnd?: () => void) {
  if (!has() || !text.trim()) { onEnd?.(); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), de = speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().startsWith('de'));
  u.lang = 'de-DE'; u.voice = de.find((x) => x.name === v.name) ?? de[0] ?? null; u.pitch = v.pitch; u.rate = v.rate;
  u.onend = u.onerror = () => { sound.duck(false); onEnd?.(); };
  sound.duck(true); speechSynthesis.speak(u);
}
export function hush() { if (has()) speechSynthesis.cancel(); sound.duck(false); }
