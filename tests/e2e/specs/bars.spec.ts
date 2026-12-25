import { test } from '../fixtures.ts';

const WITHOUT_SCROLLING = 4500;
const READING_PAGES = [
    '/kennisbank/',
    '/over-ons/',
    '/pakketten/',
    '/welkom/',
    '/winkel/',
];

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

for (const url of READING_PAGES) {
    test(
        `the order bar is calm on ${url}`,
        { tag: '@layout' },
        async ({ orderBar, storefront }) => {
            await storefront.open(url);
            await orderBar.stands();
            await orderBar.isCalm();
            await orderBar.stands();
        },
    );
}

test(
    'the bar still leaves for the footer after an order with the keyboard',
    { tag: ['@layout', '@phone'] },
    async ({ catalogue, hand, orderBar, orderWindow, storefront }) => {
        const dish = catalogue.choiceDish;
        await storefront.open(dish.url);
        await storefront.order(dish.id);
        await orderWindow.isReady();
        await orderWindow.orderWithKeyboard(2);
        await storefront.cartHolds(2);
        await orderBar.stands();

        await hand.scrollToFooter();

        await orderBar.isAway();
        await hand.scrollToTop();
        await orderBar.stands();
    },
);
