import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import { doEach, doEachTogether } from '~/lib/do-each';
import { type StateChangeRow, StateReason } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { findUnlogged, writeLog } from '~/modules/staff/access/log';
import { isFromThisShop } from '~/workflows/messages/mail-start';

import { findHalfSteps, readChanges } from './finish-stopped';
import { findUnfollowedContacts } from './follow-contact';
import { findUnfollowedMoves } from './follow-move';
import { entryOfStep, lineOfStep } from './log-step';
import { finishStoppedWork } from './whole-order';

const DAYS_TO_LOOK_BACK = 3;

type FindStopped = (
    scope: MedusaContainer,
    since: Date,
    settled: Date,
) => Promise<string[]>;

function firstDay(): Date {
    return subDays(new Date(), DAYS_TO_LOOK_BACK);
}

async function readTouched(
    scope: MedusaContainer,
    since: Date,
    settled: Date,
): Promise<StateChangeRow[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { updated_at: { $gte: since, $lte: settled } },
            { select: ['id', 'order_id'], take: null },
        );
    return records.length === 0
        ? []
        : readChanges(
              scope,
              records.map((record) => record.order_id),
          );
}

export async function writeMissingLines(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    const since = firstDay();
    const changes = await readTouched(scope, since, settled);
    const taken = [...Map.groupBy(changes, (change) => change.order_id)]
        .flatMap(([, ofOrder]) =>
            ofOrder.filter(
                ({ reason }, place) =>
                    reason !== StateReason.Undone &&
                    ofOrder[place + 1]?.reason !== StateReason.Undone,
            ),
        )
        .filter(
            ({ changed_at, created_at }) =>
                changed_at >= since && isFromThisShop(created_at, changed_at),
        );
    const lines = taken.flatMap((change) => {
        const line = lineOfStep(change);
        return line === null ? [] : [{ ...line, change }];
    });
    return doEachTogether(
        await findUnlogged(scope, lines),
        async ({ change }) => writeLog(scope, await entryOfStep(scope, change)),
    );
}

async function findHalfOrders(
    scope: MedusaContainer,
    since: Date,
    settled: Date,
): Promise<string[]> {
    const changes = await readTouched(scope, since, settled);
    return [...(await findHalfSteps(scope, changes)).keys()];
}

const FINDERS: readonly FindStopped[] = [
    findHalfOrders,
    findUnfollowedMoves,
    findUnfollowedContacts,
];

export async function repairStopped(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    let repaired = 0;
    await doEach(FINDERS, async (find) => {
        const done = await doEachTogether(
            await find(scope, firstDay(), settled),
            (orderId) => finishStoppedWork(scope).run({ input: { orderId } }),
        );
        repaired += done;
    });
    return repaired;
}
