import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { ShopWords } from './shop-words';

export async function readShopWords(): Promise<ShopWords> {
    const [account, common, faults, locale, shop] = await Promise.all([
        getTranslations('problems.account'),
        getTranslations('common'),
        getTranslations('faults'),
        getLocale(),
        getTranslations('problems.shop'),
    ]);
    return { account, common, faults, locale, shop };
}
