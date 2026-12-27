import type { Locale } from '@minomarkt/shared/values/locale';

import type { Translator } from '~/lib/i18n/translator';

export type SheetTranslator = Translator<'menuSheets'>;

export interface MenuWords {
    readonly common: Translator<'common'>;
    readonly locale: Locale;
    readonly sheets: SheetTranslator;
}
