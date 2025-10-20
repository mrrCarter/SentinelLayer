import { Source, CORResult, Evidence } from './Types';
import { normalizeText } from '../text/normalize';
import { extractIdentifiers } from '../text/identifiers';
import { buildNgrams } from '../text/ngrams';
import { jaccard, substringMatchScore, importHintScore } from './Similarity';

export interface ComputeOptions {
  topK?: number; // aggregation cap
}

export class CorEngine {
  private readonly wLex = 0.45;
  private readonly wId = 0.35;
  private readonly wSub = 0.15;
  private readonly wImp = 0.05;

  compute(sources: Source[], outputText: string, opts: ComputeOptions = {}): CORResult {
    const topK = opts.topK ?? 5;

    const outNorm = normalizeText(outputText);
    const outIds = extractIdentifiers(outputText);
    const outNgrams = buildNgrams(outNorm);

    const perSource: Record<string, number> = {};
    const evidences: Evidence[] = [];

    for (const s of sources) {
      let score = 0;
      if (!s.text) {
        // No text: only import hint can contribute
        const imp = importHintScore(outputText, s.uri);
        score = this.wImp * imp;
        perSource[s.uri] = clamp01(score);
        continue;
      }
      const srcNorm = normalizeText(s.text);
      const srcIds = extractIdentifiers(s.text);
      const srcNgrams = buildNgrams(srcNorm);

      const lex = jaccard(outNgrams, srcNgrams);
      const idOverlap = outIds.size === 0 ? 0 : fractionInSet(outIds, srcIds);
      const sub = substringMatchScore(srcNorm, outNorm);
      const imp = importHintScore(outputText, s.uri);

      score = this.wLex * lex + this.wId * idOverlap + this.wSub * sub + this.wImp * imp;
      perSource[s.uri] = clamp01(score);

      // evidence: top overlapping identifiers and a few n-grams
      const idEv = intersectTop(outIds, srcIds, 5).map(identifier => ({ identifier, from: s.uri } as Evidence));
      const ngEv = intersectTop(outNgrams, srcNgrams, 5).map(ngram => ({ ngram, from: s.uri } as Evidence));
      evidences.push(...idEv, ...ngEv);
    }

    const ranked = Object.values(perSource).sort((a, b) => b - a);
    const corScore = Math.min(1, ranked.slice(0, topK).reduce((acc, v) => acc + v, 0));

    return {
      score: corScore,
      perSource,
      noveltyRatio: clamp01(1 - corScore),
      topEvidence: evidences.slice(0, 10)
    };
  }
}

function clamp01(x: number): number { return x < 0 ? 0 : x > 1 ? 1 : x; }

function fractionInSet(a: Set<string>, b: Set<string>): number {
  if (a.size === 0) return 0;
  let hit = 0;
  for (const x of a) if (b.has(x)) hit++;
  return hit / a.size;
}

function intersectTop(a: Set<string>, b: Set<string>, k: number): string[] {
  const arr: string[] = [];
  for (const x of a) if (b.has(x)) arr.push(x);
  return arr.slice(0, k);
}

