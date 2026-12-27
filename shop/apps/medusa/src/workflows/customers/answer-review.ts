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
import { ProblemCode } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { LONGEST_REVIEW } from '@minomarkt/shared/shapes/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { eventOfReview, requireReview } from './approve-review.ts';
import type { StaffAct } from './staff-act.ts';

export const ReviewAnswerInput = z.strictObject({
    answer: z.string().trim().min(1).max(LONGEST_REVIEW).nullable(),
    seen: Moment.nullable(),
});

export type ReviewAnswerInput = z.infer<typeof ReviewAnswerInput>;

interface AnswerReviewInput extends StaffAct, ReviewAnswerInput {
    readonly key: string;
    readonly reviewId: string;
}

const answerStep = createStep(
    'save-review-answer',
    async ({ answer, reviewId, seen }: AnswerReviewInput, { container }) => {
        const before = await requireReview(container, reviewId);
        const isAnswered = await container
            .resolve<ReviewsService>(REVIEWS_MODULE)
            .answer({ answer, id: reviewId, seen });
        if (!isAnswered) {
            throwProblem(ProblemCode.ChangedMeanwhile, {
                at: null,
                person: null,
                start: null,
                state: null,
            });
        }
        return new StepResponse(eventOfReview(before), {
            answer: before.answer,
            answeredAt: before.answered_at?.toISOString() ?? null,
            id: before.id,
        });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<ReviewsService>(REVIEWS_MODULE)
                .updateReviews({
                    answer: before.answer,
                    answered_at:
                        before.answeredAt === null
                            ? null
                            : new Date(before.answeredAt),
                    id: before.id,
                });
        }
    },
);

export const answerReview = createWorkflow(
    'answer-review',
    (input: WorkflowData<AnswerReviewInput>) => {
        const changed = answerStep(input);
        emitEventStep({ eventName: ShopEvent.DishChanged, data: changed });
        logAction(
            transform({ input }, ({ input: given }) => ({
                action: StaffAction.ReviewHandle,
                channel: given.channel,
                details: { answered: given.answer !== null },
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
