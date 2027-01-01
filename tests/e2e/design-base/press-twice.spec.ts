import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator } from '@playwright/test';

import { AccountPage } from '../account/account-page.ts';
import { CartPage } from '../cart/cart-page.ts';
import { openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { CatalogueSteps, searchPage } from '../menu/catalogue-steps.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';

async function pressTwice(part: Locator, hasTouch: boolean): Promise<void> {
    if (!hasTouch) {
        await part.dblclick();
        return;
    }
    await part.scrollIntoViewIfNeeded();
    const box = await part.boundingBox();
    if (box === null) {
        throw new Error('The part has no place on the page.');
    }
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await part.page().touchscreen.tap(x, y);
    await part.page().touchscreen.tap(x, y);
}

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

test('two presses on the plus of the cart are two more pieces', async ({
    hasTouch,
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    await openReady(page, '/winkelmandje/');
    const line = cart.line(dish.name);
    await pressTwice(cart.more(line), hasTouch);
    await expect(cart.amount(line)).toHaveValue('3');
    await cart.holds(3);
    await cart.more(line).click();
    await line.getByRole('button', { name: 'Verlagen' }).click();
    await expect(cart.amount(line)).toHaveValue('3');
    await cart.holds(3);
    await page.reload();
    await expect(cart.amount(line)).toHaveValue('3');
});

test('two presses on a card are two pieces, or one window with one order', async ({
    hasTouch,
    menu,
    page,
}) => {
    const dish = await menu.dish();
    const steps = new CatalogueSteps(page);
    const order = new OrderSteps(page);
    await openReady(page, searchPage(dish));
    await page.waitForLoadState('networkidle');
    const card = steps.card(dish.name);
    if (steps.isStacked()) {
        await pressTwice(
            card.getByRole('button', { name: `${dish.name} bestellen` }),
            hasTouch,
        );
    } else {
        await pressTwice(
            card.getByRole('button', { name: `Bestellen ${dish.name}` }),
            hasTouch,
        );
        await order.isReady();
        await pressTwice(order.submit, hasTouch);
        await order.isGone();
    }
    const pieces = steps.isStacked() ? 2 : 1;
    await order.cartHolds(pieces);
    await openReady(page, '/winkelmandje/');
    const cart = new CartPage(page);
    await expect(cart.amount(cart.line(dish.name))).toHaveValue(String(pieces));
});

test('two presses on the heart are on and off again', async ({
    hasTouch,
    menu,
    messages,
    page,
}) => {
    test.slow();
    const account = new AccountPage(page, messages);
    await account.makeAccount(MessageKind.SignInLinkNew);
    await openReady(page, dishPage(await menu.dish()));
    const heart = page
        .locator('[data-slot=panels] > section')
        .first()
        .getByRole('button', { name: /^Bewaar .+ in verlanglijst$/ });
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
    await pressTwice(heart, hasTouch);
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
    const notice = page.getByRole('region', { name: 'Meldingen' });
    await expect(
        notice.getByText('Verwijderd uit verlanglijst', { exact: true }),
    ).toBeVisible();
    const saved = page.waitForResponse(
        (response) => response.request().headers()['next-action'] !== undefined,
    );
    await heart.click();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    const answer = await saved;
    expect(answer.ok()).toBe(true);
    await answer.finished();
    await account.open('/account/verlanglijst/');
    await expect(page.locator('[data-saved-tile]')).toHaveCount(1);
});
