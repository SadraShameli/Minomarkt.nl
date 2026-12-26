import type { EntityManager } from '@medusajs/framework/mikro-orm/postgresql';
import type { Context } from '@medusajs/framework/types';
import {
    InjectTransactionManager,
    MedusaContext,
    MedusaService,
} from '@medusajs/framework/utils';
import { ReviewState } from '@minomarkt/shared/values/people';

import { Review } from './models/review.ts';
import { ReviewRequest } from './models/review-request.ts';

export interface ReviewDecision {
    readonly id: string;
    readonly person: string;
    readonly seen: ReviewState;
    readonly state: ReviewState;
}

export class ReviewsService extends MedusaService({
    Review,
    ReviewRequest,
}) {
    @InjectTransactionManager()
    async decide(
        { id, person, seen, state }: ReviewDecision,
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<boolean> {
        const now = new Date();
        const decided = await context.transactionManager?.execute<
            { id: string }[]
        >(
            `update "review"
            set "state" = ?, "person" = ?, "decided_at" = ?, "updated_at" = ?
            where "id" = ? and "state" = ? and "deleted_at" is null
            returning "id"`,
            [
                state,
                person,
                state === ReviewState.Waiting ? null : now,
                now,
                id,
                seen,
            ],
        );
        return decided?.length === 1;
    }
}
