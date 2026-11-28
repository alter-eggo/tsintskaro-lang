import { DictionaryEditor } from './dictionary-editor';
import { parseDictionaryActions } from './dictionary-actions';
import { Word } from './entities/word.entity';

describe('dictionary example spelling corrections', () => {
  const setup = () => {
    let word: any = {
      id: 67,
      word: 'аспаб',
      status: 'active',
      translation: 'бельё; алт аспаби — нижнее бельё',
      senses: [
        {
          translation: 'бельё',
          examples: [
            {
              phrase: 'алт аспаби',
              translation: 'нижнее бельё',
              sourceWordId: 1785,
              aliases: ['старое написание'],
            },
            { phrase: 'другой пример', translation: 'другой перевод' },
          ],
        },
      ],
    };
    const audits: any[] = [];
    const manager = {
      transaction: async (work) => {
        const next = structuredClone(word);
        const history: any[] = [];
        const result = await work({
          query: async () => [],
          getRepository: (entity) =>
            entity === Word
              ? { findOne: async () => next, save: async () => undefined }
              : {
                  findOne: async () => null,
                  create: (value) => value,
                  save: async (value) => history.push(value),
                },
        });
        word = next;
        audits.push(...history);
        return result;
      },
    };
    return {
      editor: new DictionaryEditor({ manager } as any),
      current: () => word,
      audits,
    };
  };
  const actor = { userId: 42, username: 'Elvardi', canRemoveEntry: true };
  const correction = {
    type: 'set_example',
    word: 'аспаб',
    sense: 1,
    phrase: 'алт аспаби',
    newPhrase: 'алт аспабû',
    translation: 'нижнее бельё',
  };

  it('accepts an explicit spelling correction and preserves the example history and source', async () => {
    const plan = parseDictionaryActions([correction]);
    expect(plan).not.toBeNull();
    const { editor, current, audits } = setup();
    await editor.apply(plan![0] as any, actor);
    expect(current().senses[0].examples).toHaveLength(2);
    expect(current().senses[0].examples[0]).toEqual({
      phrase: 'алт аспабû',
      translation: 'нижнее бельё',
      sourceWordId: 1785,
      aliases: ['старое написание', 'алт аспаби'],
    });
    expect(current().translation).toContain('алт аспабû — нижнее бельё');
    expect(audits).toHaveLength(1);
    expect(audits[0].before[0].senses[0].examples[0].phrase).toBe('алт аспаби');
  });

  it('rejects a spelling collision without changing either example or history', async () => {
    const { editor, current, audits } = setup();
    const before = structuredClone(current());
    await expect(
      editor.apply({ ...correction, newPhrase: 'другой пример' } as any, actor),
    ).rejects.toThrow('уже есть');
    expect(current()).toEqual(before);
    expect(audits).toHaveLength(0);
  });
});

describe('moving one record into two examples', () => {
  it('names the first example and points to add_example for the second form', async () => {
    // Edik's item 13: «âр (саят, джŷн» → «âр саат» and «âр джŷн».
    const rows: any[] = [
      {
        id: 127,
        word: 'âр',
        status: 'active',
        translation: 'каждый',
        senses: [{ translation: 'каждый', examples: [] }],
      },
      {
        id: 4505,
        word: 'âр (саят, джŷн',
        status: 'active',
        translation: 'каждый (час, день...)',
        senses: null,
      },
    ];
    const manager = {
      transaction: async (work) =>
        work({
          query: async () => [],
          getRepository: (entity) =>
            entity === Word
              ? {
                  findOne: async ({ where }) =>
                    rows.find((row) => row.word === where.word) ?? null,
                  count: async () => 0,
                  save: async () => undefined,
                }
              : {
                  findOne: async () => null,
                  create: (value) => value,
                  save: async () => undefined,
                },
        }),
    };
    const editor = new DictionaryEditor({ manager } as any);
    const actor = { userId: 42, username: 'Elvardi', canRemoveEntry: true };
    const move = (phrase: string, translation: string) =>
      editor.apply(
        {
          type: 'move_example',
          word: 'âр (саят, джŷн',
          target: 'âр',
          sense: 1,
          phrase,
          translation,
        },
        actor,
      );
    await move('âр саат', 'каждый час');
    expect(rows[1].status).toBe('embedded');
    await expect(move('âр джŷн', 'каждый день')).rejects.toThrow(
      'Запись уже перенесена в пример «âр саат». Вторую форму выражения добавь отдельным примером (add_example) к тому же значению.',
    );
  });
});
