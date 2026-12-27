import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import { doEach } from '~/lib/do-each';
import { type StateChangeRow, StateReason } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { findUnlogged, writeLog } from '~/modules/staff/access/log';

import { isFromThisShop } from '../messages/mail-start.ts';
import { findHalfSteps, readChanges } from './finish-stopped.ts';
import { findUnfollowedContacts } from './follow-contact.ts';
import { findUnfollowedMoves } from './follow-move.ts';
import { entryOfStep, lineOfStep } from './log-step.ts';
import { finishStoppedWork } from './whole-order.ts';

const DAYS_TO_LOOK_BACK = 3;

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
    return doEach(await findUnlogged(scope, lines), async ({ change }) =>
        writeLog(scope, await entryOfStep(scope, change)),
    );
}

async function repairSteps(
    scope: MedusaContainer,
    since: Date,
    settled: Date,
): Promise<{ readonly half: string[]; readonly written: number }> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { updated_at: { $gte: since, $lte: settled } },
            { select: ['id', 'order_id'], take: null },
        );
    if (records.length === 0) {
        return { half: [], written: 0 };
    }
    const changes = await readChanges(
        scope,
        records.map((record) => record.order_id),
    );
    const written = await writeMissingLines(scope, changes, since);
    return {
        half: [...(await findHalfSteps(scope, changes)).keys()],
        written,
    };
}

export async function repairStopped(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    const since = subDays(new Date(), DAYS_TO_LOOK_BACK);
    const { half, written } = await repairSteps(scope, since, settled);
    const [moves, contacts] = await Promise.all([
        findUnfollowedMoves(scope, since, settled),
        findUnfollowedContacts(scope, since, settled),
    ]);
    const repaired = await doEach(
        [...new Set([...half, ...moves, ...contacts])],
        (orderId) => finishStoppedWork(scope).run({ input: { orderId } }),
    );
    return written + repaired;
}
