const { expect } = require('chai');
const { buildNgrams } = require('../../out/core/text/ngrams');

describe('buildNgrams', () => {
  it('builds n-grams of default sizes (3..6)', () => {
    const text = 'foo bar baz qux quux';
    const grams = buildNgrams(text);
    expect(grams.has('foo bar baz')).to.equal(true);
    expect(grams.has('bar baz qux')).to.equal(true);
    expect(grams.has('baz qux quux')).to.equal(true);
  });
});

