import path from 'node:path';

import { Role } from '@minomarkt/shared/values/people';
import type { AccessArgs, PayloadRequest } from 'payload';
import * as z from 'zod';

import { STAFF_STRATEGY, strategyOf } from '~/content/sign-in/strategy';

export function ownerOnly({
    req: { user },
}: {
    readonly req: PayloadRequest;
}): boolean {
    return strategyOf(user) === STAFF_STRATEGY && user?.role === Role.Owner;
}

export function nobody(): false {
    return false;
}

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

const AskedFile = z.object({
    filename: z
        .string()
        .min(1)
        .refine((name) => path.basename(name) === name),
});

export function ownerOrPublishedFile({
    data,
    isReadingStaticFile,
    req,
}: AccessArgs): boolean {
    return isReadingStaticFile === true
        ? AskedFile.safeParse(data).success
        : ownerOnly({ req });
}

export const CONTENT_ACCESS = {
    create: ownerOnly,
    delete: ownerOnly,
    read: ownerOnly,
    readVersions: ownerOnly,
    update: ownerOrPlannedJob,
} as const;

export const GLOBAL_ACCESS = {
    read: ownerOnly,
    readVersions: ownerOnly,
    update: ownerOnly,
} as const;
