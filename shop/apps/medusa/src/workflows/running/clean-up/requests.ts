import type { MedusaContainer } from '@medusajs/framework/types';
import { RequestAction } from '@minomarkt/shared/values/requests';
import { subYears } from 'date-fns';

import { SmallLock, underSmallLock } from '../../../lib/locks.ts';
import { REQUESTS_MODULE } from '../../../modules/requests/index.ts';
import type { RequestsService } from '../../../modules/requests/service.ts';
import {
    forEachRow,
    inBatches,
    ONE_BATCH,
    ROWS_AT_ONCE,
} from './batches.ts';
import { KEEP_YEARS } from './periods.ts';

function requestsOf(scope: MedusaContainer): RequestsService {
    return scope.resolve<RequestsService>(REQUESTS_MODULE);
}

export function closeUntouchedRequests(
    scope: MedusaContainer,
): Promise<number> {
    const requests = requestsOf(scope);
    const now = new Date();
    const untouched = {
        closed_at: null,
        last_touched_at: { $lt: subYears(now, KEEP_YEARS.requests) },
    };
    return forEachRow(
        (after) =>
            requests.listFormRequests(
                { ...after, ...untouched },
                { order: { id: 'ASC' }, select: ['id'], take: ROWS_AT_ONCE },
            ),
        ({ id }) =>
            underSmallLock(scope, SmallLock.request(id), async () => {
                const [request] = await requests.listFormRequests(
                    { ...untouched, id },
                    { take: 1 },
                );
                if (!request) {
                    return false;
                }
                await requests.updateFormRequests({
                    closed_at: now,
                    id,
                    revision: request.revision + 1,
                });
                await requests.createFormRequestEvents({
                    action: RequestAction.Close,
                    person: null,
                    request_id: id,
                    time: now,
                });
                return true;
            }),
    );
}

export function removeClosedRequests(
    scope: MedusaContainer,
): Promise<number> {
    const requests = requestsOf(scope);
    const oldest = subYears(new Date(), KEEP_YEARS.requests);
    return inBatches(
        () =>
            requests.listFormRequests({ closed_at: { $lt: oldest } }, ONE_BATCH),
        (ids) => requests.deleteFormRequests(ids),
    );
}
