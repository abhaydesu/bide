import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Dropbox, DROPBOX_KEY, finishSignIn } from '../lib/dropbox';
import { folderSync } from '../lib/folder';
import '../bide.css';

/** Where Dropbox sends people back to after they've said yes or no. */
export function ConnectDropbox() {
  const navigate = useNavigate();
  const [answer] = useSearchParams();
  const [failed, setFailed] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    document.title = 'bide';
    if (handled.current) return; // the answer only works once
    handled.current = true;
    (async () => {
      if (!DROPBOX_KEY) throw new Error('No Dropbox app key');
      const token = await finishSignIn(answer, DROPBOX_KEY);
      // The first sync can take a while, and the dialog says how it's going.
      if (token) void folderSync.connectDropbox(new Dropbox(DROPBOX_KEY, token));
      navigate('/library', { replace: true, state: { backup: true } });
    })().catch(err => {
      console.error('Couldn’t sign in to Dropbox:', err);
      setFailed(true);
    });
  }, [answer, navigate]);

  if (failed) {
    return (
      <main className="bide l-message">
        <h1>That didn’t connect</h1>
        <p>Dropbox didn’t let bide in. Open “Backup and sync” in your library and try again.</p>
        <Link to="/library" className="l-btn">Go to library</Link>
      </main>
    );
  }
  return <main className="bide l-message"><p role="status">Connecting to Dropbox…</p></main>;
}
