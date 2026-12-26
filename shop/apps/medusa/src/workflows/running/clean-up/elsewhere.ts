import type { MedusaContainer } from '@medusajs/framework/types';
import { SiteCleanUp } from '@minomarkt/shared/shapes/site-clean-up';
import { subDays } from 'date-fns';

import { readEnvironment } from '../../../environment.ts';
import { PRINTING_MODULE } from '../../../modules/printing/index.ts';
import type { PrintingService } from '../../../modules/printing/service.ts';
import type { Forgotten } from '../../../telegram/forget.ts';
import { forgetReceiver } from '../../messages/forget-receiver.ts';
import { forgetCard } from '../../telegram/forget-card.ts';
import { forgetMessages } from '../../telegram/forget-messages.ts';
import { ROWS_AT_ONCE } from './batches.ts';
import { KEEP_DAYS } from './periods.ts';

const LONGEST_ANSWER_MS = 60_000;

function oldestTechnical(): Date {
    return subDays(new Date(), KEEP_DAYS.technical);
}

function countOrFail({ done, failed }: Forgotten): number {
    if (failed > 0) {
        throw new Error(`${failed} messages in Telegram still hold a person.`);
    }
    return done;
}

export async function forgetCards(scope: MedusaContainer): Promise<number> {
    const { result } = await forgetCard(scope).run({ input: {} });
    return countOrFail(result);
}

export async function forgetTelegramMessages(
    scope: MedusaContainer,
): Promise<number> {
    const { result } = await forgetMessages(scope).run();
    return countOrFail(result);
}

export async function forgetReceivers(
    scope: MedusaContainer,
): Promise<number> {
    const { result } = await forgetReceiver(scope).run({
        input: { before: oldestTechnical() },
    });
    return result.messages + result.notifications;
}

export async function clearPrintContent(
    scope: MedusaContainer,
): Promise<number> {
    const printing = scope.resolve<PrintingService>(PRINTING_MODULE);
    const before = oldestTechnical();
    let cleared = 0;
    let found = ROWS_AT_ONCE;
    while (found === ROWS_AT_ONCE) {
        found = await printing.clearOldContent(before, ROWS_AT_ONCE);
        cleared += found;
    }
    return cleared;
}

export async function cleanUpSite(): Promise<number> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const answer = await fetch(new URL('/internal/clean-up', SITE_URL), {
        headers: { 'x-site-key': SITE_KEY },
        method: 'POST',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`The site did not clean up: ${answer.status}.`);
    }
    const {
        earlierPhotos,
        finishedJobs,
        photosPassedOn,
        photosWaiting,
        unknownAddresses,
    } = SiteCleanUp.parse(await answer.json());
    if (photosWaiting > 0) {
        throw new Error(`${photosWaiting} photos still have to be passed on.`);
    }
    return (
        earlierPhotos + finishedJobs + photosPassedOn + unknownAddresses
    );
}
