const { expect } = require('chai');
const { CorEngine } = require('../../out/core/cor/CorEngine');

function makeSource(uri, text) {
  return {
    uri,
    type: 'visible',
    textHash: '',
    tokensApprox: 0,
    capturedAt: new Date().toISOString(),
    text
  };
}

describe('CorEngine', () => {
  it('assigns non-zero coverage to a clearly related source', () => {
    const engine = new CorEngine();
    const src1 = makeSource('file:///a.ts', "export function greetUser(name){ return 'hi ' + name }");
    const src2 = makeSource('file:///b.ts', 'unrelated content here');

    const output = "function greetUser(name){return 'hi ' + name}";
    const result = engine.compute([src1, src2], output, { topK: 5 });

    expect(result.score).to.be.greaterThan(0);
    expect(result.perSource['file:///a.ts']).to.be.greaterThan(0);
    expect(result.noveltyRatio).to.be.lessThan(1);
  });
});

