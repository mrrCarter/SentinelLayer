export type TokenBackend = 'openai' | 'anthropic';
export type ChatProvider = 'copilot' | 'none';

export interface Settings {
  tokenBackend: TokenBackend;
  includeGit: boolean;
  includeTerminal: boolean;
  terminalHistoryLimit: number;
  autoObserveOnAssistantEdit: boolean;
  autoObserveDebounceMs: number;
  statusBarPersistLastCor: boolean;
  includeChat: boolean;
  chatProvider: ChatProvider;
  chatHistoryLimit: number;
}

export function resolveSettings(raw: Partial<Settings> | undefined): Settings {
  const tb = (raw?.tokenBackend ?? 'openai') as TokenBackend;
  const includeGit = raw?.includeGit !== false; // default true
  const includeTerminal = raw?.includeTerminal !== false; // default true
  const terminalHistoryLimit = Math.max(0, Math.floor(Number((raw as any)?.terminalHistoryLimit ?? 20)));
  const autoObserveOnAssistantEdit = (raw as any)?.autoObserveOnAssistantEdit !== false; // default true
  const autoObserveDebounceMs = Math.max(0, Math.floor(Number((raw as any)?.autoObserveDebounceMs ?? 3000)));
  const statusBarPersistLastCor = (raw as any)?.statusBarPersistLastCor !== false; // default true
  const includeChat = (raw as any)?.includeChat !== false; // default true
  const chatProvider = ((raw as any)?.chatProvider ?? 'copilot') as ChatProvider;
  const chatHistoryLimit = Math.max(0, Math.floor(Number((raw as any)?.chatHistoryLimit ?? 50)));
  return { tokenBackend: tb, includeGit, includeTerminal, terminalHistoryLimit, autoObserveOnAssistantEdit, autoObserveDebounceMs, statusBarPersistLastCor, includeChat, chatProvider, chatHistoryLimit };
}

