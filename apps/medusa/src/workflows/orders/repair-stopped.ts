import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import { doEach, doEachTogether, readAhead } from '~/lib/do-each';
import { type StateChangeRow, StateReason } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { findUnlogged, writeLog } from '~/modules/staff/access/log';
import { isFromThisShop } from '~/workflows/messages/mail-start';

import { findHalfOrders } from './find-stopped';
import { readChanges } from './finish-stopped';
import { findUnfollowedContacts } from './follow-contact';
import { findUnfollowedMoves } from './follow-move';
import { entryOfStep, lineOfStep } from './log-step';
import { finishStoppedWork } from './whole-order';

const DAYS_TO_LOOK_BACK = 3;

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

async function writeMissingLines(
    scope: MedusaContainer,
    changes: readonly StateChangeRow[],
    since: Date,
): Promise<number> {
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

export async function repairStopped(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    const since = subDays(new Date(), DAYS_TO_LOOK_BACK);
    const touched = readAhead(readTouched(scope, since, settled));
    const finish = async (finding: Promise<string[]>): Promise<number> =>
        doEachTogether(await finding, (orderId) =>
            finishStoppedWork(scope).run({ input: { orderId } }),
        );
    let repaired = 0;
    await doEach(
        [
            async () => writeMissingLines(scope, await touched, since),
            async () => finish(findHalfOrders(scope, await touched)),
            () => finish(findUnfollowedMoves(scope, since, settled)),
            () => finish(findUnfollowedContacts(scope, since, settled)),
        ],
        async (repair) => {
            const done = await repair();
            repaired += done;
        },
    );
    return repaired;
}
