import type { AccountTexts } from '~/features/account/account-texts';
import type { Translator } from '~/lib/i18n/translator';

interface AskedWords {
    readonly kind: string;
    readonly word: string;
}

export function emptyAdvice(
    t: AccountTexts,
    { kind, word }: AskedWords,
): string {
    if (word === '') {
        return t('frame.otherFilter');
    }
    return kind === '' ? t('frame.otherWord') : t('frame.otherWordOrFilter');
}

export function clearLabel(
    t: Translator<'common'>,
    { kind, word }: AskedWords,
): string {
    return word !== '' && kind === '' ? t('clearWord') : t('clearFilters');
}
