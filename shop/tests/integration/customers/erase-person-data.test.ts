import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState, PointsKind, PointsState } from '@minomarkt/shared/values/order';
import { LinkKind, ReviewState } from '@minomarkt/shared/values/people';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { COUPONS_MODULE } from '../../../apps/medusa/src/modules/coupons/index.ts';
import type { CouponsService } from '../../../apps/medusa/src/modules/coupons/service.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../../apps/medusa/src/modules/points/service.ts';
import { REQUESTS_MODULE } from '../../../apps/medusa/src/modules/requests/index.ts';
import type { RequestsService } from '../../../apps/medusa/src/modules/requests/service.ts';
import { REVIEWS_MODULE } from '../../../apps/medusa/src/modules/reviews/index.ts';
import type { ReviewsService } from '../../../apps/medusa/src/modules/reviews/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptText } from '../../../apps/medusa/src/modules/system/settings/cipher.ts';
import { readAllowedEmails } from '../../../apps/medusa/src/workflows/cart/check-coupon.ts';
import {
    erasePersonData,
    exportPersonData,
    PERSON_SOURCES,
} from '../../../apps/medusa/src/workflows/customers/erase/index.ts';
import { PersonSourceName } from '../../../apps/medusa/src/workflows/customers/erase/source.ts';
import {
    findPersonData,
    type FoundPersonData,
} from '../../../apps/medusa/src/workflows/customers/read/person-data.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const EMAIL = 'noor.weg@example.test';
const OTHER_EMAIL = 'ander@example.test';
const PHONE = '+31600000076';
const FIRST = 'Noorelia';
const LAST = 'Verdwijnt';

const OF_STAFF = [
    'action_log',
    'api_key',
    'invite',
    'invite_rbac_role',
    'layout_configuration',
    'print_station',
    'staff_account',
    'staff_member',
    'telegram_chat',
    'user',
    'user_preference',
    'user_rbac_role',
    'view_configuration',
];

const NUMBERS_AND_LINKS_ONLY = [
    'amount_row',
    'auth_mfa_recovery_code',
    'capture',
    'cart_line_item',
    'cart_line_item_adjustment',
    'cart_line_item_tax_line',
    'cart_payment_collection',
    'cart_promotion',
    'cart_shipping_method',
    'cart_shipping_method_adjustment',
    'cart_shipping_method_tax_line',
    'chargeback',
    'credit_line',
    'customer_account_holder',
    'customer_group_customer',
    'fulfillment',
    'fulfillment_item',
    'fulfillment_label',
    'mollie_message',
    'mollie_payment',
    'order_cart',
    'order_claim',
    'order_claim_item',
    'order_claim_item_image',
    'order_credit_line',
    'order_exchange',
    'order_exchange_item',
    'order_fulfillment',
    'order_item',
    'order_line_amount',
    'order_line_item',
    'order_line_item_adjustment',
    'order_line_item_tax_line',
    'order_payment_collection',
    'order_promotion',
    'order_shipping',
    'order_shipping_method',
    'order_shipping_method_adjustment',
    'order_shipping_method_tax_line',
    'order_state_change',
    'order_summary',
    'order_transaction',
    'payment',
    'payment_collection',
    'payment_collection_payment_providers',
    'pickup_booking',
    'print_job_event',
    'reservation_item',
    'return',
    'return_fulfillment',
    'return_item',
];

const OF_THE_SHOP = [
    'application_method_buy_rules',
    'application_method_target_rules',
    'catalogue_version',
    'choice',
    'choice_group',
    'choices_choice_dish_dish_term',
    'currency',
    'customer_group',
    'dish_choice',
    'dish_choice_group',
    'dish_details',
    'dish_term',
    'fulfillment_set',
    'geo_zone',
    'image',
    'inventory_item',
    'inventory_level',
    'job_run',
    'link_module_migrations',
    'locale',
    'location_fulfillment_provider',
    'location_fulfillment_set',
    'mikro_orm_migrations',
    'notification_provider',
    'package_details',
    'package_item',
    'pickup_day',
    'price',
    'price_change',
    'price_list',
    'price_list_rule',
    'price_preference',
    'price_rule',
    'product',
    'product_category',
    'product_category_product',
    'product_collection',
    'product_option',
    'product_option_value',
    'product_product_dish_dish_term',
    'product_product_option',
    'product_product_option_value',
    'product_sales_channel',
    'product_shipping_profile',
    'product_tag',
    'product_tags',
    'product_type',
    'product_variant',
    'product_variant_inventory_item',
    'product_variant_option',
    'product_variant_price_set',
    'product_variant_product_image',
    'promotion',
    'promotion_application_method',
    'promotion_campaign',
    'promotion_campaign_budget',
    'promotion_campaign_budget_usage',
    'promotion_promotion_rule',
    'promotion_rule',
    'promotion_rule_value',
    'property_label',
    'publishable_api_key_sales_channel',
    'refund_reason',
    'region',
    'region_country',
    'region_payment_provider',
    'return_reason',
    'sales_channel',
    'sales_channel_stock_location',
    'script_migrations',
    'search_index',
    'search_index_sync',
    'search_index_version',
    'search_pg_local_dishes_v1',
    'search_postgres_index',
    'service_zone',
    'setting',
    'setting_version',
    'shipping_option',
    'shipping_option_price_set',
    'shipping_option_rule',
    'shipping_option_type',
    'shipping_profile',
    'stock_location',
    'stock_location_address',
    'store',
    'store_currency',
    'store_locale',
    'tax_rate',
    'tax_rate_rule',
    'tax_region',
    'translation',
    'translation_settings',
    'vat_rate',
];

const Names = z.object({ rows: z.array(z.object({ name: z.string() })) });
const Count = z.object({ rows: z.tuple([z.object({ count: z.number() })]) });

let shop: StartedShop;
let found: FoundPersonData;
let customerId: string;
let own: string[];
let samePhone: string[];

function database() {
    return shop.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
}

async function readNames(sql: string): Promise<string[]> {
    return Names.parse(await database().raw(sql)).rows.map(({ name }) => name);
}

async function tablesWith(word: string): Promise<string[]> {
    const tables = await readNames(
        `select table_name as name from information_schema.tables
        where table_schema = 'public' and table_type = 'BASE TABLE'`,
    );
    const holding: string[] = [];
    for (const table of tables) {
        const { rows } = Count.parse(
            await database().raw(
                'select count(*)::int as count from ?? as "row" where "row"::text ilike ?',
                [table, `%${word}%`],
            ),
        );
        if (rows[0].count > 0) {
            holding.push(table);
        }
    }
    return holding;
}

async function makeAccount(): Promise<void> {
    const { scope } = shop;
    const name = { first_name: FIRST, last_name: LAST };
    const hidden = await makeCustomer(scope, {
        ...name,
        email: EMAIL,
        has_account: false,
    });
    await scope.resolve(Modules.CUSTOMER).softDeleteCustomers([hidden]);
    customerId = await makeCustomer(scope, {
        ...name,
        email: EMAIL,
        phone: PHONE,
    });
    await scope.resolve(Modules.CUSTOMER).createCustomerAddresses({
        ...name,
        address_1: 'Verzonnenstraat 1',
        customer_id: customerId,
        phone: PHONE,
    });
    const auth = scope.resolve(Modules.AUTH);
    await auth.createAuthIdentities([
        {
            app_metadata: { customer_id: customerId },
            provider_identities: [{ entity_id: EMAIL, provider: 'emailpass' }],
        },
        {
            app_metadata: { customer_id: customerId },
            provider_identities: [
                {
                    entity_id: 'google-invented',
                    provider: 'google',
                    user_metadata: { email: EMAIL },
                },
            ],
        },
    ]);
}

async function makeOrders(): Promise<void> {
    const { scope } = shop;
    const contact = { firstName: FIRST, lastName: LAST, phone: PHONE };
    own = [
        await makeOrder(scope, {
            ...contact,
            customerId,
            email: EMAIL,
            state: OrderState.Cancelled,
        }),
        await makeOrder(scope, { ...contact, email: EMAIL }),
    ];
    samePhone = [
        await makeOrder(scope, { firstName: 'Ander', phone: PHONE }),
        await makeOrder(scope, {
            email: OTHER_EMAIL,
            firstName: 'Ander',
            phone: PHONE,
        }),
    ];
    await scope.resolve(Modules.ORDER).cancel(own[0] ?? '');
    await scope.resolve<OrdersService>(ORDERS_MODULE).createOrderNotes([
        { order_id: own[0] ?? '', text: `${FIRST} belt nog` },
        { order_id: samePhone[1] ?? '', text: 'Blijft staan' },
    ]);
}

async function makeOwnRows(): Promise<void> {
    const { scope } = shop;
    const { emailKey = '' } = personKeys({ email: EMAIL });
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    await people.changeProfile(customerId, {
        confirmed_email: EMAIL,
        display_name: FIRST,
    });
    await people.createStockAlerts({
        dish_id: 'prod_invented',
        email: EMAIL.toUpperCase(),
    });
    await people.makeLink({
        kind: LinkKind.EmailUndo,
        subject: customerId,
        target: EMAIL,
    });
    await scope.resolve<ReviewsService>(REVIEWS_MODULE).createReviews([
        {
            answer: `Dank je, ${FIRST}`,
            customer_id: customerId,
            dish_id: 'prod_invented',
            name: FIRST,
            received_at: new Date(),
            stars: 5,
            state: ReviewState.Approved,
            text: 'Lekker',
        },
        {
            dish_id: 'prod_invented',
            email_key: emailKey,
            name: FIRST,
            received_at: new Date(),
            stars: 4,
            text: 'Als gast',
        },
    ]);
    await scope.resolve<PointsService>(POINTS_MODULE).createPointsEntries({
        cause: 'manual',
        customer_id: customerId,
        key: 'invented-points-of-noor',
        kind: PointsKind.Manual,
        order_id: own[0],
        points: 5,
        reason: `Voor ${FIRST}`,
        state: PointsState.Final,
    });
    const coupons = scope.resolve<CouponsService>(COUPONS_MODULE);
    await coupons.createCouponRules({
        allowed_emails: encryptText([EMAIL, OTHER_EMAIL].join('\n')),
        note: `Voor ${EMAIL.toUpperCase()}`,
        promotion_id: 'promo_invented',
    });
    await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .createFormRequests({
            answers: {},
            box: RequestBox.Active,
            email: EMAIL,
            form: FormKind.Contact,
            last_touched_at: new Date(),
            name: FIRST,
            phone: PHONE,
        });
}

async function makeMessages(): Promise<void> {
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).createMessages(
        [own[1], samePhone[1]].map((orderId, place) => ({
            channel: MessageChannel.Sms,
            due_at: new Date(),
            key: `invented-sms-${place}`,
            kind: MessageKind.OrderReady,
            receiver: PHONE,
            subject: `order:${orderId}`,
        })),
    );
}

async function makeCarts(): Promise<void> {
    const cart = shop.scope.resolve(Modules.CART);
    const contact = {
        currency_code: 'eur',
        email: EMAIL,
        metadata: { shop: { note: FIRST } },
        shipping_address: { first_name: FIRST, phone: PHONE },
    };
    const [, ordered] = await cart.createCarts([contact, contact]);
    const collection = await shop.scope
        .resolve(Modules.PAYMENT)
        .createPaymentCollections({ amount: 5, currency_code: 'eur' });
    const link = shop.scope.resolve(ContainerRegistrationKeys.LINK);
    await link.create([
        {
            [Modules.ORDER]: { order_id: own[0] },
            [Modules.CART]: { cart_id: ordered?.id },
        },
        {
            [Modules.CART]: { cart_id: ordered?.id },
            [Modules.PAYMENT]: { payment_collection_id: collection.id },
        },
        {
            [Modules.ORDER]: { order_id: own[0] },
            [Modules.PAYMENT]: { payment_collection_id: collection.id },
        },
    ]);
}

beforeAll(async () => {
    shop = await startShop();
    await makeAccount();
    await makeOrders();
    await makeOwnRows();
    await makeMessages();
    await makeCarts();
    found = await findPersonData(shop.scope, { customerId });
});

afterAll(async () => {
    await shop?.stop();
});

describe('the list of sources', () => {
    it('knows every table that holds text', async () => {
        const tables = await readNames(
            `select distinct table_name as name
            from information_schema.columns
            where table_schema = 'public' and column_name <> 'id'
                and column_name not like 'raw\\_%'
                and data_type in (
                    'text', 'json', 'jsonb', 'ARRAY', 'character varying'
                )`,
        );
        const known = [
            ...PERSON_SOURCES.flatMap((source) => source.tables),
            ...OF_STAFF,
            ...NUMBERS_AND_LINKS_ONLY,
            ...OF_THE_SHOP,
        ];
        expect(tables.toSorted()).toEqual(known.toSorted());
    });
});

describe('finding a person', () => {
    it('takes the account and orders with the same address', () => {
        expect(found.person.orderIds).toEqual(own);
        expect(found.person.emails).toEqual([EMAIL]);
        expect(found.person.phones).toEqual([]);
        expect(found.person.customerIds).toContain(customerId);
    });

    it('only shows orders that share no more than the phone number', () => {
        expect(found.samePhone.map(({ id }) => id)).toEqual(samePhone);
    });

    it('takes an order without an address once the phone is proven', async () => {
        const { person } = await findPersonData(shop.scope, {
            email: EMAIL,
            leaveOut: [own[1] ?? ''],
            provenPhone: '06 0000 0076',
        });
        expect(person.orderIds).toEqual([own[0], samePhone[0]]);
    });
});

describe('a person', () => {
    it('gets their own data and nothing of another person', async () => {
        const file = JSON.stringify(
            await exportPersonData(shop.scope, found.person),
        );
        for (const wanted of [EMAIL, FIRST, PHONE, 'Als gast', 'belt nog']) {
            expect(file).toContain(wanted);
        }
        for (const other of [OTHER_EMAIL, 'Ander', 'Blijft staan']) {
            expect(file).not.toContain(other);
        }
        expect(file).toMatch(/"label":"Bestelling","value":"\d+"/);
    });

    it('is erased from every table, also from a cancelled order', async () => {
        const results = await erasePersonData(shop.scope, found.person);
        const waiting = results.filter(({ isDone }) => !isDone);
        expect(waiting.map(({ name }) => name)).toEqual(
            waiting.length > 0 ? [PersonSourceName.Brevo] : [],
        );
        for (const word of [EMAIL, FIRST, LAST]) {
            expect(await tablesWith(word), word).toEqual([]);
        }
        expect((await tablesWith(PHONE)).toSorted()).toEqual([
            'message',
            'order_address',
        ]);
    });

    it('leaves a waiting message to somebody else with that number', async () => {
        const messages = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages(
                { key: ['invented-sms-0', 'invented-sms-1'] },
                { order: { key: 'ASC' } },
            );
        expect(
            messages.map(({ receiver, state }) => [receiver, state]),
        ).toEqual([
            [null, MessageState.NotNeeded],
            [PHONE, MessageState.Open],
        ]);
    });

    it('has no sign-in left', async () => {
        const identities = await shop.scope
            .resolve(Modules.AUTH)
            .listAuthIdentities({
                app_metadata: { customer_id: customerId },
            });
        expect(identities).toEqual([]);
    });

    it('leaves the payments of the order and its cart', async () => {
        const [collections, carts] = await Promise.all([
            shop.scope.resolve(Modules.PAYMENT).listPaymentCollections(),
            shop.scope.resolve(Modules.CART).listCarts(),
        ]);
        expect(collections).toHaveLength(1);
        expect(carts).toHaveLength(1);
    });

    it('keeps the condition of a coupon as a hash', async () => {
        const [rule] = await shop.scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .listCouponRules({ promotion_id: 'promo_invented' });
        expect(readAllowedEmails(rule?.allowed_emails ?? null)).toEqual([
            personKeys({ email: EMAIL }).emailKey,
            OTHER_EMAIL,
        ]);
        expect(rule?.note).toBe('Voor gewist adres');
    });

    it('is erased a second time without a fault', async () => {
        const again = await erasePersonData(shop.scope, found.person);
        const brevo = [PersonSourceName.Brevo] as string[];
        expect(
            again.filter(({ isDone, name }) => !isDone && !brevo.includes(name)),
        ).toEqual([]);
        const { person } = await findPersonData(shop.scope, { email: EMAIL });
        expect(person).toMatchObject({ customerIds: [], orderIds: [] });
    });
});
