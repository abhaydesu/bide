// The passage in the reader demo, from chapter 2 of Thoreau's Walden (1854). Public domain.

export interface Sentence {
  id: string;
  text: string;
}

export interface DemoHighlight {
  id: string;
  color: string;
  note?: string;
}

export const PARAGRAPHS: Sentence[][] = [
  [
    { id: 'woods', text: 'I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.' },
    { id: 'dear', text: 'I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary.' },
  ],
  [
    { id: 'ants', text: 'Still we live meanly, like ants; though the fable tells us that we were long ago changed into men; like pygmies we fight with cranes; it is error upon error, and clout upon clout, and our best virtue has for its occasion a superfluous and evitable wretchedness.' },
    { id: 'detail', text: 'Our life is frittered away by detail.' },
    { id: 'fingers', text: 'An honest man has hardly need to count more than his ten fingers, or in extreme cases he may add his ten toes, and lump the rest.' },
    { id: 'simplicity', text: 'Simplicity, simplicity, simplicity!' },
    { id: 'affairs', text: 'I say, let your affairs be as two or three, and not a hundred or a thousand; instead of a million count half a dozen, and keep your accounts on your thumb nail.' },
  ],
  [
    { id: 'nature', text: 'Let us spend one day as deliberately as Nature, and not be thrown off the track by every nutshell and mosquito’s wing that falls on the rails.' },
    { id: 'rise', text: 'Let us rise early and fast, or break fast, gently and without perturbation; let company come and let company go, let the bells ring and the children cry,—determined to make a day of it.' },
    { id: 'stream', text: 'Why should we knock under and go with the stream?' },
    { id: 'dinner', text: 'Let us not be upset and overwhelmed in that terrible rapid and whirlpool called a dinner, situated in the meridian shallows.' },
    { id: 'weather', text: 'Weather this danger and you are safe, for the rest of the way is down hill.' },
    { id: 'ulysses', text: 'With unrelaxed nerves, with morning vigor, sail by it, looking another way, tied to the mast like Ulysses.' },
    { id: 'whistle', text: 'If the engine whistles, let it whistle till it is hoarse for its pains.' },
    { id: 'bell', text: 'If the bell rings, why should we run?' },
    { id: 'music', text: 'We will consider what kind of music they are like.' },
  ],
  [
    { id: 'time', text: 'Time is but the stream I go a-fishing in.' },
    { id: 'drink', text: 'I drink at it; but while I drink I see the sandy bottom and detect how shallow it is.' },
    { id: 'eternity', text: 'Its thin current slides away, but eternity remains.' },
    { id: 'stars', text: 'I would drink deeper; fish in the sky, whose bottom is pebbly with stars.' },
    { id: 'count', text: 'I cannot count one.' },
    { id: 'alphabet', text: 'I know not the first letter of the alphabet.' },
    { id: 'wise', text: 'I have always been regretting that I was not as wise as the day I was born.' },
    { id: 'cleaver', text: 'The intellect is a cleaver; it discerns and rifts its way into the secret of things.' },
    { id: 'busy', text: 'I do not wish to be any more busy with my hands than is necessary.' },
    { id: 'head', text: 'My head is hands and feet.' },
    { id: 'faculties', text: 'I feel all my best faculties concentrated in it.' },
    { id: 'burrowing', text: 'My instinct tells me that my head is an organ for burrowing, as some creatures use their snout and fore-paws, and with it I would mine and burrow my way through these hills.' },
    { id: 'vein', text: 'I think that the richest vein is somewhere hereabouts; so by the divining-rod and thin rising vapors I judge; and here I will begin to mine.' },
  ],
];

export const SENTENCES = new Map(PARAGRAPHS.flat().map(s => [s.id, s.text]));

/** The same five colors the real reader offers. */
export const COLORS = [
  { name: 'Yellow', value: '#ffd54f' },
  { name: 'Green', value: '#81c784' },
  { name: 'Pink', value: '#f06292' },
  { name: 'Blue', value: '#4fc3f7' },
  { name: 'Purple', value: '#ba68c8' },
];

export const FIRST_HIGHLIGHTS: DemoHighlight[] = [
  { id: 'simplicity', color: '#4fc3f7' },
  { id: 'nature', color: '#ffd54f', note: 'Good one for Sunday mornings.' },
  { id: 'time', color: '#81c784', note: 'Ask Dad if he still has the old fishing rod.' },
];
