'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { GuestReview } from '@minomarkt/shared/shapes/people';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { cookies } from 'next/headers';
import * as z from 'zod';

import { STAFF_SESSION } from '~/content/sign-in/cookies';
import { OTHER_OWNER, readOwnCustomer } from '~/features/account/server/own';
import { sendReview } from '~/server/shop';

import {
    missingDetailOf,
    type SentReview,
    SignedInReview,
} from './review-schema';

const Trap = z.object({ trap: z.string() });

export type ReviewForm = SentReview & z.infer<typeof Trap>;
export type ReviewAnswer =
    ShopProblem | { readonly isStaff: boolean; readonly received: true };

export async function readReviewer(): Promise<Id | null> {
    const own = await readOwnCustomer();
    return isProblem(own) ? null : own.customer.id;
}

export async function submitReview(
    form: ReviewForm,
    owner: Id | null,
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
    const answer = await sendReview(review.data);
    if ('code' in answer) {
        return answer;
    }
    const isStaff = (await cookies()).has(STAFF_SESSION.name);
    return { isStaff, received: true };
}
