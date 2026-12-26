import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError, Modules } from '@medusajs/framework/utils';
import { KeyedService, KeyFault } from '@minomarkt/emails/lib/alerts';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { addMinutes } from 'date-fns';
import { z } from 'zod';

import {
    defineOutsideCopy,
    readOutsideCopy,
    type SentCopy,
} from '../lib/outside-copy.ts';
import { raiseAlertAlone } from '../workflows/messages/raise-alert.ts';
import { SearchList } from '../workflows/search/fill-list.ts';
import {
    refreshSearch,
    statusOf,
} from '../workflows/search/refresh-search.ts';

const service = OutsideCopyService.Algolia;

export const CHANGED_DOCUMENTS = SearchList.Site;
export const FULL_REBUILD = `${SearchList.Site}:full`;

const MINUTES_BETWEEN_TURNS = 4;

const Subject = z.enum([CHANGED_DOCUMENTS, FULL_REBUILD]);

const NoListInUse = z.object({
    type: z.literal(MedusaError.Types.NOT_ALLOWED),
});

const FAULTS: ReadonlyMap<number, KeyFault> = new Map([
    [401, KeyFault.Refused],
    [402, KeyFault.NoCredit],
    [403, KeyFault.Refused],
]);

async function rebuildAll(scope: MedusaContainer): Promise<SentCopy | null> {
    const { result } = await refreshSearch(scope).run();
    const [fault] = result.failed;
    if (fault) {
        throw Object.assign(
            new Error(`"${fault.list}" was not rebuilt: ${fault.error}`),
            fault.status === null ? {} : { status: fault.status },
        );
    }
    return result.refused.length > 0 ? null : { fingerprint: null };
}

async function sendChanges(scope: MedusaContainer): Promise<SentCopy | null> {
    const began = new Date();
    const last = await readOutsideCopy(scope, {
        service,
        subject: CHANGED_DOCUMENTS,
    });
    try {
        await scope.resolve(Modules.SEARCH).reindex({
            index: SearchList.Site,
            since: last?.sent_at ?? new Date(0),
        });
    } catch (error) {
        if (!NoListInUse.safeParse(error).success) {
            throw error;
        }
        await rebuildAll(scope);
    }
    return {
        fingerprint: null,
        sentAt: began,
        againAt: addMinutes(began, MINUTES_BETWEEN_TURNS),
    };
}

async function alertAboutKey(
    scope: MedusaContainer,
    error: unknown,
): Promise<void> {
    const fault = FAULTS.get(statusOf(error) ?? 0);
    if (fault === undefined) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.KeysUnreadable,
            subject: {
                type: 'service',
                id: `${service}:${dayOf(new Date())}`,
            },
            values: { fault, service: KeyedService.Algolia },
        },
    });
}

export default defineOutsideCopy({
    service,
    waits: [{ minutes: MINUTES_BETWEEN_TURNS }],
    maximumAge: null,
    send: async (scope, subject) => {
        const send =
            Subject.parse(subject) === FULL_REBUILD ? rebuildAll : sendChanges;
        try {
            return await send(scope);
        } catch (error) {
            await alertAboutKey(scope, error);
            throw error;
        }
    },
    findMissing: async () => [CHANGED_DOCUMENTS],
});
