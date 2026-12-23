// Puts the extension together for one address:  npm run build:extension -- https://your-bide.example
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const here = path => fileURLToPath(new URL(path, import.meta.url));

/** `allow` grants sites up front, which only the tests should do. */
export async function buildExtension(address, out, allow = []) {
  const { origin } = new URL(address);
  // Chrome's patterns for sites don't take ports.
  const pattern = `${new URL(address).protocol}//${new URL(address).hostname}`;
  await rm(out, { recursive: true, force: true });
  await mkdir(`${out}/icons`, { recursive: true });
  for (const name of await readdir(here('./src'))) {
    const text = await readFile(here(`./src/${name}`), 'utf8');
    const forSites = name === 'manifest.json';
    await writeFile(`${out}/${name}`, text.replaceAll('__BIDE_URL__', forSites ? pattern : origin).replaceAll('__BIDE_ORIGIN__', pattern));
  }
  await cp(here('../public/icons/favicon-32.png'), `${out}/icons/32.png`);
  for (const size of [192, 512]) await cp(here(`../public/icons/icon-${size}.png`), `${out}/icons/${size}.png`);
  if (allow.length) {
    const manifest = JSON.parse(await readFile(`${out}/manifest.json`, 'utf8'));
    await writeFile(`${out}/manifest.json`, JSON.stringify({ ...manifest, host_permissions: allow }, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const address = process.argv[2];
  if (!address) {
    console.error('Which address should it open?  npm run build:extension -- https://your-bide.example');
    process.exit(1);
  }
  const out = here('./dist');
  await buildExtension(address, out);
  const files = {};
  for (const name of await readdir(out, { recursive: true, withFileTypes: true })) {
    if (!name.isFile()) continue;
    const path = `${name.parentPath}/${name.name}`;
    files[path.slice(out.length + 1)] = new Uint8Array(await readFile(path));
  }
  await writeFile(here('./bide-extension.zip'), zipSync(files));
  console.log(`Built for ${new URL(address).origin}\n  extension/dist                load this one while trying it out\n  extension/bide-extension.zip  upload this one to the Chrome Web Store`);
}
