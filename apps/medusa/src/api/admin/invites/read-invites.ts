import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

const SHOWN = [
    'id',
    'email',
    'accepted',
    'expires_at',
    'created_at',
    'updated_at',
];

interface InvitesQuestion {
    readonly filters: Readonly<Record<string, unknown>>;
    readonly pagination?: Readonly<Record<string, unknown>>;
}

interface FoundInvites {
    readonly data: readonly unknown[];
    readonly metadata?: {
        readonly count: number;
        readonly skip: number;
        readonly take: number;
    };
}

export function readInvites(
    scope: MedusaContainer,
    { filters, pagination }: InvitesQuestion,
): Promise<FoundInvites> {
    return scope.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: 'invite',
        fields: SHOWN,
        filters: { ...filters },
        ...(pagination && { pagination: { ...pagination } }),
    });
}
