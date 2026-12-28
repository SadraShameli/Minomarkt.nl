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
import { ProblemCode } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import type { ProblemValues } from '@minomarkt/shared/shapes/problem';
import { LONGEST_REVIEW } from '@minomarkt/shared/values/lengths';
import { ReviewState } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { Review } from '~/modules/reviews/models/review';
import type { ReviewsService } from '~/modules/reviews/service';
import { actorOf } from '~/modules/staff/access/log';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { logAction } from '~/workflows/access/log-action';
import { GIVES_WAY } from '~/workflows/catalogue/subjects';

import { readStaffNames } from './read/staff-names';

export type ReviewRow = InferTypeOf<typeof Review>;

const ReviewDecisionInput = z.strictObject({
    seen: z.enum(ReviewState),
    state: z.enum(ReviewState),
});

type ReviewDecisionInput = z.infer<typeof ReviewDecisionInput>;

interface ApproveReviewInput extends StaffAct, ReviewDecisionInput {
    readonly key: string;
    readonly reviewId: string;
}

async function requireReview(
    scope: MedusaContainer,
    reviewId: string,
): Promise<ReviewRow> {
    const [review] = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews({ id: reviewId }, { take: 1 });
    return review ?? throwProblem(ProblemCode.NotFound, {});
}

function eventOfReview({ dish_id }: Pick<ReviewRow, 'dish_id'>) {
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

const approveReview = createWorkflow(
    'approve-review',
    (input: WorkflowData<ApproveReviewInput>) => {
        const changed = decideStep(input);
        emitEventStep({
            eventName: ShopEvent.DishChanged,
            data: changed,
            options: GIVES_WAY,
        });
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

const ReviewAnswerInput = z.strictObject({
    answer: z.string().trim().min(1).max(LONGEST_REVIEW).nullable(),
    seen: Moment.nullable(),
});

type ReviewAnswerInput = z.infer<typeof ReviewAnswerInput>;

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

const answerReview = createWorkflow(
    'answer-review',
    (input: WorkflowData<AnswerReviewInput>) => {
        const changed = answerStep(input);
        emitEventStep({
            eventName: ShopEvent.DishChanged,
            data: changed,
            options: GIVES_WAY,
        });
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

export const HandleReviewInput = z.union([
    ReviewDecisionInput,
    ReviewAnswerInput,
]);

export type HandleReviewInput = z.infer<typeof HandleReviewInput>;

export interface HandledReview {
    readonly id: string;
}

export function handleReview(
    scope: MedusaContainer,
    act: StaffAct,
    reviewId: string,
    body: HandleReviewInput,
): Promise<HandledReview> {
    const about = { action: StaffAction.ReviewHandle, subject: reviewId };
    const input = { ...act, key: `review:${crypto.randomUUID()}`, reviewId };
    return logFault(scope, act, about, async () => {
        const { result } =
            'state' in body
                ? await approveReview(scope).run({
                      input: { ...input, ...body },
                  })
                : await answerReview(scope).run({
                      input: { ...input, ...body },
                  });
        return result;
    });
}
