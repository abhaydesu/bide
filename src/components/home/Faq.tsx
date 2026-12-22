import { useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

const FAQS = [
  {
    q: 'Is Lexiq really free?',
    a: 'Yes. There’s no trial, no ads and no paid tier for your notes. The code is open source on GitHub, so anyone can check.',
  },
  {
    q: 'Do I need to make an account?',
    a: 'No. Open the page and add a book. There’s no email, password or sign-in at all.',
  },
  {
    q: 'Where are my books kept?',
    a: 'In your browser, on the device you’re using. They’re never uploaded, so no one else can see them.',
  },
  {
    q: 'Which books can I open?',
    a: 'EPUB and PDF files without DRM, like free classics from Project Gutenberg or your own documents. Books locked to another store’s app (for example, Kindle purchases) won’t open.',
  },
  {
    q: 'Does it work without internet?',
    a: 'Yes, once you install it. Then the app and every book in your library open with no connection.',
  },
  {
    q: 'Can I read on my phone and laptop?',
    a: 'Yes. There’s no automatic sync yet, but you can back up your library to one file and open it on your other device.',
  },
  {
    q: 'How do I get my highlights out?',
    a: 'From your library, save a notes-only backup. It’s one small file with every highlight and note from every book.',
  },
  {
    q: 'What happens if I clear my browser data?',
    a: 'Clearing data for this site removes your library, so keep a backup. Lexiq also asks your browser not to clear it on its own.',
  },
];

function FaqItem({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  const id = useId();
  const buttonId = `${id}-q`;
  return (
    <div className="border-b border-h-line">
      <h3>
        <button
          type="button"
          id={buttonId}
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="faq-q w-full flex items-start gap-4 py-5 text-left"
        >
          <span className="mt-[3px] shrink-0 text-h-muted" aria-hidden>{open ? <Minus size={15} strokeWidth={1.5} /> : <Plus size={15} strokeWidth={1.5} />}</span>
          <span className="font-editorial text-[17px] leading-snug">{q}</span>
        </button>
      </h3>
      <div id={id} role="region" aria-labelledby={buttonId} inert={!open} className="faq-panel grid" data-open={open || undefined}>
        <div className="overflow-hidden">
          <p className="ps-[31px] pb-5 pe-4 text-[13.5px] leading-[1.6] text-h-muted max-w-[52ch]">{a}</p>
        </div>
      </div>
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const half = Math.ceil(FAQS.length / 2);
  const cols = [FAQS.slice(0, half), FAQS.slice(half)];

  return (
    <div className="grid md:grid-cols-2 gap-x-12">
      {cols.map((col, c) => (
        <div key={c}>
          {col.map((f, i) => {
            const idx = c * half + i;
            return <FaqItem key={f.q} {...f} open={open === idx} onToggle={() => setOpen(open === idx ? null : idx)} />;
          })}
        </div>
      ))}
    </div>
  );
}
