import { expect, test } from '../fixtures.ts';
import { Payment } from '../pages/checkout-page.ts';
import { BankAnswer } from '../pages/test-bank.ts';
import { OrderStatus, savedOrder } from '../shop/orders.ts';

test(
    'a customer orders and pays cash at pickup',
    { tag: '@core' },
    async ({ checkout, page, shopping, storefront }) => {
        const dish = await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.fill(Payment.Cash);

        const order = await savedOrder(await checkout.place());

        await expect(page.locator('h1')).toBeVisible();
        await expect(page.getByText(`#${order.number}`)).toBeVisible();
        expect(order).toMatchObject({
            isPaid: false,
            payment: Payment.Cash,
            status: OrderStatus.Processing,
            total: dish.total,
        });
        expect(await shopping.savedCart()).toEqual({ count: 0, total: 0 });
    },
);

test('the marked step follows the page without a wheel, finger or key', async ({
    checkout,
    shopping,
    storefront,
}) => {
    await shopping.choiceDish();
    await storefront.cartHolds(1);
    await checkout.open();
    await checkout.tapFirstStep();

    await checkout.dragToEnd();

    await checkout.marksLastStep();
});

test('a customer whose moment is gone picks another one and still orders', async ({
    checkout,
    shopping,
    storefront,
}) => {
    await shopping.choiceDish();
    await storefront.cartHolds(1);
    await checkout.open();
    await checkout.fill(Payment.Cash);
    await checkout.loseMoment();
    expect((await shopping.savedCart()).count).toBe(1);

    await checkout.fill(Payment.Cash);

    expect(await savedOrder(await checkout.place())).toMatchObject({
        payment: Payment.Cash,
        status: OrderStatus.Processing,
    });
});

test(
    'a refused order keeps everything the customer chose',
    { tag: '@core' },
    async ({ checkout, shopping, storefront }) => {
        await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.leaveNote('Zonder ui');
        await checkout.fill(Payment.Cash);
        const chosen = await checkout.choices();
        expect(chosen).toMatchObject({
            isAgreed: true,
            note: 'Zonder ui',
            payment: Payment.Cash,
        });

        await checkout.loseMoment();

        await checkout.stillHolds(chosen);

        await checkout.open();

        await checkout.asksConsentAgain(chosen);
    },
);

test('another cart after a refused order asks for consent again', async ({
    checkout,
    shopping,
    storefront,
}) => {
    await shopping.choiceDish();
    await storefront.cartHolds(1);
    await checkout.open();
    await checkout.fill(Payment.Cash);
    const chosen = await checkout.choices();
    await checkout.loseMoment();
    await checkout.stillHolds(chosen);

    await shopping.choiceDish();
    await storefront.cartHolds(2);
    await checkout.open();

    await checkout.asksConsentAgain(chosen);
});

test(
    'the chosen payment stays in its place when the card fields close',
    { tag: '@core' },
    async ({ checkout, shopping, storefront }) => {
        await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.openCardFields();

        await checkout.leaveCardFieldsFor(Payment.Cash);
    },
);

test.describe('with iDEAL', () => {
    test.beforeEach(async ({ checkout, hand, shopping, storefront }) => {
        await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.fill(Payment.Ideal);
        await hand.press(checkout.placeOrder);
    });

    test(
        'a paid order is paid in the shop as well',
        { tag: '@core' },
        async ({ bank, checkout, shopping }) => {
            await bank.answer(BankAnswer.Paid);

            const order = await savedOrder(await checkout.received());

            expect(order).toMatchObject({
                isPaid: true,
                payment: Payment.Ideal,
                status: OrderStatus.Processing,
            });
            expect(await shopping.savedCart()).toEqual({ count: 0, total: 0 });
        },
    );

    test('a cancelled payment can be paid after all', async ({
        bank,
        checkout,
        shopping,
    }) => {
        await bank.answer(BankAnswer.Cancelled);
        const id = await checkout.unpaid();
        expect((await savedOrder(id)).isPaid).toBe(false);
        expect((await shopping.savedCart()).count).toBe(1);

        await checkout.payAgain(Payment.Ideal);
        await bank.answer(BankAnswer.Paid);

        expect(await checkout.received()).toBe(id);
        expect(await savedOrder(id)).toMatchObject({
            isPaid: true,
            status: OrderStatus.Processing,
        });
    });

    test('a failed payment leaves an unpaid order and the cart', async ({
        bank,
        checkout,
        shopping,
    }) => {
        await bank.answer(BankAnswer.Failed);
        const id = await checkout.unpaid();
        await expect(checkout.paymentProblem).toBeVisible();
        expect((await savedOrder(id)).isPaid).toBe(false);
        expect((await shopping.savedCart()).count).toBe(1);
    });
});
