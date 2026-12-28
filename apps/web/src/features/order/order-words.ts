import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { OrderWords } from './order-state';

export async function readOrderWords(): Promise<OrderWords> {
    const [locale, t] = await Promise.all([
        getLocale(),
        getTranslations('order'),
    ]);
    return { locale, t };
}
