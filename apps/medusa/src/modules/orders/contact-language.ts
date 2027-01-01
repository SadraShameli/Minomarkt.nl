import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { Locale } from '@minomarkt/shared/values/locale';

import type { OrderRow } from './history';

export function contactLanguage(
    record: Pick<OrderRow, 'contact_language' | 'language'> | undefined,
): Locale {
    return StoredLocale.parse(record?.contact_language ?? record?.language);
}
