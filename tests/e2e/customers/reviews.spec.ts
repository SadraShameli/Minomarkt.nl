import { randomUUID } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';
import { ReviewState, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, inDatabase, readLog } from '../access/own-staff.ts';
import { expect, test } from '../fixtures/shop.ts';
import { signInAs } from '../settings/settings-page.ts';

const Dish = z.object({ product_id: z.string() });
const Review = z.object({ state: z.enum(ReviewState) });

interface InventedReview {
    readonly id: string;
    readonly text: string;
}

async function makeReview(): Promise<InventedReview> {
    const key = randomUUID();
    const review = { id: `review_${key}`, text: `Verzonnen ${key}` };
    await inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select "product_id" from "dish_details" limit 1`;
        const dish = Dish.parse(row);
        await sql`insert into "review" ("id", "dish_id", "name", "stars", "text", "state", "received_at") values (${review.id}, ${dish.product_id}, 'Verzonnen Gast', 2, ${review.text}, ${ReviewState.Waiting}, '2000-01-01')`;
    });
    return review;
}

function stateOf({ id }: InventedReview): Promise<string> {
    return inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select "state" from "review" where "id" = ${id}`;
        return Review.parse(row).state;
    });
}

function articleOf(page: Page, { text }: InventedReview) {
    return page.getByRole('article').filter({ hasText: text });
}

test('the owner refuses a review and takes that back', async ({
    newVisitor,
    request,
}) => {
    const review = await makeReview();
    const { page } = await signInAs(Role.Owner, { newVisitor, request });
    await page.goto(dashboard('/app/beoordelingen'));
    await expect(
        page.getByText('Nooit omdat er weinig sterren zijn'),
    ).toBeVisible();
    const article = articleOf(page, review);
    await expect(article).toContainText('Niet gecontroleerd');
    await article.getByRole('button', { name: 'Weigeren' }).click();
    await expect(article).toHaveCount(0);
    expect(await stateOf(review)).toBe(ReviewState.Refused);

    await page.goto(
        dashboard(`/app/beoordelingen?state=${ReviewState.Refused}`),
    );
    await article
        .getByRole('button', { name: 'Terug naar te controleren' })
        .click();
    await expect(article).toHaveCount(0);
    expect(await stateOf(review)).toBe(ReviewState.Waiting);
});

test('scenario 10: staff read reviews, and deciding is refused', async ({
    newVisitor,
    request,
}) => {
    const review = await makeReview();
    const { page, person } = await signInAs(Role.Staff, {
        newVisitor,
        request,
    });
    await page.goto(dashboard('/app/beoordelingen'));
    const article = articleOf(page, review);
    await expect(article).toBeVisible();
    await expect(article.getByRole('button')).toHaveCount(0);
    const answer = await page.request.post(
        dashboard(`/admin/shop/reviews/${review.id}`),
        {
            data: {
                seen: ReviewState.Waiting,
                state: ReviewState.Approved,
            },
        },
    );
    expect(await answer.json()).toMatchObject({
        code: ProblemCode.NotAllowed,
    });
    expect(await stateOf(review)).toBe(ReviewState.Waiting);
    expect(await readLog(person)).toContainEqual({
        action: StaffAction.ReviewHandle,
        result: ActionResult.Refused,
    });
});
