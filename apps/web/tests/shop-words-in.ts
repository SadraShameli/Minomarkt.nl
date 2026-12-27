import type { Locale } from '@minomarkt/shared/values/locale';

import type { ShopWords } from '~/components/problem-text/shop-words';

import { translatorIn } from './translator-in';

export function shopWordsIn(locale: Locale): ShopWords {
    return {
        account: translatorIn(locale, 'problems.account'),
        common: translatorIn(locale, 'common'),
        faults: translatorIn(locale, 'faults'),
        locale,
        shop: translatorIn(locale, 'problems.shop'),
    };
}
