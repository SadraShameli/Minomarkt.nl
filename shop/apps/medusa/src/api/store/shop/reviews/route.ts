import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { CustomerReview, GuestReview } from '@minomarkt/shared/shapes/people';
import { ActorKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { personKeys } from '../../../../lib/person-key.ts';
import {
    sendReview,
    type SendReviewInput,
} from '../../../../workflows/menu/send-review.ts';
import { readInput } from '../../../read-input.ts';

type VisitorRequest = MedusaRequest<unknown> &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

const EmptyTrap = z.object({ trap: z.literal('').optional() });

const RECEIVED = { received: true } as const;

function readReview(request: VisitorRequest): SendReviewInput {
    const customerId = request.auth_context?.actor_id;
    if (customerId) {
        return {
            actor: { customerId, kind: ActorKind.Customer },
            review: readInput(CustomerReview, request.body),
        };
    }
    const { dishId, email, name, orderKey, stars, text } = readInput(
        GuestReview,
        request.body,
    );
    return {
        actor: {
            emailKey: personKeys({ email }).emailKey ?? null,
            kind: ActorKind.Guest,
            name,
        },
        review: { dishId, orderKey, stars, text },
    };
}

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse,
): Promise<void> {
    if (EmptyTrap.safeParse(request.body).success) {
        await sendReview(request.scope).run({
            input: readReview(request),
        });
    }
    response.status(201).json(RECEIVED);
}
