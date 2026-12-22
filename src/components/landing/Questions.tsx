import { ChevronDown } from 'lucide-react';

const QUESTIONS = [
  ['Which books can I open?', 'EPUB and PDF files without DRM, like classics from Project Gutenberg or your own documents. Books locked to another store’s app, such as Kindle purchases, won’t open.'],
  ['Where are my books kept?', 'In your browser, on the device you’re using. They’re never uploaded, so nobody else can see them.'],
  ['Can I read on my phone and my laptop?', 'Yes. There’s no automatic sync yet, but you can back up your library to one file and open it on your other device.'],
  ['How do I get my notes out?', 'From your library, save a notes-only backup. It’s one small file with every highlight and note from every book.'],
  ['What if I clear my browser data?', 'Clearing data for this site removes your library, so keep a backup. Lexiq also asks your browser not to clear it on its own.'],
  ['Is it really free?', 'Yes. There are no ads, no trial and no paid tier, and the code is on GitHub for anyone to check.'],
];

export function Questions() {
  return (
    <div className="l-questions">
      {QUESTIONS.map(([q, a]) => (
        <details key={q} name="questions">
          <summary>
            {q}
            <ChevronDown size={18} strokeWidth={1.75} aria-hidden />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
