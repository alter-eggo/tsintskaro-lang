import { TelegramUpdate } from './telegram.update';
import { WordReviewDecisionError } from '../word-review/word-review-decision';
import { DictionaryContentError } from '../dictionary/dictionary-content';
import { DictionaryPlanError } from '../dictionary/dictionary-actions';
import { DictionaryRequestService } from './dictionary-request.service';

describe('TelegramUpdate bot mentions', () => {
  const makeUpdate = (senderUsername = 'AAlxnv') => {
    const dictionaryService = {
      applyActions: jest.fn(async (operations, actor, snapshots) => {
        void actor;
        void snapshots;
        return {
          unchanged: false,
          words: operations.map((op) => ({
            word: op.target ?? op.word,
            translation: '1) безделье; 2) перерыв; 3) ерунда',
            status: 'active',
            kind: 'word',
          })),
        };
      }),
      editRecord: jest.fn(async (edit) => ({
        status: 'updated',
        movedWord: edit.type === 'move_example' ? edit.word : undefined,
        previousTranslation: '1) бездельник',
        word: {
          word: edit.target ?? edit.word,
          translation: '1) бездельник; авара дурмах — бездельничать',
          status: 'active',
          kind: 'word',
        },
      })),
      getDeferredRecords: jest.fn(async () => []),
      upsertWord: jest.fn(async (input) => ({
        created: true,
        translationAdded: true,
        addedTranslation: input.translation,
        word: {
          word: input.word,
          translation: input.translation,
          partOfSpeech: input.partOfSpeech ?? null,
        },
      })),
      replaceTranslation: jest.fn(async (input) => ({
        status: 'updated',
        word: input.word,
        previousTranslation: 'старый перевод',
        translation: input.translation,
      })),
      updateWord: jest.fn(async (input) => ({
        status: 'updated',
        resolvedOldWord: input.oldWord,
        word: {
          word: input.newWord ?? input.oldWord,
          translation: input.translation ?? 'old translation',
          partOfSpeech: input.partOfSpeech ?? null,
        },
      })),
      deleteWords: jest.fn(async (words: string[]) => ({
        deleted: words,
        notFound: [] as string[],
      })),
      findWord: jest.fn(async () => undefined),
      findByTranslation: jest.fn(async () => []),
      findRelevantForPrompt: jest.fn(async () => []),
      invalidateCache: jest.fn(),
      inspectRecords: jest.fn(
        async (words: string[]): Promise<any[]> =>
          words.map((word) => ({
            word: word.toLowerCase(),
            version: null,
            record: null,
          })),
      ),
      getLeaderboard: jest.fn(async () => [
        { username: 'anonymous', wordsCount: 410 },
      ]),
    };
    const openaiService = {
      processBotMention: jest.fn(async () => ({
        action: 'reply',
        message: 'ok',
      })),
      normalizeDictionaryEntries: jest.fn(async () => []),
      analyzeDiscussion: jest.fn(async () => ({
        discussionSummary: '',
        words: [],
        discussionResult: {
          discussionSummary: '',
          agreedWords: [],
          disputedWords: [],
          totalExtracted: 0,
          duplicatesRemoved: 0,
        },
      })),
    };
    const telegramService = {
      saveContextMessage: jest.fn(async (message: any) => {
        void message;
      }),
      addMessage: jest.fn(async () => 1),
      getRecentMessages: jest.fn(async () => []),
      getBotMemory: jest.fn(async () => []),
      ensureDefaultGlobalMemory: jest.fn(),
      getActiveMessages: jest.fn(async () => []),
      getSummaryTarget: jest.fn(async () => null),
      createSummaryReport: jest.fn(async () => ({ id: 1 })),
      markMessagesReported: jest.fn(async () => undefined),
      setSummaryTarget: jest.fn(async () => undefined),
      clearSummaryTarget: jest.fn(async () => undefined),
      clearBuffer: jest.fn(async () => undefined),
      addBotMemory: jest.fn(async () => ({ id: 1 })),
      updateBotMemory: jest.fn(async () => ({ id: 1 })),
      deleteBotMemory: jest.fn(async () => true),
      recordBotEvent: jest.fn(async (_event: any) => {
        void _event;
      }),
      getBotEvents: jest.fn(async (..._args: any[]): Promise<any[]> => {
        void _args;
        return [];
      }),
    };
    const wordReviewService = {
      setTarget: jest.fn(async () => ({})),
      clearTarget: jest.fn(async () => undefined),
      getTarget: jest.fn(async () => ({
        batchSize: 10,
        enabled: true,
        nextRunAt: new Date('2026-09-16T05:00:00Z'),
      })),
      setBatchSize: jest.fn(async () => ({ enabled: false })),
      getStatus: jest.fn(async () => ({
        target: null,
        totalWords: 0,
        sentWordCount: 0,
        remainingWordCount: 0,
        waitingNextPassCount: 0,
        lastSentAt: null,
        publishedBatchCount: 0,
        sendingBatchId: null,
      })),
      sendReviewBatch: jest.fn(async () => ({ status: 'sent', count: 10 })),
      isReviewMessage: jest.fn(async () => false),
      recordDecision: jest.fn(async (_input?: any) => {
        void _input;
        return {
          batchId: 5,
          completed: false,
          alreadyApplied: false,
          confirmed: [{ position: 1, word: 'ширин' }],
          disputed: [{ position: 2, word: 'спанах' }],
          pending: [{ position: 3, word: 'агошка' }],
        };
      }),
    };
    const openaiUsageService = {
      setReportTarget: jest.fn(async () => ({})),
      clearReportTarget: jest.fn(async () => undefined),
      getCalendarDayRange: jest.fn(() => ({
        start: new Date('2026-07-08T00:00:00.000Z'),
        end: new Date('2026-07-09T00:00:00.000Z'),
        label: '2026-07-08',
      })),
      buildReport: jest.fn(async () => 'usage report'),
    };
    const pollConfigService = {
      get: jest.fn(async () => null),
      set: jest.fn(async () => undefined),
      clear: jest.fn(async () => undefined),
    };
    const pollScheduler = { sendBoth: jest.fn(async () => undefined) };
    const factDayConfigService = {
      get: jest.fn(async () => null),
      set: jest.fn(async () => undefined),
      disable: jest.fn(async () => true),
    };
    const factDayScheduler = { getFactsCount: jest.fn(() => 100) };
    const ctx = {
      chat: { id: -100, type: 'supergroup' },
      message: {},
      from: { id: 42, username: senderUsername },
      reply: jest.fn(),
      sendChatAction: jest.fn(async () => true),
      replyWithPhoto: jest.fn(),
      telegram: { setMessageReaction: jest.fn() },
    };
    const bot = {
      catch: jest.fn(),
      telegram: {
        setMyCommands: jest.fn(),
        sendMessage: jest.fn(async () => undefined),
      },
    };

    const config = {
      get: jest.fn((key: string): unknown =>
        key === 'wordReviewCoordinatorIds' ? [] : 100,
      ),
    };
    const requests: any[] = [];
    const requestRepo: any = {
      createQueryBuilder: () => {
        let scope: string, messageId: number;
        const query = {
          where: (_sql, args) => {
            scope = args.scope;
            return query;
          },
          andWhere: (_sql, args) => {
            messageId = JSON.parse(args.part)[0].messageId;
            return query;
          },
          getOne: async () =>
            requests.find(
              (row) =>
                row.scope === scope &&
                row.parts.some((part) => part.messageId === messageId),
            ),
        };
        return query;
      },
      find: async ({ where }) =>
        structuredClone(
          requests.filter((row) => where.status.value.includes(row.status)),
        ).reverse(),
      findOne: async ({ where }) =>
        structuredClone(
          requests.filter((row) => row.scope === where.scope).at(-1) ?? null,
        ),
      findOneBy: async ({ id }) =>
        structuredClone(requests.find((row) => row.id === id) ?? null),
      create: (row) => row,
      save: async (row) => {
        row.id ??= requests.length + 1;
        requests[row.id - 1] = structuredClone(row);
        return row;
      },
      update: async (where, changes) => {
        const row = requests.find((row) =>
          Object.entries(where).every(([key, value]) => row[key] === value),
        );
        if (row) Object.assign(row, changes);
      },
    };
    requestRepo.manager = {
      transaction: async (work) =>
        work({ getRepository: () => requestRepo, query: async () => [] }),
    };
    const dictionaryRequests = new DictionaryRequestService(requestRepo);
    const spellingSuggestions = {
      historyChanges: jest.fn(async () => []),
      suggest: jest.fn(async (..._args: any[]): Promise<any> => {
        void _args;
        return null;
      }),
      published: jest.fn(async (..._args: any[]) => void _args),
      findByMessage: jest.fn(async (..._args: any[]): Promise<any> => {
        void _args;
        return null;
      }),
      hasRecentOpen: jest.fn(async () => false),
      resolve: jest.fn(async (..._args: any[]): Promise<any> => {
        void _args;
        return { applied: [], rejected: [], skipped: [], remaining: [] };
      }),
    };
    const update = new TelegramUpdate(
      bot as any,
      telegramService as any,
      openaiService as any,
      dictionaryService as any,
      pollConfigService as any,
      pollScheduler as any,
      factDayConfigService as any,
      factDayScheduler as any,
      wordReviewService as any,
      openaiUsageService as any,
      config as any,
      dictionaryRequests,
      spellingSuggestions as any,
    );

    return {
      update,
      ctx,
      dictionaryService,
      openaiService,
      telegramService,
      wordReviewService,
      pollConfigService,
      pollScheduler,
      factDayConfigService,
      openaiUsageService,
      bot,
      config,
      dictionaryRequests,
      requests,
      spellingSuggestions,
    };
  };

  describe('old spellings', () => {
    const LIST = 700;
    const reply = (text: string, extra: any = {}) => ({
      message_id: 41,
      message_thread_id: 7,
      is_topic_message: true,
      text,
      reply_to_message: {
        message_id: LIST,
        text: 'Старое написание',
        from: { id: 900, is_bot: true },
      },
      ...extra,
    });
    const setup = (sender = 'Elvardi') => {
      const made = makeUpdate(sender);
      (made.ctx as any).botInfo = { id: 900, username: 'fixture_bot' };
      made.spellingSuggestions.findByMessage.mockImplementation(
        async (_topic, messageId) => (messageId === LIST ? { id: 5 } : null),
      );
      return made;
    };

    it('offers unreviewed records after a saved spelling correction', async () => {
      const { update, ctx, dictionaryService, openaiService, ...made } =
        setup();
      const changes = [{ from: 'джетмах', to: 'джêтмах' }];
      dictionaryService.applyActions.mockResolvedValueOnce({
        unchanged: false,
        words: [{ word: 'джêтмах', translation: 'идти', status: 'active' }],
        spellingChanges: changes,
      } as any);
      openaiService.processBotMention.mockResolvedValueOnce({
        action: 'dictionary_actions',
        operations: [
          { type: 'update_word', word: 'джетмах', newWord: 'джêтмах' },
        ],
        snapshots: [],
      } as any);
      made.spellingSuggestions.suggest.mockResolvedValueOnce({
        id: 5,
        count: 1,
        text: '1. садика джетмах → садика джêтмах',
      });
      ctx.reply.mockImplementation(async (text) => ({
        message_id: LIST,
        text,
        date: 1,
      }));
      ctx.message = {
        message_id: 40,
        message_thread_id: 7,
        text: 'Баласи, исправь: джетмах — джêтмах',
      };
      await update.onText(ctx as any);
      expect(made.spellingSuggestions.suggest).toHaveBeenCalledWith(
        { chatId: -100, threadId: 7 },
        changes,
        { supersede: undefined },
      );
      expect(made.spellingSuggestions.published).toHaveBeenCalledWith(5, [
        LIST,
      ]);
      expect(ctx.reply.mock.calls.at(-1)[0]).toContain('садика джêтмах');
      expect(made.spellingSuggestions.resolve).not.toHaveBeenCalled();
    });

    it('reports the save as successful when the offer fails', async () => {
      const { update, ctx, dictionaryService, openaiService, ...made } =
        setup();
      dictionaryService.applyActions.mockResolvedValueOnce({
        unchanged: false,
        words: [{ word: 'джêтмах', translation: 'идти', status: 'active' }],
        spellingChanges: [{ from: 'джетмах', to: 'джêтмах' }],
      } as any);
      openaiService.processBotMention.mockResolvedValueOnce({
        action: 'dictionary_actions',
        operations: [
          { type: 'update_word', word: 'джетмах', newWord: 'джêтмах' },
        ],
        snapshots: [],
      } as any);
      made.spellingSuggestions.suggest.mockRejectedValueOnce(new Error('db'));
      ctx.message = { message_id: 40, text: 'Баласи, исправь джетмах' };
      await update.onText(ctx as any);
      const texts = ctx.reply.mock.calls.map(([text]) => text);
      expect(texts.join()).toContain('✅ Изменения сохранены.');
      expect(texts.join()).not.toContain('не удалось');
    });

    it('applies a reply to the list without the model and reports every outcome', async () => {
      const { update, ctx, dictionaryService, openaiService, ...made } =
        setup();
      const item = (number: number) => ({ number, from: `слово ${number}` });
      made.spellingSuggestions.resolve.mockResolvedValueOnce({
        applied: [item(1), item(2)],
        rejected: [item(3), item(7)],
        skipped: [{ item: item(4), reason: 'уже исправлено' }],
        remaining: [],
      });
      ctx.message = reply('все, кроме 3 и 7');
      await update.onText(ctx as any);
      expect(made.spellingSuggestions.resolve).toHaveBeenCalledWith(
        5,
        { type: 'all', except: [3, 7] },
        {
          userId: 42,
          username: 'Elvardi',
          chatId: -100,
          threadId: 7,
          messageId: 41,
        },
      );
      const text = ctx.reply.mock.calls[0][0];
      expect(text).toContain('Исправлено написание: 2.');
      expect(text).toContain('Оставлено как есть: 3, 7.');
      expect(text).toContain('• 4. «слово 4»: уже исправлено.');
      expect(dictionaryService.invalidateCache).toHaveBeenCalled();
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
    });

    it('never applies a list without a reply to it', async () => {
      const { update, ctx, openaiService, ...made } = setup();
      made.spellingSuggestions.hasRecentOpen.mockResolvedValueOnce(true);
      ctx.message = {
        message_id: 41,
        message_thread_id: 7,
        text: 'Баласи, исправь все',
      };
      await update.onText(ctx as any);
      expect(ctx.reply.mock.calls[0][0]).toContain('ответом на список замен');
      expect(made.spellingSuggestions.resolve).not.toHaveBeenCalled();
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
    });

    it.each([
      ['discussion in a reply to the list', 'алти здесь другое слово'],
      ['agreement without a command', 'все правильно'],
    ])('keeps %s as ordinary conversation', async (_name, text) => {
      const { update, ctx, telegramService, ...made } = setup();
      ctx.message = reply(text);
      await update.onText(ctx as any);
      expect(telegramService.addMessage).toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
      expect(made.spellingSuggestions.resolve).not.toHaveBeenCalled();
    });

    it('leaves the same words alone in a reply to another bot message', async () => {
      const { update, ctx, ...made } = setup();
      ctx.message = reply('исправь все', {
        reply_to_message: {
          message_id: 12,
          text: 'другое',
          from: { id: 900, is_bot: true },
        },
      });
      await update.onText(ctx as any);
      expect(made.spellingSuggestions.resolve).not.toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
    });

    it('asks to repeat an unclear answer and passes an addressed one to the model', async () => {
      const { update, ctx, openaiService, ...made } = setup();
      ctx.message = reply('исправь все, кроме последнего');
      await update.onText(ctx as any);
      expect(ctx.reply.mock.calls[0][0]).toContain('Не понял, какие пункты');
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
      ctx.message = reply('Баласи, исправь садика джетмах на садика джêтмах', {
        message_id: 42,
      });
      await update.onText(ctx as any);
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
      expect(made.spellingSuggestions.resolve).not.toHaveBeenCalled();
    });

    it('ignores forwarded answers', async () => {
      const { update, ctx, ...made } = setup();
      ctx.message = reply('исправь все', { forward_origin: {} });
      await update.onText(ctx as any);
      expect(made.spellingSuggestions.resolve).not.toHaveBeenCalled();
    });

    it('shows the backlog to editors only and says when nothing is left', async () => {
      const editor = setup('Elvardi');
      editor.ctx.message = { message_id: 50, message_thread_id: 7 };
      await editor.update.onSpelling(editor.ctx as any);
      expect(editor.spellingSuggestions.suggest).toHaveBeenCalledWith(
        { chatId: -100, threadId: 7 },
        [],
        { supersede: true },
      );
      expect(editor.ctx.reply.mock.calls[0][0]).toContain('не осталось');
      const guest = setup('guest');
      (guest.ctx.telegram as any).getChatMember = jest.fn(async () => ({
        status: 'member',
      }));
      guest.ctx.message = { message_id: 51 };
      await guest.update.onSpelling(guest.ctx as any);
      expect(guest.spellingSuggestions.historyChanges).not.toHaveBeenCalled();
    });
  });

  it('collects all three parts of a numbered correction list before changing the dictionary', async () => {
    const { update, ctx, openaiService, telegramService } =
      makeUpdate('Elvardi');
    const parts = [
      'Баласи, исправь:\n1. первый — перевод А',
      '2. второй — перевод Б',
      '3. третий — перевод В',
    ];
    for (const [index, text] of parts.entries()) {
      ctx.message = {
        message_id: 100 + index,
        text,
        from: ctx.from,
        message_thread_id: 44,
      };
      await update.onText(ctx as any);
    }
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(telegramService.addMessage).not.toHaveBeenCalled();
    ctx.message = {
      message_id: 103,
      text: 'Готово',
      from: ctx.from,
      message_thread_id: 44,
    };
    await update.onText(ctx as any);
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    const sent = (openaiService.processBotMention as jest.Mock).mock
      .calls[0][0];
    for (const part of parts) expect(sent).toContain(part);
  });

  it.each([
    // Real request from the chat, 2026-11-27: the word goes first, then its meanings.
    'Баласи, добавь чâмûрлâнмах - 1. засучить рукава( усердно браться за дело), фразеологизм\n2. подворачивать рукава, глагол',
    'Баласи, добавь чâмûр:\n1. раствор\n2. грязь',
  ])(
    'sends numbered meanings of one word to the model without a list: %s',
    async (text) => {
      const { update, ctx, openaiService, requests } = makeUpdate('Zhanna');
      ctx.message = {
        message_id: 100,
        text,
        from: ctx.from,
        message_thread_id: 44,
      };
      await update.onText(ctx as any);
      expect(requests).toHaveLength(0);
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
      expect(
        (openaiService.processBotMention as jest.Mock).mock.calls[0][0],
      ).toBe(text);
      expect(ctx.reply).not.toHaveBeenCalledWith(
        expect.stringContaining('Получено частей'),
        expect.anything(),
      );
    },
  );

  it('does not treat the forum topic root as a reply when collecting and finishing a list', async () => {
    const { update, ctx, openaiService, telegramService } =
      makeUpdate('Elvardi');
    // Telegram attaches the topic creation message to every message sent in a topic.
    const topicRoot = {
      message_id: 44,
      from: { id: 1 },
      forum_topic_created: { name: 'Язык' },
    };
    for (const [messageId, text] of [
      [100, 'Баласи, исправь:\n1. первый — перевод А'],
      [101, '2. второй — перевод Б'],
      [102, 'Готово 2.'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: {
          message_id: messageId,
          text,
          from: ctx.from,
          message_thread_id: 44,
          is_topic_message: true,
          reply_to_message: topicRoot,
        },
      } as any);
    }
    expect(telegramService.addMessage).not.toHaveBeenCalled();
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    expect(
      (openaiService.processBotMention as jest.Mock).mock.calls[0][4]
        .requestItems,
    ).toEqual([1, 2]);
  });

  it('still ignores an explicit reply to another participant inside a topic', async () => {
    const { update, ctx, openaiService, telegramService } =
      makeUpdate('Elvardi');
    const topic = { message_thread_id: 44, is_topic_message: true };
    await update.onText({
      ...ctx,
      message: {
        message_id: 100,
        text: 'Баласи, исправь:\n1. первый — перевод А',
        from: ctx.from,
        ...topic,
        reply_to_message: { message_id: 44, from: { id: 1 } },
      },
    } as any);
    await update.onText({
      ...ctx,
      message: {
        message_id: 101,
        text: 'Готово',
        from: ctx.from,
        ...topic,
        reply_to_message: { message_id: 90, from: { id: 900 } },
      },
    } as any);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(telegramService.addMessage).toHaveBeenCalledTimes(1);
    expect(telegramService.recordBotEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        messageId: 101,
        route: 'chat',
        detail: expect.stringContaining('ответ на сообщение #90'),
      }),
    );
  });

  it('collects list continuations replying to the same message as the addressed first part', async () => {
    const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
    const source = { message_id: 90, from: { id: 77 } };
    for (const [messageId, text] of [
      [100, 'Баласи, исправь:\n1. первый — перевод А'],
      [101, '2. второй — перевод Б'],
      [102, 'Готово 2'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: {
          message_id: messageId,
          text,
          from: ctx.from,
          message_thread_id: 44,
          reply_to_message: source,
        },
      } as any);
    }
    expect(requests[0].parts).toHaveLength(2);
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    expect(
      (openaiService.processBotMention as jest.Mock).mock.calls[0][4]
        .requestItems,
    ).toEqual([1, 2]);
  });

  it('passes all five sparse batches to the model when their replies share a source', async () => {
    const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
    const omitted = new Set([3, 6, 7, 9, 16, 30, 34, 36, 47, 48, 90, 95]);
    const numbers = Array.from({ length: 100 }, (_, i) => i + 1).filter(
      (number) => !omitted.has(number),
    );
    const parts = [
      [1, 29],
      [31, 46],
      [49, 68],
      [69, 89],
      [91, 100],
    ].map(([first, last], index) => ({
      message_id: 100 + index,
      text:
        (index === 0 ? 'Баласи, исправь:\n' : '') +
        numbers
          .filter((number) => number >= first && number <= last)
          .map((number) => `${number}. слово ${number} — перевод ${number}`)
          .join('\n'),
    }));
    // Later parts may reach the collector out of order.
    for (const message of [parts[0], parts[2], parts[1], parts[4], parts[3]]) {
      await update.onText({
        ...ctx,
        message: {
          ...message,
          from: ctx.from,
          reply_to_message: { message_id: 90, from: { id: 77 } },
        },
      } as any);
    }
    expect(requests[0].parts).toHaveLength(5);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    await update.onText({
      ...ctx,
      message: {
        message_id: 105,
        text: 'Готово, только перечисленные пункты.',
        from: ctx.from,
      },
    } as any);
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
    expect(call[4].requestItems).toEqual(numbers);
    expect(call[4].requestItems).toHaveLength(88);
    for (const part of parts) expect(call[0]).toContain(part.text);
  });

  it.each([
    { text: 'Спасибо', source: 90, userId: 42, thread: 44 },
    {
      text: '@AAlxnv, обсудим:\n2. второй — Б',
      source: 90,
      userId: 42,
      thread: 44,
    },
    { text: '2. второй — Б', source: 91, userId: 42, thread: 44 },
    { text: '2. второй — Б', source: 90, userId: 43, thread: 44 },
    { text: '2. второй — Б', source: 90, userId: 42, thread: 45 },
  ])(
    'keeps unrelated messages out of a reply-linked list: %j',
    async (input) => {
      const { update, ctx, requests, openaiService } = makeUpdate('Elvardi');
      await update.onText({
        ...ctx,
        message: {
          message_id: 100,
          text: 'Баласи, исправь:\n1. первый — А',
          from: ctx.from,
          message_thread_id: 44,
          reply_to_message: { message_id: 90, from: { id: 77 } },
        },
      } as any);
      const from = { ...ctx.from, id: input.userId };
      await update.onText({
        ...ctx,
        from,
        message: {
          message_id: 101,
          text: input.text,
          from,
          message_thread_id: input.thread,
          reply_to_message: { message_id: input.source, from: { id: 77 } },
        },
      } as any);
      expect(requests).toHaveLength(1);
      expect(requests[0].parts).toHaveLength(1);
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
    },
  );

  it('shows recent decisions for the current topic with /botlog', async () => {
    const { update, ctx, telegramService } = makeUpdate('AAlxnv');
    (telegramService.getBotEvents as jest.Mock).mockResolvedValueOnce([
      {
        createdAt: new Date('2026-10-20T10:15:53Z'),
        username: 'Elvardi',
        messageId: 57820,
        preview: 'Готово 100.',
        route: 'chat',
        detail: 'нет обращения к боту',
      },
    ]);
    await (update as any).onBotLog({
      ...ctx,
      message: { text: '/botlog 5', message_thread_id: 11232 },
    } as any);
    expect(telegramService.getBotEvents).toHaveBeenCalledWith(-100, 11232, 5);
    const text = (ctx.reply as jest.Mock).mock.calls[0][0];
    expect(text).toContain('13:15');
    expect(text).toContain('@Elvardi');
    expect(text).toContain('«Готово 100.»');
    expect(text).toContain('обычное сообщение: нет обращения к боту');
  });

  describe('list manager', () => {
    const edik = { id: 7, username: 'Elvardi' };
    const katya = { id: 8, username: 'ekaterina_karaasheva' };
    const botInfo = { id: 900, username: 'balasi_bot' };
    const send = (
      update: TelegramUpdate,
      ctx: any,
      from: any,
      messageId: number,
      text: string,
      replyTo: any = { message_id: 44, from: { id: 1 } },
    ) =>
      update.onText({
        ...ctx,
        from,
        botInfo,
        message: {
          message_id: messageId,
          text,
          from,
          message_thread_id: 44,
          is_topic_message: true,
          reply_to_message: replyTo,
        },
      } as any);

    it('finishes the only other open list with a plain «Готово»', async () => {
      const { update, ctx, openaiService } = makeUpdate('AAlxnv');
      await send(update, ctx, edik, 100, 'Баласи, исправь:\n1. первый — А');
      await send(update, ctx, edik, 101, '2. второй — Б');
      await send(update, ctx, ctx.from, 102, 'Готово 2.');
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
      const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
      expect(call[0]).toContain('1. первый — А');
      expect(call[4].requestItems).toEqual([1, 2]);
    });

    it('selects the list by replying to its author and adds missing items', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('AAlxnv');
      await send(
        update,
        ctx,
        edik,
        100,
        'Баласи, исправь:\n1. А — а\n3. В — в',
      );
      await send(update, ctx, katya, 101, 'Баласи, исправь:\n1. другой — Б');
      await send(update, ctx, ctx.from, 102, 'Готово 3');
      expect(ctx.reply).toHaveBeenLastCalledWith(
        expect.stringContaining('несколько списков'),
        expect.anything(),
      );
      const toEdik = { message_id: 100, from: edik };
      await send(update, ctx, ctx.from, 103, '2. Б', toEdik);
      expect(ctx.reply).toHaveBeenLastCalledWith(
        expect.stringContaining(
          'Список @Elvardi: Получено частей: 2, пунктов: 3',
        ),
        expect.anything(),
      );
      await send(update, ctx, ctx.from, 104, 'Готово 3', toEdik);
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
      expect(
        (openaiService.processBotMention as jest.Mock).mock.calls[0][4]
          .requestItems,
      ).toEqual([1, 2, 3]);
      expect(requests[1].parts).toHaveLength(1);
    });

    it('keeps a manager reply without a list command as discussion', async () => {
      const { update, ctx, requests, telegramService } = makeUpdate('AAlxnv');
      await send(update, ctx, edik, 100, 'Баласи, исправь:\n1. первый — А');
      await send(update, ctx, ctx.from, 101, 'напишите ещё раз', {
        message_id: 100,
        from: edik,
      });
      expect(requests[0].parts).toHaveLength(1);
      expect(telegramService.addMessage).toHaveBeenCalledTimes(1);
    });

    it('does not let other participants finish someone else’s list', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
      await send(update, ctx, katya, 100, 'Баласи, исправь:\n1. первый — А');
      await send(update, ctx, ctx.from, 101, 'Готово 1');
      await send(update, ctx, ctx.from, 102, 'Готово 1', {
        message_id: 100,
        from: katya,
      });
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
      expect(requests).toHaveLength(1);
      expect(requests[0].status).toBe('collecting');
    });

    const question = 'Не нашёл запись для пункта 2. Уточните написание.';
    const askQuestion = async (update: TelegramUpdate, ctx: any) => {
      const mention = ctx.openaiService.processBotMention as jest.Mock;
      mention.mockResolvedValueOnce({ action: 'reply', message: question });
      await send(
        update,
        ctx,
        edik,
        100,
        'Баласи, исправь:\n1. А — а\n2. Б — б',
      );
      await send(update, ctx, edik, 101, 'Готово 2');
      expect(mention).toHaveBeenCalledTimes(1);
    };
    const toQuestion = { message_id: 500, from: botInfo, text: question };

    it.each([
      ['the author', edik, 'ответ на вопрос бота'],
      [
        'the list manager',
        { id: 42, username: 'AAlxnv' },
        'Список @Elvardi: ответ на вопрос бота',
      ],
    ])(
      'treats a reply by %s to the bot question as its answer without an address',
      async (_who, from, prefix) => {
        const { update, ctx, openaiService, requests, telegramService } =
          makeUpdate('AAlxnv');
        (ctx as any).openaiService = openaiService;
        (ctx.telegram as any).getChatMember = jest.fn(async () => ({
          user: edik,
        }));
        await askQuestion(update, ctx);
        expect(requests[0].question).toBe(question);
        await send(update, ctx, from, 102, 'делай что можешь', toQuestion);
        const calls = (openaiService.processBotMention as jest.Mock).mock.calls;
        expect(calls).toHaveLength(2);
        expect(calls[1][0]).toContain('Уточнение редактора:\nделай что можешь');
        expect(calls[1][4].clarificationQuestion).toBe(question);
        expect(telegramService.recordBotEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            messageId: 102,
            route: 'draft',
            detail: expect.stringMatching(new RegExp(`^${prefix}`)),
          }),
        );
      },
    );

    it('reads a numbered answer to the bot question as a clarification, not items 1 and 2', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
      (ctx as any).openaiService = openaiService;
      await askQuestion(update, ctx);
      const answer =
        '1) Нужно сначала исправить/добавить «тûчûш».\n\n2) В словаре есть слово "Авас" со значением Перевода - "1) настроение;" и примером "авасынан этмах — делать с настроением", в этом слове пример «авасынан этмах» нужно исправить на «авасынан êтмах».';
      await send(update, ctx, edik, 102, answer, toQuestion);
      const calls = (openaiService.processBotMention as jest.Mock).mock.calls;
      expect(calls).toHaveLength(2);
      expect(calls[1][0]).toContain('1. А — а\n2. Б — б');
      expect(calls[1][0]).toContain(`Уточнение редактора:\n${answer}`);
      expect(calls[1][4].requestItems).toEqual([1, 2]);
      expect(requests[0].parts.at(-1)).toMatchObject({
        messageId: 102,
        clarification: true,
      });
      // Only the list itself was acknowledged as a part.
      expect(
        (ctx.reply as jest.Mock).mock.calls.filter(([text]) =>
          String(text).startsWith('Получено частей'),
        ),
      ).toHaveLength(1);
    });

    it('keeps a rejected list ready and accepts a plain reply to the error', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('AAlxnv');
      (ctx as any).openaiService = openaiService;
      (ctx.telegram as any).getChatMember = jest.fn(async () => ({
        user: edik,
      }));
      await askQuestion(update, ctx);
      const plan = {
        action: 'dictionary_actions',
        operations: [
          { type: 'keep_word', word: 'а', sourceItem: 1 },
          { type: 'delete_word', word: 'б', sourceItem: 2 },
        ],
        snapshots: [],
      };
      jest
        .spyOn((update as any).dictionaryRequests, 'commit')
        .mockRejectedValue(
          new DictionaryPlanError(
            'Пункт 2 («б»): Не нашёл запись «б».',
            'Операция №2 не выполнена.',
          ),
        );
      (openaiService.processBotMention as jest.Mock).mockImplementationOnce(
        async (...args: any[]) => {
          await args[4].savePlan(plan);
          return plan;
        },
      );
      await send(update, ctx, ctx.from, 102, 'делай что можешь', toQuestion);

      const notice = (ctx.reply as jest.Mock).mock.calls.at(-1)[0];
      expect(notice).toBe(
        'Ничего не изменено. Пункт 2 («б»): Не нашёл запись «б».\n\nСписок сохранён. Ответь на это сообщение, например что сделать с этим пунктом, и я проверю весь список заново.',
      );
      expect(requests[0].status).toBe('ready');
      expect(requests[0].question).toBe(`${question}\n\n${notice}`);

      await send(update, ctx, edik, 103, 'пропусти его', {
        message_id: 501,
        from: botInfo,
        text: notice,
      });
      const calls = (openaiService.processBotMention as jest.Mock).mock.calls;
      expect(calls).toHaveLength(3);
      expect(calls[2][0]).toContain('Уточнение редактора:\nпропусти его');
      expect(calls[2][4].clarificationQuestion).toContain(notice);
    });

    const runList = async (
      update: TelegramUpdate,
      ctx: any,
      requests: any[],
    ) => {
      let sentId = 600;
      (ctx.reply as jest.Mock).mockImplementation(async (text: string) => ({
        message_id: ++sentId,
        text,
        date: 0,
        from: botInfo,
      }));
      jest
        .spyOn((update as any).dictionaryRequests, 'commit')
        .mockImplementation(async (request: any) => {
          requests[request.id - 1].status = 'applied';
          return { unchanged: false, words: [] };
        });
      const plan = {
        action: 'dictionary_actions',
        operations: [
          { type: 'delete_word', word: 'а', sourceItem: 1 },
          {
            type: 'keep_word',
            word: 'б',
            reason: 'Удалить «б» или оставить?',
            sourceItem: 2,
          },
        ],
        snapshots: [],
      };
      (ctx.openaiService.processBotMention as jest.Mock).mockImplementationOnce(
        async (...args: any[]) => {
          await args[4].savePlan(plan);
          return plan;
        },
      );
      await send(
        update,
        ctx,
        edik,
        100,
        'Баласи, исправь:\n1. А — а\n2. Б — б',
      );
      await send(update, ctx, edik, 101, 'Готово');
    };
    const openQuestions =
      'Остальное сохранено. Не сделаны пункты: 2.\n• пункт 2, «б»: Удалить «б» или оставить?\n\nОтветь на это сообщение одним ответом сразу по всем пунктам, и я доделаю только их. Если пункт не нужен, напиши «пропусти».';

    it('saves clear items and asks about the rest in one message', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
      (ctx as any).openaiService = openaiService;
      await runList(update, ctx, requests);

      const texts = (ctx.reply as jest.Mock).mock.calls.map(([text]) => text);
      expect(texts.slice(-2)).toEqual([
        '✅ Изменения сохранены.',
        openQuestions,
      ]);
      expect(requests[0].status).toBe('applied');
      expect(requests[1]).toMatchObject({
        status: 'ready',
        scope: requests[0].scope,
        question: openQuestions,
        parts: [
          {
            text: 'Баласи, исправь:\n2. Б — б',
            addressed: true,
            carried: true,
          },
        ],
      });
      expect(requests[1].firstMessageId).toBe(requests[1].parts[0].messageId);
    });

    it('continues only the open items when the editor answers their message', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
      (ctx as any).openaiService = openaiService;
      await runList(update, ctx, requests);
      const asked = requests[1].parts[0].messageId;
      // A numbered answer is still an answer, not a new list.
      // Telegram numbers messages in order: the answer comes after the question.
      await send(update, ctx, edik, 700, '2. Б — удали', {
        message_id: asked,
        from: botInfo,
        text: openQuestions,
      });
      const calls = (openaiService.processBotMention as jest.Mock).mock.calls;
      expect(calls).toHaveLength(2);
      expect(calls[1][4].requestItems).toEqual([2]);
      expect(calls[1][0]).toContain('2. Б — б');
      expect(calls[1][0]).not.toContain('1. А — а');
      expect(calls[1][0]).toContain('Уточнение редактора:\n2. Б — удали');
      expect(calls[1][4].clarificationQuestion).toBe(openQuestions);
    });

    it('closes the open items when the editor starts a new list', async () => {
      const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
      (ctx as any).openaiService = openaiService;
      await runList(update, ctx, requests);
      await send(update, ctx, edik, 102, 'Баласи, исправь:\n1. В — в');
      expect(requests[1].status).toBe('cancelled');
      expect(requests[2]).toMatchObject({ status: 'collecting' });
      expect((ctx.reply as jest.Mock).mock.calls.at(-1)[0]).toBe(
        'Вопросы по пунктам 2 прошлого списка закрыты без изменений. Получено частей: 1, пунктов: 1. Словарь пока не изменён. Пришли продолжение, затем «Готово» (можно «Готово 100» для проверки количества).',
      );
    });

    it('ignores a reply to the list question from another participant', async () => {
      const { update, ctx, openaiService, telegramService } =
        makeUpdate('AAlxnv');
      (ctx as any).openaiService = openaiService;
      await askQuestion(update, ctx);
      await send(update, ctx, katya, 102, 'делай что можешь', toQuestion);
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
      expect(telegramService.addMessage).toHaveBeenCalledTimes(1);
    });

    it('passes records named at the start of list items to the model', async () => {
      const { update, ctx, openaiService, dictionaryService } =
        makeUpdate('AAlxnv');
      const broken = {
        word: 'айте иях- давай',
        translation: 'те) пойдём кушать',
      };
      (dictionaryService.inspectRecords as jest.Mock).mockImplementationOnce(
        async (words: string[]) =>
          words.map((word) => ({
            word: word.toLowerCase(),
            version: 'v1',
            record: word === broken.word ? broken : null,
          })),
      );
      await send(
        update,
        ctx,
        edik,
        100,
        'Баласи, исправь:\n1. нет такого — а\n2. айте иях- давай — те) пойдём кушать, комментарий – перенести как пример',
      );
      await send(update, ctx, edik, 101, 'Готово 2');
      expect(dictionaryService.inspectRecords).toHaveBeenCalledWith([
        'нет такого',
        'айте иях- давай',
      ]);
      const options = (openaiService.processBotMention as jest.Mock).mock
        .calls[0][4];
      expect(options.listRecords).toEqual([
        { item: 2, word: 'айте иях- давай', version: 'v1', record: broken },
      ]);
    });
  });

  it('ignores a message to another person while collecting a correction list', async () => {
    const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
    for (const [messageId, text] of [
      [100, 'Баласи, исправь:\n1. первый — перевод А'],
      [101, '@AAlxnv, Стас, посмотри, что хочет бот?'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: { message_id: messageId, text, from: ctx.from },
      } as any);
    }
    expect(ctx.reply).toHaveBeenCalledTimes(1);
    expect(requests[0].parts).toHaveLength(1);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
  });

  it('does not join a reply chain without an explicit bot address', async () => {
    const { update, ctx, openaiService } = makeUpdate();
    await update.onText({
      ...ctx,
      botInfo: { id: 900, username: 'balasi_bot' },
      message: {
        message_id: 100,
        text: 'Спасибо, теперь понятно',
        from: ctx.from,
        reply_to_message: { message_id: 99, from: { id: 900 } },
      },
    } as any);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it('does not collect a discussion list posted as a reply to the bot', async () => {
    const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
    const botInfo = { id: 900, username: 'balasi_bot' };
    const discussion =
      'В порядке обсуждения направляю свои комментарии.\n' +
      '1. первый — перевод А, комментарий — добавить значение\n' +
      '2. второй — перевод Б, комментарий — оставить';
    await update.onText({
      ...ctx,
      botInfo,
      message: {
        message_id: 100,
        text: discussion,
        from: ctx.from,
        reply_to_message: { message_id: 99, from: botInfo },
      },
    } as any);
    expect(requests).toHaveLength(0);
    expect(ctx.reply).not.toHaveBeenCalled();
    expect(openaiService.processBotMention).not.toHaveBeenCalled();

    for (const [id, text] of [
      [101, 'Баласи, исправь:\n1. первый — перевод А'],
      [102, '2. второй — перевод Б'],
      [103, 'Готово 2'],
    ] as const) {
      await update.onText({
        ...ctx,
        botInfo,
        message: { message_id: id, text, from: ctx.from },
      } as any);
    }
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
    expect(call[0]).not.toContain('В порядке обсуждения');
    expect(call[4].requestItems).toEqual([1, 2]);
  });

  it.each([
    ['Спасибо', 77],
    ['1. Предлагаю обсудить завтра', 77],
    ['Готово', 77],
    ['Отмени список', 77],
    ['Спасибо', 900],
    ['1. Предлагаю обсудить завтра', 900],
  ])(
    'ignores an unrelated reply during collection: %s to %s',
    async (text, senderId) => {
      const { update, ctx, requests, openaiService } = makeUpdate('Elvardi');
      const botInfo = { id: 900, username: 'balasi_bot' };
      await update.onText({
        ...ctx,
        botInfo,
        message: {
          message_id: 100,
          text: 'Баласи, исправь:\n1. первый — перевод А',
          from: ctx.from,
        },
      } as any);
      await update.onText({
        ...ctx,
        botInfo,
        message: {
          message_id: 101,
          text,
          from: ctx.from,
          reply_to_message: { message_id: 99, from: { id: senderId } },
        },
      } as any);
      expect(requests[0].parts).toHaveLength(1);
      expect(requests[0].status).toBe('collecting');
      expect(ctx.reply).toHaveBeenCalledTimes(1);
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
    },
  );

  it('accepts a continuation replying to a collected part and completion replying to the bot', async () => {
    const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
    const botInfo = { id: 900, username: 'balasi_bot' };
    for (const message of [
      {
        message_id: 100,
        text: 'Баласи, исправь:\n1. первый — перевод А',
      },
      {
        message_id: 101,
        text: '2. второй — перевод Б',
        reply_to_message: { message_id: 100, from: ctx.from },
      },
      {
        message_id: 102,
        text: 'Готово 2',
        reply_to_message: { message_id: 99, from: botInfo },
      },
    ]) {
      await update.onText({
        ...ctx,
        botInfo,
        message: { ...message, from: ctx.from },
      } as any);
    }
    expect(requests[0].parts).toHaveLength(2);
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    expect(
      (openaiService.processBotMention as jest.Mock).mock.calls[0][4]
        .requestItems,
    ).toEqual([1, 2]);
  });

  it('recovers the already received 100-item list from a legacy draft polluted by discussion', async () => {
    const { update, ctx, requests, openaiService } = makeUpdate('Elvardi');
    const discussion = Array.from(
      { length: 98 },
      (_, index) => `${index + 1}. слово ${index + 1} — обсуждаемый перевод`,
    ).join('\n');
    const corrections = Array.from(
      { length: 100 },
      (_, index) => `${index + 1}. слово ${index + 1} — согласованный перевод`,
    );
    const parts = [
      {
        messageId: 100,
        text: `В порядке обсуждения направляю комментарии.\n${discussion}`,
      },
      { messageId: 101, text: 'Это обсуждение, к боту я не обращался.' },
      {
        messageId: 102,
        text: `Баласи, исправь:\n${corrections.slice(0, 50).join('\n')}`,
      },
      { messageId: 103, text: corrections.slice(50).join('\n') },
      { messageId: 104, text: '@AAlxnv, Стас, посмотри, что хочет бот?' },
    ];
    requests.push({
      id: 1,
      scope: '-100:0:42',
      firstMessageId: 100,
      status: 'collecting',
      revision: 5,
      question: null,
      parts,
    });
    await update.onText({
      ...ctx,
      message: { message_id: 105, text: 'Готово 100', from: ctx.from },
    } as any);
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
    expect(call[4].requestItems).toEqual(
      Array.from({ length: 100 }, (_, index) => index + 1),
    );
    expect(call[0]).not.toContain('обсуждаемый перевод');
    expect(call[0]).not.toContain('Стас');
    for (const line of corrections) expect(call[0]).toContain(line);
    expect(requests[0].parts).toEqual(parts);
    expect(ctx.reply).toHaveBeenCalledWith(
      'Проверяю список, пунктов: 100. Это займёт несколько минут, результат пришлю сюда.',
      { reply_parameters: { message_id: 105 } },
    );
  });

  it('counts identical overlapping items once without asking to resend the list', async () => {
    const { update, ctx, openaiService } = makeUpdate('Elvardi');
    for (const [messageId, text] of [
      [100, 'Баласи, исправь:\n1. первый — перевод А\n2. второй — перевод Б'],
      [101, '2. второй — перевод Б\n3. третий — перевод В'],
      [102, 'Готово 3'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: { message_id: messageId, text, from: ctx.from },
      } as any);
    }
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
    expect(call[4].requestItems).toEqual([1, 2, 3]);
    expect(call[0].match(/2\. второй/g)).toHaveLength(1);
  });

  it('asks only about conflicting items and accepts a targeted correction without cancelling', async () => {
    const { update, ctx, dictionaryService, openaiService } =
      makeUpdate('Elvardi');
    for (const [messageId, text] of [
      [100, 'Баласи, исправь:\n1. первый — перевод А\n2. второй — перевод В'],
      [101, '1. первый — перевод Б'],
      [102, 'Готово'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: { message_id: messageId, text, from: ctx.from },
      } as any);
    }
    expect(ctx.reply).toHaveBeenLastCalledWith(
      expect.stringContaining('Разные варианты пунктов: 1.'),
      expect.anything(),
    );
    expect(ctx.reply.mock.calls.at(-1)[0]).not.toContain('Отмени список');
    expect(ctx.reply.mock.calls.at(-1)[0]).toContain(
      'Остальной список сохранён',
    );
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(dictionaryService.applyActions).not.toHaveBeenCalled();
    for (const [messageId, text] of [
      [103, 'Баласи, исправь:\n1. первый — верный перевод'],
      [104, 'Готово 2'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: { message_id: messageId, text, from: ctx.from },
      } as any);
    }
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
    expect(call[4].requestItems).toEqual([1, 2]);
    expect(call[0]).toContain('1. первый — верный перевод');
    expect(call[0]).toContain('2. второй — перевод В');
    expect(call[0]).not.toContain('перевод А');
    expect(call[0]).not.toContain('перевод Б');
  });

  it.each(['@balasi_bot', '@BALASI_BOT,'])(
    'answers the exact bot username: %s',
    async (mention) => {
      const { update, ctx, openaiService } = makeUpdate();
      await update.onText({
        ...ctx,
        botInfo: { id: 900, username: 'balasi_bot' },
        message: { message_id: 100, text: `${mention} помоги`, from: ctx.from },
      } as any);
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    },
  );

  it('does not mistake another username with the same prefix for the bot', async () => {
    const { update, ctx, openaiService } = makeUpdate();
    await update.onText({
      ...ctx,
      botInfo: { id: 900, username: 'balasi_bot' },
      message: {
        message_id: 100,
        text: '@balasi_bot_other посмотри',
        from: ctx.from,
      },
    } as any);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it('answers a separate explicit question without appending it to a draft', async () => {
    const { update, ctx, requests, openaiService } = makeUpdate('Elvardi');
    for (const [messageId, text] of [
      [100, 'Баласи, исправь:\n1. первый — перевод А'],
      [101, 'Баласи, что значит ширин?'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: { message_id: messageId, text, from: ctx.from },
      } as any);
    }
    expect(requests[0].parts).toHaveLength(1);
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, что значит ширин?',
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('keeps split requests separate by sender and topic, and checks the count when given', async () => {
    const { update, ctx, openaiService, requests } = makeUpdate('Elvardi');
    for (const [id, text, sender, thread] of [
      [100, 'Баласи, исправь:\n1. первый — А', 42, 44],
      [101, 'Баласи, исправь:\n1. другой — Б', 43, 44],
      [102, 'Баласи, исправь:\n1. третья тема — В', 42, 45],
      [103, '3. третий — Г', 42, 44],
      [104, 'Готово 3', 42, 44],
    ] as const) {
      const from = { ...ctx.from, id: sender };
      await update.onText({
        ...ctx,
        from,
        message: { message_id: id, text, from, message_thread_id: thread },
      } as any);
    }
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(requests).toHaveLength(3);
    expect(ctx.reply).toHaveBeenLastCalledWith(
      expect.stringContaining('Не хватает номеров: 2'),
      expect.anything(),
    );
  });

  it('keeps text following the word готово and counts indented list items', async () => {
    const { update, ctx, openaiService } = makeUpdate('Elvardi');
    const parts = [
      'Баласи, исправь:\n1. первый — А',
      'Готово, вот последний пункт:\n    2. второй — Б',
    ];
    for (const [index, text] of parts.entries())
      await update.onText({
        ...ctx,
        message: { message_id: 100 + index, text, from: ctx.from },
      } as any);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    await update.onText({
      ...ctx,
      message: { message_id: 102, text: 'Готово 2', from: ctx.from },
    } as any);
    const call = (openaiService.processBotMention as jest.Mock).mock.calls[0];
    expect(call[0]).toContain(parts[1]);
    expect(call[4].requestItems).toEqual([1, 2]);
  });

  it.each(['Готово', 'Готово, только перечисленные пункты'])(
    'accepts gaps in numbering with «%s», keeping original item numbers',
    async (finish) => {
      const { update, ctx, openaiService } = makeUpdate('Elvardi');
      for (const [index, text] of [
        'Баласи, исправь:\n27. первый — А\n51. второй — Б',
        finish,
      ].entries()) {
        await update.onText({
          ...ctx,
          message: { message_id: 100 + index, text, from: ctx.from },
        } as any);
      }
      expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
      expect(
        (openaiService.processBotMention as jest.Mock).mock.calls[0][4]
          .requestItems,
      ).toEqual([27, 51]);
    },
  );

  it('retains a full request through clarification and does not apply an incomplete model plan', async () => {
    const { update, ctx, openaiService, dictionaryService, requests } =
      makeUpdate('Elvardi');
    const commit = jest.spyOn((update as any).dictionaryRequests, 'commit');
    for (const [id, text] of [
      [100, 'Баласи, исправь:\n1. первый — А\n2. второй — Б'],
      [101, 'Готово'],
    ] as const) {
      await update.onText({
        ...ctx,
        message: { message_id: id, text, from: ctx.from },
      } as any);
    }
    expect(requests[0].status).toBe('ready');
    openaiService.processBotMention.mockResolvedValueOnce({
      action: 'dictionary_actions',
      operations: [{ type: 'delete_word', word: 'первый', sourceItem: 1 }],
      snapshots: [],
    } as any);
    await update.onText({
      ...ctx,
      message: {
        message_id: 102,
        text: 'Баласи, второе слово — второй',
        from: ctx.from,
      },
    } as any);
    const sent = (openaiService.processBotMention as jest.Mock).mock.calls.at(
      -1,
    )[0];
    expect(sent).toContain('1. первый — А');
    expect(sent).toContain('2. второй — Б');
    expect(sent).toContain('Уточнение редактора:');
    expect(commit).not.toHaveBeenCalled();
    expect(dictionaryService.applyActions).not.toHaveBeenCalled();
    expect(requests[0].status).toBe('ready');
    expect(ctx.reply).toHaveBeenLastCalledWith(
      expect.stringContaining('не разобраны пункты 2'),
    );
  });

  it.each([
    'Баласи, исправь:\n1. аваралых этмах — бездельничать, комментарий - заниматься ерундой; не имеет самостоятельного значения, необходимо перенести как пример слова аваралых\n2. авара дурмах — бездельничать (гл.), комментарий - не имеет самостоятельного значения, необходимо перенести как пример слова авара',
    'Баласи, перенеси «авара дурмах» в запись «авара» как пример к значению 1.',
    'Баласи, добавь вариант перевода: Аваралых - 3) ерунда.',
    'Баласи, авара дурмах пусть будет примером у авара, там где бездельник',
    'Баласи, исправь: аванс — удалить',
    'Баласи, слово «удалить» переведи как «позмах» и внеси в словарь',
  ])('sends arbitrary dictionary wording to the model: %s', async (text) => {
    const { update, ctx, dictionaryService, openaiService } =
      makeUpdate('Elvardi');
    await (update as any).handleBotMention(ctx, text, 'Elvardi', 123, null);
    expect(
      (openaiService.processBotMention as jest.Mock).mock.calls[0][0],
    ).toBe(text);
    expect(dictionaryService.applyActions).not.toHaveBeenCalled();
    expect(dictionaryService.upsertWord).not.toHaveBeenCalled();
    expect(dictionaryService.updateWord).not.toHaveBeenCalled();
    expect(dictionaryService.deleteWords).not.toHaveBeenCalled();
  });

  it('saves a multi-item model plan once with actual sender identity', async () => {
    const { update, ctx, dictionaryService, openaiService } =
      makeUpdate('Elvardi');
    const operations = [
      {
        type: 'move_example',
        word: 'аваралых этмах',
        target: 'аваралых',
        sense: 3,
        translation: 'заниматься ерундой',
      },
      { type: 'move_example', word: 'авара дурмах', target: 'авара', sense: 1 },
    ];
    const snapshots = [{ word: 'авара', version: 'read-version' }];
    openaiService.processBotMention.mockResolvedValueOnce({
      action: 'dictionary_actions',
      operations,
      snapshots,
    } as any);
    await (update as any).handleBotMention(
      ctx,
      'Баласи, исправь оба пункта',
      'spoofed-editor',
      123,
      77,
    );
    expect(dictionaryService.applyActions).toHaveBeenCalledTimes(1);
    expect(dictionaryService.applyActions).toHaveBeenCalledWith(
      operations,
      expect.objectContaining({
        userId: 42,
        username: 'Elvardi',
        chatId: -100,
        messageId: 123,
        threadId: 77,
        canRemoveEntry: true,
      }),
      snapshots,
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Изменения сохранены'),
      expect.anything(),
    );
    expect(ctx.reply).toHaveBeenCalledTimes(2);
    expect(ctx.reply).toHaveBeenNthCalledWith(
      1,
      [
        '↪️ Перенос в примеры выполнен:',
        '• «аваралых этмах» → «аваралых», значение 3.',
        '• «авара дурмах» → «авара», значение 1.',
        '',
        'Перенесённые выражения больше не показываются отдельными строками в словаре. История сохранена.',
      ].join('\n'),
      { reply_parameters: { message_id: 123 } },
    );
    expect(ctx.reply.mock.calls[1][0]).not.toContain('Перенос');
    expect(ctx.reply.mock.calls[1][0]).toContain('аваралых');
    expect(ctx.reply.mock.calls[1][0]).toContain('авара');
  });

  it('does not announce a new transfer when replaying a completed command', async () => {
    const { update, ctx, dictionaryService, openaiService } =
      makeUpdate('Elvardi');
    openaiService.processBotMention.mockResolvedValueOnce({
      action: 'dictionary_actions',
      operations: [
        {
          type: 'move_example',
          word: 'авара дурмах',
          target: 'авара',
          sense: 1,
        },
      ],
      snapshots: [],
    } as any);
    dictionaryService.applyActions.mockResolvedValueOnce({
      unchanged: true,
      words: [
        {
          word: 'авара',
          translation: 'бездельник',
          status: 'active',
          kind: 'word',
        },
      ],
    });
    await (update as any).handleBotMention(
      ctx,
      'Баласи, перенеси выражение',
      'Elvardi',
      123,
      null,
    );
    expect(ctx.reply).toHaveBeenCalledTimes(1);
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Эта команда уже выполнена.'),
      { reply_parameters: { message_id: 123 } },
    );
    expect(ctx.reply.mock.calls[0][0]).not.toContain('Перенос');
  });

  it.each([
    { message: { forward_origin: { type: 'user' } } },
    { message: { forward_from: { username: 'Elvardi' } } },
    { message: { sender_chat: { id: -100 } } },
    { from: { id: 42, username: 'Elvardi', is_bot: true } },
  ])(
    'prevents model-proposed mutations from forwarded or anonymous messages: %j',
    async (overrides) => {
      const { update, ctx, dictionaryService, openaiService } =
        makeUpdate('Elvardi');
      Object.assign(ctx, overrides);
      openaiService.processBotMention.mockResolvedValueOnce({
        action: 'dictionary_actions',
        operations: [{ type: 'delete_word', word: 'авария' }],
        snapshots: [],
      } as any);
      await (update as any).handleBotMention(
        ctx,
        'Баласи, удали аварию',
        'Elvardi',
        123,
        null,
      );
      expect(dictionaryService.applyActions).not.toHaveBeenCalled();
      expect(openaiService.processBotMention).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ readOnly: true }),
      );
    },
  );

  it('asks the model’s specific clarification without applying half a list', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    openaiService.processBotMention.mockResolvedValueOnce({
      action: 'reply',
      message:
        'К какому значению «авара» привязать пример: 1) бездельник или 2) лентяй?',
    });
    await (update as any).handleBotMention(
      ctx,
      'Баласи, перенеси оба выражения в примеры',
      'AAlxnv',
      123,
      null,
    );
    expect(dictionaryService.applyActions).not.toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('К какому значению'),
      expect.anything(),
    );
  });

  it('reports a rejected batch without claiming that some changes were saved', async () => {
    const { update, ctx, dictionaryService, openaiService } =
      makeUpdate('Elvardi');
    openaiService.processBotMention.mockResolvedValueOnce({
      action: 'dictionary_actions',
      operations: [
        {
          type: 'move_example',
          word: 'авара дурмах',
          target: 'авара',
          sense: 1,
        },
      ],
      snapshots: [],
    } as any);
    dictionaryService.applyActions.mockRejectedValueOnce(
      new DictionaryContentError('Запись изменилась после чтения.'),
    );
    await (update as any).handleBotMention(
      ctx,
      'Баласи, исправь',
      'Elvardi',
      123,
      null,
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      'Ничего не изменено. Запись изменилась после чтения.',
    );
    expect(ctx.reply).toHaveBeenCalledTimes(1);
  });

  it('lets the model fix a rejected operation and reports only the saved result', async () => {
    const { update, ctx, dictionaryService, openaiService, telegramService } =
      makeUpdate('Elvardi');
    const wrong = [
      {
        type: 'set_example',
        word: 'авара',
        sense: 1,
        phrase: 'x',
        translation: 'y',
      },
    ];
    const fixed = [
      { type: 'move_example', word: 'авара дурмах', target: 'авара', sense: 1 },
    ];
    dictionaryService.applyActions
      .mockRejectedValueOnce(
        new DictionaryPlanError(
          '«авара»: Пример не найден однозначно в указанном значении.',
          'Операция №1 не выполнена: Пример не найден однозначно в указанном значении.',
        ),
      )
      .mockResolvedValueOnce({ unchanged: false, words: [] });
    (openaiService.processBotMention as jest.Mock).mockImplementationOnce(
      async (...args: any[]) => {
        const { savePlan } = args[4];
        await expect(
          savePlan({ operations: wrong, snapshots: [] }),
        ).resolves.toEqual(
          expect.objectContaining({
            detail: expect.stringContaining('Операция №1 не выполнена'),
          }),
        );
        await expect(
          savePlan({ operations: fixed, snapshots: [] }),
        ).resolves.toBeNull();
        return {
          action: 'dictionary_actions',
          operations: fixed,
          snapshots: [],
        };
      },
    );
    await (update as any).handleBotMention(
      ctx,
      'Баласи, исправь',
      'Elvardi',
      123,
      null,
    );
    expect(dictionaryService.applyActions).toHaveBeenCalledTimes(2);
    expect(ctx.reply).toHaveBeenCalledTimes(2);
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Перенос в примеры выполнен'),
      expect.anything(),
    );
    expect(ctx.reply).toHaveBeenLastCalledWith(
      '✅ Изменения сохранены.',
      expect.anything(),
    );
    expect(telegramService.recordBotEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        route: 'model',
        detail: expect.stringContaining('модель исправляет: Операция №1'),
      }),
    );
  });

  it('reports the last rejected operation when the model cannot fix it', async () => {
    const { update, ctx, dictionaryService, openaiService } =
      makeUpdate('Elvardi');
    const plan = {
      action: 'dictionary_actions',
      operations: [{ type: 'delete_word', word: 'авария', sourceItem: 3 }],
      snapshots: [],
    };
    dictionaryService.applyActions.mockRejectedValue(
      new DictionaryPlanError(
        'Пункт 3 («авария»): Не нашёл запись «авария».',
        'Операция №1 не выполнена.',
      ),
    );
    (openaiService.processBotMention as jest.Mock).mockImplementationOnce(
      async (...args: any[]) => {
        await args[4].savePlan(plan);
        return plan;
      },
    );
    await (update as any).handleBotMention(
      ctx,
      'Баласи, исправь',
      'Elvardi',
      123,
      null,
    );
    expect(dictionaryService.applyActions).toHaveBeenCalledTimes(1);
    expect(ctx.reply).toHaveBeenCalledWith(
      'Ничего не изменено. Пункт 3 («авария»): Не нашёл запись «авария».',
    );
    expect(ctx.reply).toHaveBeenCalledTimes(1);
  });

  it('lets the model handle a conversational leaderboard request', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    await (update as any).handleBotMention(
      ctx,
      'Баласи, покажи топ добавивших слова',
      'AAlxnv',
      123,
      null,
    );
    expect(dictionaryService.upsertWord).not.toHaveBeenCalled();
    expect(openaiService.processBotMention).toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('sends formatted noun plural rules for /rules', async () => {
    const { update, ctx } = makeUpdate();

    await update.onRules(ctx as any);

    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('<b>Множественное число существительных</b>'),
      { parse_mode: 'HTML' },
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('<pre>Âв    → Âвлâр'),
      { parse_mode: 'HTML' },
    );
    expect((ctx.reply as jest.Mock).mock.calls[0][0].length).toBeLessThan(4096);
    expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
  });

  it('configures text word review and sends a manual batch', async () => {
    const { update, ctx, wordReviewService } = makeUpdate();
    (ctx as any).from = { id: 1, username: 'AAlxnv' };

    (ctx as any).message = {
      text: '/setreviewchat',
      message_thread_id: 44,
    };
    await update.onSetReviewChat(ctx as any);

    expect(wordReviewService.setTarget).toHaveBeenCalledWith(
      -100,
      44,
      'AAlxnv',
    );
    expect(ctx.reply).not.toHaveBeenCalled();

    expect(wordReviewService.sendReviewBatch).toHaveBeenCalledWith({
      scheduled: true,
      chatId: -100,
      threadId: 44,
    });

    (ctx.reply as jest.Mock).mockClear();
    (ctx as any).message = { text: '/reviewnow', message_thread_id: 44 };
    await update.onReviewNow(ctx as any);

    expect(wordReviewService.sendReviewBatch).toHaveBeenLastCalledWith({
      extra: true,
      chatId: -100,
      threadId: 44,
    });
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it('pauses word delivery without clearing its settings', async () => {
    const { update, ctx, wordReviewService } = makeUpdate();
    (ctx as any).message = { text: '/stopreview', message_thread_id: 44 };
    await update.onStopReview(ctx as any);
    expect(wordReviewService.clearTarget).toHaveBeenCalledWith(-100, 44);
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it.each(['sent', 'not_due', 'no_words'])(
    'starts review silently when the result is %s',
    async (status) => {
      const { update, ctx, wordReviewService } = makeUpdate();
      ctx.message = { text: '/startreview', message_thread_id: 44 };
      wordReviewService.sendReviewBatch.mockResolvedValue({ status, count: 0 });
      await update.onStartReview(ctx as any);
      expect(wordReviewService.setTarget).toHaveBeenCalled();
      expect(wordReviewService.sendReviewBatch).toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
    },
  );

  it('reports a failed review delivery', async () => {
    const { update, ctx, wordReviewService } = makeUpdate();
    ctx.message = { text: '/reviewnow', message_thread_id: 44 };
    wordReviewService.sendReviewBatch.mockRejectedValue(new Error('offline'));
    await update.onReviewNow(ctx as any);
    expect(ctx.reply).toHaveBeenCalledWith(
      'Ошибка при отправке слов на проверку.',
    );
  });

  it.each(['sent', 'no_words'])(
    'finishes a manual delivery silently when the result is %s',
    async (status) => {
      const { update, ctx, wordReviewService } = makeUpdate();
      ctx.message = { text: '/reviewnow', message_thread_id: 44 };
      wordReviewService.sendReviewBatch.mockResolvedValue({
        status,
        count: status === 'sent' ? 100 : 0,
      });
      await update.onReviewNow(ctx as any);
      expect(wordReviewService.sendReviewBatch).toHaveBeenCalledWith({
        extra: true,
        chatId: -100,
        threadId: 44,
      });
      expect(ctx.reply).not.toHaveBeenCalled();
    },
  );

  it('sends an extra batch with the requested discussion deadline', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-10-30T06:45:00Z'));
    try {
      const { update, ctx, wordReviewService } = makeUpdate();
      ctx.message = { text: '/reviewnow 01.11', message_thread_id: 44 };
      wordReviewService.sendReviewBatch.mockResolvedValue({
        status: 'sent',
        count: 100,
      });
      await update.onReviewNow(ctx as any);
      expect(wordReviewService.sendReviewBatch).toHaveBeenCalledWith({
        extra: true,
        chatId: -100,
        threadId: 44,
        discussionEndsAt: new Date('2026-11-01T18:00:00Z'),
      });
      expect(ctx.reply).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not send a batch when the deadline cannot be read', async () => {
    const { update, ctx, wordReviewService } = makeUpdate();
    ctx.message = { text: '/reviewnow завтра', message_thread_id: 44 };
    await update.onReviewNow(ctx as any);
    expect(wordReviewService.sendReviewBatch).not.toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('/reviewnow 01.11'),
    );
  });

  it('sets the next batch size in the current topic', async () => {
    const { update, ctx, wordReviewService } = makeUpdate();
    (ctx as any).message = {
      text: '/reviewsize@ourbot 100',
      message_thread_id: 44,
    };
    await update.onReviewSize(ctx as any);
    expect(wordReviewService.setBatchSize).toHaveBeenCalledWith(
      -100,
      44,
      100,
      'AAlxnv',
    );
    expect(wordReviewService.sendReviewBatch).not.toHaveBeenCalled();
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it.each([
    '/reviewsize',
    '/reviewsize 0',
    '/reviewsize -1',
    '/reviewsize 1.5',
    '/reviewsize 101',
    '/reviewsize 10 extra',
  ])('rejects malformed size command %s', async (text) => {
    const { update, ctx, wordReviewService } = makeUpdate();
    (ctx as any).message = { text, message_thread_id: 44 };
    await update.onReviewSize(ctx as any);
    expect(wordReviewService.setBatchSize).not.toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('от 1 до 100'),
    );
  });

  it('restricts review controls to administrators in group topics', async () => {
    const { update, ctx, wordReviewService } = makeUpdate();
    (ctx as any).from = { username: 'participant' };
    await update.onStartReview(ctx as any);
    await update.onStopReview(ctx as any);
    await update.onReviewSize(ctx as any);
    expect(wordReviewService.setTarget).not.toHaveBeenCalled();
    expect(wordReviewService.clearTarget).not.toHaveBeenCalled();
    expect(wordReviewService.setBatchSize).not.toHaveBeenCalled();
  });

  it('omits the removed translation slash command from the menu', async () => {
    const { update, bot } = makeUpdate();
    await update.onModuleInit();
    const commands = (bot.telegram.setMyCommands as jest.Mock).mock.calls[0][0];
    expect(
      commands.some((command) => command.command === 'settranslation'),
    ).toBe(false);
  });

  it('keeps discussion replies in context without answering or mutating records', async () => {
    const {
      update,
      ctx,
      wordReviewService,
      telegramService,
      dictionaryService,
      openaiService,
    } = makeUpdate();
    (ctx as any).botInfo = { id: 900, username: 'ourbot' };
    (ctx as any).message = {
      message_id: 500,
      text: 'Не согласен, у ширин другой перевод',
      message_thread_id: 44,
      from: { id: 42, username: 'participant' },
      reply_to_message: { message_id: 777, from: { id: 900 } },
    };
    wordReviewService.isReviewMessage.mockResolvedValueOnce(true);
    await update.onText(ctx as any);
    expect(telegramService.addMessage).toHaveBeenCalled();
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(ctx.reply).not.toHaveBeenCalled();
    expect(dictionaryService.applyActions).not.toHaveBeenCalled();
    expect(dictionaryService.upsertWord).not.toHaveBeenCalled();
    expect(dictionaryService.replaceTranslation).not.toHaveBeenCalled();
  });

  it('answers an explicit bot mention even when replying to a review list', async () => {
    const { update, ctx, wordReviewService, openaiService } = makeUpdate();
    (ctx as any).botInfo = { id: 900, username: 'ourbot' };
    (ctx as any).message = {
      message_id: 500,
      text: 'Баласи, объясни значение',
      message_thread_id: 44,
      from: { id: 42, username: 'participant' },
      reply_to_message: {
        message_id: 777,
        from: { id: 900 },
        text: 'список слов',
      },
    };
    wordReviewService.isReviewMessage.mockResolvedValueOnce(true);
    await update.onText(ctx as any);
    expect(openaiService.processBotMention).toHaveBeenCalled();
  });

  describe('explicit review outcomes in chat', () => {
    it('records an addressed decision and lists reviewed, disputed and pending words', async () => {
      const {
        update,
        ctx,
        wordReviewService,
        openaiService,
        dictionaryService,
      } = makeUpdate();
      (ctx as any).botInfo = { id: 900, username: 'ourbot' };
      ctx.message = {
        message_id: 500,
        message_thread_id: 44,
        text: 'Баласи, в партии №5 разобраны слова 1',
        from: ctx.from,
      };
      await update.onText(ctx as any);
      expect(wordReviewService.recordDecision).toHaveBeenCalledWith({
        request: { batchId: 5, mode: 'confirm', words: [{ position: 1 }] },
        chatId: -100,
        threadId: 44,
        replyToMessageId: undefined,
        userId: 42,
        username: 'AAlxnv',
        messageId: 500,
      });
      expect(ctx.reply).toHaveBeenCalledWith(
        '📝 Партия №5 разобрана частично (1 из 3).\n\nРазобраны:\n1. ширин\n\nСпорные — разбор продолжается:\n2. спанах\n\nОжидают итога:\n3. агошка',
        { reply_parameters: { message_id: 500 } },
      );
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
      expect(dictionaryService.replaceTranslation).not.toHaveBeenCalled();
      expect(dictionaryService.upsertWord).not.toHaveBeenCalled();
    });

    it('accepts an explicit outcome replying to a batch without a bot mention', async () => {
      const { update, ctx, wordReviewService } = makeUpdate();
      (ctx as any).botInfo = { id: 900, username: 'ourbot' };
      ctx.message = {
        message_id: 500,
        message_thread_id: 44,
        text: 'Партия разобрана',
        from: ctx.from,
        reply_to_message: { message_id: 777, from: { id: 900 } },
      };
      wordReviewService.isReviewMessage.mockResolvedValueOnce(true);
      wordReviewService.recordDecision.mockResolvedValueOnce({
        batchId: 5,
        completed: true,
        alreadyApplied: false,
        confirmed: [{ position: 1, word: 'ширин' }],
        disputed: [],
        pending: [],
      });
      await update.onText(ctx as any);
      expect(wordReviewService.recordDecision).toHaveBeenCalledWith(
        expect.objectContaining({
          request: { mode: 'all', words: [] },
          replyToMessageId: 777,
        }),
      );
      expect(ctx.reply).toHaveBeenCalledWith(
        expect.stringContaining('✅ Партия №5 разобрана полностью (1 из 1).'),
        expect.anything(),
      );
    });

    it('does not turn an unaddressed chat statement into a saved decision', async () => {
      const { update, ctx, wordReviewService, telegramService } = makeUpdate();
      ctx.message = {
        message_id: 500,
        message_thread_id: 44,
        text: 'Партия №5 разобрана',
        from: ctx.from,
      };
      await update.onText(ctx as any);
      expect(wordReviewService.recordDecision).not.toHaveBeenCalled();
      expect(telegramService.addMessage).toHaveBeenCalled();
    });

    it('keeps tentative comments replying to a review list as discussion', async () => {
      const { update, ctx, wordReviewService, telegramService, openaiService } =
        makeUpdate();
      (ctx as any).botInfo = { id: 900, username: 'ourbot' };
      ctx.message = {
        message_id: 500,
        message_thread_id: 44,
        text: 'Слово ширин ещё не разобрано',
        from: ctx.from,
        reply_to_message: { message_id: 777, from: { id: 900 } },
      };
      wordReviewService.isReviewMessage.mockResolvedValueOnce(true);
      await update.onText(ctx as any);
      expect(wordReviewService.recordDecision).not.toHaveBeenCalled();
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
      expect(telegramService.addMessage).toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
    });

    it('does not let a participant close a batch', async () => {
      const { update, ctx, wordReviewService, openaiService } = makeUpdate();
      ctx.from = { id: 55, username: 'participant' };
      (ctx.telegram as any).getChatMember = jest.fn(async () => ({
        status: 'member',
      }));
      await (update as any).handleBotMention(
        ctx,
        'Баласи, партия №5 разобрана',
        'participant',
        500,
        44,
      );
      expect(wordReviewService.recordDecision).not.toHaveBeenCalled();
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
      expect(ctx.reply).toHaveBeenCalledWith(
        'Подводить итоги могут назначенные координаторы и администраторы чата.',
      );
    });

    it('allows an appointed coordinator without requiring Telegram admin rights', async () => {
      const { update, ctx, wordReviewService, config } = makeUpdate();
      config.get.mockImplementation((key) =>
        key === 'wordReviewCoordinatorIds' ? [55] : 100,
      );
      ctx.from = { id: 55, username: 'coordinator' };
      await (update as any).handleBotMention(
        ctx,
        'Баласи, партия №5 разобрана',
        'coordinator',
        500,
        44,
      );
      expect(wordReviewService.recordDecision).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 55, username: 'coordinator' }),
      );
    });

    it.each([
      { sender_chat: { id: -100 } },
      { forward_origin: { type: 'user' } },
    ])('requires an attributable original message', async (message) => {
      const { update, ctx, wordReviewService } = makeUpdate();
      ctx.message = message;
      await (update as any).handleBotMention(
        ctx,
        'Баласи, партия №5 разобрана',
        'AAlxnv',
        500,
        44,
      );
      expect(wordReviewService.recordDecision).not.toHaveBeenCalled();
    });

    it.each([
      'Баласи, партия №5 разобрана?',
      'Баласи, партия №5 не разобрана',
      'Баласи, партия №5 разобрана, но слово 3 ещё спорное',
    ])(
      'lets the model clarify an uncertain review comment without recording an outcome: %s',
      async (text) => {
        const { update, ctx, wordReviewService, openaiService } = makeUpdate();
        await (update as any).handleBotMention(ctx, text, 'AAlxnv', 500, 44);
        expect(wordReviewService.recordDecision).not.toHaveBeenCalled();
        expect(openaiService.processBotMention).toHaveBeenCalled();
        expect(ctx.reply).toHaveBeenCalledWith('ok', expect.anything());
      },
    );

    it('reports unresolved words without a success message or AI fallback', async () => {
      const { update, ctx, wordReviewService, openaiService } = makeUpdate();
      wordReviewService.recordDecision.mockRejectedValueOnce(
        new WordReviewDecisionError('Слово №99 не найдено. Итог не сохранён.'),
      );
      await (update as any).handleBotMention(
        ctx,
        'Баласи, в партии №5 разобраны слова 1 и 99',
        'AAlxnv',
        500,
        44,
      );
      expect(ctx.reply).toHaveBeenCalledTimes(1);
      expect(ctx.reply).toHaveBeenCalledWith(
        'Слово №99 не найдено. Итог не сохранён.',
      );
      expect(openaiService.processBotMention).not.toHaveBeenCalled();
    });

    it('retains every reviewed word when the outcome spans multiple messages', async () => {
      const { update, ctx, wordReviewService } = makeUpdate();
      const confirmed = Array.from({ length: 100 }, (_, index) => ({
        position: index + 1,
        word: `слово${index}${'а'.repeat(150)}`,
      }));
      wordReviewService.recordDecision.mockResolvedValueOnce({
        batchId: 5,
        completed: true,
        alreadyApplied: false,
        confirmed,
        disputed: [],
        pending: [],
      });
      await (update as any).handleBotMention(
        ctx,
        'Баласи, партия №5 разобрана',
        'AAlxnv',
        500,
        44,
      );
      const chunks = ctx.reply.mock.calls.map((call) => call[0] as string);
      expect(chunks.length).toBeGreaterThan(1);
      expect(chunks.every((chunk) => chunk.length <= 4000)).toBe(true);
      for (const word of confirmed)
        expect(chunks.join('')).toContain(`${word.position}. ${word.word}`);
    });
  });

  it('disables legacy review buttons without applying a vote or correction', async () => {
    const { update, ctx, dictionaryService } = makeUpdate();
    (ctx as any).answerCbQuery = jest.fn();
    (ctx as any).editMessageReplyMarkup = jest.fn();
    await update.onWordReviewAction(ctx as any);
    expect((ctx as any).editMessageReplyMarkup).toHaveBeenCalledWith({
      inline_keyboard: [],
    });
    expect(dictionaryService.updateWord).not.toHaveBeenCalled();
  });

  it('uses the model for a direct dictionary question with matching entries', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findWord.mockResolvedValueOnce({
      word: 'сахгкал оти',
      translation: 'укроп',
      partOfSpeech: 'сущ.',
    });

    await (update as any).handleBotMention(
      ctx,
      'Баласи, как перевести на русский «Сахгкал оти»?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.findWord).toHaveBeenCalledWith('сахгкал оти');
    expect(dictionaryService.findByTranslation).not.toHaveBeenCalled();
    expect(openaiService.processBotMention).toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('searches both dictionary directions when translation direction is omitted', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findByTranslation.mockResolvedValueOnce([
      {
        word: 'салам',
        translation: 'привет',
        partOfSpeech: 'междометие',
      },
    ]);

    await (update as any).handleBotMention(
      ctx,
      'Бот, как перевести слово привет?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.findWord).toHaveBeenCalledWith('привет');
    expect(dictionaryService.findByTranslation).toHaveBeenCalledWith('привет');
    expect(openaiService.processBotMention).toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('answers the natural "как будет" translation wording from the dictionary', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findByTranslation.mockResolvedValueOnce([
      {
        word: 'чâсич',
        translation: 'порез',
        partOfSpeech: null,
        source: 'chat',
      },
    ]);

    await (update as any).handleBotMention(
      ctx,
      'Баласи , как будет порез?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.findWord).toHaveBeenCalledWith('порез');
    expect(dictionaryService.findByTranslation).toHaveBeenCalledWith('порез');
    expect(openaiService.processBotMention).toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('handles a short existence question without the word "словарь"', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findWord.mockResolvedValueOnce({
      word: 'есыр',
      translation: 'трудится не покладая сил',
      partOfSpeech: null,
    });

    await (update as any).handleBotMention(
      ctx,
      'Баласи, есть слово - есыр?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.findWord).toHaveBeenCalledWith('есыр');
    expect(dictionaryService.findByTranslation).toHaveBeenCalledWith('есыр');
    expect(openaiService.processBotMention).toHaveBeenCalled();
  });

  it('lets the model resolve a local lookup miss using context and the dictionary tool', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();

    await (update as any).handleBotMention(
      ctx,
      'Бот, как перевести слово привет?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.findWord).toHaveBeenCalledWith('привет');
    expect(dictionaryService.findByTranslation).toHaveBeenCalledWith('привет');
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Бот, как перевести слово привет?',
      [],
      [],
      [],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('understands an explicit translation direction after the word', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findByTranslation.mockResolvedValueOnce([
      { word: 'салам', translation: 'привет', partOfSpeech: 'междометие' },
    ]);
    await (update as any).handleBotMention(
      ctx,
      'Бот, как перевести слово привет по-цинцкарски?',
      'AAlxnv',
      123,
      null,
    );
    expect(dictionaryService.findWord).not.toHaveBeenCalled();
    expect(dictionaryService.findByTranslation).toHaveBeenCalledWith('привет');
    expect(openaiService.processBotMention).toHaveBeenCalled();
  });

  it('shows OpenAI diagnostics when a bot reply fails', async () => {
    const { update, ctx, openaiService } = makeUpdate();
    openaiService.processBotMention.mockRejectedValueOnce(
      Object.assign(new Error('Rate limit reached'), {
        status: 429,
        code: 'rate_limit_exceeded',
        request_id: 'req_bot_test',
      }),
    );

    await (update as any).handleBotMention(
      ctx,
      'Баласи, расскажи что-нибудь',
      'AAlxnv',
      123,
      null,
    );

    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining(
        'OpenAI ограничил частоту запросов (HTTP 429, код: rate_limit_exceeded, request_id: req_bot_test)',
      ),
      { reply_parameters: { message_id: 123 } },
    );
  });

  it('answers an explicit dictionary existence question in detail', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findByTranslation.mockResolvedValueOnce([
      {
        word: 'махсыл',
        translation: 'урожай',
        partOfSpeech: 'существительное',
        source: 'etalon',
        comments: 'Общее название собранного урожая.',
      },
    ]);

    await (update as any).handleBotMention(
      ctx,
      'Баласи, в словаре есть слово урожай?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.findWord).toHaveBeenCalledWith('урожай');
    expect(dictionaryService.findByTranslation).toHaveBeenCalledWith('урожай');
    expect(openaiService.processBotMention).toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('reports the exact OpenAI stage and request id when report analysis fails', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    telegramService.getActiveMessages.mockResolvedValueOnce([
      {
        id: 1,
        chatId: -100,
        telegramMessageId: 10,
        text: 'Тестовое сообщение',
        username: 'user',
      },
    ]);
    openaiService.analyzeDiscussion.mockRejectedValueOnce(
      Object.assign(new Error('Rate limit reached'), {
        status: 429,
        code: 'rate_limit_exceeded',
        requestID: 'req_report_test',
      }),
    );

    await (update as any).generateReport(ctx, true);

    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Этап: анализ сообщений через OpenAI.'),
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining(
        'OpenAI ограничил частоту запросов (HTTP 429, код: rate_limit_exceeded, request_id: req_report_test)',
      ),
    );
    expect(ctx.reply).not.toHaveBeenCalledWith('OpenAI API недоступен.');
  });

  it('identifies a database failure instead of blaming OpenAI', async () => {
    const { update, ctx, telegramService, openaiService } = makeUpdate();
    telegramService.getActiveMessages.mockRejectedValueOnce(
      Object.assign(new Error('connection refused'), {
        name: 'QueryFailedError',
        code: 'ECONNREFUSED',
      }),
    );

    await (update as any).generateReport(ctx, true);

    expect(openaiService.analyzeDiscussion).not.toHaveBeenCalled();
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Этап: загрузка сообщений из базы данных.'),
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('ошибка базы данных (код: ECONNREFUSED)'),
    );
  });

  it('shows Telegram rejection details when report delivery fails', async () => {
    const { update, ctx, telegramService, bot } = makeUpdate();
    telegramService.getActiveMessages.mockResolvedValueOnce([
      {
        id: 1,
        chatId: -100,
        telegramMessageId: 10,
        text: 'Тестовое сообщение',
        username: 'user',
      },
    ]);
    bot.telegram.sendMessage.mockRejectedValueOnce({
      response: {
        error_code: 400,
        description: 'Bad Request: message thread not found',
      },
    });

    await (update as any).generateReport(ctx, true);

    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Этап: отправка отчёта в Telegram.'),
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining(
        'Telegram отклонил сообщение (код Telegram: 400, Bad Request: message thread not found)',
      ),
    );
  });

  it('passes only matching dictionary entries into general AI context', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findWord.mockResolvedValueOnce({
      word: 'сахгкал оти',
      translation: 'укроп',
      partOfSpeech: null,
    });

    await (update as any).handleBotMention(
      ctx,
      'Баласи, составь пример со словом «Сахгкал оти»',
      'AAlxnv',
      123,
      null,
    );

    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, составь пример со словом «Сахгкал оти»',
      [],
      [],
      [{ word: 'сахгкал оти', translation: 'укроп', partOfSpeech: null }],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('does not treat a complaint about leaders as a leaderboard request', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();

    await (update as any).handleBotMention(
      ctx,
      'Баласи, почему присылается список лидеров?',
      'AAlxnv',
      123,
      null,
    );

    expect(dictionaryService.getLeaderboard).not.toHaveBeenCalled();
    expect(openaiService.processBotMention).toHaveBeenCalledTimes(1);
    expect(ctx.reply).toHaveBeenCalledWith('ok', {
      reply_parameters: { message_id: 123 },
    });
  });

  it('preserves conversation and saved rules for a natural follow-up', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    const recentMessages = [
      {
        username: 'alice',
        text: 'Обсуждаем слово ширин.',
        sentAt: new Date('2026-07-15T08:00:00.000Z'),
      },
    ];
    const memory = [
      {
        text: 'Множественное число образуется по правилам цинцкарского языка.',
        createdBy: 'admin',
        createdAt: new Date('2026-07-15T08:00:00.000Z'),
      },
    ];
    telegramService.getRecentMessages.mockResolvedValueOnce(recentMessages);
    telegramService.getBotMemory.mockResolvedValueOnce(memory);

    await (update as any).handleBotMention(
      ctx,
      'Баласи, а во множественном числе?',
      'AAlxnv',
      123,
      42,
    );

    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, а во множественном числе?',
      recentMessages,
      memory,
      [],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('loads chat history and memory for an ordinary AI question', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();

    await (update as any).handleBotMention(
      ctx,
      'Баласи, помоги красиво сформулировать объявление',
      'AAlxnv',
      123,
      null,
    );

    expect(telegramService.getRecentMessages).toHaveBeenCalledWith(
      -100,
      null,
      50,
    );
    expect(telegramService.getBotMemory).toHaveBeenCalledWith(-100, 50);
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, помоги красиво сформулировать объявление',
      [],
      [],
      [],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('loads history and memory for a conversation summary request', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    const recentMessages = [
      {
        username: 'alice',
        text: 'Обсуждали встречу.',
        sentAt: new Date('2026-07-15T08:00:00.000Z'),
      },
    ];
    telegramService.getRecentMessages.mockResolvedValueOnce(recentMessages);

    await (update as any).handleBotMention(
      ctx,
      'Баласи, о чём говорили в последних сообщениях?',
      'AAlxnv',
      123,
      null,
    );

    expect(telegramService.getRecentMessages).toHaveBeenCalledWith(
      -100,
      null,
      50,
    );
    expect(telegramService.getBotMemory).toHaveBeenCalledWith(-100, 50);
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, о чём говорили в последних сообщениях?',
      recentMessages,
      [],
      [],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('loads memory and chat history for a community context question', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    const memory = [
      {
        text: 'Встреча Общества проходит летом.',
        createdBy: 'admin',
        createdAt: new Date('2026-07-15T08:00:00.000Z'),
      },
    ];
    telegramService.getBotMemory.mockResolvedValueOnce(memory);

    await (update as any).handleBotMention(
      ctx,
      'Баласи, что известно о встрече Общества Цинцкаро?',
      'AAlxnv',
      123,
      null,
    );

    expect(telegramService.getRecentMessages).toHaveBeenCalledWith(
      -100,
      null,
      50,
    );
    expect(telegramService.getBotMemory).toHaveBeenCalledWith(-100, 50);
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, что известно о встрече Общества Цинцкаро?',
      [],
      memory,
      [],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });
  it('answers an explicitly addressed reply and passes the quoted message', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    Object.assign(ctx, { botInfo: { id: 900, username: 'balasi_bot' } });
    ctx.message = {
      message_id: 124,
      text: 'Баласи, а во множественном числе?',
      date: 1784102460,
      from: { id: 1, username: 'alice' },
      message_thread_id: 42,
      reply_to_message: {
        message_id: 100,
        text: 'Âв — дом.',
        date: 1784000000,
        from: { id: 900, is_bot: true, username: 'balasi_bot' },
      },
    };
    ctx.reply.mockResolvedValueOnce({
      message_id: 125,
      text: 'Âвлâр — дома.',
      date: 1784102461,
      message_thread_id: 42,
      from: { username: 'balasi_bot' },
    });

    await update.onText(ctx as any);

    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, а во множественном числе?',
      [],
      [],
      [],
      expect.objectContaining({
        replyToMessage: expect.objectContaining({ text: 'Âв — дом.' }),
      }),
    );
    expect(telegramService.saveContextMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        chatId: -100,
        threadId: 42,
        telegramMessageId: 124,
        text: 'Баласи, а во множественном числе?',
        isBot: false,
      }),
    );
    expect(telegramService.saveContextMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        chatId: -100,
        threadId: 42,
        telegramMessageId: 125,
        text: 'Âвлâр — дома.',
        isBot: true,
      }),
    );
    expect(telegramService.addMessage).not.toHaveBeenCalled();
  });

  it('does not answer replies to a different bot', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    Object.assign(ctx, { botInfo: { id: 900 } });
    ctx.message = {
      message_id: 124,
      text: 'Спасибо',
      from: { id: 1, username: 'alice' },
      reply_to_message: { message_id: 100, from: { id: 901, is_bot: true } },
    };
    await update.onText(ctx as any);
    expect(openaiService.processBotMention).not.toHaveBeenCalled();
    expect(telegramService.addMessage).toHaveBeenCalled();
  });

  it('includes dictionary words from recent discussion for a pronoun follow-up', async () => {
    const { update, ctx, openaiService, telegramService, dictionaryService } =
      makeUpdate();
    const recent = [
      { username: 'alice', text: 'Обсуждаем слово ширин.', sentAt: new Date() },
    ];
    const entry = {
      word: 'ширин',
      translation: 'сладкий',
      partOfSpeech: undefined,
    };
    telegramService.getRecentMessages.mockResolvedValueOnce(recent);
    dictionaryService.findRelevantForPrompt.mockResolvedValueOnce([entry]);
    await (update as any).handleBotMention(
      ctx,
      'Баласи, расскажи про него',
      'alice',
      123,
      42,
    );
    expect(dictionaryService.findRelevantForPrompt).toHaveBeenCalledWith(
      ['Баласи, расскажи про него', 'Обсуждаем слово ширин.'],
      30,
    );
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, расскажи про него',
      recent,
      [],
      [entry],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('keeps a complete bot exchange for the next question without duplicating the current input', async () => {
    const { update, ctx, openaiService, telegramService } = makeUpdate();
    const history: any[] = [];
    telegramService.saveContextMessage.mockImplementation(
      async (message: any) => {
        history.push(message);
      },
    );
    telegramService.getRecentMessages.mockImplementation(async () => [
      ...history,
    ]);
    ctx.reply.mockImplementation(async (text) => ({
      message_id: 124,
      text,
      date: 1784102401,
    }));
    ctx.message = {
      message_id: 123,
      text: 'Баласи, помоги с объявлением о встрече',
      date: 1784102400,
      from: { username: 'alice' },
    };
    await update.onText(ctx as any);
    ctx.message = {
      message_id: 125,
      text: 'Баласи, сделай его короче',
      date: 1784102402,
      from: { username: 'alice' },
    };
    await update.onText(ctx as any);
    const secondHistory = (
      openaiService.processBotMention.mock.calls[1] as any[]
    )[1] as any[];
    expect(secondHistory.map((message) => message.text)).toEqual([
      'Баласи, помоги с объявлением о встрече',
      'ok',
    ]);
    expect(secondHistory[1].isBot).toBe(true);
  });

  it('keeps the context character budget when the newest message is oversized', () => {
    const { update } = makeUpdate();
    const history = [
      { username: 'alice', text: 'а'.repeat(20000), sentAt: new Date() },
    ];
    const result = (update as any).limitRecentMessagesByChars(history, 12000);
    expect(result).toHaveLength(1);
    expect(
      result[0].text.length + result[0].username.length + 24,
    ).toBeLessThanOrEqual(12000);
  });

  it('uses context when a translation request refers to the previous word', async () => {
    const { update, ctx, openaiService, telegramService, dictionaryService } =
      makeUpdate();
    const history = [{ username: 'alice', text: 'Хатâ', sentAt: new Date() }];
    telegramService.getRecentMessages.mockResolvedValueOnce(history);
    dictionaryService.findByTranslation.mockResolvedValue([
      { word: 'онун', translation: 'его' },
    ]);
    await (update as any).handleBotMention(
      ctx,
      'Баласи, переведи его',
      'alice',
      123,
      null,
    );
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      'Баласи, переведи его',
      history,
      [],
      expect.any(Array),
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });
  it('uses the model to answer every part of a question even when the dictionary word is found', async () => {
    const { update, ctx, dictionaryService, openaiService } = makeUpdate();
    dictionaryService.findWord.mockResolvedValueOnce({
      word: 'сахгкал оти',
      translation: 'укроп',
      partOfSpeech: 'сущ.',
    });
    const question =
      'Баласи, что значит «сахгкал оти»? Объясни подробнее и помоги запомнить.';
    await (update as any).handleBotMention(ctx, question, 'alice', 123, null);
    expect(openaiService.processBotMention).toHaveBeenCalledWith(
      question,
      [],
      [],
      [expect.objectContaining({ word: 'сахгкал оти', translation: 'укроп' })],
      expect.objectContaining({ savePlan: expect.any(Function) }),
    );
  });

  it('delivers a detailed AI answer in full across Telegram-sized messages', async () => {
    const { update, ctx, openaiService } = makeUpdate();
    const answer = 'Подробно: ' + '🌿'.repeat(4500) + '\nКонец ответа.';
    openaiService.processBotMention.mockResolvedValueOnce({
      action: 'reply',
      message: answer,
    });
    await (update as any).handleBotMention(
      ctx,
      'Баласи, объясни подробно',
      'alice',
      123,
      null,
    );
    const chunks = ctx.reply.mock.calls.map((call) => call[0]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((text) => text.length <= 4000)).toBe(true);
    expect(chunks.join('')).toBe(answer);
    expect(chunks.every((text) => !/[\uD800-\uDBFF]$/.test(text))).toBe(true);
  });
});
