import { expect, test } from '../fixtures.ts';
import { CookieAnswer } from '../pages/storefront.ts';

const DISH_BUTTON = 'button[data-mino-quick-view]';

test.describe('from its own page', () => {
    test('a dish without choices goes straight into the cart', async ({
        cart,
        shopping,
        storefront,
    }) => {
        const dish = await shopping.plainDish();
        await storefront.cartHolds(1);
        await cart.open();
        await cart.contains([dish]);
    });

    test('a dish with choices and paid extras goes through the window', async ({
        cart,
        shopping,
        storefront,
    }) => {
        const dish = await shopping.choiceDish();
        await storefront.cartHolds(1);
        await cart.open();
        await cart.contains([dish]);
    });

    test('a package without choices goes straight into the cart', async ({
        cart,
        catalogue,
        shopping,
        storefront,
    }) => {
        const box = await shopping.plainPackage();
        const count = catalogue.plainPackage.items.reduce(
            (sum, { quantity }) => sum + quantity,
            0,
        );
        await storefront.cartHolds(1);
        expect(await shopping.savedCart()).toEqual({ count, total: box.total });
        await cart.open();
        await cart.contains([box]);
    });

    test(
        'a package with choices goes through every step',
        { tag: '@core' },
        async ({ cart, shopping }) => {
            const box = await shopping.choicePackage();
            await cart.open();
            await cart.contains([box]);
        },
    );
});

test('a dish can be ordered from its category', async ({
    cart,
    catalogue,
    page,
    shopping,
    storefront,
}) => {
    await storefront.open(catalogue.choiceDish.categoryUrl);
    const first = page.locator(DISH_BUTTON).filter({ visible: true }).first();
    const id = Number(await first.getAttribute('data-mino-quick-view'));
    await storefront.order(id);
    const dish = await shopping.dishInWindow(catalogue.dish(id));
    await cart.open();
    await cart.contains([dish]);
});

test.describe('with the cookie notice open', () => {
    test.use({ hasAnsweredCookies: false });

    test(
        'a dish can be ordered from the homepage',
        { tag: '@core' },
        async ({ cart, catalogue, page, shopping, storefront }) => {
            await storefront.open(catalogue.pages.home);
            await storefront.answerCookies(CookieAnswer.Refuse);
            const id = Number(
                await page
                    .locator(`.mino-dish.is-active ${DISH_BUTTON}`)
                    .getAttribute('data-mino-quick-view'),
            );
            await storefront.order(id);
            const dish = await shopping.dishInWindow(catalogue.dish(id));
            await cart.open();
            await cart.contains([dish]);
        },
    );
});

test('two orders in a row both end up in the cart', async ({
    cart,
    shopping,
    storefront,
}) => {
    const dish = await shopping.choiceDish();
    await storefront.cartHolds(1);
    const box = await shopping.choicePackage();
    await cart.open();
    await cart.contains([dish, box]);
    await cart.addsUpTo(dish.total + box.total);
});

test('the same dish ordered twice from one page counts twice', async ({
    cart,
    catalogue,
    shopping,
    storefront,
}) => {
    const { each, name } = await shopping.choiceDish();
    await storefront.cartHolds(1);
    await storefront.order(catalogue.choiceDish.id);
    await shopping.dishInWindow(catalogue.choiceDish);
    await storefront.cartHolds(2);
    await cart.open();
    await cart.contains([{ each, name, quantity: 2, total: each * 2 }]);
});

test('the amount in the cart can go up and down', async ({
    cart,
    shopping,
    storefront,
}) => {
    const { each, name } = await shopping.plainDish();
    await storefront.cartHolds(1);
    await cart.open();
    await cart.add(name);
    await cart.add(name);
    await cart.contains([{ each, name, quantity: 3, total: each * 3 }]);
    await cart.addsUpTo(each * 3);
    await cart.take(name);
    await cart.contains([{ each, name, quantity: 2, total: each * 2 }]);
    await cart.addsUpTo(each * 2);
    await storefront.cartHolds(2);
    expect(await shopping.savedCart()).toEqual({ count: 2, total: each * 2 });
});

test('the choices of a dish can change from the cart', async ({
    cart,
    catalogue,
    orderWindow,
    shopping,
    storefront,
}) => {
    const dish = await shopping.choiceDish(2);
    const box = await shopping.choicePackage();
    await cart.open();
    await cart.change(dish.name);
    await orderWindow.isReady();
    expect(
        catalogue.choiceDish.price +
            (await orderWindow.costOf(catalogue.choiceDish)),
    ).toBe(dish.each);
    await orderWindow.shows(dish.total);
    await orderWindow.increase(1);
    await orderWindow.order();
    const changed = { ...dish, quantity: 3, total: dish.each * 3 };
    await cart.contains([changed, box]);
    await cart.addsUpTo(changed.total + box.total);
    await storefront.cartHolds(4);
});

test('a removed dish comes back with undo', async ({ cart, shopping }) => {
    const dish = await shopping.choiceDish();
    const box = await shopping.choicePackage();
    await cart.open();
    await cart.remove(dish.name);
    await cart.contains([box]);
    await cart.addsUpTo(box.total);
    await cart.putBack();
    await cart.contains([dish, box]);
    await cart.addsUpTo(dish.total + box.total);
});

test('the last dish can be removed and brought back from the message', async ({
    cart,
    messages,
    shopping,
}) => {
    const dish = await shopping.choiceDish();
    await cart.open();
    await cart.remove(dish.name);
    await expect(cart.empty).toBeVisible();
    await messages.undo();
    await cart.contains([dish]);
    await cart.addsUpTo(dish.total);
});
