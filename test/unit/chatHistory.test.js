const { expect } = require('chai');
const { ChatHistory } = require('../../out/infra/context/ChatHistory');

describe('ChatHistory', () => {
  it('keeps only the last N messages', () => {
    const h = new ChatHistory(3);
    h.append({ ts: 't1', role: 'user', text: 'a' });
    h.append({ ts: 't2', role: 'assistant', text: 'b' });
    h.append({ ts: 't3', role: 'user', text: 'c' });
    h.append({ ts: 't4', role: 'assistant', text: 'd' });
    const texts = h.listTexts();
    expect(texts.length).to.equal(3);
    expect(texts.join('|')).to.equal('[assistant] b|[user] c|[assistant] d');
  });
});

