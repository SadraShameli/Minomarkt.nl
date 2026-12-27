import type { EntityManager } from '@medusajs/framework/mikro-orm/postgresql';
import type { Context } from '@medusajs/framework/types';
import {
    InjectTransactionManager,
    MedusaContext,
    MedusaService,
} from '@medusajs/framework/utils';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { ReviewState } from '@minomarkt/shared/values/people';

import { ReviewRequest } from './models/review-request.ts';
import { Review } from './models/review.ts';

export interface ReviewDecision {
    readonly id: string;
    readonly person: string;
    readonly seen: ReviewState;
    readonly state: ReviewState;
}

export interface ReviewAnswer {
    readonly answer: string | null;
    readonly id: string;
    readonly seen: Moment | null;
}

export class ReviewsService extends MedusaService({
    Review,
    ReviewRequest,
}) {
    @InjectTransactionManager()
    async readDishIds(
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<string[]> {
        const rows = await context.transactionManager?.execute<
            { dish_id: string }[]
        >(
            `select distinct "dish_id" from "review"
            where "deleted_at" is null`,
        );
        return (rows ?? []).map((row) => row.dish_id);
    }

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

    @InjectTransactionManager()
    async answer(
        { answer, id, seen }: ReviewAnswer,
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<boolean> {
        const now = new Date();
        const answered = await context.transactionManager?.execute<
            { id: string }[]
        >(
            `update "review"
            set "answer" = ?, "answered_at" = ?, "updated_at" = ?
            where "id" = ? and "deleted_at" is null
                and "answered_at" is not distinct from ?::timestamptz
            returning "id"`,
            [answer, answer === null ? null : now, now, id, seen],
        );
        return answered?.length === 1;
    }
}
