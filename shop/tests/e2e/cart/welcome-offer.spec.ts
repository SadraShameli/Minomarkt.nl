import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';

import { PaymentChoice } from '../../../infra/local/mollie/store.ts';
import { coupons } from '../../../infra/start-data/data/coupons.ts';
import { FlowTag } from '../../flows.ts';
import { AccountPage } from '../account/account-page.ts';
import { CheckoutPage, Way } from '../checkout/checkout-page.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishOf } from '../menu/shop-data.ts';
import { signInAs } from '../settings/settings-page.ts';
import { DiscountSteps, makeCoupon } from './discount-steps.ts';

const WELCOME = '/welkom/';
const COUNT_COOKIE = 'mino_cart_count';
const PLAIN = dishOf('bak-driehoog');
const APPLIED = 'De welkomstkorting zit al in je winkelmandje.';
const ONLY_FIRST =
    'De welkomstkorting geldt alleen voor je eerste online bestelling.';
const AUTOMATIC = 'Wordt automatisch toegepast in je winkelmandje.';
const FULL_CENTS = 2 * PLAIN.priceCents;
const WITH_OWNER = 180_000;

function welcomeCoupon() {
    const offer = coupons.find(({ isWelcomeOffer }) => isWelcomeOffer);
    if (offer?.discount.kind !== 'percent') {
        throw new Error('The invented data has no welcome offer in percent.');
    }
    return { code: offer.code, percent: offer.discount.percent };
}

const { code: CODE, percent: PERCENT } = welcomeCoupon();
const SAVING_CENTS = Math.floor((FULL_CENTS * PERCENT) / 100);

class WelcomeSteps extends DiscountSteps {
    public async visit(): Promise<void> {
        await this.page.goto(WELCOME);
        await this.says(AUTOMATIC);
        await expect
            .poll(async () =>
                (await this.page.context().cookies()).some(
                    ({ name }) => name === COUNT_COOKIE,
                ),
            )
            .toBe(true);
    }
}

test(
    '5.1 and 5.2 the offer is remembered and applied by itself',
    { tag: FlowTag.LowerPrices },
    async ({ page }) => {
        const steps = new WelcomeSteps(page);
        await steps.visit();
        await steps.order('bak-driehoog', 2);
        await steps.says(`Je welkomstkorting van ${PERCENT}% is toegepast.`);
        await steps.openCart();
        await expect(steps.takeOffButton(CODE)).toBeVisible();
        expect(await steps.cents(`Kortingscode ${CODE}`)).toBe(SAVING_CENTS);
        await steps.costs(FULL_CENTS - SAVING_CENTS);
        await steps.openCheckout();
        await steps.costs(FULL_CENTS - SAVING_CENTS);
        await page.goto(WELCOME);
        await steps.says(APPLIED);
        await expect(
            page.getByRole('link', { name: 'Bekijk je winkelmandje' }),
        ).toHaveAttribute('href', '/cart/');
    },
);

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('5.1 a robot remembers nothing', async ({ context, page }) => {
        await page.goto(WELCOME);
        await expect(page.getByText(CODE)).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Kopieer' }),
        ).toBeHidden();
        expect(
            (await context.cookies()).map(({ name }) => name),
        ).not.toContain(COUNT_COOKIE);
    });
});

test('5.3 the offer goes below the minimum and comes back', async ({
    page,
}) => {
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order('bak-driehoog', 2);
    await steps.openCart();
    await expect(steps.takeOffButton(CODE)).toBeVisible();
    await steps.lessOf(PLAIN.name);
    await steps.says(
        'Je welkomstkorting geldt vanaf € 20,00. Kom je daar weer boven, dan krijg je de korting vanzelf terug.',
    );
    await expect(steps.takeOffButton(CODE)).toHaveCount(0);
    await steps.costs(PLAIN.priceCents);
    await steps.moreOf(PLAIN.name);
    await expect(steps.takeOffButton(CODE)).toBeVisible();
    await steps.costs(FULL_CENTS - SAVING_CENTS);
});

test('5.4 an own code stays when the offer could come', async ({
    newVisitor,
    page,
    request,
}) => {
    test.setTimeout(WITH_OWNER);
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const own = await makeCoupon(owner.page);
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order('bak-driehoog');
    await steps.openCart();
    await steps.applied(own);
    await steps.moreOf(PLAIN.name);
    await expect(steps.row('Subtotaal')).toContainText('21,34');
    await expect(steps.takeOffButton(own)).toBeVisible();
    await expect(steps.takeOffButton(CODE)).toHaveCount(0);
});

test('5.5 an offer taken off by hand stays away', async ({ page }) => {
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order('bak-driehoog', 2);
    await steps.openCart();
    await steps.takeOffButton(CODE).click();
    await steps.says('Je welkomstkorting is verwijderd.');
    await steps.costs(FULL_CENTS);
    await steps.moreOf(PLAIN.name);
    await steps.costs(3 * PLAIN.priceCents);
    await expect(steps.takeOffButton(CODE)).toHaveCount(0);
});

test('5.6 a customer who ordered before reads that it is over', async ({
    messages,
    mollie,
    page,
}) => {
    test.setTimeout(WITH_OWNER);
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const steps = new DiscountSteps(page);
    await steps.order('bak-driehoog', 2);
    const checkout = new CheckoutPage(page);
    await checkout.open();
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Paid);
    await checkout.received();
    await checkout.isReceived();

    await page.goto(WELCOME);
    await steps.says(ONLY_FIRST);
    await expect(page.getByRole('button', { name: 'Kopieer' })).toHaveCount(0);
    await steps.order('bak-driehoog', 2);
    await steps.openCart();
    await steps.refused(
        CODE,
        `Kortingscode "${CODE}" is al zo vaak gebruikt als mag.`,
    );
});

test('the code on the ticket can be copied', async ({ page }) => {
    await page.goto(WELCOME);
    const copy = page.getByRole('button', {
        name: /^(?:Kopieer|Gekopieerd|Geselecteerd)$/,
    });
    await copy.click();
    await expect(copy).toHaveText(/^(?:Gekopieerd|Geselecteerd)$/);
    await expect(copy).toHaveText('Kopieer');
});
