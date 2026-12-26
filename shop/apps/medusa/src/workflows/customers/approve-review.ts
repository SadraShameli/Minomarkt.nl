import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode, type ProblemValues } from '@minomarkt/shared/problems';
import { ReviewState } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { Review } from '../../modules/reviews/models/review.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { readStaffNames } from './read/staff-names.ts';
import type { StaffAct } from './staff-act.ts';

export type ReviewRow = InferTypeOf<typeof Review>;

export const ReviewDecisionInput = z.strictObject({
    seen: z.enum(ReviewState),
    state: z.enum(ReviewState),
});

export type ReviewDecisionInput = z.infer<typeof ReviewDecisionInput>;

interface ApproveReviewInput extends StaffAct, ReviewDecisionInput {
    readonly key: string;
    readonly reviewId: string;
}

export async function requireReview(
    scope: MedusaContainer,
    reviewId: string,
): Promise<ReviewRow> {
    const [review] = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews({ id: reviewId }, { take: 1 });
    return review ?? throwProblem(ProblemCode.NotFound, {});
}

export function eventOfReview({ dish_id }: Pick<ReviewRow, 'dish_id'>) {
    return { categoryIds: [], dishIds: [dish_id], packageIds: [] };
}

async function stateOfNow(
    scope: MedusaContainer,
    { decided_at, person, state }: ReviewRow,
): Promise<ProblemValues<typeof ProblemCode.ChangedMeanwhile>> {
    const names = await readStaffNames(scope, [person]);
    return {
        at: decided_at?.toISOString() ?? null,
        person: person === null ? null : (names.get(person)?.name ?? null),
        start: null,
        state,
    };
}

const decideStep = createStep(
    'decide-review',
    async (
        { person, reviewId, seen, state }: ApproveReviewInput,
        { container },
    ) => {
        const reviews = container.resolve<ReviewsService>(REVIEWS_MODULE);
        const before = await requireReview(container, reviewId);
        if (before.state === seen && seen === state) {
            throwProblem(
                ProblemCode.AlreadyDone,
                await stateOfNow(container, before),
            );
        }
        if (before.text === null && state === ReviewState.Approved) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await stateOfNow(container, before),
            );
        }
        const isDecided = await reviews.decide({
            id: reviewId,
            person: person.id,
            seen,
            state,
        });
        if (!isDecided) {
            throwProblem(
                ProblemCode.ChangedMeanwhile,
                await stateOfNow(
                    container,
                    await requireReview(container, reviewId),
                ),
            );
        }
        return new StepResponse(eventOfReview(before), {
            decidedAt: before.decided_at?.toISOString() ?? null,
            id: before.id,
            person: before.person,
            state: before.state,
        });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<ReviewsService>(REVIEWS_MODULE)
                .updateReviews({
                    decided_at:
                        before.decidedAt === null
                            ? null
                            : new Date(before.decidedAt),
                    id: before.id,
                    person: before.person,
                    state: before.state,
                });
        }
    },
);

export const approveReview = createWorkflow(
    'approve-review',
    (input: WorkflowData<ApproveReviewInput>) => {
        const changed = decideStep(input);
        emitEventStep({ eventName: ShopEvent.DishChanged, data: changed });
        logAction(
            transform({ input }, ({ input: given }) => ({
                action: StaffAction.ReviewHandle,
                channel: given.channel,
                details: { state: given.state },
                key: given.key,
                person: actorOf(given.person),
                result: ActionResult.Done,
                subject: given.reviewId,
            })),
        );
        return new WorkflowResponse(
            transform({ input }, ({ input: given }) => ({
                id: given.reviewId,
            })),
        );
    },
);
