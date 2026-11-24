import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, MoreThan, Repository } from 'typeorm';
import {
  DictionaryContentError,
  getSenses,
} from '../dictionary/dictionary-content';
import {
  createRespeller,
  historySpellingChanges,
  SpellingChange,
} from '../dictionary/spelling-changes';
import { assertCanConfirmSpelling } from '../dictionary/translation-permissions';
import { compareTsintskaroWords } from '../dictionary/tsintskaro-alphabet';
import { Word } from '../dictionary/entities/word.entity';
import { WordEditHistory } from '../dictionary/entities/word-edit-history.entity';
import { WordReviewHistory } from '../word-review/entities/word-review-history.entity';
import { WordReviewItem } from '../word-review/entities/word-review-item.entity';
import {
  SpellingSuggestion,
  SpellingSuggestionItem,
} from './entities/spelling-suggestion.entity';
import { formatNumbers, SpellingCommand } from './spelling-command';

export interface SpellingActor {
  userId: number;
  username: string | null;
  chatId: number;
  threadId: number | null;
  messageId: number;
}

export interface SpellingResolution {
  applied: SpellingSuggestionItem[];
  rejected: SpellingSuggestionItem[];
  skipped: { item: SpellingSuggestionItem; reason: string }[];
  remaining: number[];
}

export const MAX_SPELLING_ITEMS = 200;
const CLOSED =
  'Этот список замен уже закрыт. Ничего не изменено. Новый список: /spelling';

function shorten(text: string, length: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean;
}

function meaning(word: Word): string {
  try {
    return getSenses(word)
      .map((sense) => sense.translation)
      .filter(Boolean)
      .join('; ');
  } catch {
    return word.translation;
  }
}

@Injectable()
export class SpellingSuggestionService {
  constructor(
    @InjectRepository(SpellingSuggestion)
    private readonly repo: Repository<SpellingSuggestion>,
  ) {}

  /** Corrections saved earlier, including those made before this feature. */
  async historyChanges(): Promise<SpellingChange[]> {
    const manager = this.repo.manager;
    const [history, records] = await Promise.all([
      manager.getRepository(WordEditHistory).find({
        select: { id: true, before: true, after: true },
        where: { operation: In(['dictionary_actions', 'merge']) },
        order: { id: 'ASC' },
      }),
      manager.getRepository(Word).find({
        select: { id: true, word: true, status: true, relatedWordId: true },
      }),
    ]);
    return historySpellingChanges(history, records);
  }

  /**
   * Publishable list of unreviewed records that still use an old spelling, or
   * null when there are none. Only stores the offer; records stay unchanged.
   */
  async suggest(
    target: { chatId: number; threadId: number | null },
    changes: SpellingChange[],
    options: { supersede?: boolean } = {},
  ): Promise<{ id: number; text: string; count: number } | null> {
    if (!changes.length) return null;
    const manager = this.repo.manager;
    const [records, sent, earlier] = await Promise.all([
      manager
        .getRepository(Word)
        .find({ where: { status: In(['active', 'deferred']) } }),
      this.sentWordIds(manager),
      this.repo.find(),
    ]);
    const byName = new Map(records.map((record) => [record.word, record]));
    // A record spelled the old way makes that spelling a word of its own.
    const valid = changes.filter(({ from }) => !byName.has(from));
    if (!valid.length) return null;
    const rejected = new Set(
      earlier.flatMap((suggestion) =>
        suggestion.items
          .filter((item) => item.state === 'rejected')
          .map((item) => JSON.stringify([item.wordId, item.from, item.to])),
      ),
    );
    const respell = createRespeller(valid);
    const found = records.flatMap((record) => {
      if (record.status !== 'active' || sent.has(record.id)) return [];
      const { text, applied } = respell(record.word);
      if (!applied.length) return [];
      if (rejected.has(JSON.stringify([record.id, record.word, text])))
        return [];
      return [{ record, to: text, change: applied[0] }];
    });
    if (!found.length) return null;
    found.sort(
      (a, b) =>
        compareTsintskaroWords(a.change.from, b.change.from) ||
        compareTsintskaroWords(a.record.word, b.record.word) ||
        a.record.id - b.record.id,
    );
    const shown = found.slice(0, MAX_SPELLING_ITEMS);
    const items = shown.map(
      ({ record, to }, index): SpellingSuggestionItem => ({
        number: index + 1,
        wordId: record.id,
        from: record.word,
        to,
        state: 'pending',
      }),
    );
    const lines = [
      `✏️ Старое написание осталось в неразобранных выражениях: ${found.length}. Словарь пока не изменён.`,
    ];
    shown.forEach(({ record, to, change }, index) => {
      if (change !== shown[index - 1]?.change) {
        const head = byName.get(change.to);
        const gloss = head ? shorten(meaning(head), 80) : '';
        lines.push(
          '',
          `${change.from} → ${change.to}${gloss ? ` (${gloss})` : ''}`,
        );
      }
      lines.push(
        `${index + 1}. ${record.word} → ${to} — ${shorten(meaning(record), 100) || 'без перевода'}`,
      );
    });
    if (found.length > shown.length)
      lines.push(
        '',
        `Показаны первые ${shown.length}. Остальные — командой /spelling после этого списка.`,
      );
    lines.push(
      '',
      'Проверь, то же ли это слово. Переводы не меняются. Ответь на это сообщение:',
      '• «исправь все»',
      '• «все, кроме 3 и 7»',
      '• «исправь 1, 2, 5–9»',
      '• «не надо»',
    );
    const saved = await manager.transaction(async (transaction) => {
      const suggestions = transaction.getRepository(SpellingSuggestion);
      if (options.supersede)
        await suggestions.update(
          { ...this.topic(target), status: 'open' },
          { status: 'closed' },
        );
      return suggestions.save(
        suggestions.create({
          chatId: target.chatId,
          threadId: target.threadId,
          messageIds: [],
          items,
          status: 'open',
        }),
      );
    });
    return { id: saved.id, text: lines.join('\n'), count: found.length };
  }

  async published(id: number, messageIds: number[]): Promise<void> {
    await this.repo.update(
      { id },
      messageIds.length ? { messageIds } : { status: 'closed' },
    );
  }

  /** The list published in this bot message, open or already closed. */
  async findByMessage(
    target: { chatId: number; threadId: number | null },
    messageId: number,
  ): Promise<SpellingSuggestion | null> {
    const rows = await this.repo.find({
      where: this.topic(target),
      order: { id: 'DESC' },
    });
    return rows.find((row) => row.messageIds.includes(messageId)) ?? null;
  }

  /** A list published in this topic within a day still awaits an answer. */
  async hasRecentOpen(target: {
    chatId: number;
    threadId: number | null;
  }): Promise<boolean> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return (
      (await this.repo.count({
        where: {
          ...this.topic(target),
          status: 'open',
          createdAt: MoreThan(since),
        },
      })) > 0
    );
  }

  /** One answer is one transaction. Records changed meanwhile are left alone. */
  async resolve(
    id: number,
    command: SpellingCommand,
    actor: SpellingActor,
  ): Promise<SpellingResolution> {
    assertCanConfirmSpelling(actor.username);
    if (!Number.isSafeInteger(actor.userId) || actor.userId <= 0)
      throw new DictionaryContentError('Не удалось определить редактора.');
    return this.repo.manager.transaction(async (manager) => {
      await manager.query(
        "SELECT pg_advisory_xact_lock(hashtext('tsintskaro.dictionary-edits'))",
      );
      const suggestions = manager.getRepository(SpellingSuggestion);
      const suggestion = await suggestions.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!suggestion || suggestion.status !== 'open')
        throw new DictionaryContentError(CLOSED);
      const items = structuredClone(suggestion.items);
      const pending = items.filter((item) => item.state === 'pending');
      const named =
        command.type === 'all'
          ? command.except
          : command.type === 'only'
            ? command.numbers
            : [];
      const unknown = named.filter(
        (number) => !items.some((item) => item.number === number),
      );
      if (unknown.length)
        throw new DictionaryContentError(
          `В списке нет пунктов: ${formatNumbers(unknown)}. Ничего не изменено.`,
        );
      const selected = pending.filter((item) =>
        command.type === 'all'
          ? !named.includes(item.number)
          : command.type === 'only' && named.includes(item.number),
      );
      if (command.type === 'only' && !selected.length)
        throw new DictionaryContentError(
          'Эти пункты уже обработаны. Ничего не изменено.',
        );
      const result: SpellingResolution = {
        applied: [],
        rejected: [],
        skipped: [],
        remaining: [],
      };
      if (command.type !== 'only')
        for (const item of pending)
          if (!selected.includes(item)) {
            item.state = 'rejected';
            result.rejected.push(item);
          }
      if (selected.length) await this.apply(manager, selected, actor, result);
      suggestion.items = items;
      result.remaining = items
        .filter((item) => item.state === 'pending')
        .map((item) => item.number);
      if (!result.remaining.length) suggestion.status = 'closed';
      await suggestions.save(suggestion);
      return result;
    });
  }

  private async apply(
    manager: EntityManager,
    selected: SpellingSuggestionItem[],
    actor: SpellingActor,
    result: SpellingResolution,
  ): Promise<void> {
    const words = manager.getRepository(Word);
    const ids = selected.map((item) => item.wordId);
    const before = await words.find({
      where: { id: In(ids) },
      lock: { mode: 'pessimistic_write' },
    });
    const taken = new Map(
      (
        await words.find({ where: { word: In(selected.map((i) => i.to)) } })
      ).map((record) => [record.word, record.id]),
    );
    const sent = await this.sentWordIds(manager, ids);
    for (const item of selected) {
      const record = before.find((row) => row.id === item.wordId);
      const reason = !record
        ? 'записи больше нет'
        : record.word === item.to
          ? 'уже исправлено'
          : record.word !== item.from
            ? `запись изменилась, теперь «${record.word}»`
            : record.status !== 'active'
              ? 'записи больше нет в обычном списке словаря'
              : sent.has(record.id)
                ? 'слово уже вошло в партию, исправьте его при разборе'
                : taken.has(item.to)
                  ? `запись «${item.to}» уже есть, объедините их отдельной просьбой`
                  : null;
      if (reason) {
        item.state = 'skipped';
        result.skipped.push({ item, reason });
        continue;
      }
      // Only the spelling changes: source, meanings and the queue stay as is.
      const updated = await words.update(
        { id: item.wordId, word: item.from, status: 'active' },
        { word: item.to },
      );
      if (updated.affected !== 1)
        throw new DictionaryContentError(
          `Запись «${item.from}» изменилась одновременно с этой командой. Ничего не изменено; повтори ответ.`,
        );
      taken.set(item.to, item.wordId);
      item.state = 'applied';
      result.applied.push(item);
    }
    if (!result.applied.length) return;
    const changed = result.applied.map((item) => item.wordId);
    const history = manager.getRepository(WordEditHistory);
    await history.save(
      history.create({
        operation: 'spelling_propagation',
        requestKey: `${actor.chatId}:${actor.messageId}:spelling`,
        before: before.filter((record) => changed.includes(record.id)),
        after: await words.find({ where: { id: In(changed) } }),
        actor: {
          userId: actor.userId,
          username: actor.username!,
          chatId: actor.chatId,
          threadId: actor.threadId,
          messageId: actor.messageId,
        },
      }),
    );
  }

  /** The same rule the review queue uses to leave published words out. */
  private async sentWordIds(
    manager: EntityManager,
    ids?: number[],
  ): Promise<Set<number>> {
    const where = ids ? { wordId: In(ids) } : {};
    const rows = await Promise.all([
      manager
        .getRepository(WordReviewItem)
        .find({ select: { wordId: true }, where }),
      manager
        .getRepository(WordReviewHistory)
        .find({ select: { wordId: true }, where }),
    ]);
    return new Set(rows.flat().map((row) => row.wordId));
  }

  private topic(target: { chatId: number; threadId: number | null }) {
    return {
      chatId: target.chatId,
      threadId: target.threadId ?? IsNull(),
    };
  }
}
