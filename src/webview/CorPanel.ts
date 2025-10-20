import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

function getTraceDir(): string | undefined {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return undefined;
  return path.join(root, '.sentinellayer', 'trace');
}

function listCards(dir: string): { file: string; id: string; mtime: number }[] {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'events.jsonl');
  const withTime = files.map(f => ({ file: path.join(dir, f), id: f.replace(/\.json$/, ''), mtime: fs.statSync(path.join(dir, f)).mtimeMs }));
  withTime.sort((a, b) => b.mtime - a.mtime);
  return withTime;
}

function renderHtml(card: any): string {
  const score = Number(card?.cor_v0_score ?? 0);
  const novelty = Number(card?.novelty_ratio ?? 1);
  const sources = (card?.sources_ranked ?? []) as Array<any>;
  const ev = (card?.top_evidence ?? []) as Array<any>;

  const pct = Math.round(score * 100);
  const nov = Math.round(novelty * 100);

  const sourcesHtml = sources
    .slice(0, 12)
    .map(s => `<div class="src"><div class="bar" style="width:${Math.round((s.coverage||0)*100)}%"></div><span>${s.type ?? ''}</span><code title="${s.uri}">${s.uri}</code><b>${(s.coverage||0).toFixed(2)}</b></div>`)
    .join('');

  const evHtml = ev
    .slice(0, 10)
    .map((e: any) => `<li>${e.identifier ? `<code>${e.identifier}</code>` : `<code>${e.ngram}</code>`} <small>@ ${e.from}</small></li>`) 
    .join('');

  return `<!DOCTYPE html>
  <html><head>
  <style>
    body {
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica;
      padding: 16px;
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
    }
    h1 { font-size: 16px; margin: 0 0 12px 0; }
    h2 { margin: 12px 0 6px 0; }
    .meter {
      background: var(--vscode-editorWidget-border);
      border-radius: 6px; height: 14px; position: relative; margin: 6px 0 12px 0;
    }
    .meter > span { display: block; height: 100%; background: #4caf50; border-radius: 6px; }
    .row { display: flex; gap: 16px; align-items: center; }
    .src {
      position: relative; padding: 8px 8px; border: 1px solid var(--vscode-editorWidget-border);
      border-radius: 6px; margin: 6px 0; overflow: hidden; background: transparent;
    }
    .src .bar { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(76,175,80,0.15); z-index: 0; }
    .src span { position: relative; z-index: 1; display: inline-block; font-size: 11px; color: var(--vscode-descriptionForeground); margin-right: 6px; }
    .src code { position: relative; z-index: 1; color: var(--vscode-foreground); }
    .src b { position: absolute; right: 8px; top: 8px; z-index: 1; font-weight: 600; }
    ul { margin: 0 0 0 18px; }
    button {
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      border: 1px solid var(--vscode-button-border, transparent);
      border-radius: 4px; padding: 4px 8px; margin-right: 6px;
    }
  </style>
  </head>
  <body>
    <h1>SentinelLayer COR Card</h1>
    <div class="nav"><button onclick="prev()">◀ Prev</button><button onclick="next()">Next ▶</button></div>
    <div>Score: ${pct}%</div>
    <div class="meter"><span style="width:${pct}%"></span></div>
    <div>Novelty: ${nov}%</div>
    <div class="meter"><span style="width:${nov}% ; background:#ff9800"></span></div>

    <h2>Top Sources</h2>
    ${sourcesHtml}

    <h2>Top Evidence</h2>
    <ul>${evHtml}</ul>

    <script>
      const vscode = acquireVsCodeApi?.();
      function prev(){ vscode && vscode.postMessage({ type: 'prev' }); }
      function next(){ vscode && vscode.postMessage({ type: 'next' }); }
    </script>
  </body></html>`;
}

export function registerCorPanel(context: vscode.ExtensionContext) {
  const disposablePicker = vscode.commands.registerCommand('sentinellayer.showCorCard', async () => {
    const dir = getTraceDir();
    if (!dir) return vscode.window.showWarningMessage('No workspace folder found');

    const cards = listCards(dir);
    if (!cards.length) return vscode.window.showWarningMessage('No COR card found. Run "Sentinellayer: Observe Now" first.');

    const picks = cards.map(c => ({ label: c.id, description: new Date(c.mtime).toLocaleString(), file: c.file }));
    const chosen = await vscode.window.showQuickPick(picks, { placeHolder: 'Select a COR card to view', canPickMany: false });
    const initial = chosen || picks[0];

    const panel = vscode.window.createWebviewPanel('sentinelCorCard', 'SentinelLayer: COR Card', vscode.ViewColumn.Beside, { enableScripts: true });

    function render(file: string){
      const json = JSON.parse(fs.readFileSync(file, 'utf8'));
      panel.webview.html = renderHtml(json);
    }

    let index = picks.findIndex(p => p.file === initial.file);
    panel.webview.onDidReceiveMessage(msg => {
      if (msg?.type === 'prev') { index = Math.min(index + 1, picks.length - 1); render(picks[index].file); }
      if (msg?.type === 'next') { index = Math.max(index - 1, 0); render(picks[index].file); }
    });

    render(initial.file);
  });

  const disposableLatest = vscode.commands.registerCommand('sentinellayer.showLatestCorCard', async () => {
    const dir = getTraceDir();
    if (!dir) return vscode.window.showWarningMessage('No workspace folder found');
    const cards = listCards(dir);
    if (!cards.length) return vscode.window.showWarningMessage('No COR card found. Run "Sentinellayer: Observe Now" first.');
    const latest = cards[0];

    const panel = vscode.window.createWebviewPanel('sentinelCorCard', 'SentinelLayer: Latest COR Card', vscode.ViewColumn.Beside, { enableScripts: true });
    const json = JSON.parse(fs.readFileSync(latest.file, 'utf8'));
    panel.webview.html = renderHtml(json);
  });

  context.subscriptions.push(disposablePicker, disposableLatest);
}

