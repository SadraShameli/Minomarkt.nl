import { amountText } from '@minomarkt/shared/amounts';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';

import { AccountPage } from '../account/account-page.ts';
import { CheckoutPage, Way } from '../checkout/checkout-page.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import { signInAs } from '../settings/settings-page.ts';
import { CartPage } from './cart-page.ts';
import { DiscountSteps, makeCoupon } from './discount-steps.ts';

const COPY = 'Scheur af en kopieer';
const WELCOME = '/welkom/';
const VISIT_COOKIE = '__Host-mino_welcome';
const SLOW_PHONE = {
    downloadThroughput: 50_000,
    latency: 400,
    offline: false,
    uploadThroughput: 50_000,
};
const APPLIED = 'De welkomstkorting zit al in je winkelmandje.';
const ONLY_FIRST =
    'De welkomstkorting geldt alleen voor je eerste online bestelling.';
const AUTOMATIC = 'Wordt automatisch toegepast in je winkelmandje.';
const WITH_OWNER = 180_000;

interface Offer {
    readonly code: string;
    readonly dish: Dish;
    readonly fullCents: number;
    readonly leastCents: number;
    readonly oneCents: number;
    readonly percent: number;
    readonly savingCents: number;
}

class WelcomeSteps extends DiscountSteps {
    public async isRemembered(): Promise<boolean> {
        const cookies = await this.page.context().cookies();
        return cookies.some(({ name }) => name === VISIT_COOKIE);
    }

    public async visit(): Promise<void> {
        await this.page.goto(WELCOME);
        await this.says(AUTOMATIC);
        expect(await this.isRemembered()).toBe(true);
    }
}

const test = base.extend<{ offer: Offer }>({
    offer: async ({ menu, settings }, use) => {
        const { welcome } = settings;
        if (!welcome.enabled || welcome.percentHundredths === null) {
            throw new Error('This shop has no welcome offer in percent.');
        }
        const { code, minimumCents, percentHundredths } = welcome;
        const leastCents = minimumCents ?? 0;
        const dish = await menu.dish({
            from: Math.ceil(leastCents / 2),
            to: Math.max(leastCents - 1, 1),
        });
        const oneCents = dish.priceCents ?? 0;
        const fullCents = 2 * oneCents;
        await use({
            code,
            dish,
            fullCents,
            leastCents,
            oneCents,
            percent: percentHundredths / 100,
            savingCents: Math.floor((fullCents * percentHundredths) / 10_000),
        });
    },
});

test('5.1 and 5.2 the offer is remembered and applied by itself', async ({
    offer,
    page,
}) => {
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order(offer.dish, 2);
    await steps.says(`Je welkomstkorting van ${offer.percent}% is toegepast.`);
    await steps.openCart();
    await expect(steps.takeOffButton(offer.code)).toBeVisible();
    expect(await steps.cents(`Kortingscode ${offer.code}`)).toBe(
        offer.savingCents,
    );
    await steps.costs(offer.fullCents - offer.savingCents);
    await steps.openCheckout();
    await steps.costs(offer.fullCents - offer.savingCents);
    await page.goto(WELCOME);
    await steps.says(APPLIED);
    await expect(
        page.getByRole('link', { name: 'Bekijk je winkelmandje' }),
    ).toHaveAttribute('href', '/winkelmandje/');
});

test('5.1 a slow phone that leaves at once keeps the offer', async ({
    context,
    offer,
    page,
}) => {
    test.setTimeout(WITH_OWNER);
    const phone = await context.newCDPSession(page);
    await phone.send('Network.enable');
    await phone.send('Network.emulateNetworkConditions', SLOW_PHONE);
    await phone.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.goto(WELCOME, { waitUntil: 'commit' });
    await phone.detach();
    const steps = new WelcomeSteps(page);
    await steps.order(offer.dish, 2);
    await steps.openCart();
    await expect(steps.takeOffButton(offer.code)).toBeVisible();
    await steps.costs(offer.fullCents - offer.savingCents);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('5.1 the visit alone remembers the offer', async ({ page }) => {
        await page.goto(WELCOME);
        expect(await new WelcomeSteps(page).isRemembered()).toBe(true);
    });
});

test.describe('a robot', () => {
    test.use({
        javaScriptEnabled: false,
        userAgent: 'Googlebot/2.1 (example)',
    });

    test('5.1 a robot remembers nothing', async ({ context, offer, page }) => {
        await page.goto(WELCOME);
        await expect(
            page
                .getByText(offer.code, { exact: true })
                .filter({ visible: true }),
        ).toHaveCount(1);
        await expect(page.getByRole('button', { name: COPY })).toBeHidden();
        expect((await context.cookies()).map(({ name }) => name)).not.toContain(
            VISIT_COOKIE,
        );
    });
});

test('5.3 the offer goes below the minimum and comes back', async ({
    offer,
    page,
}) => {
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order(offer.dish, 2);
    await steps.openCart();
    await expect(steps.takeOffButton(offer.code)).toBeVisible();
    await steps.lessOf(offer.dish.name);
    await steps.says(
        `Je welkomstkorting geldt vanaf ${amountText(offer.leastCents)}. Kom je daar weer boven, dan krijg je de korting vanzelf terug.`,
    );
    await expect(steps.takeOffButton(offer.code)).toHaveCount(0);
    await steps.costs(offer.oneCents);
    await steps.moreOf(offer.dish.name);
    await expect(steps.takeOffButton(offer.code)).toBeVisible();
    await steps.costs(offer.fullCents - offer.savingCents);
});

test('5.4 an own code stays when the offer could come', async ({
    newVisitor,
    offer,
    page,
    request,
}) => {
    test.setTimeout(WITH_OWNER);
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    const own = await makeCoupon(owner.page);
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order(offer.dish);
    await steps.openCart();
    await steps.applied(own);
    await steps.moreOf(offer.dish.name);
    await expect(steps.row('Subtotaal')).toContainText(
        amountText(offer.fullCents),
    );
    await expect(steps.takeOffButton(own)).toBeVisible();
    await expect(steps.takeOffButton(offer.code)).toHaveCount(0);
});

test('5.5 an offer taken off by hand stays away', async ({ offer, page }) => {
    const steps = new WelcomeSteps(page);
    await steps.visit();
    await steps.order(offer.dish, 2);
    await steps.openCart();
    await steps.takeOffButton(offer.code).click();
    await steps.says('Je welkomstkorting is verwijderd.');
    await steps.costs(offer.fullCents);
    await steps.moreOf(offer.dish.name);
    await steps.costs(3 * offer.oneCents);
    await expect(steps.takeOffButton(offer.code)).toHaveCount(0);
});

test('5.6 a customer who ordered before reads that it is over', async ({
    messages,
    mollie,
    offer,
    page,
}) => {
    test.setTimeout(WITH_OWNER);
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const steps = new DiscountSteps(page);
    await steps.order(offer.dish, 2);
    const checkout = new CheckoutPage(page);
    await checkout.open();
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Paid);
    await checkout.received();
    await checkout.isReceived();
    await new CartPage(page).holds(0);

    await page.goto(WELCOME);
    await steps.says(ONLY_FIRST);
    await expect(page.getByRole('button', { name: COPY })).toHaveCount(0);
    await steps.order(offer.dish, 2);
    await steps.openCart();
    await steps.refused(
        offer.code,
        `Kortingscode "${offer.code}" is al zo vaak gebruikt als mag.`,
    );
});

test('the code on the ticket can be copied', async ({ page }) => {
    await page.goto(WELCOME);
    const copy = page.getByRole('button', {
        name: /^(?:Scheur af en kopieer|Gekopieerd|Geselecteerd)$/,
    });
    await copy.click();
    await expect(copy).toHaveText(/^(?:Gekopieerd|Geselecteerd)$/);
    await expect(copy).toHaveText(COPY);
});
