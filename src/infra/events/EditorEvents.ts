import * as vscode from 'vscode';

export interface EditorStateRecord { ts: string; active?: string; visibles: string[]; selections?: string[]; }

export class EditorEvents implements vscode.Disposable {
  private disposables: vscode.Disposable[] = [];
  constructor(private onState?: (s: EditorStateRecord) => void) {
    const emit = () => {
      const active = vscode.window.activeTextEditor?.document.uri.toString();
      const visibles = vscode.window.visibleTextEditors.map(e => e.document.uri.toString());
      const selections = vscode.window.activeTextEditor?.selections.map(sel => `${sel.start.line}:${sel.start.character}-${sel.end.line}:${sel.end.character}`);
      this.onState?.({ ts: new Date().toISOString(), active, visibles, selections });
    };

    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor(() => emit()),
      vscode.window.onDidChangeVisibleTextEditors(() => emit()),
      vscode.window.onDidChangeTextEditorSelection(() => emit())
    );

    // initial
    emit();
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

