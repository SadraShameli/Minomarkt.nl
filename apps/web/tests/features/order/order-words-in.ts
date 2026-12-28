import type { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';

import type { OrderWords } from '~/features/order/order-state';

export function orderWordsIn(locale: Locale): OrderWords {
    return { locale, t: translatorIn(locale, 'order') };
}
