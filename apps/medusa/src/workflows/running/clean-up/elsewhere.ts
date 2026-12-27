import type { MedusaContainer } from '@medusajs/framework/types';
import { SiteCleanUp } from '@minomarkt/shared/shapes/site-clean-up';
import { subDays } from 'date-fns';

import { askSite } from '~/lib/ask-site';
import { PRINTING_MODULE } from '~/modules/printing/index';
import type { PrintingService } from '~/modules/printing/service';
import type { Forgotten } from '~/telegram/forget';
import { forgetReceiver } from '~/workflows/messages/forget-receiver';
import { forgetCard } from '~/workflows/telegram/forget-card';
import { forgetMessages } from '~/workflows/telegram/forget-messages';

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

export async function forgetReceivers(scope: MedusaContainer): Promise<number> {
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
    const answer = await askSite('/internal/clean-up', {
        longestMs: LONGEST_ANSWER_MS,
        method: 'POST',
    });
    const { finishedJobs, photosPassedOn, photosWaiting, unknownAddresses } =
        SiteCleanUp.parse(await answer.json());
    if (photosWaiting > 0) {
        throw new Error(`${photosWaiting} photos still have to be passed on.`);
    }
    return finishedJobs + photosPassedOn + unknownAddresses;
}
