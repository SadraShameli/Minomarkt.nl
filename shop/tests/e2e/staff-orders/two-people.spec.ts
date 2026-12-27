import { OrderState } from '@minomarkt/shared/values/order';

import { RefundAnswer } from '@minomarkt/infra/local/mollie/store';
import { FlowTag } from '@minomarkt/tests/flows';
import {
    agree,
    expect,
    open,
    openOrder,
    quarterFromNow,
    question,
    skipAroundMidnight,
    test,
    tick,
    withTimeAfter,
} from './desk.ts';

test('scenario 1 with two people: the same step is done once', async ({
    desk,
    ownerPage,
    staffPage,
}) => {
    const order = await desk.order();
    const buttons = await Promise.all(
        [ownerPage, staffPage].map(async (page) =>
            (await openOrder(page, order)).getByRole('button', {
                name: 'Voorbereiden',
            }),
        ),
    );
    await Promise.all(buttons.map((button) => button.click()));
    const told = [ownerPage, staffPage].map((page) =>
        page.getByText(/^Al gedaan door .+ om \d{2}:\d{2}\.$/),
    );
    await expect
        .poll(async () =>
            (await Promise.all(told.map((text) => text.count()))).reduce(
                (sum, count) => sum + count,
                0,
            ),
        )
        .toBe(1);
    const { history, state } = await desk.read(order);
    expect(state).toBe(OrderState.Preparing);
    expect(
        history.filter(
            (entry) =>
                entry.kind === 'state' && entry.to === OrderState.Preparing,
        ),
    ).toHaveLength(1);
});

test('scenario 8 with two people: a delay is never 30 minutes', async ({
    desk,
    ownerPage,
    staffPage,
}) => {
    const order = await desk.order({ chooseTime: withTimeAfter });
    const buttons = await Promise.all(
        [ownerPage, staffPage].map(async (page) =>
            (await openOrder(page, order)).getByRole('button', {
                name: '15 min later',
            }),
        ),
    );
    await Promise.all(buttons.map((button) => button.click()));
    const words = `De afhaaltijd is al veranderd naar ${order.pickup.end}.`;
    await expect
        .poll(
            async () =>
                (await ownerPage.getByText(words).count()) +
                (await staffPage.getByText(words).count()),
        )
        .toBe(1);
    expect((await desk.read(order)).pickup?.start).toBe(order.pickup.end);
});

test(
    'scenario 6 with two people: an order that was cancelled meanwhile is named',
    { tag: FlowTag.OrderSteps },
    async ({ desk, staffPage }) => {
        skipAroundMidnight();
        const orders = await desk.orders(4);
        for (const order of orders) {
            await desk.pickUpAt(order, quarterFromNow(30));
            await desk.ready(order);
        }
        await open(staffPage, '/afhalen?tab=open');
        await tick(staffPage, orders);
        await staffPage
            .getByRole('button', { name: /^Opgehaald/ })
            .last()
            .click();
        await expect(question(staffPage)).toBeVisible();
        const [cancelled, ...others] = orders;
        if (cancelled === undefined) {
            throw new Error('No order was made.');
        }
        await desk.cancel(cancelled);
        await agree(staffPage, 'Opgehaald');
        await expect(
            staffPage.getByText('3 bestellingen bijgewerkt.'),
        ).toBeVisible();
        await expect(
            staffPage.getByRole('listitem').filter({
                hasText: `#${cancelled.number}: Dit kan niet meer. De bestelling staat nu op 'Geannuleerd'.`,
            }),
        ).toBeVisible();
        for (const order of others) {
            expect((await desk.read(order)).state).toBe(OrderState.PickedUp);
        }
    },
);

test('scenario 29: three orders start together, and one that a colleague moved is named', async ({
    desk,
    staffPage,
}) => {
    const orders = await desk.orders(3);
    await open(staffPage, '/afhalen?tab=open');
    await tick(staffPage, orders);
    await staffPage
        .getByRole('button', { name: /^Voorbereiden/ })
        .last()
        .click();
    await expect(question(staffPage)).toContainText(
        '3 bestellingen op ‘In voorbereiding’ zetten:',
    );
    const [first] = orders;
    if (first === undefined) {
        throw new Error('No order was made.');
    }
    await desk.step(first, OrderState.Preparing);
    await agree(staffPage, 'Voorbereiden');
    await expect(
        staffPage
            .getByRole('listitem')
            .filter({ hasText: `#${first.number}: Al gedaan door` }),
    ).toBeVisible();
    for (const order of orders) {
        expect((await desk.read(order)).state).toBe(OrderState.Preparing);
    }
});

test('scenario 30: five orders are cancelled, and one refund is refused', async ({
    desk,
    mollie,
    page,
    staffPage,
}) => {
    const refused = await desk.paid(page, mollie, {}, RefundAnswer.Refuse);
    const others = await desk.orders(4);
    const { number } = refused;
    await open(staffPage, '/afhalen?tab=open');
    await tick(staffPage, [refused, ...others]);
    await staffPage
        .getByRole('button', { name: /^Annuleren…/ })
        .last()
        .click();
    await expect(question(staffPage)).toContainText(
        '5 bestellingen annuleren.',
    );
    await expect(question(staffPage)).toContainText('In totaal');
    await agree(staffPage, 'Annuleren…');
    await expect(
        staffPage.getByText('4 bestellingen bijgewerkt.'),
    ).toBeVisible({ timeout: 60_000 });
    await expect(
        staffPage
            .getByRole('listitem')
            .filter({ hasText: `#${number}: Annuleren loopt.` }),
    ).toBeVisible();
    expect((await desk.read(refused)).state).toBe(
        OrderState.CancelRequested,
    );
    for (const order of others) {
        expect((await desk.read(order)).state).toBe(OrderState.Cancelled);
    }
});
