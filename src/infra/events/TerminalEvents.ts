import * as vscode from 'vscode';

export type TerminalEventKind = 'open' | 'close' | 'start' | 'end';
export interface TerminalEventRecord { kind: TerminalEventKind; name: string; ts: string; command?: string; exitCode?: number; }

export class TerminalEvents implements vscode.Disposable {
  private disposables: vscode.Disposable[] = [];
  constructor(private onEvent?: (e: TerminalEventRecord) => void) {
    const push = (e: TerminalEventRecord) => this.onEvent?.(e);

    this.disposables.push(
      vscode.window.onDidOpenTerminal(t => push({ kind: 'open', name: t.name, ts: new Date().toISOString() })),
      vscode.window.onDidCloseTerminal(t => push({ kind: 'close', name: t.name, ts: new Date().toISOString() }))
    );

    // Optional shell integration (newer VS Code)
    const anyWin = vscode.window as any;
    if (anyWin.onDidStartTerminalShellExecution && anyWin.onDidEndTerminalShellExecution) {
      this.disposables.push(
        anyWin.onDidStartTerminalShellExecution((e: any) => push({ kind: 'start', name: e.terminal?.name ?? 'shell', ts: new Date().toISOString(), command: String(e.executionCommand ?? '') })),
        anyWin.onDidEndTerminalShellExecution((e: any) => push({ kind: 'end', name: e.terminal?.name ?? 'shell', ts: new Date().toISOString(), exitCode: Number(e.exitCode ?? 0) }))
      );
    }
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

