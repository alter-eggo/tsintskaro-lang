import {
  createRespeller,
  historySpellingChanges,
  spellingChanges,
} from './spelling-changes';

const record = (id: number, word: string, extra: any = {}) => ({
  id,
  word,
  status: 'active' as const,
  relatedWordId: null,
  ...extra,
});

describe('spelling changes', () => {
  it('finds corrected single words and ignores phrases, reworded names and other edits', () => {
    expect(
      spellingChanges(
        [
          record(1, 'джетмах'),
          record(2, 'ахгзи ачых'),
          record(3, 'айче'),
          record(4, 'авара'),
          record(5, 'ал-вер'),
        ],
        [
          record(1, 'джêтмах'),
          record(2, 'ахгзû ачых'),
          record(3, 'айче (айчем)'),
          record(4, 'авара'),
          record(5, 'алвер'),
        ],
      ),
    ).toEqual([
      { from: 'джетмах', to: 'джêтмах' },
      { from: 'ал-вер', to: 'алвер' },
    ]);
  });

  it('treats a merge into the new spelling as a correction', () => {
    expect(
      spellingChanges(
        [record(1, 'вермах'), record(2, 'вêрмах')],
        [
          record(1, 'вермах', { status: 'merged', relatedWordId: 2 }),
          record(2, 'вêрмах'),
        ],
      ),
    ).toEqual([{ from: 'вермах', to: 'вêрмах' }]);
  });

  it('does not offer a word that was deleted or moved to an example', () => {
    expect(
      spellingChanges(
        [record(1, 'алти'), record(2, 'ер')],
        [
          record(1, 'алтû', { status: 'deleted' }),
          record(2, 'êр', { status: 'embedded', relatedWordId: 9 }),
        ],
      ),
    ).toEqual([]);
  });

  it('follows repeated corrections and merges to the present spelling', () => {
    expect(
      historySpellingChanges(
        [
          { before: [record(1, 'ер')], after: [record(1, 'ёр')] },
          { before: [record(1, 'ёр')], after: [record(1, 'êр')] },
          {
            before: [record(2, 'беш')],
            after: [record(2, 'беш', { status: 'merged', relatedWordId: 3 })],
          },
          { before: { id: 1 }, after: null },
        ],
        [
          record(1, 'êр'),
          record(2, 'беш', { status: 'merged', relatedWordId: 3 }),
          record(3, 'бêш'),
        ],
      ),
    ).toEqual([
      { from: 'ер', to: 'êр' },
      { from: 'ёр', to: 'êр' },
      { from: 'беш', to: 'бêш' },
    ]);
  });

  it('keeps only the direction that still holds after a revert', () => {
    expect(
      historySpellingChanges(
        [
          { before: [record(1, 'ан')], after: [record(1, 'âн')] },
          { before: [record(1, 'âн')], after: [record(1, 'ан')] },
        ],
        [record(1, 'ан')],
      ),
    ).toEqual([{ from: 'âн', to: 'ан' }]);
  });
});

describe('createRespeller', () => {
  const respell = (text: string, ...pairs: [string, string][]) =>
    createRespeller(pairs.map(([from, to]) => ({ from, to })))(text).text;

  it('replaces whole words only', () => {
    const pair: [string, string] = ['ер', 'êр'];
    expect(respell('ер алмах', pair)).toBe('êр алмах');
    expect(respell('бош ер', pair)).toBe('бош êр');
    expect(respell('âр ерâ джетмах', pair)).toBe('âр ерâ джетмах');
    expect(respell('вермах', pair)).toBe('вермах');
    expect(respell('ер-ана', pair)).toBe('ер-ана');
  });

  it('leaves other forms of the word alone', () => {
    const pair: [string, string] = ['джетмах', 'джêтмах'];
    expect(respell('кор коруна джетмâ', pair)).toBe('кор коруна джетмâ');
    expect(respell('она сâбâпь джетмâдым', pair)).toBe('она сâбâпь джетмâдым');
  });

  it('keeps punctuation and spacing around the word', () => {
    expect(respell('бирûнâ дорхги ( джетмах', ['джетмах', 'джêтмах'])).toBe(
      'бирûнâ дорхги ( джêтмах',
    );
    expect(respell('15 (он- беш) минут', ['беш', 'бêш'])).toBe(
      '15 (он- бêш) минут',
    );
  });

  it('matches Latin lookalikes but keeps diacritics significant', () => {
    expect(respell('садика джeтмах', ['джетмах', 'джêтмах'])).toBe(
      'садика джêтмах',
    );
    expect(respell('садика джêтмах', ['джетмах', 'джêтмах'])).toBe(
      'садика джêтмах',
    );
    expect(respell('элâ чи', ['ела', 'êла'])).toBe('элâ чи');
  });

  it('applies several corrections at once without rewriting its own result', () => {
    expect(
      respell('ала бала', ['ала', 'бала'], ['бала', 'дала'] as [
        string,
        string,
      ]),
    ).toBe('бала дала');
  });

  it('reports nothing for text that is already correct', () => {
    expect(
      createRespeller([{ from: 'сŷpŷйлâмах', to: 'сŷрŷйлâмах' }])(
        'чох сŷрŷйлâмах',
      ),
    ).toEqual({ text: 'чох сŷрŷйлâмах', applied: [] });
    expect(createRespeller([])('садика джетмах').applied).toEqual([]);
  });
});
