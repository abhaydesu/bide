import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { isIOS, isStandalone, promptInstall, useCanPromptInstall } from '../../lib/install';

interface Plan {
  name: string;
  tag: string;
  note: string;
  features: string[];
  dark?: boolean;
}

const BROWSER: Plan = {
  name: 'In your browser',
  tag: 'Free',
  note: 'nothing to install',
  features: ['Works in any modern browser', 'EPUB and PDF', 'Highlights and notes', 'Themes and fonts', 'Backup and restore'],
};

const APP: Plan = {
  name: 'As an app',
  tag: 'Free',
  note: 'recommended',
  features: ['Opens in its own window', 'Reads without internet', 'Open books straight from your files', 'Share books to it from other apps', 'Tells you when there’s an update'],
  dark: true,
};

const PHONE: Plan = {
  name: 'On iPhone & iPad',
  tag: 'Free',
  note: 'no App Store needed',
  features: ['Add it to your Home Screen', 'Full-screen reading', 'Reads without internet', 'Everything the app can do'],
};

function PlanCard({ plan, action }: { plan: Plan; action: React.ReactNode }) {
  return (
    <div
      className={`flex flex-col rounded-[14px] p-2 ${plan.dark ? 'bg-h-ink text-h-on-ink ink-panel lg:-my-4' : 'bg-h-card'}`}
    >
      <div className="flex items-start justify-between gap-4 px-4 pt-4 pb-5">
        <h3 className="font-editorial text-[21px] leading-tight max-w-[10ch]">{plan.name}</h3>
        <div className="text-right">
          <p className="font-editorial text-[30px] leading-none">{plan.tag}</p>
          <p className={`mt-1 text-[11.5px] ${plan.dark ? 'text-h-on-ink-muted' : 'text-h-muted'}`}>{plan.note}</p>
        </div>
      </div>
      <div className={`flex-1 grid grid-cols-[auto_1fr] gap-x-6 px-4 py-5 border-t ${plan.dark ? 'border-white/10' : 'border-h-line'}`}>
        <p className={`text-[12px] ${plan.dark ? 'text-h-on-ink-muted' : 'text-h-muted'}`}>Includes</p>
        <ul className="space-y-2.5">
          {plan.features.map(f => (
            <li key={f} className="flex items-start gap-2 text-[13px] leading-[1.4]">
              <CircleCheck size={14} strokeWidth={1.5} className={`mt-[1px] shrink-0 ${plan.dark ? 'text-h-on-ink-muted' : 'text-h-muted'}`} aria-hidden />
              {f}
            </li>
          ))}
        </ul>
      </div>
      <div className="px-2 pb-2 pt-3">{action}</div>
    </div>
  );
}

const fullBtn = 'btn-press w-full inline-flex items-center justify-center h-10 rounded-full text-[13px] font-medium';

export function InstallPlans() {
  const canPrompt = useCanPromptInstall();
  const [standalone] = useState(isStandalone);
  const [ios] = useState(isIOS);
  const [hint, setHint] = useState<string | null>(null);
  const [iosHint, setIosHint] = useState(false);

  const install = async () => {
    if (canPrompt) {
      const ok = await promptInstall();
      setHint(ok ? 'Installed. Look for Lexiq with your other apps.' : null);
      return;
    }
    setHint(
      ios
        ? 'On iPhone and iPad, use the steps in the card on the right.'
        : 'Use the install icon in your browser’s address bar, or Install from its menu.',
    );
  };

  return (
    <div className="grid lg:grid-cols-3 gap-3 lg:gap-4 items-stretch lg:py-4">
      <PlanCard
        plan={BROWSER}
        action={
          <Link to="/library" className={`${fullBtn} bg-h-sunk`}>
            Open in browser
          </Link>
        }
      />
      <PlanCard
        plan={APP}
        action={
          <>
            <button type="button" onClick={install} disabled={standalone} className={`${fullBtn} bg-white text-[#1b1a17] disabled:opacity-60`}>
              {standalone ? 'You’re using the app' : 'Install Lexiq'}
            </button>
            {hint && <p className="mt-2 px-2 text-center text-[12px] text-h-on-ink-muted" role="status">{hint}</p>}
          </>
        }
      />
      <PlanCard
        plan={PHONE}
        action={
          <>
            <button type="button" onClick={() => setIosHint(v => !v)} aria-expanded={iosHint} className={`${fullBtn} bg-h-sunk`}>
              How to add it
            </button>
            {iosHint && (
              <p className="mt-2 px-2 text-center text-[12px] leading-[1.5] text-h-muted">
                Open this page in Safari, tap <span className="font-medium text-h-text">Share</span>, then{' '}
                <span className="font-medium text-h-text">Add to Home Screen</span>.
              </p>
            )}
          </>
        }
      />
    </div>
  );
}
