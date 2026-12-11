// Writes dist/licenses/third-party.md: the license text of every runtime
// dependency (everything in package-lock.json not marked dev). Run after vite build.
// Open-source licenses (MIT, ISC, BSD, Apache-2.0) require these notices to ship with the code.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
const out = ['# Third-party licenses', '', 'Controls Academy includes these open-source packages.', ''];
const names = Object.entries(lock)
  .filter(([path, p]) => path && !p.dev && !p.devOptional)
  .map(([path, p]) => ({ path, name: path.split('node_modules/').pop(), version: p.version, license: p.license }))
  .sort((a, b) => a.name.localeCompare(b.name));
const seen = new Set();
for (const p of names) {
  const key = `${p.name}@${p.version}`;
  if (seen.has(key) || !existsSync(p.path)) continue;
  seen.add(key);
  const file = readdirSync(p.path).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  const meta = JSON.parse(readFileSync(`${p.path}/package.json`, 'utf8'));
  const license = p.license || meta.license || (file ? 'see text' : 'unknown');
  out.push(`## ${p.name} ${p.version} (${license})`, '');
  out.push(file ? readFileSync(`${p.path}/${file}`, 'utf8').trim() : `No license file in the package. Declared license: ${license}.`, '');
}
mkdirSync('dist/licenses', { recursive: true });
writeFileSync('dist/licenses/third-party.md', out.join('\n') + '\n');
console.log(`licenses: ${seen.size} packages -> dist/licenses/third-party.md`);
