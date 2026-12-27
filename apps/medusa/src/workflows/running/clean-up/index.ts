import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { describeError } from '~/lib/describe-error';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';

import { removeLooseAddresses } from './addresses.ts';
import { removeOldCarts } from './carts.ts';
import {
    cleanUpSite,
    clearPrintContent,
    forgetCards,
    forgetReceivers,
    forgetTelegramMessages,
} from './elsewhere.ts';
import {
    removeConfirmations,
    removeOneTimeLinks,
    removeTelegramSessions,
    removeTelegramUpdates,
} from './links.ts';
import { removeOldOrders } from './orders.ts';
import {
    forgetPrivacyContacts,
    forgetPrivacyFiles,
    removeGuestsWithoutOrder,
    removeStockAlerts,
    removeUnconfirmedSignups,
} from './people.ts';
import { closeUntouchedRequests, removeClosedRequests } from './requests.ts';
import {
    forgetCopyErrors,
    forgetMeasuring,
    forgetOriginDetail,
    removeActionLog,
    removeJobRuns,
    removeMollieMessages,
    removeOldVersions,
    removeReportFiles,
    removeSearchWords,
} from './technical.ts';

export const CLEAN_UP = 'clean-up';

type CleanUp = (scope: MedusaContainer) => Promise<number>;

const KINDS: readonly (readonly [name: string, cleanUp: CleanUp])[] = [
    ['orders', removeOldOrders],
    ['carts', removeOldCarts],
    ['guests', removeGuestsWithoutOrder],
    ['addresses', (scope) => removeLooseAddresses(scope)],
    ['telegram-cards', forgetCards],
    ['telegram-messages', forgetTelegramMessages],
    ['receivers', forgetReceivers],
    ['prints', clearPrintContent],
    ['site', cleanUpSite],
    ['requests-closed', closeUntouchedRequests],
    ['requests', removeClosedRequests],
    ['signups', removeUnconfirmedSignups],
    ['stock-alerts', removeStockAlerts],
    ['privacy-files', forgetPrivacyFiles],
    ['privacy-contacts', forgetPrivacyContacts],
    ['links', removeOneTimeLinks],
    ['confirmations', removeConfirmations],
    ['telegram-sessions', removeTelegramSessions],
    ['telegram-updates', removeTelegramUpdates],
    ['measuring', forgetMeasuring],
    ['origins', forgetOriginDetail],
    ['mollie-messages', removeMollieMessages],
    ['copy-errors', forgetCopyErrors],
    ['search-words', removeSearchWords],
    ['versions', removeOldVersions],
    ['report-files', removeReportFiles],
    ['job-runs', removeJobRuns],
    ['action-log', removeActionLog],
];

async function reportFailure(
    scope: MedusaContainer,
    part: string,
    fault: unknown,
): Promise<void> {
    const failedAt = new Date();
    scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The clean-up of ${part} failed: ${describeError(fault)}`);
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.JobFailed,
            subject: {
                event: `${part}:${dayOf(failedAt)}`,
                id: CLEAN_UP,
                type: 'job',
            },
            values: {
                failedAt: failedAt.toISOString(),
                job: CLEAN_UP,
                part,
            },
        },
    });
}

export async function cleanUp(
    scope: MedusaContainer,
): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    const faults: unknown[] = [];
    for (const [name, cleanUpKind] of KINDS) {
        try {
            counts[name] = await cleanUpKind(scope);
        } catch (error) {
            faults.push(error);
            await reportFailure(scope, name, error).catch((error: unknown) =>
                faults.push(error),
            );
        }
    }
    if (faults.length > 0) {
        scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .info(`The clean-up did: ${JSON.stringify(counts)}`);
        throw new AggregateError(faults, 'Not every kind was cleaned up');
    }
    return counts;
}
