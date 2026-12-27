import { RefundAnswer } from '@minomarkt/tests/fakes/mollie/store';
import { PriceRule, TermKind } from '@minomarkt/shared/values/catalogue';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';

import { inDatabase } from '../access/own-staff.ts';
import { makeCoupon } from '../cart/discount-steps.ts';
import { makeAccount } from '../customers/invented.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { STAFF_NAMES } from '../fixtures/staff.ts';
import { Inbox } from '../messages/ordering.ts';
import {
    agree,
    cardOf,
    chooseInMenu,
    euros,
    expect,
    open,
    openOrder,
    plain,
    quarterFromNow,
    question,
    section,
    skipAroundMidnight,
    test,
    tick,
    withTimeAfter,
} from './desk.ts';

const STAFF_NAME = STAFF_NAMES[Role.Staff];
const OWNER_NAME = STAFF_NAMES[Role.Owner];
const FOLLOWS_WITHIN_MS = 12_000;
const POINTS_ABOVE_MINIMUM = 10;
const PORTIONS = 5;

test(
    'scenarios 1 and 2: an order is prepared and made ready, and the customer hears it once',
    async ({ desk, messages, ownerPage, staffPage }) => {
        const order = await desk.order({ hasEmail: true });
        const inbox = new Inbox(messages, order.customer);
        const status = await openOrder(staffPage, order);
        const elsewhere = await openOrder(ownerPage, order);

        await status.getByRole('button', { name: 'Voorbereiden' }).click();
        await expect(status.getByText('In voorbereiding')).toBeVisible();
        await expect(elsewhere.getByText('In voorbereiding')).toBeVisible({
            timeout: FOLLOWS_WITHIN_MS,
        });
        await expect(section(ownerPage, 'Geschiedenis')).toContainText(
            STAFF_NAME,
        );
        await expectAccessible(staffPage, { within: 'main' });

        await status
            .getByRole('button', { name: 'Klaar voor afhalen' })
            .dblclick();
        await expect(
            status.getByRole('button', { exact: true, name: 'Opgehaald' }),
        ).toBeVisible();
        await inbox.oneMail(MessageKind.OrderReady);
        expect((await desk.read(order)).state).toBe(OrderState.Ready);
    },
);

test('scenario 3: the card says what to collect, and it is recorded', async ({
    desk,
    staffPage,
}) => {
    skipAroundMidnight();
    const order = await desk.order();
    await desk.pickUpAt(order, quarterFromNow(30));
    await desk.ready(order);
    const { toCollectCents } = await desk.read(order);

    await open(staffPage, '/afhalen');
    const card = cardOf(staffPage, order);
    await expect(card).toContainText('Nog te ontvangen');
    await expect(card).toContainText(euros(toCollectCents));
    await card.getByRole('button', { exact: true, name: 'Opgehaald' }).click();
    await expect(card).toBeHidden();
    expect(await desk.read(order)).toMatchObject({
        cash: [
            {
                amountCents: toCollectCents,
                person: { name: STAFF_NAME },
                takenBackAt: null,
            },
        ],
        state: OrderState.PickedUp,
    });
});

test('scenario 4: a note shows with name and time, and stays in the team', async ({
    desk,
    messages,
    staffPage,
}) => {
    const order = await desk.order({ hasEmail: true });
    const inbox = new Inbox(messages, order.customer);
    await openOrder(staffPage, order);
    const notes = section(staffPage, 'Notities');
    const text = `Verzonnen notitie voor ${order.number}`;
    await notes.getByLabel('Notitie').fill(text);
    await notes.getByRole('button', { name: 'Notitie toevoegen' }).click();
    const note = notes.getByRole('listitem').filter({ hasText: text });
    await expect(note).toContainText(STAFF_NAME);
    await expect(note).toContainText(/\d{2}:\d{2}/);
    await expect(notes.getByLabel('Notitie')).toHaveValue('');
    await expect(notes.getByLabel('Notitie')).toHaveAttribute(
        'maxlength',
        '1000',
    );

    await desk.ready(order);
    await inbox.oneMail(MessageKind.OrderReady);
    expect(await inbox.mails(MessageKind.OrderNote)).toEqual([]);
});

test('scenario 5: "Niet opgehaald" waits for the end of the pickup time', async ({
    desk,
    staffPage,
}) => {
    skipAroundMidnight();
    const order = await desk.order();
    await desk.pickUpAt(order, quarterFromNow(30));
    await desk.ready(order);
    const { pickup } = await desk.read(order);
    const status = await openOrder(staffPage, order);
    const button = status.getByRole('button', { name: 'Niet opgehaald' });
    await expect(button).toBeDisabled();
    await expect(status.getByText(`na ${pickup?.end}`)).toBeVisible();
});

test('scenario 6: four of five ready orders are handed over together', async ({
    desk,
    staffPage,
}) => {
    skipAroundMidnight();
    const orders = await desk.orders(5);
    for (const order of orders) {
        await desk.pickUpAt(order, quarterFromNow(30));
        await desk.ready(order);
    }
    const chosen = orders.slice(0, 4);
    await open(staffPage, '/afhalen?tab=open');
    await tick(staffPage, chosen);
    await expect(staffPage.getByText('4 gekozen')).toBeVisible();
    await staffPage
        .getByRole('button', { name: /^Opgehaald/ })
        .last()
        .click();
    await expect(question(staffPage)).toContainText('Controleer selectie (4)');
    for (const { number } of chosen) {
        await expect(question(staffPage)).toContainText(`#${number}`);
    }
    await agree(staffPage, 'Opgehaald');
    await expect(
        staffPage.getByText('4 bestellingen bijgewerkt.'),
    ).toBeVisible();
    const states = await Promise.all(
        orders.map(async (order) => (await desk.read(order)).state),
    );
    expect(states).toEqual([
        ...chosen.map(() => OrderState.PickedUp),
        OrderState.Ready,
    ]);
});

test('scenario 7: a customer who comes after all still gets the order', async ({
    desk,
    staffPage,
}) => {
    skipAroundMidnight();
    const order = await desk.order();
    await desk.pickUpAt(order, quarterFromNow(-45));
    await desk.ready(order);
    const status = await openOrder(staffPage, order);
    await status.getByRole('button', { name: 'Niet opgehaald' }).click();
    await status.getByRole('button', { name: 'Toch opgehaald' }).click();
    await expect(
        status.getByRole('button', { name: 'Toch opgehaald' }),
    ).toBeHidden();
    const { cash, state } = await desk.read(order);
    expect(state).toBe(OrderState.PickedUp);
    expect(cash).toHaveLength(1);
});

test(
    'scenario 8: a delay moves the order by 15 minutes, unless that time is full',
    async ({ desk, settings, staffPage }) => {
        const order = await desk.order({ chooseTime: withTimeAfter });
        const later = order.pickup.end;
        const status = await openOrder(staffPage, order);
        await status.getByRole('button', { name: '15 min later' }).click();
        await expect(status.getByText(new RegExp(`${later}–`))).toBeVisible();
        expect((await desk.read(order)).pickup?.start).toBe(later);
        await expect(
            staffPage.getByText(/^De klant krijgt geen bericht\. Bel de klant/),
        ).toBeVisible();

        const { pickup } = await desk.read(order);
        const full = pickup?.end ?? '';
        await desk.fillTime(
            order.pickup.day,
            full,
            settings.pickup.ordersPerSlot,
        );
        await status.getByRole('button', { name: '15 min later' }).click();
        await expect(
            staffPage.getByText(`Het moment om ${full} is vol.`),
        ).toBeVisible();
        expect((await desk.read(order)).pickup?.start).toBe(later);
    },
);

test(
    'scenario 12: a cancelled order gives everything back once',
    async ({ desk, messages, mollie, page, staffPage }) => {
        const order = await desk.paid(page, mollie);
        const inbox = new Inbox(messages, order.customer);
        const { paidCents } = await desk.read(order);
        await openOrder(staffPage, order);
        await chooseInMenu(staffPage, order, 'Bestelling annuleren…');
        const asked = question(staffPage);
        await expect(asked).toContainText(`#${order.number}`);
        await expect(asked).toContainText('Terug naar de klant');
        await expect(asked).toContainText('De afhaalplaats komt weer vrij.');
        await agree(staffPage, /^Annuleer en betaal .* terug$/);
        await expect(
            staffPage.getByText('De bestelling is geannuleerd.'),
        ).toBeVisible();

        const after = await desk.read(order);
        expect(after.state).toBe(OrderState.Cancelled);
        expect(after.refunds).toMatchObject([{ amountCents: paidCents }]);
        await inbox.oneMail(MessageKind.OrderCancelled);
        const places = await inDatabase(
            (sql) =>
                sql<unknown[]>`select 1 from "pickup_booking" where "order_id" = ${order.orderId} and "state" = 'active'`,
        );
        expect(places).toHaveLength(0);
    },
);

test('scenario 12: points and the coupon come back', async ({
    desk,
    menu,
    ownerPage,
    settings,
    staffPage,
}) => {
    const { id: dishId } = await menu.dish({ from: 500 });
    const points = settings.points.minimumPoints + POINTS_ABOVE_MINIMUM;
    const couponCode = await makeCoupon(ownerPage);
    const account = await makeAccount(2 * points);
    const { pickup } = await desk.store.fillCart();
    const orderId = await desk.enter({
        contact: {
            email: account.email,
            firstName: account.name,
            lastName: '',
            phone: '0612345678',
        },
        couponCode,
        customerId: account.id,
        dishes: [{ choices: [], dishId, pieces: 2 }],
        pickup,
        points,
        way: 'cash',
    });
    const { number } = await desk.read({ orderId });
    await openOrder(staffPage, { orderId });
    await chooseInMenu(staffPage, { number }, 'Bestelling annuleren…');
    await expect(question(staffPage)).toContainText(
        `De klant krijgt ${points} punten terug.`,
    );
    await expect(question(staffPage)).toContainText(
        'De kortingscode kan opnieuw worden gebruikt.',
    );
    await agree(staffPage, 'Ja, annuleer de bestelling');
    await expect(
        staffPage.getByText('De bestelling is geannuleerd.'),
    ).toBeVisible();
    const after = await desk.read({ orderId });
    expect(after.points?.givenBack).toBe(points);
    expect(after.history).toContainEqual(
        expect.objectContaining({ givenBack: true, kind: 'coupon' }),
    );
});

test('scenario 12: the stock is free again', async ({ desk, make, menu }) => {
    const own = await make.dish();
    await make.stock(own.id, { number: PORTIONS });
    const { address } = await menu.shown(own);
    await expect.poll(() => desk.stockOf(address)).toBe(PORTIONS);
    const order = await desk.order({ dishAddresses: [address] });
    await expect.poll(() => desk.stockOf(address)).toBe(PORTIONS - 1);
    await desk.cancel(order);
    await expect.poll(() => desk.stockOf(address)).toBe(PORTIONS);
});

test('scenario 13: a refund that Mollie refuses leaves two ways on', async ({
    desk,
    mollie,
    ownerPage,
    page,
    staffPage,
}) => {
    const order = await desk.paid(page, mollie, {}, RefundAnswer.Refuse);
    const { paidCents } = await desk.read(order);
    await desk.cancel(order);
    const status = await openOrder(staffPage, order);
    await expect(status.getByText('Annuleren loopt')).toBeVisible();
    await expect(status.getByRole('alert')).toContainText(euros(paidCents));
    await expect(
        status.getByRole('button', { name: 'Annuleren opnieuw proberen' }),
    ).toBeEnabled();
    await openOrder(ownerPage, order);
    await expect(
        section(ownerPage, 'Betaling en terugbetalingen').getByRole('button', {
            name: 'Zelf terugbetaald vastleggen…',
        }),
    ).toBeEnabled();
});

test('scenario 27: every line names its allergens, also in a package', async ({
    desk,
    make,
    menu,
    staffPage,
}) => {
    const { id: termId } = await make.term(TermKind.Allergen);
    const change = { term_ids: [termId] };
    const [first, second] = [
        await make.dish({ change }),
        await make.dish({ change }),
    ];
    const pack = await make.package(
        [
            { amount: 1, dish: first },
            { amount: 1, dish: second },
        ],
        { rule: PriceRule.Sum },
    );
    await menu.shown(second);
    const order = await desk.order({
        dishAddresses: [first.address],
        packageAddress: pack.address,
    });
    await openOrder(staffPage, order);
    const amounts = section(staffPage, 'Gerechten en bedragen');
    const { lines } = await desk.read(order);
    expect(
        lines.filter((line) => line.package !== null).length,
    ).toBeGreaterThan(0);
    await expect(amounts.getByText(/^Allergenen: \S/)).toHaveCount(
        lines.length,
    );
});

test(
    'scenario 28: the owner puts "Opgehaald" back',
    async ({ desk, messages, ownerPage }) => {
        const order = await desk.order({ hasEmail: true });
        const inbox = new Inbox(messages, order.customer);
        await desk.ready(order);
        await inbox.oneMail(MessageKind.OrderReady);
        const { toCollectCents } = await desk.read(order);
        await desk.step(order, OrderState.PickedUp);

        await openOrder(ownerPage, order);
        await chooseInMenu(ownerPage, order, 'Stap terugzetten…');
        const drawer = ownerPage.getByRole('dialog');
        await expect(
            drawer.getByRole('button', { name: 'Verder' }),
        ).toBeDisabled();
        await drawer.getByLabel('Reden').fill('Verkeerde bestelling');
        await drawer.getByRole('button', { name: 'Verder' }).click();
        await expect(question(ownerPage)).toContainText('Weer te ontvangen');
        await agree(ownerPage, /^Ja, zet terug naar/);
        await expect(
            ownerPage.getByText('De stap is teruggezet.'),
        ).toBeVisible();

        const after = await desk.read(order);
        expect(after).toMatchObject({
            state: OrderState.Ready,
            toCollectCents,
        });
        expect(after.cash[0]?.takenBackAt).not.toBeNull();
        const history = section(ownerPage, 'Geschiedenis');
        await expect(history).toContainText('Opgehaald');
        await expect(history).toContainText(OWNER_NAME);
        expect(await inbox.mails(MessageKind.OrderReady)).toHaveLength(1);
    },
);

test('scenario 31: what the customer avoids stands above the dishes', async ({
    desk,
    make,
    menu,
    staffPage,
}) => {
    const account = await makeAccount();
    const nuts = await make.term(TermKind.Allergen);
    const own = await make.dish({ change: { term_ids: [nuts.id] } });
    const { id: dishId } = await menu.shown(own);
    const { pickup } = await desk.store.fillCart();
    const orderId = await desk.enter({
        contact: {
            email: account.email,
            firstName: account.name,
            lastName: '',
            phone: '0612345678',
        },
        customerId: account.id,
        dishes: [{ choices: [], dishId, pieces: 1 }],
        pickup,
        way: 'cash',
    });
    await inDatabase(
        (sql) => sql`
            insert into "customer_profile" ("id", "customer_id", "allergens")
            values (${`cusprof_${account.id}`}, ${account.id},
                array[${nuts.id}]::text[])
            on conflict ("customer_id") where "deleted_at" is null
            do update set "allergens" = excluded."allergens"
        `,
    );
    await openOrder(staffPage, { orderId });
    const amounts = section(staffPage, 'Gerechten en bedragen');
    await expect(
        amounts.getByText(`Deze klant vermijdt: ${nuts.name}`),
    ).toBeVisible();
    await expect(
        amounts.getByRole('row').filter({ hasText: own.name }),
    ).toContainText('Bevat wat de klant vermijdt');
    const text = plain(await amounts.innerText());
    expect(text.indexOf(`vermijdt: ${nuts.name}`)).toBeLessThan(
        text.indexOf(own.name),
    );
});

test('without internet every open page says from when it is', async ({
    desk,
    staffPage,
}) => {
    const order = await desk.order();
    const context = staffPage.context();
    const paths = [
        '/afhalen',
        '/afhalen?tab=days',
        `/orders/${order.orderId}`,
        '/orders',
        '/bonnen',
        '/beschikbaarheid',
        '/aanvragen',
        '/beoordelingen',
    ];
    const pages = [];
    for (const path of paths) {
        const page = await context.newPage();
        await open(page, path);
        await page.waitForLoadState('networkidle');
        pages.push(page);
    }
    await context.setOffline(true);
    for (const page of pages) {
        await expect(
            page
                .getByRole('alert')
                .filter({ hasText: / is van .*\d\d:\d\d/ })
                .first(),
        ).toBeVisible({ timeout: 45_000 });
    }
    await context.setOffline(false);
    for (const page of pages) {
        await expect(
            page.getByRole('alert').filter({ hasText: / is van .*\d\d:\d\d/ }),
        ).toHaveCount(0, { timeout: 45_000 });
    }
});
