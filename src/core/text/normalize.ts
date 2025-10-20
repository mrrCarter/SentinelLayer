export function normalizeText(text: string): string {
  // Lowercase, normalize newlines, trim spaces around newlines, compress whitespace, trim
  const lowered = text.toLowerCase();
  const lf = lowered.replace(/\r\n?/g, '\n');
  const noEdgeSpaces = lf.replace(/[\t ]+\n/g, '\n').replace(/\n[\t ]+/g, '\n');
  const squeezed = noEdgeSpaces.replace(/[\t ]+/g, ' ').replace(/\n+/g, '\n');
  return squeezed.trim();
}

