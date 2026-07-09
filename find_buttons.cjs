const fs = require('fs');
const glob = require('fs').promises; // Wait, fs doesn't have glob. Let's just walk recursively.
const path = require('path');

async function walk(dir) {
  let results = [];
  const list = await fs.promises.readdir(dir);
  for (let file of list) {
    file = path.resolve(dir, file);
    const stat = await fs.promises.stat(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(await walk(file));
    } else {
      if (file.endsWith('.tsx')) {
        results.push(file);
      }
    }
  }
  return results;
}

(async () => {
  const files = await walk('src');
  let missing = [];
  for (let f of files) {
    const content = fs.readFileSync(f, 'utf8');
    const buttonRegex = /<button[^>]*>([\s\S]*?)<\/button>/g;
    let match;
    while ((match = buttonRegex.exec(content)) !== null) {
      const btnIndex = match.index;
      const contextBefore = content.substring(Math.max(0, btnIndex - 30), btnIndex);
      if (!contextBefore.includes('<Tooltip')) {
         // This button is not wrapped in a Tooltip
         const tag = match[0].substring(0, match[0].indexOf('>') + 1);
         const inner = match[1].substring(0, 50).trim().replace(/\n/g, ' ');
         missing.push({ file: f.replace(process.cwd(), ''), tag, inner });
      }
    }
  }
  // Print unique files that have missing tooltips
  const filesWithMissing = [...new Set(missing.map(m => m.file))];
  console.log("Files with unwrapped buttons:");
  filesWithMissing.forEach(file => {
    console.log(file);
    missing.filter(m => m.file === file).forEach(m => {
       console.log(`  - ${m.inner.substring(0, 40)}`);
    });
  });
})();
