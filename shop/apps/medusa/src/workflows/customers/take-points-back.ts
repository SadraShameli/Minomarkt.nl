import type { MedusaContainer } from '@medusajs/framework/types';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsService } from '../../modules/points/service.ts';

export interface BookedEntry {
    readonly customerId: string;
    readonly key: string;
}

export function takePointsBack(
    scope: MedusaContainer,
    { customerId, key }: BookedEntry,
): Promise<void> {
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    return underSmallLock(scope, SmallLock.points(customerId), async () => {
        const entries = await points.listPointsEntries({ key });
        await points.deletePointsEntries(entries.map(({ id }) => id));
    });
}
