'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { GuestReview } from '@minomarkt/shared/shapes/people';
import { cookies } from 'next/headers';
import * as z from 'zod';

import { STAFF_SESSION } from '~/content/sign-in/cookies';
import { OTHER_OWNER, readOwnCustomer } from '~/features/account/server/own';
import { HumanAction } from '~/lib/human-action';
import { checkHuman, HumanState } from '~/server/human-check';
import { sendReview } from '~/server/shop';

import {
    missingDetailOf,
    type SentReview,
    SignedInReview,
} from './review-schema';

const Trap = z.object({ trap: z.string() });

export type ReviewForm = SentReview & z.infer<typeof Trap>;
interface SentReviewAnswer {
    readonly isStaff: boolean;
    readonly received: true;
}
export type ReviewAnswer = Refusal | SentReviewAnswer;

export async function submitReview(
    form: ReviewForm,
    owner: Id | null,
    token: string | null,
): Promise<ReviewAnswer> {
    const own = await readOwnCustomer();
    if (isProblem(own) && own.code !== ProblemCode.NotAllowed) {
        return own;
    }
    const isSignedIn = !isProblem(own);
    if (isSignedIn && own.customer.id !== owner) {
        return OTHER_OWNER;
    }
    const schema = isSignedIn ? SignedInReview : GuestReview;
    const review = z.intersection(schema, Trap).safeParse(form);
    if (!review.success) {
        return {
            code: ProblemCode.DetailsMissing,
            values: { fields: review.error.issues.map(missingDetailOf) },
        };
    }
    const state = await checkHuman(token, HumanAction.Review);
    if (state === HumanState.Refused) {
        return { code: ProblemCode.NotVerified, values: {} };
    }
    const answer = await sendReview(review.data);
    if ('code' in answer) {
        return answer;
    }
    const isStaff = (await cookies()).has(STAFF_SESSION.name);
    return { isStaff, received: true };
}
