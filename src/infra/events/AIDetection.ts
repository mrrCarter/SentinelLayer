import * as vscode from 'vscode';

// Heuristic: large insertion (>N lines) and quick burst (<150ms since last edit)
export class AIEditDetector {
  private lastChangeAt = new Map<string, number>();
  private readonly thresholdLines: number;
  private readonly timeMs: number;

  constructor(thresholdLines = 10, timeMs = 150) {
    this.thresholdLines = thresholdLines;
    this.timeMs = timeMs;
  }

  onChange(e: vscode.TextDocumentChangeEvent): boolean {
    const uri = e.document.uri.toString();
    const now = Date.now();
    const last = this.lastChangeAt.get(uri) ?? 0;
    this.lastChangeAt.set(uri, now);

    const dt = now - last;
    let insertedLines = 0;
    for (const c of e.contentChanges) {
      const newLines = c.text.split(/\r?\n/).length - 1;
      if (newLines > 0) insertedLines += newLines;
    }
    const assistantLike = insertedLines >= this.thresholdLines && dt <= this.timeMs;
    return assistantLike;
  }
}

