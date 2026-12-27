import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';

import { FlowTag } from '@minomarkt/tests/flows';
import { AccountPage } from '../account/account-page.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishOf, packagePage } from '../menu/shop-data.ts';
import { type SignedIn, signInAs } from '../settings/settings-page.ts';
import { DiscountSteps, givePoints, makeCoupon } from './discount-steps.ts';

const PLAIN = dishOf('bak-driehoog');
const SPEND = 'Punten inwisselen';
const TAKE_OFF = 'Verwijder Mino Punten';
const EIGHTY_POINTS_CENTS = 400;
const WITH_OWNER = 180_000;

test.setTimeout(WITH_OWNER);

async function startMember(
    page: Page,
    messages: KeptMessages,
    owner: SignedIn,
    points: number,
): Promise<DiscountSteps> {
    const email = await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    await givePoints(owner.page, email, points);
    return new DiscountSteps(page);
}

test(
    '4.5 points are exchanged, seen in the checkout and taken off',
    { tag: FlowTag.LowerPrices },
    async ({ messages, newVisitor, page, request }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const steps = await startMember(page, messages, owner, 80);
        await steps.order('bak-driehoog');
        await steps.openCart();
        await steps.says(
            'Je hebt 80 Mino Punten. Wissel ze in voor €4,00 korting.',
        );
        await steps.summary.getByRole('button', { name: SPEND }).click();
        await steps.says('Je Mino Punten-korting is toegepast.');
        expect(await steps.cents('Mino Punten')).toBe(EIGHTY_POINTS_CENTS);
        const left = PLAIN.priceCents - EIGHTY_POINTS_CENTS;
        await steps.costs(left);
        await steps.openCheckout();
        await steps.costs(left);
        await steps.discounts.getByRole('button', { name: TAKE_OFF }).click();
        await steps.says('Je Mino Punten-korting is verwijderd.');
        await steps.costs(PLAIN.priceCents);
        await steps.says(
            'Je hebt 80 Mino Punten. Wissel ze in voor €4,00 korting.',
        );
    },
);

test(
    '4.4 points go with a package and a code, not with one that stands alone',
    { tag: FlowTag.LowerPrices },
    async ({ messages, newVisitor, page, request }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const code = await makeCoupon(owner.page);
        const alone = await makeCoupon(owner.page, {
            conditions: { standsAlone: true },
        });
        const steps = await startMember(page, messages, owner, 80);
        const order = new OrderSteps(page);
        await order.open(packagePage('gezin'));
        await order.submit.click();
        await expect(order.submit).toContainText('Bestellen');
        await order.submitAgain();
        await order.cartHolds(1);
        await steps.openCart();
        await steps.says('Je bespaart');
        const subtotal = await steps.cents('Subtotaal');
        await steps.applied(code);
        await steps.summary.getByRole('button', { name: SPEND }).click();
        await expect(steps.row('Mino Punten')).toBeVisible();
        const saving = await steps.cents(`Kortingscode ${code}`);
        const total = subtotal - saving - EIGHTY_POINTS_CENTS;
        await steps.costs(total);
        await steps.openCheckout();
        await steps.costs(total);
        await steps.openCart();
        await steps.applied(alone);
        await steps.says(
            `Je Mino Punten-korting is verwijderd: kortingscode "${alone}" werkt niet samen met Mino Punten.`,
        );
        await expect(steps.row('Mino Punten')).toHaveCount(0);
        await expect(steps.takeOffButton(code)).toHaveCount(0);
        await steps.summary.getByRole('button', { name: SPEND }).click();
        await steps.says(
            'Je Mino Punten kunnen op dit moment niet worden ingewisseld.',
        );
    },
);

test('one point below the minimum gives no button', async ({
    messages,
    newVisitor,
    page,
    request,
}) => {
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const steps = await startMember(page, messages, owner, 49);
    await steps.order('bak-driehoog');
    await steps.openCart();
    await steps.says('Nog 1 punt tot €2,50 korting');
    await expect(
        steps.summary.getByRole('progressbar', {
            name: 'Voortgang naar je Mino Punten-korting',
        }),
    ).toHaveAttribute('aria-valuetext', '49 van 50 punten');
    await expect(
        steps.summary.getByRole('button', { name: SPEND }),
    ).toHaveCount(0);
});

test('4.6 a guest reads what an account would give', async ({ page }) => {
    const steps = new DiscountSteps(page);
    await steps.order('bak-driehoog');
    await steps.openCart();
    await steps.says(
        'Met een account spaar je 10 Mino Punten (€0,50) met deze bestelling.',
    );
    await steps.summary
        .getByRole('link', { name: 'Inloggen of account aanmaken' })
        .click();
    await expect(page).toHaveURL(/\/account\//);
});
