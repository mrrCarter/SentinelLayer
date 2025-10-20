import * as path from 'path';

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const x of a) {
    if (b.has(x)) inter++;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function substringMatchScore(srcNorm: string, outNorm: string, minLen = 20, step = 10): number {
  if (srcNorm.length === 0 || outNorm.length < minLen) return 0;
  let hits = 0;
  let total = 0;
  for (let i = 0; i <= outNorm.length - minLen; i += step) {
    const window = outNorm.slice(i, i + minLen);
    total++;
    if (srcNorm.includes(window)) hits++;
    if (hits >= 5) break; // cap work once we have strong evidence
  }
  if (total === 0) return 0;
  const frac = hits / total;
  return Math.min(1, frac);
}

export function importHintScore(outputText: string, sourceUri: string): number {
  const base = path.basename(sourceUri).toLowerCase();
  if (!base) return 0;
  const out = outputText.toLowerCase();
  const importRe = /(import\s+[^;]+from\s+['\"][^'\"]+['\"]|require\(\s*['\"][^'\"]+['\"]\s*\))/g;
  const matches = out.match(importRe) || [];
  for (const m of matches) {
    if (m.includes(base)) return 1;
  }
  // also check loose mention of basename without extension
  const stem = base.replace(/\.[A-Za-z0-9]+$/, '');
  return out.includes(stem) ? 0.5 : 0;
}

