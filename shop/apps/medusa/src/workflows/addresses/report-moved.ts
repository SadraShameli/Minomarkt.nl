import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { ShopEvent, ShopEventContent } from '@minomarkt/shared/events';
import {
    type MovedAddress,
    MovedKind,
} from '@minomarkt/shared/shapes/moved-address';

import { readEnvironment } from '../../environment.ts';
import { describeError } from '../../lib/describe-error.ts';
import { markReported } from './mark-reported.ts';
import {
    READ_THINGS,
    termFolder,
    type Thing,
    ThingSource,
} from './read-things.ts';

const LONGEST_ANSWER_MS = 5000;

export interface ReportedAddresses {
    readonly [count: string]: number;
    readonly failed: number;
    readonly noted: number;
    readonly sent: number;
}

async function tellSite(moved: MovedAddress): Promise<void> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const answer = await fetch(new URL('/internal/moved', SITE_URL), {
        body: JSON.stringify(moved),
        headers: {
            'content-type': 'application/json',
            'x-site-key': SITE_KEY,
        },
        method: 'POST',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`The site took no new address: ${answer.status}.`);
    }
}

function pathOf(folder: string, address: string): string {
    return `${folder}${address}/`;
}

async function tellMove(
    { address, folder, id, kind }: Thing,
    reported: string,
): Promise<void> {
    await tellSite({
        kind,
        id,
        oldPath: pathOf(folder, reported),
        newPath: pathOf(folder, address),
    });
}

async function reportThings(
    scope: MedusaContainer,
    things: readonly Thing[],
): Promise<ReportedAddresses> {
    const told: Thing[] = [];
    let failed = 0;
    let sent = 0;
    for (const thing of things) {
        const { address, reported } = thing;
        if (address === reported) {
            continue;
        }
        try {
            if (reported !== null) {
                await tellMove(thing, reported);
                sent += 1;
            }
            told.push(thing);
        } catch (error) {
            failed += 1;
            scope
                .resolve(ContainerRegistrationKeys.LOGGER)
                .error(
                    `The new address of ${thing.kind} ${thing.id} was not told: ${describeError(error)}`,
                );
        }
    }
    if (told.length > 0) {
        await markReported(scope).run({ input: { told } });
    }
    return { failed, noted: told.length - sent, sent };
}

function requireAllTold(reported: ReportedAddresses): ReportedAddresses {
    if (reported.failed > 0) {
        throw new Error(
            `The site did not hear of ${reported.failed} new addresses.`,
        );
    }
    return reported;
}

export async function reportMoved(
    scope: MedusaContainer,
    source: ThingSource,
    id: string,
): Promise<ReportedAddresses> {
    return requireAllTold(
        await reportThings(scope, await READ_THINGS[source](scope, [id])),
    );
}

export async function reportMovedTerm(
    scope: MedusaContainer,
    {
        id,
        kind,
        newAddress,
        oldAddress,
    }: ShopEventContent<typeof ShopEvent.AddressChanged>,
): Promise<ReportedAddresses> {
    const [term] = await READ_THINGS[ThingSource.Terms](scope, [id]);
    if (oldAddress !== term?.reported) {
        const folder = termFolder(kind);
        await tellSite({
            kind: MovedKind.Term,
            id,
            oldPath: pathOf(folder, oldAddress),
            newPath: pathOf(folder, newAddress),
        });
    }
    return reportMoved(scope, ThingSource.Terms, id);
}

export async function reportEveryMove(
    scope: MedusaContainer,
): Promise<ReportedAddresses> {
    const things: Thing[] = [];
    for (const source of Object.values(ThingSource)) {
        things.push(...(await READ_THINGS[source](scope, null)));
    }
    return requireAllTold(await reportThings(scope, things));
}
