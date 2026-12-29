import 'server-only';

import { AsyncLocalStorage } from 'node:async_hooks';

import type { Id } from '@minomarkt/shared/shapes/basics';

const owners = new AsyncLocalStorage<Id>();

export function forOwner<Result>(owner: Id | null, work: () => Result): Result {
    return owner === null ? work() : owners.run(owner, work);
}

export function ownerOfPage(): Id | null {
    return owners.getStore() ?? null;
}
