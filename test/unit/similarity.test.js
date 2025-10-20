const { expect } = require('chai');
const { jaccard, substringMatchScore, importHintScore } = require('../../out/core/cor/Similarity');

describe('Similarity', () => {
  it('computes jaccard similarity correctly', () => {
    const a = new Set(['a', 'b', 'c']);
    const b = new Set(['b', 'c', 'd']);
    const sim = jaccard(a, b);
    expect(sim).to.equal(2 / 4);
  });

  it('substringMatchScore > 0 when long substrings overlap', () => {
    const src = 'this is a very long string of characters used for testing overlap';
    const out = 'xxx this is a very long string yyy';
    const score = substringMatchScore(src, out, 20, 5);
    expect(score).to.be.greaterThan(0);
  });

  it('importHintScore detects file basename mentions', () => {
    const output = "import something from './core/cor/CorEngine';";
    const uri = '/root/src/core/cor/CorEngine.ts';
    const s = importHintScore(output, uri);
    expect(s).to.be.greaterThan(0);
  });
});

