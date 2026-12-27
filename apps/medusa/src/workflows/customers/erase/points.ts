import { randomUUID } from 'node:crypto';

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
} from './source';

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
    export: async (scope, { customerIds }, words) => {
        const { t } = words;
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
            : part(t('file.titles.points'), [
                  {
                      lines: lines(words, { points: balance }),
                      title: t('file.titles.balance'),
                  },
                  ...entries.map((entry) => ({
                      lines: lines(words, {
                          usedOn: momentText(words, entry.created_at),
                          points: entry.points,
                          state: t(`file.pointsStates.${entry.state}`),
                          order: entry.order_id
                              ? numbers.get(entry.order_id)
                              : null,
                          reason: entry.reason,
                          expiresOn: momentText(words, entry.expires_at),
                      }),
                      title: t(`file.points.${entry.kind}`),
                  })),
              ]);
    },
    name: PersonSourceName.Points,
    tables: ['points_entry'],
};
