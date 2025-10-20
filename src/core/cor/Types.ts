export type SourceType = 'visible' | 'selection' | 'recent' | 'chat' | 'git' | 'terminal';

export interface Source {
  uri: string;
  type: SourceType;
  textHash: string;
  tokensApprox: number;
  capturedAt: string;
  text?: string;
}

export interface Evidence {
  ngram?: string;
  identifier?: string;
  from: string;
  line?: number;
}

export interface CORResult {
  score: number; // 0..1
  perSource: Record<string, number>; // key=uri, value=coverage 0..1
  noveltyRatio: number; // 1 - score
  topEvidence: Evidence[];
}

export interface EditEvent {
  id: string;
  ts: string;
  kind: 'edit' | 'command' | 'observe';
  output: {
    chars: number;
    lines: number;
    sample?: string;
  };
  sources: Source[];
  cor: CORResult;
  provenance: {
    assistantLike: boolean;
    latencyMs?: number;
    model?: string;
  };
}

