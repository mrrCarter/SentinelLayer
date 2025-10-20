import * as vscode from 'vscode';
import { FileEvents } from './infra/events/FileEvents';
import { EditorEvents } from './infra/events/EditorEvents';
import { TerminalEvents } from './infra/events/TerminalEvents';
import { AIEditDetector } from './infra/events/AIDetection';
import { buildContextSnapshot } from './infra/context/Snapshot';
import { RecentFilesTracker } from './infra/context/RecentFiles';
import { TraceWriter } from './infra/fs/TraceWriter';
import { Source, CORResult, EditEvent } from './core/cor/Types';
import { CorEngine } from './core/cor/CorEngine';
import { TokenCounter } from './infra/tokens/TokenCounter';
import { TerminalHistory } from './infra/context/TerminalHistory';
import { ChatHistory } from './infra/context/ChatHistory';
import { discoverCopilotGlobalStorageDir, watchCopilot, syncCopilotIntoHistory } from './infra/context/CopilotContext';
import { registerCorPanel } from './webview/CorPanel';
import { resolveSettings } from './config/Settings';

let outputChannel: vscode.OutputChannel | undefined;
let statusBar: vscode.StatusBarItem | undefined;
const lastAutoObserveAt = new Map<string, number>(); // uri -> ts

export function activate(context: vscode.ExtensionContext) {
  outputChannel = vscode.window.createOutputChannel('SentinelLayer Observer');
  outputChannel.appendLine(`[activate] SentinelLayer Observer v0.1.0 starting`);

  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.text = 'Sentinellayer';
  statusBar.tooltip = 'Sentinellayer Observer';
  statusBar.command = 'sentinellayer.showLatestCorCard';
  statusBar.show();

  const aiDetector = new AIEditDetector();
  const recent = new RecentFilesTracker(10);
  const tracer = new TraceWriter(outputChannel);
  const engine = new CorEngine();
  const tokens = new TokenCounter();
  const cfg0 = vscode.workspace.getConfiguration('sentinellayer');
  const termLimit = Math.max(0, Number(cfg0.get('terminalHistoryLimit') ?? 20));
  const termHist = new TerminalHistory(termLimit);
  const chatLimit = Math.max(0, Number(cfg0.get('chatHistoryLimit') ?? 50));
  const chatHist = new ChatHistory(chatLimit);
  // Best-effort Copilot watcher
  const includeChat0 = (cfg0.get('includeChat') as any) !== false;
  const chatProvider0 = (cfg0.get('chatProvider') as any) ?? 'copilot';
  let chatWatcher: { dispose(): void } | undefined;
  if (includeChat0 && chatProvider0 === 'copilot') {
    const dir = discoverCopilotGlobalStorageDir();
    if (dir) {
      syncCopilotIntoHistory(chatHist, dir, chatLimit);
      chatWatcher = watchCopilot(chatHist, dir, chatLimit);
    }
  }

  const fileEvents = new FileEvents(() => {
    // file events observed; change-specific handling below
  });

  const editorEvents = new EditorEvents(s => {
    outputChannel?.appendLine(`[editor] active=${s.active} visibles=${s.visibles.length}`);
  });

  const terminalEvents = new TerminalEvents(e => {
    termHist.onEvent(e);
    outputChannel?.appendLine(`[terminal] ${e.kind} name=${e.name} code=${e.exitCode ?? ''}`);
  });

  // Register webview command
  registerCorPanel(context);

  // Separate change listener for AI detection
  const changeDisposable = vscode.workspace.onDidChangeTextDocument(e => {
    const assistantLike = aiDetector.onChange(e);
    if (assistantLike) {
      const uri = e.document.uri.toString();
      const now = Date.now();
      const last = lastAutoObserveAt.get(uri) ?? 0;
      const cfg = vscode.workspace.getConfiguration('sentinellayer');
      const settings0 = resolveSettings({ autoObserveDebounceMs: cfg.get('autoObserveDebounceMs') as any });
      const minIntervalMs = settings0.autoObserveDebounceMs; // debounce window
      if (now - last < minIntervalMs) {
        outputChannel?.appendLine(`[ai-like] suppressed (debounced ${minIntervalMs}ms) for ${uri}`);
        return;
      }
      lastAutoObserveAt.set(uri, now);

      outputChannel?.appendLine(`[ai-like] edit detected in ${uri}`);
      // Auto snapshot (best-effort) if enabled
      const cfg2 = vscode.workspace.getConfiguration('sentinellayer');
      const settings = resolveSettings({
        tokenBackend: cfg2.get('tokenBackend') as any,
        includeGit: cfg2.get('includeGit') as any,
        includeTerminal: cfg2.get('includeTerminal') as any,
        terminalHistoryLimit: cfg2.get('terminalHistoryLimit') as any,
        autoObserveOnAssistantEdit: cfg2.get('autoObserveOnAssistantEdit') as any,
        autoObserveDebounceMs: cfg2.get('autoObserveDebounceMs') as any,
        statusBarPersistLastCor: cfg2.get('statusBarPersistLastCor') as any,
        includeChat: cfg2.get('includeChat') as any,
        chatProvider: cfg2.get('chatProvider') as any,
        chatHistoryLimit: cfg2.get('chatHistoryLimit') as any,
      });
      if (settings.autoObserveOnAssistantEdit) {
        const inserted = e.contentChanges.map(c => c.text).filter(t => t && t.trim().length > 0).join('\n');
        const outputText = inserted.slice(0, 50000); // guard against extremely large payloads
        const lines = outputText ? outputText.split(/\r?\n/).length : 0;
        (async () => {
          try {
            const sources: Source[] = await buildContextSnapshot({
              recentUris: recent.list(),
              terminalCommands: settings.includeTerminal ? termHist.list() : [],
              chatMessages: settings.includeChat ? chatHist.listTexts() : [],
              includeGit: settings.includeGit,
              tokenCounter: tokens,
              tokenKind: settings.tokenBackend
            });
            const ts = new Date().toISOString();
            const eventId = `${ts}#auto-edit`;
            const cor: CORResult = engine.compute(sources, outputText, { topK: 5 });
            const event: EditEvent = {
              id: eventId,
              ts,
              kind: 'edit',
              output: { chars: outputText.length, lines, sample: outputText.slice(0, 200) },
              sources,
              cor,
              provenance: { assistantLike: true }
            };
            const rankedUris = Object.entries(cor.perSource).sort((a, b) => b[1] - a[1]);
            await tracer.appendEventLine(event);
            await tracer.writeCorCard(event.id, {
              event_id: event.id,
              output: event.output,
              sources_ranked: rankedUris.map(([uri, coverage]) => ({ uri, type: sources.find(s => s.uri === uri)?.type, coverage })),
              cor_v0_score: cor.score,
              top_evidence: cor.topEvidence,
              novelty_ratio: cor.noveltyRatio,
              notes: [
                `Auto snapshot from AI-like edit; ${sources.length} sources captured`
              ]
            });
            statusBar!.text = `Sentinellayer: Auto COR ${(cor.score*100).toFixed(0)}%`;
            statusBar!.tooltip = 'Open Latest COR Card';
            statusBar!.command = 'sentinellayer.showLatestCorCard';
            outputChannel?.appendLine(`[autoObserve] sources=${sources.length} cor=${cor.score.toFixed(3)} novelty=${cor.noveltyRatio.toFixed(3)}`);
            if (!settings.statusBarPersistLastCor) {
              setTimeout(() => { if (statusBar) statusBar.text = 'Sentinellayer'; }, 5000);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            outputChannel?.appendLine(`[autoObserve:error] ${msg}`);
          }
        })();
      }
    }
  });

  // Register Observe Now command
  const observeCmd = vscode.commands.registerCommand(
    'sentinellayer.observeNow',
    async () => {
      try {
        const cfg = vscode.workspace.getConfiguration('sentinellayer');
        const settings = resolveSettings({
          tokenBackend: cfg.get('tokenBackend') as any,
          includeGit: cfg.get('includeGit') as any,
          includeTerminal: cfg.get('includeTerminal') as any,
          terminalHistoryLimit: cfg.get('terminalHistoryLimit') as any,
          autoObserveOnAssistantEdit: cfg.get('autoObserveOnAssistantEdit') as any,
          statusBarPersistLastCor: cfg.get('statusBarPersistLastCor') as any,
        });

        const sources: Source[] = await buildContextSnapshot({
          recentUris: recent.list(),
          terminalCommands: settings.includeTerminal ? termHist.list() : [],
          chatMessages: settings.includeChat ? chatHist.listTexts() : [],
          includeGit: settings.includeGit,
          tokenCounter: tokens,
          tokenKind: settings.tokenBackend
        });

        // Pick output text: active selection if present
        const active = vscode.window.activeTextEditor;
        const sel = active?.selection;
        const outputText = active && sel && !sel.isEmpty ? active.document.getText(sel) : '';
        const lines = outputText.length ? outputText.split(/\r?\n/).length : 0;

        const ts = new Date().toISOString();
        const eventId = `${ts}#observe`;

        const cor: CORResult = engine.compute(sources, outputText, { topK: 5 });

        const event: EditEvent = {
          id: eventId,
          ts,
          kind: 'observe',
          output: { chars: outputText.length, lines, sample: outputText.slice(0, 200) },
          sources,
          cor,
          provenance: { assistantLike: false }
        };

        // rank sources by coverage
        const rankedUris = Object.entries(cor.perSource).sort((a, b) => b[1] - a[1]);
        await tracer.appendEventLine(event);
        await tracer.writeCorCard(event.id, {
          event_id: event.id,
          output: event.output,
          sources_ranked: rankedUris.map(([uri, coverage]) => ({ uri, type: sources.find(s => s.uri === uri)?.type, coverage })),
          cor_v0_score: cor.score,
          top_evidence: cor.topEvidence,
          novelty_ratio: cor.noveltyRatio,
          notes: [
            `Observe Now invoked; ${sources.length} sources captured`,
            outputText ? `Selection used as output sample (${lines} lines)` : 'No selection output provided'
          ]
        });

        outputChannel?.appendLine(`[observeNow] sources=${sources.length} cor=${cor.score.toFixed(3)} novelty=${cor.noveltyRatio.toFixed(3)}`);
        if (statusBar) {
          statusBar.text = `Sentinellayer: Latest COR ${(cor.score*100).toFixed(0)}%`;
          statusBar.tooltip = 'Open Latest COR Card';
          statusBar.command = 'sentinellayer.showLatestCorCard';
          if (!settings.statusBarPersistLastCor) {
            setTimeout(() => { if (statusBar) statusBar.text = 'Sentinellayer'; }, 5000);
          }
        }
        await vscode.window.showInformationMessage(`Sentinellayer: COR=${cor.score.toFixed(2)} (novelty ${cor.noveltyRatio.toFixed(2)})`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        outputChannel?.appendLine(`[observeNow:error] ${msg}`);
        void vscode.window.showErrorMessage(`Observe Now failed: ${msg}`);
      }
    }
  );

  context.subscriptions.push(
    observeCmd,
    changeDisposable,
    fileEvents,
    editorEvents,
    terminalEvents,
    recent,
    tracer,
    outputChannel,
    statusBar!
  );
  if (chatWatcher) context.subscriptions.push({ dispose: () => chatWatcher!.dispose() });
}

export function deactivate() {
  outputChannel?.dispose();
  outputChannel = undefined;
}
