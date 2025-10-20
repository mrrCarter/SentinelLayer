import * as vscode from 'vscode';

export class RecentFilesTracker implements vscode.Disposable {
  private queue: string[] = [];
  private readonly limit: number;
  private disposables: vscode.Disposable[] = [];

  constructor(limit = 10) {
    this.limit = limit;
    this.disposables.push(
      vscode.workspace.onDidOpenTextDocument(doc => this.add(doc.uri.toString()))
    );
  }

  add(uri: string) {
    // de-dupe and push to front
    this.queue = [uri, ...this.queue.filter(u => u !== uri)].slice(0, this.limit);
  }

  list(): string[] {
    return [...this.queue];
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

