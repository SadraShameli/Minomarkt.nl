import { randomUUID } from 'node:crypto';

import { POINTS_BOOKING_NAMES } from '@minomarkt/emails/lib/names';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { readOrderNumbers } from '~/modules/orders/order-numbers';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsService } from '~/modules/points/service';

import {
    done,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

export const points: PersonSource = {
    erase: async (scope, { customerIds }) => {
        const service = scope.resolve<PointsService>(POINTS_MODULE);
        let erased = 0;
        for (const customerId of customerIds) {
            await underSmallLock(
                scope,
                SmallLock.points(customerId),
                async () => {
                    const entries = await service.listPointsEntries(
                        { customer_id: customerId },
                        { select: ['id'], take: null },
                    );
                    await service.updatePointsEntries({
                        data: {
                            customer_id: `erased_${randomUUID()}`,
                            reason: null,
                        },
                        selector: { id: entries.map(({ id }) => id) },
                    });
                    erased += entries.length;
                },
            );
        }
        return done(erased);
    },
    export: async (scope, { customerIds }) => {
        const service = scope.resolve<PointsService>(POINTS_MODULE);
        const [entries, balances] = await Promise.all([
            service.listPointsEntries(
                { customer_id: [...customerIds] },
                { order: { created_at: 'DESC', id: 'DESC' }, take: null },
            ),
            Promise.all(customerIds.map((id) => service.readBalance(id))),
        ]);
        const numbers = await readOrderNumbers(
            scope,
            entries.map((entry) => entry.order_id),
        );
        const balance = balances.reduce((sum, one) => sum + one.balance, 0);
        return entries.length === 0
            ? []
            : part('Punten', [
                  { lines: lines({ Punten: balance }), title: 'Saldo' },
                  ...entries.map((entry) => ({
                      lines: lines({
                          Op: momentText(entry.created_at),
                          Punten: entry.points,
                          Stand: entry.state,
                          Bestelling: entry.order_id
                              ? numbers.get(entry.order_id)
                              : null,
                          Reden: entry.reason,
                          'Verloopt op': momentText(entry.expires_at),
                      }),
                      title: POINTS_BOOKING_NAMES[entry.kind],
                  })),
              ]);
    },
    name: PersonSourceName.Points,
    tables: ['points_entry'],
};
