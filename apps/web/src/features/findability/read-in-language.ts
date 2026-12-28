import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { InLanguage } from './in-language';

export async function readInLanguage(): Promise<InLanguage> {
    const [locale, t] = await Promise.all([
        getLocale(),
        getTranslations('findability'),
    ]);
    return { locale, t };
}
