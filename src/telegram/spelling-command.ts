import { listCommand } from './dictionary-request.service';

export type SpellingCommand =
  | { type: 'all'; except: number[] }
  | { type: 'only'; numbers: number[] }
  | { type: 'none' };

const VERB = '(?:исправ(?:ь|ьте|ить|ляй)|замени(?:ть|те)?)';
const POINTS = '(?:пункт(?:ы|а|ов|ам)?|номер(?:а|ов)?|слов(?:а|о)?)';

/** «3», «3 и 7», «1, 2, 5–9», «№3». Null when anything else is mixed in. */
function parseNumbers(text: string): number[] | null {
  const tokens = text
    .replace(/№\s*/g, '')
    .replace(new RegExp(`^${POINTS}\\s+`), '')
    .replace(/\s*[-–—]\s*/g, '-')
    .split(/[\s,;]+/)
    .filter((token) => token && token !== 'и');
  const numbers = new Set<number>();
  for (const token of tokens) {
    const match = token.match(/^(\d{1,4})(?:-(\d{1,4}))?$/);
    if (!match) return null;
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || last < first) return null;
    for (let number = first; number <= last; number++) numbers.add(number);
  }
  return numbers.size ? [...numbers].sort((a, b) => a - b) : null;
}

/**
 * Answer to a list of suggested spellings. `invalid` is an attempt to answer
 * that cannot be understood exactly; null is ordinary conversation.
 */
export function parseSpellingCommand(
  text: string,
): SpellingCommand | 'invalid' | null {
  const clean = listCommand(text)
    .clean.toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .replace(/[\s.!]+$/, '');
  if (/^(?:не надо|не нужно|не исправляй|ничего не меняй)$/.test(clean))
    return { type: 'none' };
  const all = clean.match(
    new RegExp(
      `^(?:да[, ]+)?(?:${VERB} )?все(?: ${POINTS})?(?:[, ]+кроме (.+))?$`,
    ),
  );
  if (all) {
    // A bare «все» is too ordinary a word to change records.
    if (all[1] === undefined)
      return new RegExp(`(?:^|[, ])${VERB} `).test(clean)
        ? { type: 'all', except: [] }
        : null;
    const except = parseNumbers(all[1]);
    return except ? { type: 'all', except } : 'invalid';
  }
  const only = clean.match(
    new RegExp(`^(?:да[, ]+)?${VERB} (?:только )?(.+)$`),
  );
  if (only) {
    const numbers = parseNumbers(only[1]);
    if (numbers) return { type: 'only', numbers };
  }
  return new RegExp(
    `^(?:да[, ]+)?(?:${VERB}(?: |$)|все[, ]+кроме|кроме )`,
  ).test(clean)
    ? 'invalid'
    : null;
}

/** «1, 4–6» for a list of numbers. */
export function formatNumbers(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const ranges: [number, number][] = [];
  for (const number of sorted) {
    const last = ranges.at(-1);
    if (last && number === last[1] + 1) last[1] = number;
    else ranges.push([number, number]);
  }
  return ranges
    .map(([first, last]) =>
      first === last
        ? `${first}`
        : last === first + 1
          ? `${first}, ${last}`
          : `${first}–${last}`,
    )
    .join(', ');
}
