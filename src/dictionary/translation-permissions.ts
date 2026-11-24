const TRANSLATION_EDITORS = new Set([
  'joanofarc74',
  'ekaterina_karaasheva',
  'elvardi',
  'aalxnv',
]);

export const TRANSLATION_EDIT_DENIED =
  'Изменять переводы существующих слов могут только @joanofarc74, @ekaterina_karaasheva, @Elvardi и @aalxnv.';

/** The caller must supply the current sender's Telegram username, never message text. */
export function canEditTranslations(
  username: string | null | undefined,
): boolean {
  return (
    typeof username === 'string' &&
    TRANSLATION_EDITORS.has(username.toLowerCase())
  );
}

export class TranslationEditForbiddenError extends Error {
  constructor() {
    super(TRANSLATION_EDIT_DENIED);
  }
}

export function assertCanEditTranslations(
  username: string | null | undefined,
): void {
  if (!canEditTranslations(username)) throw new TranslationEditForbiddenError();
}

export const SPELLING_CONFIRM_DENIED =
  'Подтверждать замены написания могут только @joanofarc74, @ekaterina_karaasheva, @Elvardi и @aalxnv. Ничего не изменено.';

export class SpellingConfirmForbiddenError extends Error {
  constructor() {
    super(SPELLING_CONFIRM_DENIED);
  }
}

/** One answer can rename many records, so it needs an editor. */
export function assertCanConfirmSpelling(
  username: string | null | undefined,
): void {
  if (!canEditTranslations(username)) throw new SpellingConfirmForbiddenError();
}
