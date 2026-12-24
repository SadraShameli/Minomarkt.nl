import { expect, test } from '../fixtures.ts';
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

    test('with the back button of the browser, without locking the page', async ({
        catalogue,
        orderWindow,
        page,
        storefront,
    }) => {
        const dish = catalogue.choiceDish;
        await page.goBack();
        await orderWindow.isGone();
        await expect(page).toHaveURL(catalogue.pages.home);

        await page.goForward();
        await expect(page).toHaveURL(dish.url);
        await orderWindow.isGone();
        await storefront.order(dish.id);
        await orderWindow.isReady();
    });
});
