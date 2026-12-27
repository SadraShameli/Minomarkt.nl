import { worthOfPoints } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';

import { AccountPage } from '../account/account-page.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { type SignedIn, signInAs } from '../settings/settings-page.ts';
import { CartPage } from './cart-page.ts';
import { DiscountSteps, givePoints, makeCoupon } from './discount-steps.ts';

const MORE_THAN_MINIMUM = 30;
const SPEND = 'Punten inwisselen';
const TAKE_OFF = 'Verwijder Mino Punten';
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
    async ({ menu, messages, newVisitor, page, request, settings }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const { minimumPoints, pointValueHundredths } = settings.points;
        const points = minimumPoints + MORE_THAN_MINIMUM;
        const worth = worthOfPoints(points, pointValueHundredths);
        const offer = `Je hebt ${points} Mino Punten. Wissel ze in voor ${amountText(worth)} korting.`;
        const dish = await menu.dish({ from: 2 * worth });
        const full = dish.priceCents ?? 0;
        const steps = await startMember(page, messages, owner, points);
        await steps.order(dish);
        await steps.openCart();
        await steps.says(offer);
        await steps.summary.getByRole('button', { name: SPEND }).click();
        await steps.says('Je Mino Punten-korting is toegepast.');
        expect(await steps.cents('Mino Punten')).toBe(worth);
        const left = full - worth;
        await steps.costs(left);
        await steps.openCheckout();
        await steps.costs(left);
        await steps.discounts.getByRole('button', { name: TAKE_OFF }).click();
        await steps.says('Je Mino Punten-korting is verwijderd.');
        await steps.costs(full);
        await steps.says(offer);
    },
);

test(
    '4.4 points go with a package and a code, not with one that stands alone',
    async ({ menu, messages, newVisitor, page, request, settings }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const code = await makeCoupon(owner.page);
        const alone = await makeCoupon(owner.page, {
            conditions: { standsAlone: true },
        });
        const { minimumPoints, pointValueHundredths } = settings.points;
        const worth = worthOfPoints(minimumPoints, pointValueHundredths);
        const steps = await startMember(page, messages, owner, minimumPoints);
        const cart = new CartPage(page);
        await cart.addPackage(await menu.package());
        await cart.addDish(await menu.dish({ from: 2 * worth }));
        await steps.openCart();
        await steps.says('Je bespaart');
        const subtotal = await steps.cents('Subtotaal');
        await steps.applied(code);
        await steps.summary.getByRole('button', { name: SPEND }).click();
        await expect(steps.row('Mino Punten')).toBeVisible();
        const saving = await steps.cents(`Kortingscode ${code}`);
        const total = subtotal - saving - worth;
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
    menu,
    messages,
    newVisitor,
    page,
    request,
    settings,
}) => {
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const { minimumPoints, pointValueHundredths } = settings.points;
    const points = minimumPoints - 1;
    const worth = worthOfPoints(minimumPoints, pointValueHundredths);
    const steps = await startMember(page, messages, owner, points);
    await steps.order(await menu.dish());
    await steps.openCart();
    await steps.says(`Nog 1 punt tot ${amountText(worth)} korting`);
    await expect(
        steps.summary.getByRole('progressbar', {
            name: 'Voortgang naar je Mino Punten-korting',
        }),
    ).toHaveAttribute('aria-valuetext', `${points} van ${minimumPoints} punten`);
    await expect(
        steps.summary.getByRole('button', { name: SPEND }),
    ).toHaveCount(0);
});

test('4.6 a guest reads what an account would give', async ({ menu, page }) => {
    const steps = new DiscountSteps(page);
    await steps.order(await menu.dish({ from: 1000 }));
    await steps.openCart();
    await steps.says(
        /^Met een account spaar je \d+ Mino Punten \(€\d+,\d{2}\) met deze bestelling\.$/,
    );
    await steps.summary
        .getByRole('link', { name: 'Inloggen of account aanmaken' })
        .click();
    await expect(page).toHaveURL(/\/account\//);
});
