import type { MedusaContainer } from '@medusajs/framework/types';
import { forNobody } from '@minomarkt/observability/caller';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { storedInLanguage } from '~/workflows/menu/in-language';
import { readRatings } from '~/workflows/menu/menu-history';
import { assembleCards, assembleSale } from '~/workflows/menu/read-catalogue';
import {
    readCategories,
    readStoredSale,
} from '~/workflows/menu/stored-catalogue';

import type { MenuForExtras } from './read-extras';

const LONGEST_KEPT_MS = 60_000;

interface Kept {
    readonly menu: Promise<MenuForExtras>;
    readonly until: number;
}

const kept = new Map<Locale, Kept>();

async function readNow(
    scope: MedusaContainer,
    language: Locale,
): Promise<MenuForExtras> {
    const now = new Date();
    const [sale, categories, ratings] = await Promise.all([
        readStoredSale(scope, now),
        readCategories(scope),
        readRatings(scope, null),
    ]);
    const stored = await storedInLanguage(scope, language, sale);
    return {
        categories: categories.map(({ id, metadata }) => ({
            id,
            kind: metadata?.kind ?? null,
        })),
        dishes: assembleCards(assembleSale(stored, now), {
            ...stored,
            categories,
            ratings,
        }),
    };
}

export function readMenuForExtras(
    scope: MedusaContainer,
    language: Locale = DEFAULT_LOCALE,
): Promise<MenuForExtras> {
    const last = kept.get(language);
    if (last !== undefined && last.until > Date.now()) {
        return last.menu;
    }
    const reading: Kept = {
        menu: forNobody(() => readNow(scope, language)),
        until: Date.now() + LONGEST_KEPT_MS,
    };
    kept.set(language, reading);
    reading.menu.catch(() => {
        if (kept.get(language) === reading) {
            kept.delete(language);
        }
    });
    return reading.menu;
}
