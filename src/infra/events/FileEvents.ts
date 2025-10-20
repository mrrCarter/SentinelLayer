import * as vscode from 'vscode';

export type FileEventKind = 'open' | 'save' | 'change' | 'create' | 'delete' | 'rename';
export interface FileEventRecord { kind: FileEventKind; uri: string; ts: string; }

export class FileEvents implements vscode.Disposable {
  private disposables: vscode.Disposable[] = [];
  constructor(private onEvent?: (e: FileEventRecord) => void) {
    const push = (e: FileEventRecord) => this.onEvent?.(e);

    this.disposables.push(
      vscode.workspace.onDidOpenTextDocument(doc => push({ kind: 'open', uri: doc.uri.toString(), ts: new Date().toISOString() })),
      vscode.workspace.onDidSaveTextDocument(doc => push({ kind: 'save', uri: doc.uri.toString(), ts: new Date().toISOString() })),
      vscode.workspace.onDidChangeTextDocument(e => push({ kind: 'change', uri: e.document.uri.toString(), ts: new Date().toISOString() })),
      vscode.workspace.onDidCreateFiles(e => e.files.forEach(f => push({ kind: 'create', uri: f.toString(), ts: new Date().toISOString() }))),
      vscode.workspace.onDidDeleteFiles(e => e.files.forEach(f => push({ kind: 'delete', uri: f.toString(), ts: new Date().toISOString() }))),
      vscode.workspace.onDidRenameFiles(e => e.files.forEach(pair => push({ kind: 'rename', uri: pair.newUri.toString(), ts: new Date().toISOString() })))
    );
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

