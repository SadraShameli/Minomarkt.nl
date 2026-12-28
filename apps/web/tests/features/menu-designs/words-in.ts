import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';

import type { BoardWords } from '~/features/menu-designs/board/board-words';
import type { MenuWords } from '~/features/menu-designs/menu/menu-words';

export function menuWordsIn(locale: Locale): MenuWords {
    return {
        common: translatorIn(locale, 'common'),
        locale,
        sheets: translatorIn(locale, 'menuSheets'),
    };
}

export function boardWordsIn(locale: Locale): BoardWords {
    return { locale, t: translatorIn(locale, 'menuBoard') };
}

export const DUTCH_MENU = menuWordsIn(DEFAULT_LOCALE);
export const DUTCH_BOARD = boardWordsIn(DEFAULT_LOCALE);
