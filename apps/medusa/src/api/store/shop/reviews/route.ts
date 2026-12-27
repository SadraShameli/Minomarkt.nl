import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { DishReviews } from '@minomarkt/shared/shapes/catalogue';
import { CustomerReview, GuestReview } from '@minomarkt/shared/shapes/people';
import { ActorKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { readInput } from '~/api/read-input';
import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { readDishReviews } from '~/workflows/menu/read-dish-reviews';
import { sendReview, type SendReviewInput } from '~/workflows/menu/send-review';

type VisitorRequest = MedusaRequest &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

const Question = z.object({ dish: Id });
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

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse<DishReviews>,
): Promise<void> {
    const question = Question.safeParse(request.query);
    response.json(
        question.success
            ? await readDishReviews(request.scope, question.data.dish)
            : throwProblem(ProblemCode.NotFound, {}),
    );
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
