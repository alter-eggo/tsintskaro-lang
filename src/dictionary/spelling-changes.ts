import { dictionaryWord } from './dictionary-actions';
import type { Word } from './entities/word.entity';

/** A corrected headword: records still using `from` are out of date. */
export interface SpellingChange {
  from: string;
  to: string;
}

type SpellingRecord = Pick<Word, 'id' | 'word' | 'status' | 'relatedWordId'>;

const SINGLE_WORD = /^[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*$/u;
// «ана» is not a part of «ана-баба»: a hyphenated compound is its own word.
const WORD_START = '(?<![\\p{L}\\p{M}])(?<![\\p{L}\\p{M}]-)';
const WORD_END = '(?!-?[\\p{L}\\p{M}])';

const LOOKALIKES: Record<string, string> = {
  a: 'а',
  c: 'с',
  e: 'е',
  o: 'о',
  p: 'р',
  x: 'х',
  y: 'у',
};
/** The same pairs for SQL translate(): letter N of one is letter N of the other. */
export const LATIN_LOOKALIKES = Object.keys(LOOKALIKES).join('');
export const CYRILLIC_LOOKALIKES = Object.values(LOOKALIKES).join('');

/** One letter for one letter, so offsets survive; diacritics stay significant. */
export function foldLookalikes(text: string): string {
  return text
    .toLowerCase()
    .replace(/[aceopxy]/g, (letter) => LOOKALIKES[letter]);
}

function isCurrent(record: SpellingRecord | undefined): boolean {
  return (
    record != null &&
    (record.status === 'active' || record.status === 'deferred')
  );
}

/** Renamed records by old name; a merged record continues as its target. */
function renames(before: SpellingRecord[], after: SpellingRecord[]) {
  return before.flatMap((old) => {
    const current = after.find((record) => record.id === old.id);
    if (!current) return [];
    const merged = current.status === 'merged' && old.status !== 'merged';
    if (!merged && dictionaryWord(current.word) === dictionaryWord(old.word))
      return [];
    const wordId = merged ? current.relatedWordId : current.id;
    return wordId == null ? [] : [{ from: dictionaryWord(old.word), wordId }];
  });
}

function toChanges(
  renamed: { from: string; wordId: number }[],
  records: SpellingRecord[],
): SpellingChange[] {
  const byId = new Map(records.map((record) => [record.id, record]));
  const changes = new Map<string, SpellingChange>();
  for (const { from, wordId } of renamed) {
    let record = byId.get(wordId);
    const seen = new Set<number>();
    while (
      record?.status === 'merged' &&
      record.relatedWordId != null &&
      !seen.has(record.id)
    ) {
      seen.add(record.id);
      record = byId.get(record.relatedWordId);
    }
    if (!record || !isCurrent(record)) continue;
    const to = dictionaryWord(record.word);
    if (from !== to && SINGLE_WORD.test(from) && SINGLE_WORD.test(to))
      changes.set(from, { from, to });
  }
  return [...changes.values()];
}

/** Single words whose spelling one saved request corrected. */
export function spellingChanges(
  before: SpellingRecord[],
  after: SpellingRecord[],
): SpellingChange[] {
  return toChanges(renames(before, after), after);
}

/** All earlier corrections, each leading to the record's present spelling. */
export function historySpellingChanges(
  history: { before: unknown; after: unknown }[],
  records: SpellingRecord[],
): SpellingChange[] {
  return toChanges(
    history.flatMap(({ before, after }) =>
      Array.isArray(before) && Array.isArray(after)
        ? renames(before as SpellingRecord[], after as SpellingRecord[])
        : [],
    ),
    records,
  );
}

/**
 * Replace whole words only. All replacements happen at once, so a chain of
 * corrections in one request never rewrites its own result.
 */
export function createRespeller(changes: SpellingChange[]) {
  const byFold = new Map(
    changes.map((change) => [foldLookalikes(change.from), change]),
  );
  const pattern = new RegExp(
    WORD_START +
      `(?:${[...byFold.keys()]
        .sort((a, b) => b.length - a.length)
        .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|')})` +
      WORD_END,
    'gu',
  );
  return (text: string): { text: string; applied: SpellingChange[] } => {
    const source = text.normalize('NFC');
    const folded = foldLookalikes(source);
    const applied: SpellingChange[] = [];
    if (!byFold.size || folded.length !== source.length)
      return { text, applied };
    let result = '';
    let last = 0;
    for (const match of folded.matchAll(pattern)) {
      const change = byFold.get(match[0])!;
      const end = match.index! + match[0].length;
      const current = source.slice(match.index, end);
      result += source.slice(last, match.index) + change.to;
      last = end;
      if (current !== change.to && !applied.includes(change))
        applied.push(change);
    }
    return applied.length
      ? { text: result + source.slice(last), applied }
      : { text, applied };
  };
}
