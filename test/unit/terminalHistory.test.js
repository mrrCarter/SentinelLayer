const { expect } = require('chai');
const { TerminalHistory } = require('../../out/infra/context/TerminalHistory');

describe('TerminalHistory', () => {
  it('stores last commands from start events', () => {
    const h = new TerminalHistory(3);
    h.onEvent({ kind: 'start', name: 'sh', ts: 't1', command: 'echo 1' });
    h.onEvent({ kind: 'start', name: 'sh', ts: 't2', command: 'echo 2' });
    h.onEvent({ kind: 'start', name: 'sh', ts: 't3', command: 'echo 3' });
    h.onEvent({ kind: 'start', name: 'sh', ts: 't4', command: 'echo 4' });
    const list = h.list();
    expect(list.length).to.equal(3);
    expect(list[0]).to.equal('echo 4');
    expect(list[2]).to.equal('echo 2');
  });
});

