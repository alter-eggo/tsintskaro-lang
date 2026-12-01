<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

# 🏛️ Tsintskaro Language Preservation Bot

A Telegram bot dedicated to preserving and revitalizing the unique dialect of the **Tsintskaro** village ancestors (Georgia).

This tool helps collect, analyze, and translate the Tsintskaro dialect—a unique blend of Old Azerbaijani and Eastern Anatolian Turkish written in Cyrillic—found in everyday community conversations.

## ✨ Features

- **Cultural Preservation**: Automatically identifies ancestral dialect words mixed into Russian conversations in Telegram groups.
- **AI Analysis**: Uses GPT-5.5 with medium reasoning by default. The first model request directly answers the question or selects the requested dictionary action, as before the usage optimization; a matching dictionary entry no longer replaces the requested explanation with a canned lookup reply.
- **Dictionary Integration**: Searches the website’s live PostgreSQL dictionary in both directions. Database changes become visible on the next lookup within 60 seconds; local edits invalidate the cache immediately.
- **Community Reporting**: Every 100 messages (or on demand) the bot generates one report: agreed and disputed dialect words plus a detailed description of the discussion. All in Russian.
- **Historical Quizzes**: Sends regular Tsintskaro history quizzes at 07:00, 09:00, 17:00, 19:00, and 21:00 Moscow time to the thread where `/startfactday` was called. It can be paused with `/stopfactday`.
- **Dictionary Leaderboard**: `/leaderboard` shows who added the most words through the chat.
- **Dictionary Review**: `/startreview` starts a dictionary pass in the current topic with 10 words by default. The first delivery is immediate; subsequent deliveries follow a three-day cycle at 08:00 Moscow time. `/stopreview` pauses delivery without deleting progress, `/reviewsize 1..100` changes future batch sizes, and `/reviewstatus` shows progress and the next scheduled time. Batches are plain numbered lists for open discussion; `/reviewnow` sends an extra batch without waiting for earlier discussions.
- **Moscow Time**: Bot timestamps, deadlines, schedules and AI replies use `Europe/Moscow` and the label `МСК`. Existing delivery instants and the review cycle's Tbilisi calendar anchor are preserved. Token reports cover Moscow calendar days and are delivered daily at 08:00 Moscow time.
- **Conversation Context**: Replies use the latest 50 messages from the same topic (up to approximately 40,000 characters), saved instructions, and the message being replied to. Bot exchanges are retained for follow-ups but excluded from dictionary extraction reports. Questions and corrections require an explicit address («Баласи, …», «Бот, …» or the bot's exact @username), including in reply chains. Replying to the bot alone does not trigger an answer.
- **Bot Memory**: Admins can manage stored bot instructions from Telegram with `/memory`, `/memoryadd`, `/memoryedit`, and `/memorydel`.
- **Decision Journal**: `/botlog` (admins) shows the last 15 decisions in the current topic; `/botlog 50` shows up to 50. Each entry names the message and says whether it was a list part, a question to the bot, a review outcome or plain discussion, with the reason when the bot stayed silent, model timing and errors. The same line is written to the process log. Entries are kept for 30 days; the journal itself is not added to the model's conversation context.
- **Follow-up Search**: Bot requests use the Responses API and can search the website dictionary repeatedly, including simpler phrases and alternate spellings after a miss. It also has a tool for current contributor rankings. Up to 8 tool rounds and 64 tool calls are available per question, with reasoning state and results retained between requests.
- **Complete Answers**: The default output allowances are 8,000 tokens for chat, 12,000 for extraction, and 16,000 for reports, including reasoning. A token-limit interruption is retried once with a larger allowance (up to 32,768 tokens). Long chat answers are split into Telegram messages; typing is shown while the model works. These are upper bounds, not a fixed token charge. Ordinary answers need one model call; subsequent calls are used for tools or recovery.
- **OpenAI Token Reporting**: Daily report with token totals, cache hit rate, reasoning tokens, p95 input size, model breakdown, and concrete bot tasks that consumed tokens. Configure with `/settokenreport`; inspect today with `/tokenreport`.
- **Admin Tools**: `/report` (create report now), `/status`, `/clear`, `/settokenreport`, `/tokenreport`, `/startfactday`, `/stopfactday`, `/factdaystatus`, `/factdaynow`, `/memory`.

## 🛠 Technical Stack

- **Framework**: [NestJS](https://nestjs.com/) (Node.js)
- **Platform**: Telegram Bot API (`nestjs-telegraf`)
- **NLP**: OpenAI API for linguistic analysis
- **Data Storage**: PostgreSQL shared with the website; it is the only live dictionary source.

## 🚀 Setup & Installation

### Prerequisites

- Node.js 22
- pnpm

### Installation

```bash
$ pnpm install
```

### Configuration

Create a `.env` file in the root directory (copy from `.env.example` if available) and add:

```env
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_BOT_TOKEN_DEV=your_development_bot_token
DATABASE_URL=postgres://user:password@host:5432/dbname
OPENAI_API_KEY=your_openai_api_key
# Optional
OPENAI_MODEL_BOT=gpt-5.5
OPENAI_MODEL_EXTRACTION=gpt-5.5
OPENAI_MODEL_REPORT=gpt-5.5
OPENAI_MAX_COMPLETION_TOKENS_BOT=8000
OPENAI_MAX_COMPLETION_TOKENS_EXTRACTION=12000
OPENAI_MAX_COMPLETION_TOKENS_REPORT=16000
MESSAGE_THRESHOLD=100
FACT_DAY_ENABLE_IN_DEV=false
OPENAI_USAGE_REPORT_ENABLE_IN_DEV=false
OPENAI_USAGE_REPORT_CHAT_ID=123456789
OPENAI_USAGE_REPORT_THREAD_ID=
```

For a private daily token report, the recipient must first open the bot in Telegram and run `/settokenreport`. Telegram bots cannot reliably start a private chat by username alone.

The configured database must contain the website’s `word` table. Dictionary imports and scheduled synchronization from external spreadsheets have been removed. The `etalon`, `rabochy`, and `chat` source labels remain as provenance of existing records.

### Word review controls

Run these commands as an administrator in **Язык (профессионалы)**:

- `/reviewsize 10` — save the number of words for future batches (1–100). This can be configured before starting.
- `/startreview` — start or resume delivery in this topic. On first start, send the first batch immediately and anchor the schedule to today's Tbilisi date. Starting on September 13 by that calendar schedules September 16, 19, 22, etc. at 08:00 Moscow time.
- `/stopreview` — pause new deliveries, retaining the target, batch size, schedule and review history. Participants can continue discussing already published lists.
- `/reviewstatus` — show delivery status, batch size, next due date, reviewed/disputed/open word counts and the number of fully reviewed batches.
- `/reviewnow` — send an extra batch even while other batches are being discussed or automatic delivery is paused. This does not resume automation or change the next regular date, including when that date is overdue.
- `/reviewnow 01.11` — the same extra batch, but its message shows a discussion deadline of 21:00 Moscow time on 01.11 instead of the next day. The date may include a year (`01.11.2026`); without one the nearest future date is used. The deadline must be in the future and within 30 days; otherwise the bot explains the format and sends nothing.

`/setreviewchat` and `/clearreviewchat` are aliases for start and stop. Configuration is bound to one topic; commands in other topics cannot change it. Repeating start does not reset progress or send extra words before the next due date. If the bot was offline or paused at a due time, it sends one overdue batch when able, then resumes the original three-day cycle. Earlier discussions never block new batches. Concurrent deliveries use different word IDs; concurrent scheduler runs cannot send the same scheduled slot twice.

Batches contain **numbered lists, with no voting or correction buttons**. Each dialect word or phrase is a separate Telegram inline-code entity for copying; its number and translation remain ordinary text. The message shows an advisory discussion deadline of 21:00 Moscow time on the following Tbilisi calendar day, preserving the deadline from the meeting notes. Discussion is open to all participants; the bot does not impose a voter count, restrict replies at the deadline, or automatically mark words as reviewed. A reply to a batch message is ordinary discussion unless it explicitly addresses the bot or gives an explicit review outcome. Legacy button callbacks remove their keyboard and never apply votes or corrections. Historical votes remain stored.

Review outcomes are recorded through explicit messages, with no additional slash command:

- **«Баласи, партия №5 разобрана»** — mark every word in that batch as reviewed.
- **«Баласи, партия №5 разобрана, кроме слов 3 и 7»** — review the other words and keep 3 and 7 disputed. **«Партия №5 разобрана. Слова 3 и 7 пока спорные»** has the same meaning.
- **«Баласи, в партии №5 разобраны слова 1, 2 и 4»** — review only those entries; leave all others in their existing states.
- **«Баласи, в партии №5 слово ширин разобрано»** — review an entry by its exact name in the published list. **«Баласи, слово ширин проверено»** also works when the name identifies exactly one batch in this topic.
- **«Баласи, в партии №5 слова 3 и 7 спорные»** — explicitly keep or reopen those entries as disputed.

An explicit outcome replying to any page of a batch works without the bot's name or batch number. Otherwise, address the bot. Bare chat discussion, questions, negations, expired deadlines and translation changes do not close a review. Unclear instructions ask for clarification without calling the AI action agent. A missing/ambiguous word, unknown number, conflicting reply and batch number, or wrong topic prevents the entire decision from being applied. The bot never guesses the latest batch. Delivery must finish before a batch can be reviewed; pausing future deliveries does not prevent recording outcomes.

Only administrators under the bot's existing access rules and coordinators listed by Telegram user ID in **`WORD_REVIEW_COORDINATOR_IDS`** can record outcomes. Separate IDs with commas; with an empty setting, only administrators have access. Outcomes must be original messages from an identifiable personal account. Naming Катя or Жанна in chat does not grant access; their actual Telegram IDs must be configured if they are not already administrators.

After saving, the bot explicitly reports whether the batch is **fully reviewed**, **partly reviewed**, or **not yet reviewed**, and lists every reviewed, disputed and pending entry by number and word. `word_review_item.status` becomes `confirmed` or `disputed`; unmentioned entries retain their state. `confirmedAt` records completion time. A batch becomes `completed` with `completedAt` only when all its items are confirmed. Explicitly reopening a dispute clears the relevant completion timestamps and returns the batch to `published`. Review decisions do not alter the delivery schedule or dictionary translations.

`word_review_decision` stores an append-only record of the actor's Telegram ID/name, batch, chat/topic, source message, timestamp and status changes for each affected item. The changes and completion state are saved together in a transaction under the review lock. The unique chat/message pair prevents replaying the same Telegram message, even after later decisions. Retrying an already recorded message reports current state rather than reapplying its old decision. This audit concerns review status; translation edit history remains separate.

To replace a translation, address the bot normally: **«Баласи, замени перевод слова ширин на сладкий»**. This replaces the entire previous translation. **«Баласи, добавь ещё значение»** continues to append meanings. No separate slash command is required. Clear replacement requests are parsed directly; more conversational wording uses the existing model and reply/history context. A short addressed reply such as «Баласи, замени перевод на сладкий» uses context to identify the word, or asks for clarification when multiple words are possible. An addressed correction replying to a batch is also handled; ordinary comments remain discussion.

Only **@joanofarc74**, **@ekaterina_karaasheva**, **@Elvardi** and **@aalxnv** can change existing translations through the bot. The allowlist matches the actual Telegram sender's username, case-insensitively; administrator status, display names, forwarded authors and usernames mentioned in the message do not grant this permission. Bot and anonymous chat identities cannot edit translations. This restriction applies to full replacements, appending meanings to existing words, compound spelling/translation edits and merges of existing entries. It is enforced by the dictionary write methods as well as the conversational update handler. Other participants can still add genuinely new words, and spelling/POS-only writes omit the translation field so they cannot overwrite an editor's concurrent translation change. Review outcome permissions are configured separately.

Explicit corrections such as **«Баласи, исправь: бêй — аванс, существительное»** replace the translation and set the separate part-of-speech field. Explanatory parentheses remain part of the meaning. A missing correction target is reported without creating a new entry. An explicit correction list can contain **«аванс — удалить»**; this uses the same deletion handler as **«Баласи, удали: аванс»**. A literal translation «удалить» in an addition remains a translation.

Dictionary deletion is available to existing administrators and **@Elvardi**, matched against the actual sender case-insensitively. This additional permission does not grant administrator access, review coordination, or memory management. Anonymous and bot identities cannot delete words. Other translation editors do not automatically receive deletion access.

The illustrated alphabet contains 40 letters, with **Е, Ê, Ё** and no **Ъ**. Word normalization preserves **Ê** as a distinct letter and normalizes equivalent Unicode accent forms. The website maintains the same alphabet and sorting rules.

Translation-only replacements save the previous/new translations, word ID, editor's Telegram ID/name, chat/topic/message and timestamp in `word_translation_history`. The word update and audit entry commit in one transaction with a row lock. The bot shows “Было / Стало”; repeating an unchanged translation creates no extra history entry. Replacement changes only the translation, preserving source, author and part of speech. Existing posted batches retain their original snapshots. Compound edits that also rename a word or change its part of speech continue through the existing dictionary update path with the same translation permission check.

The first start saves `dictionaryCutoffAt`: the pass includes all dictionary sources created by that time, in the existing Tsintskaro alphabet order, excluding word IDs already included in review items or historical deliveries. Even words with empty translations remain eligible. New dictionary records after this cutoff wait until the current pass finishes. For example, adding an «а» word while the pass is on «б» does not interrupt that pass. Once no unsent words remain in the snapshot, the next delivery automatically takes a new snapshot and starts from the beginning of the alphabet among the unsent additions. A final short batch is not filled with words from the next pass. Additions during that next pass wait for a later pass in the same way.

The selection flag is whether a word has already been included in a review batch, tracked by its word ID in `word_review_item` and the legacy delivery history. This is separate from the coordinator's `confirmed` status: both reviewed words and words with an ongoing discussion/dispute stay out of new batches. Their existing discussions remain open until an explicit outcome is recorded. There is no automatic resending of disputed entries. The new cutoff is saved together with the first batch of its pass, so delivery retries preserve that pass. Cutoff and history survive stop/start; advancing a pass does not change the three-day schedule. `/reviewnow` can advance an exhausted pass while paused without resuming automation or shifting the schedule. If no additions are available, no empty batch is created, and regular checks continue on the schedule. `/reviewstatus` separately shows unsent words in the current pass and additions waiting for the next one.

`word_review_batch.reviewFlow` records the review stream independently of the mutable `word.source` field: new batches use `dictionary`, historical batches default to `legacy_chat`, and `learning` is reserved for a separate learning-topic workflow. Individual words are linked through `word_review_item`; a future learning workflow must select and track its own queue. Automatic collection/routing of that separate workflow is not configured by these commands.

Delivery uses one continuous numbered list, including for 100-word batches. It splits only when the text exceeds Telegram's 4096-character message limit, preserving complete entries where possible and every translation in full. The batch heading and discussion deadline appear only in the first message. Each dialect word remains individually copyable. `word_review_batch.messageFormatVersion` preserves the original page boundaries for interrupted deliveries created before this change, so resuming them cannot skip words.

Review start, stop, size changes and extra deliveries run silently, including when no new words are available. Report/quiz configuration, buffer clearing and memory changes also produce no routine success or progress messages. Requested content, explicit status queries and actionable errors still receive replies.

Full words and translations are retained; an exceptionally long entry continues in the next message. The bot persists message IDs and resumes interrupted delivery from the first unsent message. PostgreSQL advisory locking serializes delivery and configuration changes across bot instances. As with any Telegram send, an interruption after Telegram accepts a message but before its ID is saved can require manual reconciliation; Telegram provides no application-supplied idempotency key for this operation.

The existing `synchronize: true` setup adds the review settings, batch fields, `word_review_decision` and `word_translation_history` tables on application startup. Existing targets begin paused and require `/startreview` to opt into the new schedule. No changes to the shared website `word` table are needed for these controls or stream labels.

Context persistence adds `contextOnly` and `isBot` columns (default `false`) and a topic/history index to `collected_message`. The app’s existing TypeORM `synchronize: true` setting applies this schema update when the new build starts. Previously skipped bot exchanges cannot be reconstructed automatically.

### Running the app

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

### Test

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Значения и примеры

Запись слова может содержать нумерованные значения. У каждого значения есть свой перевод, необязательная часть речи и примеры: выражение на цинцкарском и перевод всего выражения. Часть речи не выводится из русского перевода. Тип записи (`слово`, `фразеологизм`, `пословица/поговорка`) хранится отдельно.

Просьбы отправляются своим сообщением с обращением к боту: «Баласи, …», «Бот, …» или точный @username бота. Обращение нужно и в ответе на сообщение бота; сама цепочка ответов не запускает обработку. Формулировку разбирает нейросеть: обязательных кавычек, порядка слов и шаблона команды нет. Можно прислать несколько исправлений с редакторскими комментариями в одном сообщении. Обычное обсуждение и пересланные предложения сами по себе не разрешают изменение.

Нумерованный список исправлений бот сначала собирает целиком. Начни с «Баласи, исправь:» и пунктов с номерами в начале строк. Продолжения отправляй в той же теме с того же аккаунта; повторять обращение не нужно. После последней части напиши **«Готово»**. Вариант **«Готово 100»** дополнительно проверяет, что получено ровно 100 пунктов. До завершения словарь не меняется. Бот сообщает количество полученных частей и пунктов и проверяет повторяющиеся номера. Пропуски в номерах нормальны: редактор присылает только пункты, которые надо править. Бот не останавливается на них, а в начале проверки пишет диапазон номеров. «Готово, только перечисленные пункты» тоже принимается. «Отмени список» отменяет черновик без изменения словаря.

Списком бот считает только пункты, которые называют записи так же, как партии на обсуждение: «N. запись — перевод…» (хотя бы половина пунктов). Нумерованные значения одного слова («Баласи, добавь чâмûр - 1. раствор» и «2. грязь» на следующей строке) — обычная просьба: бот сразу передаёт её нейросети и «Готово» не ждёт.

Пункты «1) …», «2) …», которые не называют запись («Баласи, 1) сначала добавь тûчûш»), — пояснение к списку, а не пункты 1 и 2. В ответе на вопрос бота такое пояснение сразу продолжает проверку списка.

Латинские a, c, e, o, p, x, y среди русских букв (так набрано около 250 записей, например «чâcмах») бот считает теми же русскими буквами: «чâсмах» находит запись «чâcмах», и редактору не задаётся вопрос о букве. Заменить латинскую букву на русскую бот может по просьбе редактора.

Исправление написания выражения, которое уже перенесено в примеры («аваралых этмах» → «аваралых êтмах»), бот применяет к примеру в основной записи. Старое написание остаётся у примера для поиска.

Без повторного обращения принимаются только части с нумерованными пунктами — отдельным сообщением, ответом на уже принятую часть этого списка или ответом на то же исходное сообщение, что и часть с явным обращением к боту. Так длинный ответ, разбитый Telegram на несколько сообщений, сохраняется целиком. Эта связь хранится вместе со списком и действует только для его автора в той же теме. Ответ на другое сообщение требует обращения к боту. Обычные реплики и сообщения другим участникам не дополняют черновик. «Готово» и «Отмени список» можно отправить отдельно, ответом боту, на принятую часть или на связанное исходное сообщение; ответ на постороннее сообщение не завершает и не отменяет список.

**@AAlxnv** может управлять чужим открытым списком в теме. Ответ на любое сообщение автора применяется к его списку: «Готово», «Готово, только перечисленные пункты», «Отмени список», недостающие пункты, а при явном обращении к боту — уточнение. Обычная реплика в ответ автору остаётся обсуждением. Без ответа «Готово» и «Отмени список» относятся к единственному чужому открытому списку в теме, если у @AAlxnv нет своего; при нескольких списках бот просит ответить на сообщение автора. Ответ бота начинается с «Список @автор:». Изменения словаря сохраняются от имени того, кто завершил список; ссылка на исходное сообщение автора сохраняется. Остальные участники управляют только своими списками.

Если бот задал вопрос по списку, ответ на это сообщение бота принимается как уточнение и без «Баласи». Так могут ответить автор списка и @AAlxnv; ответы других участников остаются обсуждением.

Список никогда не останавливается из-за одного пункта. Всё ясное бот сохраняет сразу. Неясные пункты и пункты, которые не получилось применить, он откладывает и присылает одним сообщением «Не сделаны пункты: …» с вопросом по каждому. Ответ на это сообщение (одним сообщением на все пункты, можно с номерами) доделывает только эти пункты; если снова что-то неясно, бот так же присылает все оставшиеся вопросы разом. Если вместо ответа редактор начинает новый список, отложенные пункты закрываются без изменений, и бот об этом пишет.

Если модель составила план, а одна из операций не подходит к словарю (например, пример не найден в указанном значении), бот ничего не сохраняет и возвращает модели номер операции и причину. Модель исправляет план, и бот снова пробует сохранить список, до двух исправлений. Пункт, который упал второй раз или после этих исправлений, бот откладывает с причиной, а остальное сохраняет. Так же откладываются пункты, которые модель дважды пропустила в плане или для которых дважды не прочитала запись. «Ничего не изменено. Пункт N («запись»): причина» бывает, только если по ошибке нельзя понять пункт; тогда ответ на это сообщение без «Баласи» заново проверяет весь список. Попытки и причины видны в `/botlog`.

Перед проверкой списка бот сам находит в словаре запись по названию в начале каждого пункта («2. айте иях- давай — …») и передаёт её модели как уже прочитанную. Поэтому записи с повреждённым названием не теряются: модель переносит их по точному названию, а исправленное выражение сохраняет в примере.

В темах форума Telegram прикрепляет к каждому сообщению ссылку на первое сообщение темы, как будто это ответ. Бот её не учитывает: ответом считается только ответ, выбранный автором. Если бот промолчал, администратор может выяснить причину командой `/botlog` в той же теме.

Одинаковые повторно присланные пункты учитываются один раз, в том числе при пересечении частей списка. Если одному номеру соответствуют разные варианты, бот просит уточнить только эти пункты. Новая версия пункта с явным обращением к боту заменяет предыдущую версию в черновике; остальные пункты сохраняются. Отменять и пересылать весь список не нужно. Старый черновик, ошибочно начатый из обсуждения, обрабатывается с первого явного обращения «Баласи, …» или «Бот, …» с нумерованным списком: более раннее обсуждение и посторонние реплики не входят в исправления. Исходные сообщения остаются в истории.

Части и уточнения хранятся в `dictionary_request`, переживают перезапуск и не смешиваются между авторами и темами. Повторная доставка части не дублирует её. Модель возвращает исходный номер `sourceItem` для каждой операции; пункт без правок отмечается `keep_word`, отложенный пункт — `keep_word` с вопросом в `reason`. Пункт, который модель пропустила в плане, бот сам откладывает. Отложенные пункты живут в новом маленьком списке (`carried` в части), его вопрос хранится в `question`. При уточнении бот заново проверяет весь исходный список. Если новая часть пришла во время проверки, устаревший план не применяется — нужно снова завершить список. Словарь и отметка о завершении сохраняются одной транзакцией, поэтому повтор «Готово» не выполняет изменения ещё раз.

Части речи отдельных значений сохраняются через `set_sense_pos`, тип выражения — через `set_kind`. Сайт выводит каждое значение отдельной строкой с соответствующей частью речи; тип выражения находится в колонке «Часть речи / тип записи». На узком экране пометки подписаны под соответствующим переводом. При отсутствующей целевой записи перенос не выполняется, исходная запись остаётся доступной до уточнения.

Написание уже сохранённого примера можно исправить через `set_example`: `phrase` указывает текущий пример, `newPhrase` — исправленный текст. Старое написание сохраняется как вариант для поиска, связь с исходной записью и история сохраняются. Второй пример с тем же написанием в том же значении не создаётся.

```text
Баласи, перенеси «авара дурмах» в запись слова «авара» как пример к значению 1. Перевод примера — «бездельничать».

Баласи, перенеси «аваралых этмах» в запись слова «аваралых» как пример к новому значению 3. Само значение пока оставь пустым. Перевод примера — «заниматься ерундой».

Баласи, измени значение 3 слова «аваралых» на «ерунда».
Баласи, добавь значение 2 слова «авас» — «восхищение».
Баласи, добавь вариант перевода: Аваралых — 3) ерунда.
Баласи, добавь к значению 1 слова «авас» пример «авасынан этмах» — «делать с настроением».
Баласи, измени перевод примера «авара дурмах» у слова «авара» в значении 1 на «бездельничать».
Баласи, укажи для значения 1 слова «ахгыран» часть речи «причастие».
Баласи, укажи тип записи «ахгзû гхырых» — фразеологизм. Буквально: «рот сломан».
Баласи, отложи запись «авария»: до решения о заимствованиях.
Баласи, покажи отложенные записи.
Баласи, верни запись «авария» в словарь.
```

Это примеры возможных формулировок, а не обязательный синтаксис и не подтверждение согласования переводов. При переносе можно дополнительно указать `Написание примера — «исправленное выражение»`. Новое пустое значение создаётся только явно, под следующим номером. Для уже структурированной записи следует изменять конкретное значение или пример: полная замена общего текста заблокирована, чтобы не потерять примеры.

После сохранения переноса бот отправляет отдельное сообщение со списком выражений, целевых слов и номеров значений. В нём также указано, что отдельные строки убраны из словаря, а история сохранена. Обновлённые записи слов приходят следующим сообщением. При ошибке сохранения или повторной обработке уже выполненной команды уведомление о новом переносе не отправляется.

Команда «добавь вариант перевода: слово — 3) перевод» добавляет именно значение № 3 после № 1 и № 2. Номер не сохраняется как часть обычного перевода. Пропущенные или уже занятые номера отклоняются; если прежняя нумерация нарушена, бот просит сначала уточнить полный перевод.

Модель читает исходные и целевые записи через `inspect_dictionary_records`, затем возвращает проверяемый список операций: добавление, исправление, удаление, значения, примеры, типы и статусы. Код проверяет структуру всего списка, права реального отправителя и версии прочитанных записей. Вся просьба сохраняется одной транзакцией; ошибка в одном пункте отменяет все изменения, а модель получает эту ошибку и исправляет план. Модель не получает доступ к произвольным запросам в базу. История, память и цитаты используются для понимания текущей просьбы, но не выполняются заново.

Если номер значения понятен из записи или разговора, модель использует его сама. Если выбор неоднозначен, она спрашивает только о недостающем выборе и показывает варианты из словаря. При сбое модели словарь не меняется; локального угадывания команды больше нет. Ответ на сообщение бота обрабатывается моделью при явном обращении к нему, включая продолжение уточнения.

Перенос требует действующих прав на изменение перевода **и** удаление отдельной записи. Сохранение примера, скрытие исходной записи и история изменения выполняются одной транзакцией. Исходный ID сохраняется, поэтому старые обсуждения не теряют связь с записью. Повтор команды не дублирует пример. Одно выражение может стать примером нескольких слов или значений («перенести как пример слова А и слова Б»): первый перенос скрывает исходную запись, следующие добавляют такой же пример со ссылкой на неё. Повтор с другим переводом отклоняется. В `word_edit_history` остаются снимки до/после, редактор и исходное сообщение. Отложенные, удалённые и перенесённые записи исключаются из обычного списка и новых партий разбора. Поиск по выражению или прежнему написанию возвращает основную запись.

При исправлении написания на уже существующее сохраняются значения и примеры обеих записей. Противоречащие типы, буквальные переводы и части речи требуют явного решения. Удаление теперь сохраняет запись со статусом `deleted`; команда «верни запись … в словарь» восстанавливает её.

На старте TypeORM добавляет поля `senses`, `kind`, `literalTranslation`, `status`, `statusReason`, `relatedWordId` и таблицу `word_edit_history`. Старые записи остаются активными; значения разбираются из явной нумерации при первом структурированном изменении. Поле `translation` остаётся обычным текстом для совместимости. Сайт должен использовать новую выборку активных записей и отображение примеров. Массовые редакторские исправления автоматически не применяются.

Проверка реальных транзакций без изменения рабочего словаря:

```bash
node scripts/check-dictionary-records.cjs --isolated-schema
# Предпочтительно: отдельный локальный PostgreSQL, без доступа к рабочим данным:
# DATABASE_TEST_URL=postgres://... DB_CERT='' node scripts/check-dictionary-records.cjs
# Проверка настоящей модели на временных примерах; платные API-вызовы, без записи в БД:
node scripts/check-dictionary-ai.cjs --live
# Проверить полный план для 100 тестовых пунктов:
node scripts/check-dictionary-ai.cjs --live --case hundred-item
# Дополнительно открыть сайт на временных тестовых данных, порт 3007:
node scripts/check-dictionary-records.cjs --isolated-schema --preview
```

Проверка создаёт случайную отдельную схему PostgreSQL и удаляет её по завершении. Для отдельной тестовой БД можно передать `DATABASE_TEST_URL`. В режиме preview остановка процесса завершает сервер и удаляет тестовую схему. Скрипт не запускает Telegram-бота и не отправляет сообщения.

## Старое написание в неразобранных выражениях

Когда сохранённая просьба меняет написание отдельного слова («джетмах» → «джêтмах») или объединяет его с записью в новом написании, бот ищет старое написание в выражениях, которых ещё не было ни в одной партии, и присылает нумерованный список замен. Сам он ничего не меняет. Редактор отвечает **на это сообщение**: **«исправь все»**, **«все, кроме 3 и 7»**, **«исправь 1, 2, 5–9»** или **«не надо»**; обращение «Баласи» не обязательно. Без ответа на список замены не выполняются. Подтверждать их могут только @joanofarc74, @ekaterina_karaasheva, @Elvardi и @aalxnv.

Меняется только написание записи: переводы, примеры и источник сохраняются, выражение остаётся в очереди разбора. Ищется слово целиком с учётом диакритики; латинские двойники букв (`e`, `p`, `c` и др.) считаются теми же буквами. Другие формы слова («джетмâ»), отложенные записи и слова из уже отправленных партий не затрагиваются. Если в словаре есть отдельная запись со старым написанием, замены не предлагаются. Запись, которая изменилась после показа списка, вошла в партию или совпала бы с другой записью, пропускается с указанием причины.

`/spelling` (редакторы и администраторы) показывает одним списком все старые написания, оставшиеся после прежних исправлений, и закрывает более ранние списки этой темы. Отклонённые замены повторно не предлагаются. Замены выполняет код без обращения к модели, одной транзакцией; история хранится в `word_edit_history` (`spelling_propagation`), списки — в таблице `spelling_suggestion`, которую TypeORM создаёт при запуске.

## 📝 License

This project is [UNLICENSED](LICENSE).
