'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { GuestReview } from '@minomarkt/shared/shapes/people';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { cookies } from 'next/headers';
import * as z from 'zod';

import { STAFF_SESSION } from '~/content/sign-in/cookies';
import { readSession } from '~/server/session';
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

export async function hasCustomerSession(): Promise<boolean> {
    return (await readSession()) !== null;
}

export async function submitReview(form: ReviewForm): Promise<ReviewAnswer> {
    const schema = (await hasCustomerSession()) ? SignedInReview : GuestReview;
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
