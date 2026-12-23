import { describe, expect, it } from 'vitest';
import { goodVoices } from './voices';

const v = (name: string, lang = 'en-US', localService = true) => ({ name, lang, localService, voiceURI: name, default: false });

describe('goodVoices', () => {
  it('offers voices for the book’s language, best first', () => {
    const names = goodVoices([v('Samantha'), v('Thomas', 'fr-FR'), v('Ava (Premium)'), v('Daniel', 'en-GB')], 'en').map(x => x.name);
    expect(names).toEqual(['Ava (Premium)', 'Daniel', 'Samantha']);
  });
  it('prefers the voice the device already uses over the alphabet', () => {
    expect(goodVoices([v('Daniel', 'en-GB'), { ...v('Samantha'), default: true }], 'en')[0].name).toBe('Samantha');
  });
  it('leaves out the joke voices', () => {
    expect(goodVoices([v('Bad News'), v('Zarvox'), v('Bubbles'), v('Samantha')], 'en').map(x => x.name)).toEqual(['Samantha']);
  });
  it('puts the book’s own region first and copes with underscores', () => {
    expect(goodVoices([v('A', 'en_US'), v('B', 'en_GB')], 'en-GB')[0].name).toBe('B');
  });
  it('offers everything sensible if there’s nothing in that language', () => {
    expect(goodVoices([v('Thomas', 'fr-FR')], 'cy').map(x => x.name)).toEqual(['Thomas']);
  });
});
