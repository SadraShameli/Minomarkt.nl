import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';

import { answerReview, ReviewAnswerInput } from './answer-review.ts';
import { approveReview, ReviewDecisionInput } from './approve-review.ts';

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
    const input = { ...act, key: `review:${randomUUID()}`, reviewId };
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
