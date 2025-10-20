const { expect } = require('chai');
const { normalizeText } = require('../../out/core/text/normalize');

describe('normalizeText', () => {
  it('lowercases and compresses whitespace/newlines', () => {
    const input = ' Foo\tBar  \n\nBAZ  ';
    const out = normalizeText(input);
    expect(out).to.equal('foo bar\nbaz');
  });
});

