import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { Id, type Moment } from '@minomarkt/shared/shapes/basics';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { ReviewState } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';

import type { ReviewRow } from '../approve-review.ts';
import { readStaffNames } from './staff-names.ts';

const REVIEWS_PER_PAGE = 20;

const MOST_STARS = 5;
const UNKNOWN_DISH = 'Verwijderd gerecht';

export const ReviewQuestion = z.object({
    dish: Id.nullable().default(null),
    page: z.coerce.number().int().positive().default(1),
    stars: z.coerce
        .number()
        .int()
        .min(1)
        .max(MOST_STARS)
        .nullable()
        .default(null),
    state: z.enum(ReviewState).default(ReviewState.Waiting),
});

export type ReviewQuestion = z.infer<typeof ReviewQuestion>;

interface OrderOfReview {
    readonly id: string;
    readonly number: string;
}

export interface ReviewForStaff {
    readonly answer: string | null;
    readonly answeredAt: Moment | null;
    readonly decidedAt: Moment | null;
    readonly decidedBy: NamedPerson | null;
    readonly dish: ReviewedDish;
    readonly id: string;
    readonly name: string | null;
    readonly order: OrderOfReview | null;
    readonly realBuyer: boolean;
    readonly receivedAt: Moment;
    readonly stars: number | null;
    readonly state: ReviewState;
    readonly text: string | null;
}

interface ReviewedDish {
    readonly id: string;
    readonly name: string;
}

export interface FoundReviews {
    readonly dishes: readonly ReviewedDish[];
    readonly numbers: Readonly<Record<ReviewState, number>>;
    readonly reviews: readonly ReviewForStaff[];
    readonly total: number;
}

function reviewsOf(scope: MedusaContainer): ReviewsService {
    return scope.resolve<ReviewsService>(REVIEWS_MODULE);
}

async function readDishNames(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const ids = [...new Set(dishIds)];
    const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: ids },
            { select: ['id', 'title'], take: ids.length, withDeleted: true },
        );
    return new Map(products.map(({ id, title }) => [id, title]));
}

async function readOrdersOfLines(
    scope: MedusaContainer,
    rows: readonly ReviewRow[],
): Promise<ReadonlyMap<string, OrderOfReview>> {
    const lineIds = rows.flatMap((row) => row.order_line_id ?? []);
    if (lineIds.length === 0) {
        return new Map();
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const lines = await orders.listOrderLineAmounts(
        { line_item_id: lineIds },
        { select: ['id', 'line_item_id', 'order_id'] },
    );
    const records = await orders.listOrderRecords(
        { order_id: [...new Set(lines.map((line) => line.order_id))] },
        { select: ['id', 'order_id', 'visible_number'] },
    );
    return new Map(
        lines.flatMap((line) => {
            const record = records.find(
                (candidate) => candidate.order_id === line.order_id,
            );
            return record
                ? [
                      [
                          line.line_item_id,
                          {
                              id: record.order_id,
                              number: String(record.visible_number),
                          },
                      ] as const,
                  ]
                : [];
        }),
    );
}

export async function showReviews(
    scope: MedusaContainer,
    rows: readonly ReviewRow[],
): Promise<ReviewForStaff[]> {
    if (rows.length === 0) {
        return [];
    }
    const [dishes, orders, people] = await Promise.all([
        readDishNames(
            scope,
            rows.map((row) => row.dish_id),
        ),
        readOrdersOfLines(scope, rows),
        readStaffNames(
            scope,
            rows.map(({ person }) => person),
        ),
    ]);
    return rows.map((row) => ({
        answer: row.answer,
        answeredAt: row.answered_at?.toISOString() ?? null,
        decidedAt: row.decided_at?.toISOString() ?? null,
        decidedBy:
            row.person === null ? null : (people.get(row.person) ?? null),
        dish: {
            id: row.dish_id,
            name: dishes.get(row.dish_id) ?? UNKNOWN_DISH,
        },
        id: row.id,
        name: row.name,
        order:
            row.order_line_id === null
                ? null
                : (orders.get(row.order_line_id) ?? null),
        realBuyer: row.order_line_id !== null,
        receivedAt: row.received_at.toISOString(),
        stars: row.stars,
        state: row.state,
        text: row.text,
    }));
}

async function readReviewedDishes(
    scope: MedusaContainer,
): Promise<ReviewedDish[]> {
    const ids = await reviewsOf(scope).readDishIds();
    if (ids.length === 0) {
        return [];
    }
    const names = await readDishNames(scope, ids);
    return [...names]
        .map(([id, name]) => ({ id, name }))
        .toSorted((one, other) => one.name.localeCompare(other.name, 'nl'));
}

async function countState(
    scope: MedusaContainer,
    state: ReviewState,
): Promise<number> {
    const [, total] = await reviewsOf(scope).listAndCountReviews(
        { state },
        { select: ['id'], take: 1 },
    );
    return total;
}

export async function readReviews(
    scope: MedusaContainer,
    { dish, page, stars, state }: ReviewQuestion,
): Promise<FoundReviews> {
    const [[rows, total], waiting, approved, refused, dishes] =
        await Promise.all([
            reviewsOf(scope).listAndCountReviews(
                {
                    state,
                    ...(dish !== null && { dish_id: dish }),
                    ...(stars !== null && { stars }),
                },
                {
                    order:
                        state === ReviewState.Waiting
                            ? { received_at: 'ASC', id: 'ASC' }
                            : { received_at: 'DESC', id: 'DESC' },
                    skip: (page - 1) * REVIEWS_PER_PAGE,
                    take: REVIEWS_PER_PAGE,
                },
            ),
            countState(scope, ReviewState.Waiting),
            countState(scope, ReviewState.Approved),
            countState(scope, ReviewState.Refused),
            readReviewedDishes(scope),
        ]);
    return {
        dishes,
        numbers: {
            [ReviewState.Approved]: approved,
            [ReviewState.Refused]: refused,
            [ReviewState.Waiting]: waiting,
        },
        reviews: await showReviews(scope, rows),
        total,
    };
}
