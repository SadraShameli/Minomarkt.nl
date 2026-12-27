import type { Locale } from '@minomarkt/shared/values/locale';
import { useLocale, useTranslations } from 'next-intl';

import type { Translator } from '~/lib/i18n/translator';

export interface ShopWords {
    readonly account: Translator<'problems.account'>;
    readonly common: Translator<'common'>;
    readonly faults: Translator<'faults'>;
    readonly locale: Locale;
    readonly shop: Translator<'problems.shop'>;
}

export function useShopWords(): ShopWords {
    return {
        account: useTranslations('problems.account'),
        common: useTranslations('common'),
        faults: useTranslations('faults'),
        locale: useLocale(),
        shop: useTranslations('problems.shop'),
    };
}
