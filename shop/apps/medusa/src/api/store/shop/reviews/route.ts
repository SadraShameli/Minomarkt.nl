import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { CustomerReview, GuestReview } from '@minomarkt/shared/shapes/people';
import { ActorKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { personKeys } from '../../../../lib/person-key.ts';
import { throwProblem } from '../../../../lib/problem.ts';
import { requireCustomer } from '../../../../modules/people/access/require-customer.ts';
import {
    sendReview,
    type SendReviewInput,
} from '../../../../workflows/menu/send-review.ts';

type VisitorRequest = MedusaRequest<unknown> &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

const EmptyTrap = z.object({ trap: z.literal('').optional() });

const RECEIVED = { received: true } as const;

function faultOf(issue: z.core.$ZodIssue) {
    const field = issue.path.join('.');
    if (issue.code === 'too_big' && issue.origin === 'string') {
        const maximum = Number(issue.maximum);
        return { fault: DetailFault.TooLong, field, maximum };
    }
    return issue.code === 'invalid_format'
        ? { fault: DetailFault.Invalid, field }
        : { fault: DetailFault.Required, field };
}

function readInput<Input>(schema: z.ZodType<Input>, body: unknown): Input {
    const input = schema.safeParse(body);
    return input.success
        ? input.data
        : throwProblem(ProblemCode.DetailsMissing, {
              fields: input.error.issues.map(faultOf),
          });
}

async function readReview(request: VisitorRequest): Promise<SendReviewInput> {
    if (request.auth_context?.actor_id) {
        const { customerId } = await requireCustomer(
            request.scope,
            request.auth_context,
        );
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
            input: await readReview(request),
        });
    }
    response.status(201).json(RECEIVED);
}
