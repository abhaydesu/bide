let ready: Promise<void> | undefined;

/** Resolves once saved data is safe to read. The landing page doesn't need any, so it never waits for this. */
export const storageReady = () => (ready ??= import('./prepare').then(({ prepareStorage }) => prepareStorage()));
