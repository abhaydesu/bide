import { useState } from 'react';
import { isIOS, isStandalone, promptInstall, useCanPromptInstall } from '../../lib/install';

/** Installs the app where the browser allows it, and explains how where it doesn't. */
export function InstallButton({ className = '' }: { className?: string }) {
  const canPrompt = useCanPromptInstall();
  const [standalone] = useState(isStandalone);
  const [hint, setHint] = useState('');

  if (standalone) return <p className="l-hint">You’re using the installed app.</p>;

  const install = async () => {
    if (canPrompt) {
      setHint((await promptInstall()) ? 'Installed. Look for lexiq with your other apps.' : '');
    } else if (isIOS()) {
      setHint('In Safari, tap Share, then Add to Home Screen.');
    } else {
      setHint('Use the install icon in your browser’s address bar, or Install in its menu.');
    }
  };

  return (
    <>
      <button type="button" onClick={install} className={className}>Install lexiq</button>
      <p role="status" className="l-hint">{hint}</p>
    </>
  );
}
