import { Check, Minus } from 'lucide-react';
import { Sparkle } from './doodles';

const ROWS = [
  { label: 'Account needed', us: 'No', them: 'Yes' },
  { label: 'Where your books live', us: 'On your device', them: 'On their servers' },
  { label: 'Ads and upsells', us: 'None', them: 'Often' },
  { label: 'Export your highlights', us: 'Any time, one file', them: 'Limited or paid' },
  { label: 'Read offline', us: 'Yes, once installed', them: 'Sometimes' },
  { label: 'Price', us: 'Free', them: 'Often a subscription' },
];

/** Side-by-side: Lexiq against a typical reading app, with the Lexiq column raised like a featured plan. */
export function Compare() {
  return (
    <div className="relative mx-auto max-w-[880px]">
      <Sparkle className="hidden md:block absolute -left-20 top-10 w-14 text-h-text" />
      <Sparkle flip className="hidden md:block absolute -right-20 bottom-12 w-12 text-h-text" />

      <div
        role="table"
        aria-label="Lexiq compared with a typical reading app"
        className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] items-stretch rounded-[14px] bg-h-card"
      >
        <div role="row" className="contents">
          <div role="columnheader" className="px-4 sm:px-6 pt-6 pb-4">
            <span className="sr-only">Feature</span>
          </div>
          <div role="columnheader" className="relative px-3 sm:px-5 pt-6 pb-4 rounded-t-[12px] bg-h-ink text-h-on-ink -mt-3 text-center">
            <span className="block font-editorial text-[20px] sm:text-[24px] leading-none">Lexiq</span>
            <span className="block mt-1.5 text-[11.5px] text-h-on-ink-muted">Free</span>
          </div>
          <div role="columnheader" className="px-3 sm:px-5 pt-6 pb-4 text-center">
            <span className="font-editorial text-[16px] sm:text-[19px] leading-tight text-h-muted">Typical reading app</span>
          </div>
        </div>

        {ROWS.map((r, i) => {
          const last = i === ROWS.length - 1;
          return (
            <div key={r.label} role="row" className="contents">
              <div role="rowheader" className="px-4 sm:px-6 py-4 border-t border-h-line text-[13px] sm:text-[13.5px]">{r.label}</div>
              <div role="cell" className={`px-3 sm:px-5 py-4 bg-h-ink text-h-on-ink text-center text-[12.5px] sm:text-[13.5px] border-t border-white/10 ${last ? 'rounded-b-[12px] -mb-3 pb-7' : ''}`}>
                <span className="inline-flex items-center gap-1.5">
                  <Check size={14} strokeWidth={2} className="shrink-0 text-[#81c784]" aria-hidden />
                  {r.us}
                </span>
              </div>
              <div role="cell" className="px-3 sm:px-5 py-4 border-t border-h-line text-center text-[12.5px] sm:text-[13.5px] text-h-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Minus size={14} strokeWidth={2} className="shrink-0 opacity-60" aria-hidden />
                  {r.them}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
