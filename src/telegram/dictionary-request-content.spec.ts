import {
  looksLikeCorrectionList,
  requestContent,
} from './dictionary-request-content';
import { DictionaryRequest } from './entities/dictionary-request.entity';

describe('correction list shape', () => {
  it.each([
    'исправь:\n\n1. араба — телега (сущ.), комментарий – 1) телега; 2) повозка, Часть речи – существительное\n2. арабаджи — извозчик (сущ.), комментарий – арабаджû',
    'исправь:\n\n2. ахлын башан топла — опомнись, комментарий – исключить, повтор, есть в словаре',
    '31. артырмах — увеличить (гл.), комментарий – 1) увеличить',
    'исправь:\n1. первый — перевод А\n2. без перевода',
  ])('accepts items that name records like a review batch: %s', (text) => {
    expect(looksLikeCorrectionList(text)).toBe(true);
  });

  it.each([
    'добавь чâмûрлâнмах - 1. засучить рукава( усердно браться за дело), фразеологизм\n2. подворачивать рукава, глагол',
    'добавь чâмûр:\n1. раствор\n2. грязь',
    'добавь чâмûр — 1. раствор — сущ.\n2. грязь — сущ.',
    'каждый пункт отдельно отправлять?',
  ])('rejects meanings of one word and plain questions: %s', (text) => {
    expect(looksLikeCorrectionList(text)).toBe(false);
  });
});

describe('dictionary request content', () => {
  const content = (parts: DictionaryRequest['parts']) =>
    requestContent({ parts } as DictionaryRequest);

  it.each([
    'В порядке обсуждения:\n1. слово — значение',
    '@AAlxnv, исправь:\n1. слово — значение',
  ])(
    'does not turn legacy discussion into authorized corrections: %s',
    (text) => {
      expect(content([{ messageId: 1, text }]).items).toEqual([]);
    },
  );

  it('uses recorded addressing metadata instead of inferring permission from text', () => {
    expect(
      content([
        {
          messageId: 1,
          text: 'Баласи, исправь:\n1. слово — значение',
          addressed: false,
        },
      ]).items,
    ).toEqual([]);
    expect(
      content([
        {
          messageId: 1,
          text: '@actual_bot, исправь:\n1. слово — значение',
          addressed: true,
        },
      ]).items,
    ).toEqual([1]);
  });

  it('does not silently choose between conflicting duplicates inside one addressed message', () => {
    const result = content([
      {
        messageId: 1,
        text: 'Баласи, исправь:\n1. слово — значение А\n1. слово — значение Б',
        addressed: true,
      },
    ]);
    expect(result.conflicts).toEqual([1]);
  });

  it('reads an addressed remark saved inside a list as a clarification', () => {
    // Edik's list of 28 November 2026: the remark became items 1 and 2.
    const remark =
      '1) Нужно сначала исправить/добавить «тûчûш».\n\n2) В словаре есть слово "Авас" со значением Перевода - "1) настроение;" и примером "авасынан этмах — делать с настроением", в этом слове пример «авасынан этмах» нужно исправить на «авасынан êтмах».';
    const result = content([
      {
        messageId: 1,
        text: 'Баласи, исправь:\n\n3. âрûмах — худеть, таять (гл.), комментарий – 1) худеть\n4. âрûтмах — выплавить, комментарий – 1) расплавить',
        addressed: true,
      },
      { messageId: 2, text: '35. âpджû тичûш — кривой шов', addressed: false },
      { messageId: 3, text: remark, addressed: true },
    ]);
    expect(result.items).toEqual([3, 4, 35]);
    expect(result.text).toContain(`Уточнение редактора:\n${remark}`);
  });

  it('preserves multiline item text and explicitly marked clarification after duplicate delivery', () => {
    const original = {
      messageId: 1,
      text: 'Баласи, исправь:\n1. слово — значение\nЧасть речи — существительное.',
      addressed: true,
    };
    const parts = [
      original,
      {
        messageId: 2,
        text: '1. слово — значение\nЧасть речи — существительное.',
        addressed: false,
      },
      {
        messageId: 3,
        text: 'Баласи, пример оставь без изменений.',
        addressed: true,
        clarification: true,
      },
    ];
    const before = structuredClone(parts);
    const result = content(parts);
    expect(result.items).toEqual([1]);
    expect(result.conflicts).toEqual([]);
    expect(result.text).toContain(original.text);
    expect(result.text.match(/Часть речи/g)).toHaveLength(1);
    expect(result.text).toContain(
      'Уточнение редактора:\nБаласи, пример оставь без изменений.',
    );
    expect(parts).toEqual(before);
  });
});
