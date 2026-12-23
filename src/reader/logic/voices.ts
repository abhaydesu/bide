import type { Speak } from './narrator';

/** Voices macOS and iOS include for fun. Nobody wants a novel read by a bouncing ball. */
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|eddy|flo|fred|good news|grandma|grandpa|hysterical|jester|junior|kathy|organ|princess|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;
const NATURAL = /premium|enhanced|natural|neural|online|siri|google/i;

const normal = (language: string) => language.replace('_', '-').toLowerCase();

/** Voices worth listening to a book in, best first. */
export function goodVoices(voices: SpeechSynthesisVoice[], language: string): SpeechSynthesisVoice[] {
  const wanted = normal(language || 'en');
  const [base] = wanted.split('-');
  const pleasant = voices.filter(v => !NOVELTY.test(v.name));
  const matching = pleasant.filter(v => normal(v.lang).split('-')[0] === base);
  const score = (v: SpeechSynthesisVoice) => (NATURAL.test(v.name) ? 4 : 0) + (normal(v.lang) === wanted ? 2 : 0) + (v.default ? 1 : 0);
  return (matching.length ? matching : pleasant).sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

/** Speaks with the voices built into the device. */
export const speakAloud = (language: string): Speak => (text, { rate, voice }, done) => {
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  const chosen = voices.find(v => v.voiceURI === voice) ?? goodVoices(voices, language)[0];
  if (chosen) utterance.voice = chosen;
  utterance.lang = chosen?.lang ?? language;
  utterance.rate = rate;
  utterance.onend = done;
  utterance.onerror = e => {
    if (e.error !== 'canceled' && e.error !== 'interrupted') done();
  };
  speechSynthesis.speak(utterance);
  return () => {
    utterance.onend = null;
    utterance.onerror = null;
    speechSynthesis.cancel();
  };
};
