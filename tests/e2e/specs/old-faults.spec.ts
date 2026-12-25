import { expect, test } from '../fixtures.ts';
import { Payment } from '../pages/checkout-page.ts';
import { toldGoogleOnce } from '../pages/purchase.ts';
import { dearChoices } from '../shop/catalogue.ts';
import { Ga4Event } from '../shop/google.ts';
import { handOver, OrderStatus, savedOrder } from '../shop/orders.ts';

test.describe('the tests turn red', { tag: '@phone' }, () => {
    test('when the bar of a dish is hidden', async ({
        catalogue,
        oldFaults,
        orderBar,
        storefront,
    }) => {
        await storefront.open(catalogue.choiceDish.url);
        await oldFaults.barIsHidden();
        await expect(orderBar.isRightAllTheWay()).rejects.toThrow(
            'the bar is right at every place',
        );
    });

    test('when the bar leaves after two seconds', async ({
        catalogue,
        oldFaults,
        orderBar,
        storefront,
    }) => {
        await storefront.open(catalogue.choiceDish.url);
        await oldFaults.barLeavesAfter(2000);
        await expect(orderBar.staysFor(4500)).rejects.toThrow(
            'the bar stays without scrolling',
        );
    });

    test('when the bar of the homepage leaves halfway the dishes', async ({
        catalogue,
        oldFaults,
        opening,
        orderBar,
        storefront,
    }) => {
        await storefront.open(catalogue.pages.home);
        await oldFaults.barLeavesHalfway();
        await opening.scrollTo(4);
        await opening.shows(4);
        await expect(orderBar.stands()).rejects.toThrow(
            /the bottom bar is there|the bar stays without scrolling|toHaveCSS/,
        );
    });

    test('when the order bar comes and goes at every stop', async ({
        oldFaults,
        orderBar,
        storefront,
    }) => {
        await storefront.open('/contact/');
        await oldFaults.barLooksAtEveryStop();
        await expect(orderBar.isCalm()).rejects.toThrow(
            'the bar never changes without scrolling',
        );
    });

    test('when the bar sticks to the footer after an order', async ({
        catalogue,
        hand,
        oldFaults,
        orderBar,
        orderWindow,
        storefront,
    }) => {
        const dish = catalogue.choiceDish;
        await oldFaults.barKeepsFocusWhileSwiping();
        await storefront.open(dish.url);
        await storefront.order(dish.id);
        await orderWindow.isReady();
        await orderWindow.orderWithKeyboard(2);
        await orderBar.stands();
        await hand.scrollToFooter();
        await expect(orderBar.isAway()).rejects.toThrow(
            'the bottom bar steps aside',
        );
    });

    test('when a message starts behind the bar', async ({
        catalogue,
        messages,
        oldFaults,
        shopping,
        storefront,
    }) => {
        const dish = catalogue.choiceDish;
        await storefront.open(dish.url);
        await oldFaults.messageStartsBehindTheBar();
        await messages.film();
        await storefront.order(dish.id);
        await shopping.dishInWindow(dish);
        await messages.hasSettled();
        await expect(messages.stoodStill()).rejects.toThrow(
            'the message stands in its final place from its first frame',
        );
        await expect(messages.stoodClearOfTheBar()).rejects.toThrow(
            'the message never touches the bar',
        );
    });

    test('when the package window scrolls sideways', async ({
        catalogue,
        oldFaults,
        orderWindow,
        scrollbars,
        storefront,
    }) => {
        const box = catalogue.choicePackage;
        await storefront.open(box.url);
        await oldFaults.windowScrollsSideways();
        await storefront.order(box.id);
        await orderWindow.isReady();
        await scrollbars.watch();
        await orderWindow.next(1);
        await expect(scrollbars.sawNone()).rejects.toThrow(
            'no horizontal scrollbar appeared',
        );
    });

    test('when a total is wrong', async ({ cart, oldFaults, shopping }) => {
        const dish = await shopping.choiceDish();
        await cart.open();
        await cart.addsUpTo(dish.total);
        await oldFaults.cartTotalIsWrong();
        await expect(cart.addsUpTo(dish.total)).rejects.toThrow(
            'the total is right',
        );
    });

    test('when the window forgets the paid extras', async ({
        catalogue,
        oldFaults,
        orderWindow,
        storefront,
    }) => {
        const dish = catalogue.choiceDish;
        await storefront.open(dish.url);
        await storefront.order(dish.id);
        await orderWindow.isReady();
        await oldFaults.extrasAreFree();
        await orderWindow.choose(dearChoices(dish));
        const price = dish.price + (await orderWindow.costOf(dish));
        await expect(orderWindow.shows(price)).rejects.toThrow(
            'the button of the window shows the right price',
        );
    });

    test('when a refused order forgets the choices', async ({
        checkout,
        oldFaults,
        shopping,
        storefront,
    }) => {
        await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.fill(Payment.Cash);
        const chosen = await checkout.choices();
        await oldFaults.choicesAreForgotten();
        await checkout.loseMoment();
        await expect(checkout.stillHolds(chosen)).rejects.toThrow(
            'the customer finds every choice back',
        );
    });

    test('when the card fields vanish at once', async ({
        checkout,
        oldFaults,
        shopping,
        storefront,
    }) => {
        await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.openCardFields();
        await oldFaults.cardFieldsVanish();
        await expect(checkout.leaveCardFieldsFor(Payment.Cash)).rejects.toThrow(
            'the chosen payment stays in its place',
        );
    });

    test.describe('with the cookie notice open', () => {
        test.use({ hasAnsweredCookies: false });

        test('when Google hears of a sale twice', async ({
            checkout,
            google,
            shopping,
            storefront,
        }) => {
            const bought = await shopping.choiceDish();
            await storefront.cartHolds(1);
            await checkout.open();
            await checkout.fill(Payment.Cash);
            const id = await checkout.place();
            expect(google.isLoaded).toBe(true);
            await handOver(id, OrderStatus.PickedUp);
            const order = await savedOrder(id);
            await toldGoogleOnce(Ga4Event.Purchase, order, bought);

            await handOver(id, OrderStatus.Completed, { forgetsSent: true });

            await expect(
                toldGoogleOnce(Ga4Event.Purchase, order, bought),
            ).rejects.toThrow('Google hears of purchase once');
        });
    });
});
