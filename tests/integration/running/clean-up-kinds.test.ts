import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { forgetVisitorNumber } from '@minomarkt/medusa/src/workflows/measuring/refuse-measuring';
import { removeLooseAddresses } from '@minomarkt/medusa/src/workflows/running/clean-up/addresses';
import { ROWS_AT_ONCE } from '@minomarkt/medusa/src/workflows/running/clean-up/batches';
import { removeOldCarts } from '@minomarkt/medusa/src/workflows/running/clean-up/carts';
import {
    removeConfirmations,
    removeOneTimeLinks,
    removeTelegramSessions,
    removeTelegramUpdates,
} from '@minomarkt/medusa/src/workflows/running/clean-up/links';
import {
    forgetPrivacyContacts,
    forgetPrivacyFiles,
    removeGuestsWithoutOrder,
    removeStockAlerts,
    removeUnconfirmedSignups,
} from '@minomarkt/medusa/src/workflows/running/clean-up/people';
import {
    closeUntouchedRequests,
    removeClosedRequests,
} from '@minomarkt/medusa/src/workflows/running/clean-up/requests';
import {
    forgetCopyErrors,
    forgetMeasuring,
    forgetOriginDetail,
    removeActionLog,
    removeJobRuns,
    removeMollieMessages,
    removeReportFiles,
    removeSearchWords,
} from '@minomarkt/medusa/src/workflows/running/clean-up/technical';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ReportFileState } from '@minomarkt/shared/values/staff-actions';
import { addHours, subDays, subHours, subYears } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

type Values = Readonly<Record<string, unknown>>;

interface Kind {
    readonly cleanUp: (scope: MedusaContainer) => Promise<number>;
    readonly emptied?: string;
    readonly end: Date;
    readonly name: string;
    readonly row: (at: Date, number: number) => Values;
    readonly table: string;
}

const HOURS_PER_DAY = 24;
const NOW = new Date();
const yearAgo = subYears(NOW, 1);
const request = { answers: {}, box: 'active', form: 'contact' };
const privacy = { contact: 'klant@example.test', kind: 'copy', state: 'done' };
const alert = { dish_id: 'dish', email: 'klant@example.test' };

const KINDS: readonly Kind[] = [
    {
        cleanUp: closeUntouchedRequests,
        end: yearAgo,
        name: 'closes requests that nobody touched',
        row: (at) => ({ ...request, last_touched_at: at }),
        table: 'form_request',
        emptied: 'open',
    },
    {
        cleanUp: removeClosedRequests,
        end: yearAgo,
        name: 'removes closed requests',
        row: (at) => ({ ...request, closed_at: at, last_touched_at: at }),
        table: 'form_request',
    },
    {
        cleanUp: removeOneTimeLinks,
        end: subDays(NOW, 7),
        name: 'removes used links',
        row: (at, number) => ({
            code_hash: `used-${number}`,
            kind: 'sign_in',
            used_at: at,
        }),
        table: 'one_time_link',
    },
    {
        cleanUp: removeOneTimeLinks,
        end: subDays(NOW, 7),
        name: 'removes expired links',
        row: (at, number) => ({
            code_hash: `expired-${number}`,
            expires_at: at,
            kind: 'claim_orders',
        }),
        table: 'one_time_link',
    },
    {
        cleanUp: removeConfirmations,
        end: subDays(NOW, 7),
        name: 'removes confirmations',
        row: (at, number) => ({
            action: 'order.cancel',
            code_hash: `question-${number}`,
            content: {},
            expires_at: at,
            person: 'staff',
        }),
        table: 'confirmation',
    },
    {
        cleanUp: removeTelegramSessions,
        end: NOW,
        name: 'removes sessions of Telegram at their end',
        row: (at, number) => ({
            content: {},
            expires_at: at,
            key: `session-${number}`,
        }),
        table: 'telegram_session',
    },
    {
        cleanUp: removeTelegramUpdates,
        end: subDays(NOW, 7),
        name: 'removes handled messages of Telegram',
        row: (at, number) => ({
            bot: 'invented',
            content: {},
            handled_at: at,
            number,
            received_at: subDays(NOW, 9),
        }),
        table: 'telegram_update',
    },
    {
        cleanUp: forgetMeasuring,
        emptied: 'measuring',
        end: subDays(NOW, 90),
        name: 'empties the measuring ids of orders',
        row: (at, number) => ({
            access_key: `access-${number}`,
            channel: 'site',
            measuring: { statistics: 'yes' },
            order_id: `order-${number}`,
            placed_at: at,
            state: 'received',
            visible_number: 700_000 + number,
            way_to_pay: 'cash',
        }),
        table: 'order_record',
    },
    {
        cleanUp: forgetOriginDetail,
        emptied: 'origin_detail',
        end: subDays(NOW, 90),
        name: 'empties the site that an order came from',
        row: (at, number) => ({
            access_key: `origin-${number}`,
            channel: 'site',
            order_id: `origin-order-${number}`,
            origin: 'referral',
            origin_detail: 'site.example.test',
            placed_at: at,
            state: 'received',
            visible_number: 710_000 + number,
            way_to_pay: 'cash',
        }),
        table: 'order_record',
    },
    {
        cleanUp: removeMollieMessages,
        end: subDays(NOW, 90),
        name: 'removes messages of Mollie',
        row: (at, number) => ({
            mollie_id: `tr_${number}`,
            received_at: at,
        }),
        table: 'mollie_message',
    },
    {
        cleanUp: removeJobRuns,
        end: subDays(NOW, 90),
        name: 'removes turns of jobs',
        row: (at, number) => ({
            job: 'invented',
            started_at: at,
            turn: String(number),
        }),
        table: 'job_run',
    },
    {
        cleanUp: forgetCopyErrors,
        emptied: 'error',
        end: subDays(NOW, 90),
        name: 'empties errors of closed copies',
        row: (at, number) => ({
            error: 'Error 500',
            service: 'merchant',
            subject: `dish-${number}`,
            updated_at: at,
        }),
        table: 'outside_copy',
    },
    {
        cleanUp: removeReportFiles,
        end: NOW,
        name: 'removes report files at their end',
        row: (at) => ({
            ends_at: at,
            kind: 'orders',
            person: 'staff',
            state: ReportFileState.Ready,
        }),
        table: 'report_file',
    },
    {
        cleanUp: removeReportFiles,
        end: subDays(NOW, 1),
        name: 'removes report files that never got ready',
        row: (at) => ({
            created_at: at,
            kind: 'orders',
            person: 'staff',
            state: ReportFileState.Failed,
        }),
        table: 'report_file',
    },
    {
        cleanUp: removeActionLog,
        end: subYears(NOW, 7),
        name: 'removes the action log after 7 years',
        row: (at, number) => ({
            action: 'order.cancel',
            channel: 'system',
            key: `log-${number}`,
            result: 'done',
            time: at,
        }),
        table: 'action_log',
    },
    {
        cleanUp: removeUnconfirmedSignups,
        end: subDays(NOW, 30),
        name: 'removes signups that were never confirmed',
        row: (at, number) => ({
            created_at: at,
            email_key: `signup-${number}`,
            state: 'confirming',
        }),
        table: 'newsletter_signup',
    },
    {
        cleanUp: removeStockAlerts,
        end: subDays(NOW, 30),
        name: 'removes stock alerts that were sent',
        row: (at) => ({ ...alert, sent_at: at }),
        table: 'stock_alert',
    },
    {
        cleanUp: removeStockAlerts,
        end: yearAgo,
        name: 'removes stock alerts that were never sent',
        row: (at) => ({ ...alert, created_at: at }),
        table: 'stock_alert',
    },
    {
        cleanUp: forgetPrivacyFiles,
        emptied: 'file',
        end: NOW,
        name: 'empties the file of a privacy request',
        row: (at) => ({ ...privacy, file: 'sealed', file_ends_at: at }),
        table: 'privacy_request',
    },
    {
        cleanUp: forgetPrivacyContacts,
        emptied: 'contact',
        end: yearAgo,
        name: 'empties the contact of an answered privacy request',
        row: (at) => ({ ...privacy, done_at: at }),
        table: 'privacy_request',
    },
    {
        cleanUp: forgetPrivacyContacts,
        emptied: 'contact',
        end: yearAgo,
        name: 'empties the contact of a request that was never confirmed',
        row: (at) => ({ ...privacy, created_at: at, state: 'asked' }),
        table: 'privacy_request',
    },
];

let shop: StartedShop;
let lastNumber = 0;

function database() {
    return shop.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
}

async function add(table: string, values: Values): Promise<string> {
    const id = `invented_${(lastNumber += 1)}`;
    await database()(table).insert({ id, ...values });
    return id;
}

async function holds(
    { emptied, table }: Pick<Kind, 'emptied' | 'table'>,
    id: string,
): Promise<boolean> {
    const row: unknown = await database()(table).where({ id }).first();
    if (typeof row !== 'object' || row === null) {
        return false;
    }
    if (emptied === 'open') {
        return Reflect.get(row, 'closed_at') === null;
    }
    return emptied === undefined || Reflect.get(row, emptied) !== null;
}

async function makeCart(
    touchedAt: Date,
    hasAccount: boolean,
): Promise<{ cartId: string; customerId: string }> {
    const email = `klant-${(lastNumber += 1)}@example.test`;
    const customer = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ email, has_account: hasAccount });
    const cart = await shop.scope.resolve(Modules.CART).createCarts({
        currency_code: 'eur',
        customer_id: customer.id,
        email,
        items: [{ quantity: 1, title: 'Soep', unit_price: 5.5 }],
        metadata: {
            shop: {
                keptUntil: addHours(
                    touchedAt,
                    HOURS_PER_DAY * (hasAccount ? 7 : 2),
                ).toISOString(),
            },
        },
    });
    await database()('customer')
        .where({ id: customer.id })
        .update({ created_at: touchedAt });
    await database()('cart')
        .where({ id: cart.id })
        .update({ updated_at: touchedAt });
    await database()('cart_line_item')
        .where({ cart_id: cart.id })
        .update({ updated_at: touchedAt });
    return { cartId: cart.id, customerId: customer.id };
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop.stop());

describe('the clean-up', () => {
    it.each(KINDS)('$name', async (kind) => {
        const old = await add(
            kind.table,
            kind.row(subHours(kind.end, 1), (lastNumber += 1)),
        );
        const recent = await add(
            kind.table,
            kind.row(addHours(kind.end, 1), (lastNumber += 1)),
        );
        await kind.cleanUp(shop.scope);
        expect(await holds(kind, old)).toBe(false);
        expect(await holds(kind, recent)).toBe(true);
        expect(await kind.cleanUp(shop.scope)).toBe(0);
    });

    it('forgets only the orders of a refused visitor number', async () => {
        const order = (clientId: string) => {
            const number = (lastNumber += 1);
            return add('order_record', {
                access_key: `access-${number}`,
                channel: 'site',
                measuring: { clientId, statistics: 'not_chosen' },
                order_id: `order-${number}`,
                placed_at: NOW,
                state: 'received',
                visible_number: 700_000 + number,
                way_to_pay: 'cash',
            });
        };
        const refused = await order('1234567890.1700000000');
        const other = await order('9876543210.1700000000');
        await forgetVisitorNumber(shop.scope, '1234567890.1700000000');
        const kind = { emptied: 'measuring', table: 'order_record' };
        expect(await holds(kind, refused)).toBe(false);
        expect(await holds(kind, other)).toBe(true);
    });

    it('leaves what Telegram still shows to its own part', async () => {
        const shown = await add('telegram_session', {
            content: {},
            expires_at: subDays(NOW, 1),
            key: 'shown:invented:1:2',
        });
        await removeTelegramSessions(shop.scope);
        expect(await holds({ table: 'telegram_session' }, shown)).toBe(true);
    });

    it('removes search words after 90 days', async () => {
        const today = dayOf(NOW);
        const row = (day: string) =>
            add('search_word', { day, results: 1, words: 'soep' });
        const old = await row(addDays(today, -91));
        const recent = await row(addDays(today, -90));
        await removeSearchWords(shop.scope);
        const kind = { table: 'search_word' };
        expect(await holds(kind, old)).toBe(false);
        expect(await holds(kind, recent)).toBe(true);
    });

    it('keeps a newsletter link as long as its signup', async () => {
        const signup = (state: string) =>
            add('newsletter_signup', {
                created_at: subDays(NOW, 31),
                email_key: 'key',
                state,
            });
        const link = (subject: string) =>
            add('one_time_link', {
                code_hash: `newsletter-${subject}`,
                kind: 'newsletter',
                subject,
                used_at: subDays(NOW, 31),
            });
        const accepted = await link(await signup('accepted'));
        const never = await link(await signup('confirming'));
        await removeOneTimeLinks(shop.scope);
        await removeUnconfirmedSignups(shop.scope);
        const kind = { table: 'one_time_link' };
        expect(await holds(kind, accepted)).toBe(true);
        expect(await holds(kind, never)).toBe(false);
    });

    it('removes carts after 2 days, with an account after 7', async () => {
        const kind = { table: 'cart' };
        const old = await makeCart(subHours(subDays(NOW, 2), 1), false);
        const recent = await makeCart(addHours(subDays(NOW, 2), 1), false);
        const own = await makeCart(subDays(NOW, 6), true);
        const oldOwn = await makeCart(subDays(NOW, 8), true);
        await removeOldCarts(shop.scope);
        expect(await holds(kind, old.cartId)).toBe(false);
        expect(await holds(kind, recent.cartId)).toBe(true);
        expect(await holds(kind, own.cartId)).toBe(true);
        expect(await holds(kind, oldOwn.cartId)).toBe(false);
        await removeGuestsWithoutOrder(shop.scope);
        const people = { table: 'customer' };
        expect(await holds(people, old.customerId)).toBe(false);
        expect(await holds(people, recent.customerId)).toBe(true);
        expect(await holds(people, oldOwn.customerId)).toBe(true);
    });

    it('finds an ended cart behind a whole page of kept ones', async () => {
        const kept = { shop: { keptUntil: addHours(NOW, 72).toISOString() } };
        await database()('cart').insert(
            Array.from({ length: ROWS_AT_ONCE }, (_, place) => ({
                currency_code: 'eur',
                id: `cart_00_${String(place).padStart(4, '0')}`,
                metadata: kept,
                updated_at: subDays(NOW, 5),
            })),
        );
        const { cartId } = await makeCart(subDays(NOW, 5), false);
        expect(await removeOldCarts(shop.scope)).toBe(1);
        expect(await holds({ table: 'cart' }, cartId)).toBe(false);
        expect(
            await database()('cart').where('id', 'like', 'cart_00_%').delete(),
        ).toBe(ROWS_AT_ONCE);
    });

    it('never removes a cart that became an order', async () => {
        const { cartId } = await makeCart(subDays(NOW, 30), false);
        await shop.scope.resolve(ContainerRegistrationKeys.LINK).create({
            [Modules.ORDER]: { order_id: 'order_invented' },
            [Modules.CART]: { cart_id: cartId },
        });
        await removeOldCarts(shop.scope);
        expect(await holds({ table: 'cart' }, cartId)).toBe(true);
    });

    it('keeps a guest with an order, and removes one without', async () => {
        const customers = shop.scope.resolve(Modules.CUSTOMER);
        const makeGuest = async (name: string) => {
            const { id } = await customers.createCustomers({
                email: `${name}@example.test`,
            });
            await database()('customer')
                .where({ id })
                .update({ created_at: subDays(NOW, 400) });
            return id;
        };
        const buyer = await makeGuest('koper');
        const visitor = await makeGuest('bezoeker');
        await shop.scope
            .resolve(Modules.ORDER)
            .createOrders({ currency_code: 'eur', customer_id: buyer });
        await removeGuestsWithoutOrder(shop.scope);
        const people = { table: 'customer' };
        expect(await holds(people, buyer)).toBe(true);
        expect(await holds(people, visitor)).toBe(false);
    });

    it('removes the old address after a change of the order', async () => {
        const orders = shop.scope.resolve(Modules.ORDER);
        const order = await orders.createOrders({
            currency_code: 'eur',
            shipping_address: { first_name: 'Verzonnen' },
        });
        const old = order.shipping_address?.id ?? '';
        await orders.updateOrders(order.id, {
            shipping_address: { first_name: 'Gewijzigd' },
        });
        const { shipping_address: current } = await orders.retrieveOrder(
            order.id,
            { relations: ['shipping_address'] },
        );
        await database()('order_address').update({
            created_at: subDays(NOW, 2),
        });
        await removeLooseAddresses(shop.scope);
        const kind = { table: 'order_address' };
        expect(await holds(kind, old)).toBe(false);
        expect(await holds(kind, current?.id ?? '')).toBe(true);
    });
});
