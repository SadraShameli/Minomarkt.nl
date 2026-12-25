import { test } from '../fixtures.ts';

test(
    'the message of an order appears in its place and leaves for the next window',
    { tag: '@layout' },
    async ({ catalogue, messages, orderWindow, shopping, storefront }) => {
        const dish = catalogue.choiceDish;
        await storefront.open(dish.url);
        await messages.film();
        await storefront.order(dish.id);
        await shopping.dishInWindow(dish);
        await storefront.cartHolds(1);
        await messages.isShown();

        await storefront.order(dish.id);
        await orderWindow.isReady();

        await messages.areGone();
        await messages.stoodStill();
        await messages.stoodClearOfTheBar();
    },
);

test('the message of a package appears in its place', async ({
    messages,
    shopping,
    storefront,
    catalogue,
}) => {
    const box = catalogue.choicePackage;
    await storefront.open(box.url);
    await messages.film();
    await storefront.order(box.id);
    await shopping.packageInWindow(box);
    await messages.isShown();
    await messages.stoodStill();
    await messages.stoodClearOfTheBar();
});
