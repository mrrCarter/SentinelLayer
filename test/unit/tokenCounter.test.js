const { expect } = require('chai');
const { TokenCounter } = require('../../out/infra/tokens/TokenCounter');

describe('TokenCounter', () => {
  it('returns a positive token count', async () => {
    const c = new TokenCounter();
    const n = await c.count('Hello world, this is a token counting test.');
    expect(n).to.be.greaterThan(0);
  });

  it('uses cache on repeated input', async () => {
    const c = new TokenCounter();
    const t = 'repeat repeat repeat';
    const a = await c.count(t);
    const b = await c.count(t);
    expect(a).to.equal(b);
  });
});

