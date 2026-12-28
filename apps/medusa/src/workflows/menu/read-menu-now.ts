import type { MedusaContainer } from '@medusajs/framework/types';
import { forNobody } from '@minomarkt/observability/caller';
import { MenuNow } from '@minomarkt/shared/shapes/catalogue';

import { assembleNow } from './read-catalogue';
import { readStoredNow, readStoredPackages } from './stored-catalogue';

let reading: Promise<MenuNow> | null = null;

async function readNow(scope: MedusaContainer): Promise<MenuNow> {
    const now = new Date();
    const [stored, contents] = await Promise.all([
        readStoredNow(scope, now),
        readStoredPackages(scope),
    ]);
    return MenuNow.parse(assembleNow({ ...stored, ...contents }, now));
}

export function readMenuNow(scope: MedusaContainer): Promise<MenuNow> {
    reading ??= forNobody(() => readNow(scope)).finally(() => {
        reading = null;
    });
    return reading;
}
