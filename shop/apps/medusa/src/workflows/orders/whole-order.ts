import { withOrderLock } from '../../lib/locks.ts';
import { finishOpenChangeStep } from './complete-change.ts';

export function withWholeOrder<Result>(
    orderId: string,
    steps: () => Result,
): Result {
    return withOrderLock(orderId, () => {
        finishOpenChangeStep({ orderId });
        return steps();
    });
}
