const { expect } = require('chai');
const { extractIdentifiers } = require('../../out/core/text/identifiers');

describe('extractIdentifiers', () => {
  it('finds camelCase, PascalCase, and snake_case', () => {
    const text = 'function doThing() { const my_var = 1; class MyClass {} }';
    const ids = extractIdentifiers(text);
    expect(ids.has('dothing')).to.equal(true);
    expect(ids.has('my_var')).to.equal(true);
    expect(ids.has('myclass')).to.equal(true);
  });

  it('filters out very short tokens', () => {
    const text = 'x y z aa bb';
    const ids = extractIdentifiers(text);
    expect(ids.size).to.equal(0);
  });
});

