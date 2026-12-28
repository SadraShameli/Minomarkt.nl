import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { InLanguage } from './facts-from-settings';

export async function readFactLanguage(): Promise<InLanguage> {
    const [common, locale, pay, t] = await Promise.all([
        getTranslations('common'),
        getLocale(),
        getTranslations('order.pay.sentence'),
        getTranslations('pages.facts'),
    ]);
    return { common, locale, pay, t };
}
