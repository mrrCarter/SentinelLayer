function tokenize(text: string): string[] {
  // Split on non-alphanumeric/_ boundaries, drop empties
  return text.split(/[^A-Za-z0-9_]+/).filter(Boolean);
}

export function buildNgrams(text: string, ns: number[] = [3, 4, 5, 6]): Set<string> {
  const tokens = tokenize(text);
  const out = new Set<string>();
  for (const n of ns) {
    if (tokens.length < n) continue;
    for (let i = 0; i <= tokens.length - n; i++) {
      out.add(tokens.slice(i, i + n).join(' '));
    }
  }
  return out;
}

