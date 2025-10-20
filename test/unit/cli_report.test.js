const { expect } = require('chai');
const { summarize, filterEvents, parseArgs, toCsvLine } = require('../../tools/cli/report.js');

describe('CLI reporter helpers', () => {
  it('summarize computes average', () => {
    const events = [
      { id: 'a', ts: '2024-01-01T00:00:00Z', cor: { score: 0.2 } },
      { id: 'b', ts: '2024-01-02T00:00:00Z', cor: { score: 0.6 } },
    ];
    const s = summarize(events);
    expect(s.count).to.equal(2);
    expect(s.avg).to.be.closeTo(0.4, 1e-9);
  });

  it('filterEvents filters by time and kind', () => {
    const events = [
      { id: 'a', ts: '2024-01-01T00:00:00Z', kind: 'observe' },
      { id: 'b', ts: '2024-02-01T00:00:00Z', kind: 'edit' },
      { id: 'c', ts: '2024-03-01T00:00:00Z', kind: 'observe' },
    ];
    const filtered = filterEvents(events, { from: '2024-01-15T00:00:00Z', to: '2024-02-15T00:00:00Z', kind: 'edit' });
    expect(filtered.map(e => e.id)).to.deep.equal(['b']);
  });

  it('parseArgs handles flags and positionals', () => {
    const a = parseArgs(['node', 'script', 'list', '--from=2024-01-01', '--kind=observe']);
    expect(a._[0]).to.equal('list');
    expect(a.from).to.equal('2024-01-01');
    expect(a.kind).to.equal('observe');
  });

  it('toCsvLine outputs expected columns', () => {
    const e = { id: 'x', ts: '2024-01-01T00:00:00Z', kind: 'observe', cor: { score: 0.5 }, sources: [1,2,3] };
    const line = toCsvLine(e);
    expect(line.split(',')).to.have.length(6);
  });
});

