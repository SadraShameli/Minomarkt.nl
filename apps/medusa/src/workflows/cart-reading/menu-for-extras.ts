import type { MedusaContainer } from '@medusajs/framework/types';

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

let kept: Kept | null = null;

async function readNow(scope: MedusaContainer): Promise<MenuForExtras> {
    const now = new Date();
    const [stored, categories, ratings] = await Promise.all([
        readStoredSale(scope, now),
        readCategories(scope),
        readRatings(scope, null),
    ]);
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
): Promise<MenuForExtras> {
    if (kept !== null && kept.until > Date.now()) {
        return kept.menu;
    }
    const reading: Kept = {
        menu: readNow(scope),
        until: Date.now() + LONGEST_KEPT_MS,
    };
    kept = reading;
    reading.menu.catch(() => {
        if (kept === reading) {
            kept = null;
        }
    });
    return reading.menu;
}
