import { useState } from 'react';
import { Share, SquarePlus, X } from 'lucide-react';
import { isIOS, isStandalone, promptInstall, useCanPromptInstall } from '../../lib/install';
import { Dialog } from '../common/Dialog';

const SNOOZE_KEY = 'lexiq-install-snoozed-until';
const SNOOZE_DAYS = 30;

function isSnoozed(): boolean {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}

function snooze() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000));
  } catch {
    // ignore; the banner just comes back next visit
  }
}

interface InstallBannerProps {
  hasBooks: boolean;
}

export function InstallBanner({ hasBooks }: InstallBannerProps) {
  const canPrompt = useCanPromptInstall();
  const [ios] = useState(isIOS);
  const [hidden, setHidden] = useState(() => isStandalone() || isSnoozed());
  const [showGuide, setShowGuide] = useState(false);

  // Only ask once someone has a library worth keeping.
  if (hidden || !hasBooks || !(canPrompt || ios)) return null;

  const dismiss = () => {
    snooze();
    setHidden(true);
  };

  const install = async () => {
    if (ios) return setShowGuide(true);
    if (await promptInstall()) setHidden(true);
  };

  return (
    <aside className="lib-notice">
      <p>
        <strong>Install lexiq as an app.</strong>{' '}
        {ios
          ? 'It works offline, and keeps Safari from clearing your library.'
          : 'It works offline, and opens your .epub and .pdf files.'}
      </p>
      <button type="button" className="l-btn-quiet" onClick={install}>{ios ? 'Show me how' : 'Install'}</button>
      <button type="button" className="lib-notice-close" onClick={dismiss} aria-label="Not now"><X size={18} strokeWidth={1.75} /></button>
      {showGuide && (
        <Dialog title="Add lexiq to your Home Screen" onClose={() => setShowGuide(false)}>
          <p>Safari can clear data from sites you haven’t visited in a while. Installed apps are exempt, so your books and notes stay put.</p>
          <ol className="lib-steps">
            <li>Tap <Share size={18} strokeWidth={1.75} aria-hidden /> Share in Safari’s toolbar.</li>
            <li>Scroll down and tap <SquarePlus size={18} strokeWidth={1.75} aria-hidden /> Add to Home Screen.</li>
            <li>Open lexiq from your Home Screen from now on.</li>
          </ol>
          <p>The app keeps its own library, separate from Safari. If you already have books here, make a backup first and restore it inside the app.</p>
        </Dialog>
      )}
    </aside>
  );
}
