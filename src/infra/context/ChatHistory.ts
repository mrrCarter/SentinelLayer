export interface ChatMessage {
  ts: string;
  role: 'user' | 'assistant' | 'system' | 'unknown';
  text: string;
}

export class ChatHistory {
  private items: ChatMessage[] = [];
  constructor(private limit = 50) {}

  append(msg: ChatMessage) {
    if (!msg?.text) return;
    this.items.push({
      ts: msg.ts || new Date().toISOString(),
      role: msg.role || 'unknown',
      text: String(msg.text)
    });
    if (this.items.length > this.limit) {
      this.items.splice(0, this.items.length - this.limit);
    }
  }

  list(): ChatMessage[] {
    return [...this.items];
  }

  listTexts(): string[] {
    return this.items.map(m => `[${m.role}] ${m.text}`);
  }

  clear() {
    this.items = [];
  }
}

