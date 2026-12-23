import { describe, expect, it, vi } from 'vitest';
import { Narrator } from './narrator';

/** A voice that finishes a sentence whenever the test says so. */
function fakeVoice() {
  const said: string[] = [];
  let current: { onend?: () => void } | null = null;
  return {
    said,
    finish: () => { const u = current; current = null; u?.onend?.(); },
    speak: (text: string, _: object, done: () => void) => { said.push(text); current = { onend: done }; return () => { current = null; }; },
  };
}

const passage = (...sentences: string[]) => sentences.map(text => ({ text }));

describe('Narrator', () => {
  it('reads one sentence after another, then moves to the next section', async () => {
    const voice = fakeVoice();
    const next = vi.fn().mockResolvedValueOnce(passage('Three.')).mockResolvedValue(null);
    const n = new Narrator({ speak: voice.speak, nextPassage: next });
    n.start(passage('One.', 'Two.'));
    voice.finish();
    expect(voice.said).toEqual(['One.', 'Two.']);
    voice.finish();
    await vi.waitFor(() => expect(voice.said).toEqual(['One.', 'Two.', 'Three.']));
    voice.finish();
    await vi.waitFor(() => expect(n.state.status).toBe('done'));
  });

  it('pauses, and picks the sentence up from its beginning', () => {
    const voice = fakeVoice();
    const n = new Narrator({ speak: voice.speak, nextPassage: async () => null });
    n.start(passage('One.', 'Two.'));
    n.pause();
    expect(n.state.status).toBe('paused');
    voice.finish();
    expect(voice.said).toEqual(['One.']);
    n.resume();
    expect(voice.said).toEqual(['One.', 'One.']);
  });

  it('skips back and forth without running off either end', () => {
    const voice = fakeVoice();
    const n = new Narrator({ speak: voice.speak, nextPassage: async () => null });
    n.start(passage('One.', 'Two.', 'Three.'), 1);
    n.skip(-1);
    n.skip(-1);
    n.skip(1);
    expect(voice.said).toEqual(['Two.', 'One.', 'One.', 'Two.']);
  });

  it('stops for good, even if the next section was already loading', async () => {
    const voice = fakeVoice();
    let arrive!: (p: { text: string }[]) => void;
    const n = new Narrator({ speak: voice.speak, nextPassage: () => new Promise<{ text: string }[]>(r => { arrive = r; }) });
    n.start(passage('One.'));
    voice.finish();
    n.stop();
    arrive(passage('Two.'));
    await Promise.resolve();
    expect(voice.said).toEqual(['One.']);
    expect(n.state.status).toBe('idle');
  });

  it('tells listeners what it’s on', () => {
    const voice = fakeVoice();
    const n = new Narrator({ speak: voice.speak, nextPassage: async () => null });
    const seen: number[] = [];
    n.subscribe(() => seen.push(n.state.index));
    n.start(passage('One.', 'Two.'));
    voice.finish();
    expect(seen).toEqual([0, 1]);
  });
});
