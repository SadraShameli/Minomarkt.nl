import { test } from '../fixtures.ts';

const WITHOUT_SCROLLING = 4500;

test.describe(
    'the bar with the only order button',
    { tag: ['@layout', '@phone'] },
    () => {
        test('is right along the page of a dish with choices', async ({
            catalogue,
            orderBar,
            storefront,
        }) => {
            await storefront.open(catalogue.choiceDish.url);
            await orderBar.staysFor(WITHOUT_SCROLLING);
            await orderBar.isRightAllTheWay();
        });

        test('is right along the page of a dish without choices', async ({
            catalogue,
            orderBar,
            storefront,
        }) => {
            await storefront.open(catalogue.plainDish.url);
            await orderBar.staysFor(WITHOUT_SCROLLING);
            await orderBar.isRightAllTheWay();
        });

        test('is right along the page of a package', async ({
            catalogue,
            orderBar,
            storefront,
        }) => {
            await storefront.open(catalogue.choicePackage.url);
            await orderBar.staysFor(WITHOUT_SCROLLING);
            await orderBar.isRightAllTheWay();
        });

        test('is right along the cart', async ({ cart, cartBar, shopping }) => {
            await shopping.choiceDish();
            await shopping.choicePackage();
            await cart.open();
            await cartBar.staysFor(WITHOUT_SCROLLING);
            await cartBar.isRightAllTheWay();
        });
    },
);

test(
    'the bar still leaves for the footer after an order with the keyboard',
    { tag: ['@layout', '@phone'] },
    async ({ catalogue, hand, orderBar, orderWindow, page, storefront }) => {
        const dish = catalogue.choiceDish;
        await storefront.open(dish.url);
        await storefront.order(dish.id);
        await orderWindow.isReady();
        await orderWindow.orderWithKeyboard(2);
        await storefront.cartHolds(2);
        await orderBar.stands();

        await hand.scrollToFooter();

        await orderBar.isAway();
        await page.evaluate(() => scrollTo({ behavior: 'instant', top: 0 }));
        await orderBar.stands();
    },
);
