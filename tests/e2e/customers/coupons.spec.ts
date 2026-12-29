import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CouponUseState, WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, doConfirmed, inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore, OWN_COUPON } from '../fixtures/store.ts';
import { signInAs } from '../settings/settings-page.ts';
import { question } from './invented.ts';

const COUPONS = '/admin/shop/coupons';

const NO_CONDITIONS = {
    allowedEmails: [],
    maximumCents: null,
    maximumPieces: null,
    minimumCents: null,
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: false,
    timesInTotal: null,
    timesPerPerson: null,
};

const Coupon = z.object({ id: z.string() });

function newCode(): string {
    return `${OWN_COUPON}${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

async function idOf(code: string): Promise<string> {
    const [row] = await inDatabase(
        (sql) =>
            sql<unknown[]>`select "id" from "promotion" where "code" = ${code}`,
    );
    return Coupon.parse(row).id;
}

async function makeByCall(page: Page): Promise<{ code: string; id: string }> {
    const code = newCode();
    await doConfirmed(page, COUPONS, {
        code,
        conditions: NO_CONDITIONS,
        discount: { kind: DiscountKind.Percent, percentHundredths: 500 },
        endsOn: null,
        startsOn: null,
    });
    return { code, id: await idOf(code) };
}

test('scenario 17: a coupon only for one category and not with offers', async ({
    menu,
    newVisitor,
    playwright,
    request,
}) => {
    const { page } = await signInAs(Role.Owner, { newVisitor, request });
    const code = newCode();
    const dish = await menu.dish();
    const category = (await menu.categories()).find(
        ({ id }) => !dish.categoryIds.includes(id),
    );
    const name = category?.name ?? '';
    await page.goto(dashboard('/app/promotions'));
    const known = page.getByRole('row').getByRole('link').first();
    await expect(known).toBeVisible();
    await expectAccessible(page, { within: 'main' });
    await page.getByRole('button', { name: 'Nieuwe kortingscode' }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Code', { exact: true }).fill(code);
    await form.getByLabel('Korting', { exact: true }).fill('10');
    await form.getByLabel('Niet met aanbiedingen').click();
    const categories = form.getByLabel('Alleen voor deze categorieën');
    await categories.click();
    await categories.fill(name);
    await page.getByRole('option', { name }).first().click();
    await form.getByLabel('Code', { exact: true }).click();
    await expect(
        page.locator('[role=option]').filter({ visible: true }),
    ).toHaveCount(0);
    await form.getByRole('button', { name: 'Verder', exact: true }).click();

    await expect(question(page)).toContainText(`Code: ${code}.`);
    await expect(question(page)).toContainText('Niet met aanbiedingen.');
    await expect(question(page)).toContainText(
        new RegExp(`Alleen voor: .*${RegExp.escape(name)}`),
    );
    await question(page).getByRole('button', { name: 'Bevestigen' }).click();
    await expect(page).toHaveURL(/\/promotions\/promo_/);

    const store = await openStore(playwright);
    const { cartId } = await store.fillCart(WayToPay.Cash, {
        dishAddresses: [dish.address],
    });
    const answer = await store.tryCoupon(cartId, code.toLowerCase());
    expect(await answer.json()).toMatchObject({
        code: ProblemCode.CouponNotForThese,
    });
    await store.close();
});

test('scenario 8: a used coupon keeps its code and discount', async ({
    newVisitor,
    request,
}) => {
    const { page } = await signInAs(Role.Owner, { newVisitor, request });
    const { id } = await makeByCall(page);
    await inDatabase(
        (sql) =>
            sql`insert into "coupon_use" ("id", "promotion_id", "order_id", "state") values (${`coupuse_${crypto.randomUUID()}`}, ${id}, ${`order_${crypto.randomUUID()}`}, ${CouponUseState.Used})`,
    );
    await page.goto(dashboard(`/app/promotions/${id}`));
    await expect(
        page.getByRole('button', { exact: true, name: 'Verwijderen' }),
    ).toHaveCount(0);
    await page.getByRole('button', { exact: true, name: 'Wijzigen' }).click();
    const form = page.getByRole('dialog');
    await expect(form).toContainText('Deze code is al gebruikt.');
    await expect(form.getByLabel('Code', { exact: true })).toBeDisabled();
    await expect(form.getByLabel('Korting', { exact: true })).toBeDisabled();
    await expect(form.getByLabel('Keer in totaal')).toBeEnabled();
});

test('a coupon goes off and on again', async ({ newVisitor, request }) => {
    const { page } = await signInAs(Role.Owner, { newVisitor, request });
    const { code, id } = await makeByCall(page);
    await page.goto(dashboard(`/app/promotions/${id}`));
    await page
        .getByRole('button', { exact: true, name: 'Uitschakelen' })
        .click();
    await expect(question(page)).toContainText(code);
    await question(page).getByRole('button', { name: 'Bevestigen' }).click();
    await expect(page.getByText('Uitgeschakeld').first()).toBeVisible();
    await page.getByRole('button', { name: 'Weer aanzetten' }).click();
    await question(page).getByRole('button', { name: 'Bevestigen' }).click();
    await expect(
        page.getByRole('button', { exact: true, name: 'Uitschakelen' }),
    ).toBeVisible();
});

test('staff reach no coupon', async ({ newVisitor, request }) => {
    const { page } = await signInAs(Role.Staff, { newVisitor, request });
    for (const answer of [
        await page.request.get(dashboard(COUPONS)),
        await page.request.post(dashboard(COUPONS), { data: {} }),
        await page.request.post(dashboard('/admin/promotions'), { data: {} }),
    ]) {
        expect(await answer.json()).toMatchObject({
            code: ProblemCode.NotAllowed,
        });
    }
    await page.goto(dashboard('/app/promotions'));
    await expect(
        page.getByText(
            'Alleen de eigenaar kan kortingscodes zien en aanpassen.',
        ),
    ).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Nieuwe kortingscode' }),
    ).toHaveCount(0);
});
