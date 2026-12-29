import type { MedusaContainer } from '@medusajs/framework/types';
import { forNobody } from '@minomarkt/observability/caller';
import { ItemsNow, MenuNow } from '@minomarkt/shared/shapes/catalogue';

import { readMenuVersion } from './menu-version';
import { nextMoment } from './next-moment';
import { assembleNow } from './read-catalogue';
import { readStoredNow, readStoredPackages } from './stored-catalogue';

interface Present {
    readonly items: ItemsNow;
    readonly menu: MenuNow;
    readonly until: Date | null;
}

interface Reading {
    readonly present: Promise<Present>;
    until: Date | null;
    readonly version: string;
}

let latest: Reading | null = null;

async function readNow(scope: MedusaContainer): Promise<Present> {
    const now = new Date();
    const [stored, contents] = await Promise.all([
        readStoredNow(scope, now),
        readStoredPackages(scope),
    ]);
    const assembled = assembleNow({ ...stored, ...contents }, now);
    return {
        items: ItemsNow.parse(assembled),
        menu: MenuNow.parse(assembled),
        until: nextMoment(stored, now),
    };
}

function startReading(scope: MedusaContainer, version: string): Reading {
    const reading: Reading = {
        present: forNobody(() => readNow(scope)),
        until: null,
        version,
    };
    reading.present.then(
        ({ until }) => {
            reading.until = until;
        },
        () => {
            if (latest === reading) {
                latest = null;
            }
        },
    );
    return reading;
}

function isOver({ until }: Reading): boolean {
    return until !== null && until <= new Date();
}

export async function readPresent(scope: MedusaContainer): Promise<Present> {
    const version = await readMenuVersion(scope);
    if (latest?.version !== version || isOver(latest)) {
        latest = startReading(scope, version);
    }
    return latest.present;
}
