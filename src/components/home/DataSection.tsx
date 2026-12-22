import { useState, type ReactNode } from 'react';
import { ArrowRight, Check, FileArchive, Minus, Plus } from 'lucide-react';
import { BackupTree } from './BackupTree';

function StorageVisual() {
  const rows = [
    ['Books', '3 files', '34.0 MB'],
    ['Highlights', '128', '96 KB'],
    ['Reading positions', '3', '2 KB'],
    ['Lists and goals', '4', '1 KB'],
  ];
  return (
    <div className="w-full rounded-[12px] bg-h-card shadow-[0_1px_2px_rgba(30,24,16,0.05),0_12px_28px_-14px_rgba(30,24,16,0.25)]">
      <p className="px-4 pt-3 pb-2 text-[12px] text-h-muted border-b border-h-line">This browser · IndexedDB</p>
      <dl className="divide-y divide-h-line">
        {rows.map(([k, n, size]) => (
          <div key={k} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
            <dt className="flex-1">{k}</dt>
            <dd className="text-h-muted tabular-nums">{n}</dd>
            <dd className="w-16 text-right font-mono text-[11.5px] text-h-muted tabular-nums">{size}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center gap-2 px-4 py-2.5 border-t border-h-line text-[12px] text-h-muted">
        <span className="w-1.5 h-1.5 rounded-full bg-[#81c784]" aria-hidden />
        0 bytes uploaded
      </p>
    </div>
  );
}

function RestoreVisual() {
  return (
    <div className="w-full flex flex-col items-stretch gap-2">
      <div className="flex items-center gap-3 rounded-[12px] bg-h-card px-4 py-3 text-[13px]">
        <FileArchive size={16} strokeWidth={1.5} className="text-h-muted" aria-hidden />
        <span className="font-mono text-[12px] truncate">lexiq-backup.zip</span>
      </div>
      <ArrowRight size={16} strokeWidth={1.5} className="self-center rotate-90 text-h-muted" aria-hidden />
      <div className="rounded-[12px] bg-h-card px-4 py-3 text-[13px]">
        <p className="font-medium">Restored into this library</p>
        <ul className="mt-2 space-y-1.5 text-h-muted">
          {['2 books added', '1 book already here, kept', '128 highlights merged'].map(t => (
            <li key={t} className="flex items-center gap-2">
              <Check size={13} strokeWidth={2} aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PersistVisual() {
  return (
    <div className="w-full rounded-[12px] bg-h-card px-4 py-4 text-[13px]">
      <div className="flex items-center justify-between gap-3">
        <span>Persistent storage</span>
        <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#81c784]/20 text-[12px]">Granted</span>
      </div>
      <p className="mt-3 text-[12.5px] leading-[1.55] text-h-muted">
        The browser won’t clear this site’s data on its own to free up space.
      </p>
      <div className="mt-4 h-1.5 rounded-full bg-h-sunk overflow-hidden">
        <div className="h-full w-[12%] rounded-full bg-h-text/60" />
      </div>
      <p className="mt-2 text-[11.5px] text-h-muted tabular-nums">34 MB used</p>
    </div>
  );
}

interface Item {
  title: string;
  visual: ReactNode;
  summary: string;
  facts: [string, string][];
}

const ITEMS: Item[] = [
  {
    title: 'Saved on your device',
    visual: <StorageVisual />,
    summary: 'Your books, highlights and reading progress are saved in this browser, on this device. Nothing is sent anywhere.',
    facts: [
      ['Where', 'This device only'],
      ['Who can see it', 'Just you'],
    ],
  },
  {
    title: 'Back up in one file',
    visual: <BackupTree />,
    summary: 'Save your whole library, books and notes, to a single file. Or save just your notes.',
    facts: [
      ['Full backup', 'Books and notes'],
      ['Notes only', 'A tiny file'],
    ],
  },
  {
    title: 'Move to a new device',
    visual: <RestoreVisual />,
    summary: 'Open your backup file in Lexiq on another device. It adds your books and notes, and never deletes anything already there.',
    facts: [
      ['Takes', 'One step'],
      ['Deletes', 'Nothing'],
    ],
  },
  {
    title: 'Protected from clean-ups',
    visual: <PersistVisual />,
    summary: 'Browsers sometimes clear old site data to free up space. Lexiq asks yours to keep your library safe.',
    facts: [
      ['Asks', 'Once, quietly'],
      ['Tip', 'Still keep a backup'],
    ],
  },
];

function Details({ item }: { item: Item }) {
  return (
    <div className="flex flex-col">
      <p className="text-[14px] leading-[1.6] text-h-muted max-w-[40ch]">{item.summary}</p>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-h-line pt-5">
        {item.facts.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[12px] text-h-muted">{k}</dt>
            <dd className="mt-0.5 text-[14px] font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** One picture and its explanation, side by side in a single panel. */
function Panel({ item }: { item: Item }) {
  return (
    <div className="rounded-[12px] bg-h-sunk p-5 sm:p-8 grid xl:grid-cols-[minmax(0,1fr)_minmax(0,260px)] gap-8 xl:gap-10 items-center">
      <div className="w-full max-w-[400px] justify-self-center">{item.visual}</div>
      <Details item={item} />
    </div>
  );
}

/** "Where your data lives": a list of topics on the left, the selected topic's panel on the right. */
export function DataSection() {
  const [active, setActive] = useState(0);
  const item = ITEMS[active];

  return (
    <div className="grid lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] gap-3">
      <ul className="flex flex-col gap-1">
        {ITEMS.map((it, i) => {
          const open = i === active;
          return (
            <li key={it.title}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-expanded={open}
                className={`data-tab w-full flex items-center gap-4 h-14 px-4 rounded-[10px] text-left ${open ? 'bg-h-sunk' : ''}`}
              >
                <span className="flex-1 font-editorial text-[18px]">{it.title}</span>
                {open ? <Minus size={15} strokeWidth={1.5} className="shrink-0 text-h-muted" aria-hidden /> : <Plus size={15} strokeWidth={1.5} className="shrink-0 text-h-muted" aria-hidden />}
              </button>
              {/* Small screens: the panel opens under its row, like an accordion. */}
              {open && (
                <div className="lg:hidden mt-2 mb-3">
                  <Panel item={it} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div key={active} className="hidden lg:block fade-swap">
        <Panel item={item} />
      </div>
    </div>
  );
}
