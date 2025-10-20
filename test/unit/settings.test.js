const { expect } = require('chai');
const { resolveSettings } = require('../../out/config/Settings');

describe('Settings resolver', () => {
  it('defaults includeChat=true, provider=copilot, chatHistoryLimit=50; autoObserveDebounceMs=3000; statusBarPersistLastCor=true', () => {
    const s = resolveSettings(undefined);
    expect(s.tokenBackend).to.equal('openai');
    expect(s.includeGit).to.equal(true);
    expect(s.includeTerminal).to.equal(true);
    expect(s.terminalHistoryLimit).to.equal(20);
    expect(s.autoObserveOnAssistantEdit).to.equal(true);
    expect(s.autoObserveDebounceMs).to.equal(3000);
    expect(s.statusBarPersistLastCor).to.equal(true);
    expect(s.includeChat).to.equal(true);
    expect(s.chatProvider).to.equal('copilot');
    expect(s.chatHistoryLimit).to.equal(50);
  });
  it('applies overrides', () => {
    const s = resolveSettings({ tokenBackend: 'anthropic', includeGit: false, includeTerminal: false, terminalHistoryLimit: 7, autoObserveOnAssistantEdit: false, autoObserveDebounceMs: 1234, statusBarPersistLastCor: false, includeChat: false, chatProvider: 'none', chatHistoryLimit: 10 });
    expect(s.tokenBackend).to.equal('anthropic');
    expect(s.includeGit).to.equal(false);
    expect(s.includeTerminal).to.equal(false);
    expect(s.terminalHistoryLimit).to.equal(7);
    expect(s.autoObserveOnAssistantEdit).to.equal(false);
    expect(s.autoObserveDebounceMs).to.equal(1234);
    expect(s.statusBarPersistLastCor).to.equal(false);
    expect(s.includeChat).to.equal(false);
    expect(s.chatProvider).to.equal('none');
    expect(s.chatHistoryLimit).to.equal(10);
  });
});

