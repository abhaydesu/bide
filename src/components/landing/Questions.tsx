import { useId, useState } from 'react';
import { ChevronDown } from '../common/icons';

const QUESTIONS = [
  ['Which books can I open?', 'EPUB and PDF files without DRM, like classics from Project Gutenberg or your own documents. Books locked to another store’s app, such as Kindle purchases, won’t open.'],
  ['Where are my books kept?', 'In your browser, on the device you’re using. Bide has no server to send them to. When you look up a word, only that word goes to Wiktionary.'],
  ['Can I read on my phone and my laptop?', 'Yes. In Chrome or Edge on a computer, bide can keep a folder in iCloud Drive, Dropbox or Google Drive in step for you. On a phone, or in Safari and Firefox, back up to one file and open it there.'],
  ['How do I get my notes out?', 'Save them as Markdown, for one book or for all of them. The file opens in Obsidian, Notion or any text editor.'],
  ['Can it read to me?', 'Yes, any EPUB, with the voices already on your device. It marks each sentence as it goes and turns the pages.'],
  ['What if I clear my browser data?', 'Clearing data for this site removes your library, so keep a backup. Bide also asks your browser not to clear it on its own.'],
  ['Is it really free?', 'Yes. There are no ads, no trial and no paid tier, and the code is on GitHub for anyone to check.'],
];

/** Opening one closes the last, and both move together. */
export function Questions() {
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();
  return (
    <div className="l-questions" data-arrive>
      {QUESTIONS.map(([question, answer], i) => (
        <div key={question} data-open={open === i || undefined}>
          <h3>
            <button type="button" aria-expanded={open === i} aria-controls={`${id}-${i}`} onClick={() => setOpen(open === i ? null : i)}>
              {question}
              <ChevronDown size={18} />
            </button>
          </h3>
          <div id={`${id}-${i}`} className="l-fold"><p>{answer}</p></div>
        </div>
      ))}
    </div>
  );
}
