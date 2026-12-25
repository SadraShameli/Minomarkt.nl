import { expect, test } from '../fixtures.ts';
import { PhoneSheet } from '../pages/sheets.ts';
import { dearChoices } from '../shop/catalogue.ts';

test.describe('the package window', () => {
    test.beforeEach(async ({ catalogue, orderWindow, storefront }) => {
        const box = catalogue.choicePackage;
        await storefront.open(box.url);
        await storefront.order(box.id);
        await orderWindow.isReady();
    });

    test('goes forward and back and keeps every choice', async ({
        catalogue,
        hand,
        orderWindow,
    }) => {
        const box = catalogue.choicePackage;
        const [first] = box.steps.map((index) => box.items[index]);
        const choices = dearChoices(catalogue.dish(first?.dishId ?? 0));
        const slug = choices[0]?.options[0]?.slug ?? '';
        await orderWindow.isAt(0);
        await expect(orderWindow.back).toBeHidden();
        await orderWindow.choose(choices, orderWindow.stepAt(0));
        const amount = await orderWindow.amount.innerText();

        await orderWindow.next(1);
        await expect(orderWindow.back).toBeVisible();
        await hand.press(orderWindow.back);

        await orderWindow.isAt(0);
        await expect(orderWindow.back).toBeHidden();
        await expect(
            orderWindow.stepAt(0).locator(`input[value="${slug}"]`),
        ).toBeChecked();
        await expect(orderWindow.amount).toHaveText(amount);
    });

    test('shows no horizontal scrollbar in any step', async ({
        catalogue,
        orderWindow,
        scrollbars,
    }) => {
        await scrollbars.watch();
        for (const position of catalogue.choicePackage.steps.keys()) {
            if (position > 0) {
                await orderWindow.next(position);
            }
        }
        await scrollbars.sawNone();
    });
});

test.describe('the order window closes', () => {
    test.beforeEach(async ({ catalogue, orderWindow, storefront }) => {
        const dish = catalogue.choiceDish;
        await storefront.open(catalogue.pages.home);
        await storefront.open(dish.url);
        await storefront.order(dish.id);
        await orderWindow.isReady();
    });

    test(
        'with the cross',
        { tag: '@core' },
        async ({ hand, orderWindow, storefront, catalogue }) => {
            await hand.press(orderWindow.close);
            await orderWindow.isGone();
            await expect(
                storefront.orderButton(catalogue.choiceDish.id),
            ).toBeVisible();
        },
    );

    test('with Escape', async ({ orderWindow, page }) => {
        await page.keyboard.press('Escape');
        await orderWindow.isGone();
    });

    test('with the back button of the browser, on the same page and place', async ({
        catalogue,
        orderWindow,
        page,
        storefront,
    }) => {
        const dish = catalogue.choiceDish;
        const place = await page.evaluate(() => scrollY);
        await page.goBack();
        await orderWindow.isGone();
        await expect(page).toHaveURL(dish.url);
        expect(await page.evaluate(() => scrollY)).toBe(place);

        await storefront.order(dish.id);
        await orderWindow.isReady();
        await page.goBack();
        await orderWindow.isGone();

        await page.goBack();
        await expect(page).toHaveURL(catalogue.pages.home);
        await page.goForward();
        await expect(page).toHaveURL(dish.url);
        await orderWindow.isGone();
        await storefront.order(dish.id);
        await orderWindow.isReady();
    });

    test('with the cross, without an extra step in the history', async ({
        catalogue,
        hand,
        orderWindow,
        page,
    }) => {
        await hand.press(orderWindow.close);
        await orderWindow.isGone();
        await page.goBack();
        await expect(page).toHaveURL(catalogue.pages.home);
    });
});

test.describe('the sheets on a phone', { tag: '@phone' }, () => {
    for (const [name, sheet] of Object.entries(PhoneSheet)) {
        test(`${name} closes with the back button and stays on the page`, async ({
            catalogue,
            page,
            sheets,
            storefront,
        }) => {
            const { home, shop } = catalogue.pages;
            await storefront.open(home);
            await storefront.open(shop);
            await sheets.open(sheet);
            await page.goBack();
            await sheets.isGone(sheet);
            await expect(page).toHaveURL(shop);

            await sheets.open(sheet);
            await sheets.close(sheet);
            await page.goBack();
            await expect(page).toHaveURL(home);
        });
    }
});

test.describe('a card that is still sliding in', { tag: '@phone' }, () => {
    test('opens the order window at the first tap', async ({
        catalogue,
        orderWindow,
        slidingCards,
        storefront,
    }) => {
        await storefront.open(catalogue.pages.shop);
        await slidingCards.pressOnTheWay();
        await orderWindow.isReady();
    });
});
