import * as crypto from 'crypto';

export type TokenKind = 'openai' | 'anthropic';

export class TokenCounter {
  private cache = new Map<string, number>(); // key = sha1(text)

  private sha1(text: string): string {
    return crypto.createHash('sha1').update(text).digest('hex');
  }

  async count(text: string, kind: TokenKind = 'openai'): Promise<number> {
    const key = this.sha1(text);
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;

    let tokens = 0;
    try {
      if (kind === 'openai') tokens = await this.countOpenAI(text);
      else tokens = await this.countAnthropic(text);
    } catch {
      tokens = this.heuristic(text);
    }
    this.cache.set(key, tokens);
    return tokens;
  }

  private async countOpenAI(text: string): Promise<number> {
    // Lazy import to keep activation light
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { encoding_for_model } = require('js-tiktoken');
      const enc = encoding_for_model('gpt-4o-mini');
      const tokens = enc.encode(text).length;
      enc.free?.();
      return tokens;
    } catch (e) {
      return this.heuristic(text);
    }
  }

  private async countAnthropic(text: string): Promise<number> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { encode } = require('@anthropic-ai/tokenizer');
      const toks = encode(text);
      return Array.isArray(toks) ? toks.length : (toks?.length ?? this.heuristic(text));
    } catch (e) {
      return this.heuristic(text);
    }
  }

  private heuristic(text: string): number {
    // Simple fallback: ~1 token per 4 chars (English-ish)
    return Math.max(1, Math.ceil(text.length / 4));
    }
}

