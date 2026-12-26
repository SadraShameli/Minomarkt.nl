import type { MedusaContainer } from '@medusajs/framework/types';
import { PriceListStatus } from '@medusajs/framework/utils';
import { subDays } from 'date-fns';

import { doTogether } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import { checkDishes } from '../workflows/catalogue/check-dish.ts';
import {
    readOfferLists,
    readOffersInLists,
} from '../workflows/catalogue/offer-rows.ts';
import { readDishesOfVariants } from '../workflows/catalogue/offer-rules.ts';
import {
    readSubjects,
    sendDishChanged,
} from '../workflows/catalogue/subjects.ts';

const JOB = 'offers';

async function readLastTurn(
    scope: MedusaContainer,
    now: Date,
): Promise<Date> {
    const [last] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { complete: true, job: JOB },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    return last ? new Date(last.started_at) : subDays(now, 1);
}

export async function tellTurnedOffers(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<JobResult> {
    const since = await readLastTurn(scope, now);
    const hasTurned = (moment: Date | null): boolean =>
        moment !== null && moment > since && moment <= now;
    const turned = (await readOfferLists(scope)).filter(
        ({ endsAt, startsAt, status }) =>
            status === PriceListStatus.ACTIVE &&
            (hasTurned(startsAt) || hasTurned(endsAt)),
    );
    const offers = await readOffersInLists(
        scope,
        turned.map(({ id }) => id),
    );
    const dishes = await readDishesOfVariants(
        scope,
        offers.map(({ variantId }) => variantId),
    );
    const dishIds = new Set([...dishes.values()].map(({ id }) => id));
    await sendDishChanged(scope, await readSubjects(scope, [...dishIds]));
    return { dishes: dishIds.size, lists: turned.length };
}

export function watchDishes(scope: MedusaContainer): Promise<JobResult> {
    return doTogether({
        alerts: () => checkDishes(scope),
        offers: () => tellTurnedOffers(scope),
    });
}

const offers = defineJob({
    name: JOB,
    times: '*/15 * * * *',
    work: watchDishes,
});

export default offers;

export const config = offers.config;
