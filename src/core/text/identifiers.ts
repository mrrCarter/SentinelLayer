const WORD_RE = /[A-Za-z_][A-Za-z0-9_]+/g;

function looksLikeIdentifier(w: string): boolean {
  if (w.length < 3) return false;
  if (w.includes('_')) return true; // snake_case
  // camelCase or PascalCase
  const hasUpper = /[A-Z]/.test(w);
  const hasLower = /[a-z]/.test(w);
  return hasUpper && hasLower;
}

export function extractIdentifiers(text: string): Set<string> {
  const set = new Set<string>();
  const matches = text.match(WORD_RE) || [];
  for (const m of matches) {
    if (looksLikeIdentifier(m)) set.add(m.toLowerCase());
  }
  return set;
}

