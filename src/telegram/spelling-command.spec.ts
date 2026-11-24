import { formatNumbers, parseSpellingCommand } from './spelling-command';

describe('parseSpellingCommand', () => {
  it.each([
    ['исправь все', []],
    ['Исправь всё!', []],
    ['Баласи, исправь все', []],
    ['да, исправь все пункты.', []],
    ['замени все', []],
    ['исправь все, кроме 3 и 7', [3, 7]],
    ['Все, кроме 3 и 7', [3, 7]],
    ['все кроме пунктов 2–4, 9', [2, 3, 4, 9]],
    ['исправь все кроме №5', [5]],
  ])('%s', (text, except) => {
    expect(parseSpellingCommand(text)).toEqual({ type: 'all', except });
  });

  it.each([
    ['исправь 3', [3]],
    ['Баласи, исправь пункты 1, 2, 5–7', [1, 2, 5, 6, 7]],
    ['исправь только 4 и 2', [2, 4]],
    ['замени 10 - 12', [10, 11, 12]],
  ])('%s', (text, numbers) => {
    expect(parseSpellingCommand(text)).toEqual({ type: 'only', numbers });
  });

  it.each(['не надо', 'Не нужно.', 'Баласи, ничего не меняй'])('%s', (text) => {
    expect(parseSpellingCommand(text)).toEqual({ type: 'none' });
  });

  it.each([
    'исправь все, кроме последнего',
    'все, кроме алти',
    'исправь 7-3',
    'исправь 0',
    'исправь третий',
    'кроме 3',
  ])('asks to repeat an unclear answer: %s', (text) => {
    expect(parseSpellingCommand(text)).toBe('invalid');
  });

  it.each([
    'все',
    'все правильно',
    'да',
    'спасибо',
    'алти здесь другое слово',
    'Баласи, что значит джетмах?',
    'Баласи, исправь:\n1. айте — давай',
    'Баласи, партия №5 разобрана',
    'Готово 100',
  ])('leaves ordinary conversation alone: %s', (text) => {
    expect(parseSpellingCommand(text)).toBeNull();
  });
});

describe('formatNumbers', () => {
  it('joins ranges', () => {
    expect(formatNumbers([4, 1, 5, 6, 9, 8])).toBe('1, 4–6, 8, 9');
    expect(formatNumbers([])).toBe('');
  });
});
