import { TerminalEventRecord } from '../events/TerminalEvents';

export class TerminalHistory {
  private items: { ts: string; name: string; command: string }[] = [];
  constructor(private limit = 20) {}

  onEvent(e: TerminalEventRecord) {
    if (e.kind === 'start' && e.command) {
      this.items.unshift({ ts: e.ts, name: e.name, command: e.command });
      if (this.items.length > this.limit) this.items.length = this.limit;
    }
  }

  list(): string[] {
    return this.items.map(i => i.command);
  }
}

