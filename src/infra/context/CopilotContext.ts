import * as fs from 'fs';
import * as path from 'path';
import { ChatHistory } from './ChatHistory';

function tryReadJsonLines(file: string): any[] {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);
    const out: any[] = [];
    for (const ln of lines) {
      try { out.push(JSON.parse(ln)); } catch { /* ignore */ }
    }
    return out;
  } catch { return []; }
}

function tryReadJson(file: string): any {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
}

export function discoverCopilotGlobalStorageDir(): string | undefined {
  const home = process.env.HOME || process.env.USERPROFILE || '';
  let base: string | undefined;
  const platform = process.platform;
  if (platform === 'win32') {
    const appdata = process.env.APPDATA || '';
    base = path.join(appdata, 'Code', 'User', 'globalStorage', 'github.copilot-chat');
  } else if (platform === 'darwin') {
    base = path.join(home, 'Library', 'Application Support', 'Code', 'User', 'globalStorage', 'github.copilot-chat');
  } else {
    base = path.join(home, '.config', 'Code', 'User', 'globalStorage', 'github.copilot-chat');
  }
  try { if (base && fs.existsSync(base)) return base; } catch {}
  return undefined;
}

function extractMessageText(obj: any): { role: string, text: string }[] {
  const out: { role: string, text: string }[] = [];
  if (!obj || typeof obj !== 'object') return out;
  // Best-effort: look for common fields
  const role = (obj.role || obj.author || 'unknown').toString().toLowerCase();
  const text = (obj.text || obj.content || obj.message || '').toString();
  if (text) out.push({ role, text });
  // Some formats embed messages in arrays
  for (const k of Object.keys(obj)) {
    const v = (obj as any)[k];
    if (Array.isArray(v)) {
      for (const it of v) out.push(...extractMessageText(it));
    } else if (v && typeof v === 'object') {
      out.push(...extractMessageText(v));
    }
  }
  return out;
}

export function readRecentCopilotMessages(dir: string, maxEntries = 50): { role: string, text: string }[] {
  try {
    const files = fs.readdirSync(dir).map(f => path.join(dir, f));
    const jsonish = files.filter(f => /\.jsonl?$/.test(f));
    // Sort by mtime desc, read a few
    jsonish.sort((a, b) => (fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs));
    const picked = jsonish.slice(0, 5);
    const msgs: { role: string, text: string }[] = [];
    for (const f of picked) {
      const arr = f.endsWith('.jsonl') ? tryReadJsonLines(f) : [tryReadJson(f)].filter(Boolean);
      for (const o of arr) {
        msgs.push(...extractMessageText(o));
        if (msgs.length >= maxEntries) return msgs.slice(-maxEntries);
      }
    }
    return msgs.slice(-maxEntries);
  } catch {
    return [];
  }
}

export function syncCopilotIntoHistory(history: ChatHistory, dir: string, maxEntries = 50) {
  const msgs = readRecentCopilotMessages(dir, maxEntries);
  for (const m of msgs) {
    history.append({ ts: new Date().toISOString(), role: (m.role as any) || 'unknown', text: m.text });
  }
}

export function watchCopilot(history: ChatHistory, dir: string, maxEntries = 50) {
  let closed = false;
  const refresh = () => { if (!closed) syncCopilotIntoHistory(history, dir, maxEntries); };
  // Initial fill
  refresh();
  let watcher: fs.FSWatcher | undefined;
  try {
    watcher = fs.watch(dir, { persistent: true }, () => { refresh(); });
  } catch {
    // ignore if watch fails
  }
  return {
    dispose: () => { closed = true; try { watcher?.close(); } catch {} }
  };
}

