import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import { DEFAULT_LOCALE, localeOr } from '@minomarkt/shared/values/locale';
import { getRequestConfig } from 'next-intl/server';

import { messagesIn } from './messages';

const readRequestConfig = getRequestConfig(
    async ({ locale: given, requestLocale }) => {
        const locale = localeOr(given ?? (await requestLocale), DEFAULT_LOCALE);
        return {
            locale,
            messages: messagesIn(locale),
            timeZone: SHOP_TIME_ZONE,
        };
    },
);

export default readRequestConfig;
