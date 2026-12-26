import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
} from '@medusajs/framework/http';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { ActorKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import type { SignedInCustomer } from '../../../modules/people/access/require-customer.ts';
import type { AskedOrder } from '../../../workflows/checkout/read-order-view.ts';

export type VisitorRequest<Body = unknown> = MedusaRequest<Body> &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

const Fields = z.record(z.string(), z.unknown()).catch({});
const Question = z.object({ key: z.string().catch('') });

export function fieldsOf(body: unknown): Record<string, unknown> {
    return Fields.parse(body);
}

export function askedOrderOf({
    auth_context,
    params,
    query,
}: VisitorRequest): AskedOrder {
    return {
        auth: auth_context,
        key: Question.parse(query).key || null,
        number: params.id ?? '',
    };
}

export function visitorActor(customer: SignedInCustomer | null): Actor {
    return customer === null
        ? { kind: ActorKind.Guest }
        : { ...customer, kind: ActorKind.Customer };
}
