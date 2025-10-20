import * as vscode from 'vscode';

export class Logger {
  constructor(private readonly channel: vscode.OutputChannel) {}
  info(msg: string) { this.channel.appendLine(`[info] ${msg}`); }
  warn(msg: string) { this.channel.appendLine(`[warn] ${msg}`); }
  error(msg: string, err?: unknown) {
    const e = err instanceof Error ? `${err.name}: ${err.message}` : String(err ?? '');
    this.channel.appendLine(`[error] ${msg}${e ? ' :: ' + e : ''}`);
  }
}

