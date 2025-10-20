import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export class TraceWriter implements vscode.Disposable {
  private readonly traceDir: string;
  private readonly eventsFile: string;
  constructor(private readonly channel: vscode.OutputChannel) {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
    this.traceDir = path.join(root, '.sentinellayer', 'trace');
    this.eventsFile = path.join(this.traceDir, 'events.jsonl');
    this.ensureDir(this.traceDir);
  }

  private ensureDir(dir: string) {
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { /* ignore */ }
  }

  async appendEventLine(obj: unknown): Promise<void> {
    const line = JSON.stringify(obj) + '\n';
    await fs.promises.appendFile(this.eventsFile, line, { encoding: 'utf8' });
    this.channel.appendLine(`[trace] wrote events.jsonl line`);
  }

  async writeCorCard(eventId: string, obj: unknown): Promise<void> {
    const file = path.join(this.traceDir, `${sanitizeId(eventId)}.json`);
    await fs.promises.writeFile(file, JSON.stringify(obj, null, 2), { encoding: 'utf8' });
    this.channel.appendLine(`[trace] wrote ${path.basename(file)}`);
  }

  dispose(): void {
    // no-op
  }
}

function sanitizeId(s: string): string {
  return s.replace(/[^a-zA-Z0-9#._-]+/g, '_');
}

