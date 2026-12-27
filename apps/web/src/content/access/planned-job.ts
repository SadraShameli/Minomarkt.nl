import type { PayloadRequest } from 'payload';

import { strategyOf } from '~/content/sign-in/strategy';

import { ownerOnly } from './owner';

interface Change {
    readonly data?: unknown;
    readonly req: PayloadRequest;
}

function changesOnlyStatus(data: unknown): boolean {
    return (
        typeof data === 'object' &&
        data !== null &&
        Object.keys(data).length === 1 &&
        '_status' in data
    );
}

export function ownerOrPlannedJob({ data, req }: Change): boolean {
    const isPlannedJob =
        req.user?.collection === 'users' && strategyOf(req.user) === undefined;
    return ownerOnly({ req }) || (isPlannedJob && changesOnlyStatus(data));
}
