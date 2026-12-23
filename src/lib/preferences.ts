/** Everything bide keeps in localStorage starts with this. */
export const PREFERENCE_PREFIX = 'bide-';

/** Settings saved or backed up when bide was called lexiq, under the names used now. */
export const renamePreferences = (settings: Record<string, string>) =>
  Object.fromEntries(Object.entries(settings).map(([key, value]) => [key.replace(/^lexiq-/, PREFERENCE_PREFIX), value]));

/** Theme, fonts and the like. Quick enough to run before the first screen is drawn. */
export function bringSettingsFromOldName(): void {
  try {
    const settings = Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith('lexiq-')).map(key => [key, localStorage.getItem(key)!]));
    for (const [key, value] of Object.entries(renamePreferences(settings))) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
    for (const key of Object.keys(settings)) localStorage.removeItem(key);
  } catch {
    // localStorage unavailable; settings start over
  }
}
