import type { Logger, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    MedusaError,
    Modules,
} from '@medusajs/framework/utils';
import { KeyedService, KeyFault } from '@minomarkt/emails/lib/alerts';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { addMinutes, subMinutes } from 'date-fns';
import { z } from 'zod';

import {
    defineOutsideCopy,
    readOutsideCopy,
    type SentCopy,
} from '~/lib/outside-copy';
import { isOverQuota } from '~/lib/over-quota';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';
import { fingerprintLists, withOneReading } from '~/workflows/search/fill-list';
import { refreshSearch, statusOf } from '~/workflows/search/refresh-search';
import { SEARCH_LISTS, SearchList } from '~/workflows/search/search-lists';

const service = OutsideCopyService.Algolia;

export const CHANGED_DOCUMENTS = SearchList.Site;
export const FULL_REBUILD = `${SearchList.Site}:full`;

const JOB = 'outside-copies';
const MINUTES_BETWEEN_TURNS = 4;
const MINUTES_BEFORE_ALERT = 30;
const PART = 'zoeklijsten';

const Subject = z.enum([CHANGED_DOCUMENTS, FULL_REBUILD]);

const NoListInUse = z.object({
    type: z.enum([MedusaError.Types.NOT_ALLOWED, MedusaError.Types.NOT_FOUND]),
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
            new Error(`"${fault.list}" was not rebuilt: ${fault.error}`, {
                cause: fault.isOverQuota
                    ? new Error('Quota exceeded')
                    : undefined,
            }),
            fault.status === null ? {} : { status: fault.status },
        );
    }
    return result.refused.length > 0 ? null : { fingerprint: null };
}

let hasCompared = false;

async function sendChanges(scope: MedusaContainer): Promise<SentCopy | null> {
    const began = new Date();
    const last = await readOutsideCopy(scope, {
        service,
        subject: CHANGED_DOCUMENTS,
    });
    const since = last?.sent_at ?? new Date(0);
    const againAt = addMinutes(began, MINUTES_BETWEEN_TURNS);
    const { fingerprint, sent } = await withOneReading(scope, async () => {
        const content = await fingerprintLists(scope);
        const isHeld =
            hasCompared &&
            content !== null &&
            last !== null &&
            last.error === null &&
            last.fingerprint === content;
        return {
            fingerprint: content,
            sent: isHeld
                ? null
                : await Promise.allSettled(
                      SEARCH_LISTS.map((index) =>
                          scope
                              .resolve(Modules.SEARCH)
                              .reindex({ index, since }),
                      ),
                  ),
        };
    });
    if (sent === null) {
        return { fingerprint, sentAt: since, againAt };
    }
    const reasons = sent.map((one): unknown =>
        one.status === 'rejected' ? one.reason : null,
    );
    const missing = SEARCH_LISTS.filter(
        (_, place) => NoListInUse.safeParse(reasons[place]).success,
    );
    const faults = reasons.filter(
        (reason) => reason !== null && !NoListInUse.safeParse(reason).success,
    );
    if (missing.length > 0) {
        scope
            .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
            .warn(
                `Not there: search list ${missing.join(', ')}. All lists are made again.`,
            );
        await rebuildAll(scope);
    }
    if (faults.length > 0) {
        throw faults[0];
    }
    hasCompared = true;
    return { fingerprint, sentAt: began, againAt };
}

async function alertAboutKey(
    scope: MedusaContainer,
    error: unknown,
): Promise<void> {
    const fault = isOverQuota(error)
        ? KeyFault.QuotaUsed
        : FAULTS.get(statusOf(error) ?? 0);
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

async function alertWhenStillBroken(
    scope: MedusaContainer,
    subject: string,
): Promise<void> {
    const now = new Date();
    const since = (await readOutsideCopy(scope, { service, subject }))
        ?.failing_since;
    if (!since || since > subMinutes(now, MINUTES_BEFORE_ALERT)) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.JobFailed,
            subject: {
                type: 'job',
                id: JOB,
                event: `${service}:${since.toISOString()}`,
            },
            values: {
                failedAt: now.toISOString(),
                job: JOB,
                part: PART,
            },
        },
    });
}

export default defineOutsideCopy({
    service,
    waits: [{ minutes: MINUTES_BETWEEN_TURNS }],
    maximumAge: null,
    oneByOne: true,
    send: async (scope, subject) => {
        const send =
            Subject.parse(subject) === FULL_REBUILD ? rebuildAll : sendChanges;
        try {
            return await send(scope);
        } catch (error) {
            await alertAboutKey(scope, error);
            await alertWhenStillBroken(scope, subject);
            throw error;
        }
    },
    findMissing: async () => [CHANGED_DOCUMENTS],
});
