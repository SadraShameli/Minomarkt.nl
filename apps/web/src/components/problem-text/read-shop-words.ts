import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { ShopWords } from './shop-words';

export async function readShopWords(): Promise<ShopWords> {
    const [common, faults, locale, shop] = await Promise.all([
        getTranslations('common'),
        getTranslations('faults'),
        getLocale(),
        getTranslations('problems.shop'),
    ]);
    return { common, faults, locale, shop };
}
