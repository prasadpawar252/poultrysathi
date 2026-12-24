// catalog/*.txt (key|English|Marathi|Hindi) -> messages/<locale>.json. One line per key keeps the languages in step.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url); const langs = ['en', 'mr', 'hi']; const out = Object.fromEntries(langs.map((l) => [l, {}])); const seen = new Set(); const bad = [];
for (const f of readdirSync(new URL('catalog/', root)).sort()) for (const [i, line] of readFileSync(new URL(`catalog/${f}`, root), 'utf8').split('\n').entries()) {
  if (!line.trim() || line.startsWith('#')) continue; const p = line.split('|'); if (p.length !== 4 || p.some((x) => !x.trim())) { bad.push(`${f}:${i + 1} needs key|en|mr|hi: ${line.slice(0, 60)}`); continue; }
  if (seen.has(p[0])) bad.push(`${f}:${i + 1} duplicate ${p[0]}`); seen.add(p[0]);
  const vars = (s) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort().join(); if (vars(p[1]) !== vars(p[2]) || vars(p[1]) !== vars(p[3])) bad.push(`${f}:${i + 1} placeholders differ: ${p[0]}`);
  const [ns, ...rest] = p[0].split('.'); langs.forEach((l, k) => ((out[l][ns] ??= {})[rest.join('.')] = p[k + 1].trim()));
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
mkdirSync(new URL('messages/', root), { recursive: true }); for (const l of langs) writeFileSync(new URL(`messages/${l}.json`, root), JSON.stringify(out[l], null, 1)); console.log(`${seen.size} messages in ${langs.length} languages`);
