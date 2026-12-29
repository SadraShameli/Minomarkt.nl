import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import {
    DEFAULT_LOCALE,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';
import { getRequestConfig } from 'next-intl/server';
import { locale as localeInAddress } from 'next/root-params';
import { connection } from 'next/server';

import { BUILD_ONLY } from '~/lib/build-only';

import { compiledMessagesIn } from './compiled-messages';
import { requestLocale } from './request-locale';

const IN_ACTION_OR_HANDLER = /inside a (?:Route Handler|Server Action)/;

async function presentLocale(): Promise<Locale> {
    try {
        const locale: unknown = await localeInAddress();
        if (locale === BUILD_ONLY) {
            await connection();
        }
        return localeOr(locale, DEFAULT_LOCALE);
    } catch (error) {
        if (
            error instanceof Error &&
            IN_ACTION_OR_HANDLER.test(error.message)
        ) {
            return requestLocale();
        }
        throw error;
    }
}

const readRequestConfig = getRequestConfig(async ({ locale: given }) => {
    const locale = given ?? (await presentLocale());
    return {
        locale,
        messages: compiledMessagesIn(locale),
        timeZone: SHOP_TIME_ZONE,
    };
});

export default readRequestConfig;
