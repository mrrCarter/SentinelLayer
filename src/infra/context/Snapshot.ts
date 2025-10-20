import * as vscode from 'vscode';
import * as path from 'path';
import { Source } from '../../core/cor/Types';
import { TokenCounter, TokenKind } from '../tokens/TokenCounter';
import { captureGit } from './GitContext';

function hashText(text: string): string {
  // Simple non-crypto hash (FNV-1a like) for caching hints
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}

export interface SnapshotOptions {
  recentUris?: string[];
  terminalCommands?: string[];
  chatMessages?: string[];
  includeGit?: boolean;
  tokenCounter?: TokenCounter;
  tokenKind?: TokenKind;
}

export async function buildContextSnapshot(opts: SnapshotOptions = {}): Promise<Source[]> {
  const sources: Source[] = [];
  const capturedAt = new Date().toISOString();
  const recentUris = opts.recentUris ?? [];
  const tokenCounter = opts.tokenCounter;
  const tokenKind = opts.tokenKind ?? 'openai';

  // Visible editors
  for (const ed of vscode.window.visibleTextEditors) {
    const text = ed.document.getText();
    const src: Source = {
      uri: ed.document.uri.toString(),
      type: 'visible',
      textHash: hashText(text),
      tokensApprox: 0,
      capturedAt,
      text
    };
    if (tokenCounter) src.tokensApprox = await tokenCounter.count(text, tokenKind);
    sources.push(src);
  }

  // Terminal history as a single source
  if (opts.terminalCommands && opts.terminalCommands.length) {
    const text = opts.terminalCommands.join('\n');
    const src: Source = {
      uri: 'terminal://history',
      type: 'terminal',
      textHash: hashText(text),
      tokensApprox: tokenCounter ? await tokenCounter.count(text, tokenKind) : 0,
      capturedAt,
      text
    };
    sources.push(src);
  }

  // Chat messages (best-effort) as a single source
  if (opts.chatMessages && opts.chatMessages.length) {
    const text = opts.chatMessages.join('\n');
    const src: Source = {
      uri: 'chat://copilot',
      type: 'chat',
      textHash: hashText(text),
      tokensApprox: tokenCounter ? await tokenCounter.count(text, tokenKind) : 0,
      capturedAt,
      text
    };
    sources.push(src);
  }

  // Git context (branch + staged diff)
  if (opts.includeGit) {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (root) {
      const git = await captureGit(root);
      const text = [git.branch ? `branch: ${git.branch}` : '', git.stagedDiff ?? ''].filter(Boolean).join('\n');
      if (text.trim().length) {
        sources.push({
          uri: path.join(root, '.git#staged'),
          type: 'git',
          textHash: hashText(text),
          tokensApprox: tokenCounter ? await tokenCounter.count(text, tokenKind) : 0,
          capturedAt,
          text
        });
      }
    }
  }

  // Recent documents (URIs only for now)
  for (const uri of recentUris) {
    sources.push({
      uri,
      type: 'recent',
      textHash: '',
      tokensApprox: 0,
      capturedAt
    });
  }

  return sources;
}

