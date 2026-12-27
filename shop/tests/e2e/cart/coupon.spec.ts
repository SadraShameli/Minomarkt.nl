import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';

import { FlowTag } from '@minomarkt/tests/flows';
import { AccountPage } from '../account/account-page.ts';
import { CheckoutPage } from '../checkout/checkout-page.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishOf, dishPage, shopIdOf } from '../menu/shop-data.ts';
import { signInAs } from '../settings/settings-page.ts';
import {
    DiscountSteps,
    makeCoupon,
    TWO_EUROS,
} from './discount-steps.ts';

const PLAIN = dishOf('bak-driehoog');
const OFFER = dishOf('burger-moestuin');
const SALAD = dishOf('salade-boomgaard');
const WITH_WINDOW = 'pizza-kompas';
const FAR_AWAY = '2099-01-01';
const EXPIRED = 'PROEFOUD';
const WITH_OWNER = 180_000;

test.setTimeout(WITH_OWNER);

test(
    '4.1 a code in small letters counts the same in cart and checkout',
    { tag: FlowTag.LowerPrices },
    async ({ newVisitor, page, request }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const code = await makeCoupon(owner.page);
        const order = new OrderSteps(page);
        const steps = new DiscountSteps(page);
        await order.open(dishPage(WITH_WINDOW));
        const inWindow = await order.submit.innerText();
        await order.submit.click();
        await order.cartHolds(1);
        await steps.openCart();
        const full = await steps.cents('Totaal');
        expect(inWindow).toContain(
            (full / 100).toFixed(2).replace('.', ','),
        );
        await steps.applied(code.toLowerCase());
        await expect(steps.takeOffButton(code)).toBeFocused();
        await expect(steps.field).toHaveValue('');
        const saving = await steps.cents(`Kortingscode ${code}`);
        expect(saving).toBeGreaterThan(0);
        await steps.costs(full - saving);
        await steps.openCheckout();
        await steps.costs(full - saving);
        await steps.takeOffButton(code).click();
        await steps.says(`Kortingscode "${code}" is verwijderd.`);
        await steps.costs(full);
        await expect(steps.apply).toBeFocused();
    },
);

test(
    '4.2 each refused code stays in the field with its reason',
    { tag: FlowTag.LowerPrices },
    async ({ newVisitor, page, request }) => {
        const { page: owner } = await signInAs(Role.Owner, {
            newVisitor,
            request,
        });
        const [saladId, offerId] = await Promise.all(
            [SALAD, OFFER].map((dish) => shopIdOf(owner, dish)),
        );
        const steps = new DiscountSteps(page);
        await steps.order('bak-driehoog');
        await steps.order('burger-moestuin');
        await steps.openCart();
        const total = await steps.cents('Totaal');

        await steps.apply.click();
        await expect(steps.summary.getByRole('alert')).toHaveText(
            'Voer een kortingscode in.',
        );
        await steps.refused(
            'BESTAATNIET',
            'Kortingscode "BESTAATNIET" bestaat niet.',
        );
        await steps.refused(EXPIRED, `Kortingscode "${EXPIRED}" is verlopen.`);

        const refusals = [
            [{ startsOn: FAR_AWAY }, 'is niet geldig.'],
            [{ conditions: { minimumCents: 5000 } }, 'geldt vanaf €50,00.'],
            [
                { conditions: { maximumCents: 1000 } },
                'geldt tot en met €10,00.',
            ],
            [
                { conditions: { onlyDishIds: [saladId] } },
                'geldt niet voor de producten in je winkelmandje.',
            ],
            [
                {
                    conditions: { notDishIds: [offerId] },
                    discount: TWO_EUROS,
                },
                'geldt niet voor alle producten in je winkelmandje.',
            ],
            [
                {
                    conditions: { notWithOffers: true },
                    discount: TWO_EUROS,
                },
                'geldt niet voor producten in de aanbieding.',
            ],
        ] as const;
        for (const [coupon, reason] of refusals) {
            const code = await makeCoupon(owner, coupon);
            await steps.refused(code, `Kortingscode "${code}" ${reason}`);
        }
        await steps.costs(total);
    },
);

test('4.2 a code that is used up is refused', async ({
    newVisitor,
    page,
    request,
}) => {
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const code = await makeCoupon(owner.page, {
        conditions: { timesInTotal: 1 },
    });
    const first = new DiscountSteps(await newVisitor());
    await first.order('bak-driehoog');
    await first.openCart();
    await first.applied(code);
    const checkout = new CheckoutPage(first.page);
    await checkout.open();
    await checkout.fill();
    await checkout.place();

    const second = new DiscountSteps(page);
    await second.order('bak-driehoog');
    await second.openCart();
    await second.refused(
        code,
        `Kortingscode "${code}" is al zo vaak gebruikt als mag.`,
    );
});

test('4.2 a code for other email addresses is refused', async ({
    messages,
    newVisitor,
    page,
    request,
}) => {
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const code = await makeCoupon(owner.page, {
        conditions: { allowedEmails: ['*@example.com'] },
    });
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const steps = new DiscountSteps(page);
    await steps.order('bak-driehoog');
    await steps.openCart();
    await steps.refused(
        code,
        `Vul bij het afrekenen een geldig e-mailadres in om kortingscode "${code}" te gebruiken.`,
    );
});

test(
    '4.3 a code goes away below its minimum and says why',
    { tag: FlowTag.LowerPrices },
    async ({ newVisitor, page, request }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const code = await makeCoupon(owner.page, {
            conditions: { minimumCents: 1500 },
        });
        const steps = new DiscountSteps(page);
        await steps.order('bak-driehoog', 2);
        await steps.openCart();
        await steps.applied(code);
        await steps.lessOf(PLAIN.name);
        await steps.says(
            `Kortingscode "${code}" geldt vanaf €15,00 en is uit je bestelling gehaald.`,
        );
        await expect(steps.takeOffButton(code)).toHaveCount(0);
        await steps.costs(PLAIN.priceCents);
    },
);

test(
    '4.4 a code that stands alone keeps out the next one, or replaces it',
    { tag: FlowTag.LowerPrices },
    async ({ newVisitor, page, request }) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const alone = await makeCoupon(owner.page, {
            conditions: { standsAlone: true },
        });
        const other = await makeCoupon(owner.page);
        const reason = `Kortingscode "${alone}" is al toegepast en werkt niet samen met een andere kortingscode.`;
        const steps = new DiscountSteps(page);
        await steps.order('bak-driehoog');
        await steps.openCart();
        await steps.applied(alone);
        await steps.refused(alone, `Kortingscode "${alone}" is al toegepast.`);
        await steps.refused(other, reason);
        await expect(steps.takeOffButton(alone)).toBeVisible();
        await steps.takeOffButton(alone).click();
        await expect(steps.takeOffButton(alone)).toHaveCount(0);
        await steps.applied(other);
        await steps.applied(alone);
        await steps.says(
            `Kortingscode "${other}" is uit je winkelmandje gehaald: kortingscode "${alone}" werkt niet samen met een andere kortingscode.`,
        );
        await expect(steps.takeOffButton(other)).toHaveCount(0);
    },
);

test('a code for two items says for how many it counts', async ({
    newVisitor,
    page,
    request,
}) => {
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const code = await makeCoupon(owner.page, {
        conditions: { maximumPieces: 2 },
    });
    const steps = new DiscountSteps(page);
    await steps.order('bak-driehoog', 3);
    await steps.openCart();
    await steps.applied(code);
    await expect(
        steps.row(`Kortingscode ${code} voor 2 producten`),
    ).toBeVisible();
    expect(await steps.cents(`Kortingscode ${code}`)).toBe(
        Math.floor((2 * PLAIN.priceCents) / 10),
    );
});

test('a code is used and taken off with the keys only', async ({
    newVisitor,
    page,
    request,
}) => {
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const code = await makeCoupon(owner.page);
    const steps = new DiscountSteps(page);
    await steps.order('bak-driehoog');
    await steps.openCart();
    await steps.field.focus();
    await page.keyboard.type(code);
    await page.keyboard.press('Enter');
    await expect(steps.takeOffButton(code)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(steps.takeOffButton(code)).toHaveCount(0);
    await expect(steps.apply).toBeFocused();
});
