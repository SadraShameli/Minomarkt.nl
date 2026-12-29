import type { MedusaContainer } from '@medusajs/framework/types';
import { SHOP_EVENT_CONTENT, ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderedPackage,
    PackageLine,
} from '@minomarkt/shared/shapes/catalogue';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { readProblem } from '~/lib/problem';
import { StockBack } from '~/modules/payments/stock-back';
import { StoredMove } from '~/modules/pickup/stored-move';
import { LOG_DETAILS } from '~/modules/staff/access/log-details';
import { topicsOf } from '~/modules/telegram/topics';
import { LineNotes, NEW_NOTES, StoredNotes } from '~/workflows/cart/read-cart';
import { VersionContent } from '~/workflows/catalogue/version-shapes';
import { DataFile } from '~/workflows/customers/data-file';
import { SourceStates } from '~/workflows/customers/erase-person';
import { StoredContactChange } from '~/workflows/orders/follow-contact';
import { OpenChange } from '~/workflows/orders/open-change';
import { Placing } from '~/workflows/place/placing';
import { type RefundRow, sharesOf } from '~/workflows/refunds/refund-shares';
import {
    type RequestRow,
    showRequest,
} from '~/workflows/requests/show-request';
import { readConfirmed } from '~/workflows/staff-orders/confirmation';

const { useConfirmation } = vi.hoisted(() => ({ useConfirmation: vi.fn() }));

vi.mock('~/modules/staff/access/confirm', () => ({
    askConfirmation: vi.fn(),
    useConfirmation,
}));

const MOMENT = '2027-01-09T14:05:00.000Z';

const choice = {
    choiceId: 'choice_large',
    groupId: 'group_size',
    groupTitle: 'Formaat',
    label: 'Groot',
    priceCents: 150,
};

const amounts = {
    baseCents: 1000,
    couponCents: 0,
    coupons: [],
    grossCents: 1090,
    lineId: 'line_soup',
    netCents: 1090,
    packageCents: 0,
    part: 'goods',
    pieces: 1,
    pointsCents: 0,
    vatCents: 90,
    vatRate: 900,
};

const {
    coupons: _coupons,
    lineId: _lineId,
    pieces: _pieces,
    ...rate
} = amounts;

const packageLine = {
    itemId: 'item_soup',
    items: [{ dishId: 'dish_soup', pieces: 1 }],
    key: 'package_key',
    name: 'Voorbeeldpakket',
    packageId: 'package_lunch',
    pieces: 1,
    price: { percentHundredths: 1000, rule: 'percent' },
};

const measuring = {
    algoliaClicks: [],
    algoliaToken: null,
    clientId: null,
    marketing: false,
    sessionId: null,
    statistics: 'yes',
};

const product = {
    description: null,
    handle: 'linzensoep',
    photos: [
        {
            address: 'https://photos.example.test/soup.webp',
            alternativeText: 'Linzensoep',
            photo_id: '1',
        },
    ],
    shape: 1,
    status: 'published',
    subtitle: null,
    title: 'Linzensoep',
};

const search = {
    position: 0,
    publish_at: null,
    search_description: null,
    search_title: null,
};

const dishVersion = {
    ...product,
    allow_backorder: false,
    category_ids: ['category_soup'],
    choice_groups: [{ group_id: 'group_size', position: 0 }],
    choices: [
        {
            choice_id: 'choice_large',
            label: null,
            price_cents: 150,
            variant_id: null,
        },
    ],
    details: {
        ...search,
        deposit_cents: 0,
        extras: [],
        hidden: false,
        low_stock_at: null,
        mail_note: null,
        one_per_order: false,
        order_until: null,
        packaged: null,
        preorder_day: null,
        related_address: null,
        related_button: null,
        related_new_tab: false,
        related_text: null,
        related_title: null,
        unit: 'piece',
        usage_text: null,
    },
    price_cents: 1090,
    product_number: null,
    subject: 'dish',
    tag_ids: [],
    term_ids: [],
    vat_class: 'low',
    weight: null,
};

const packageVersion = {
    ...product,
    details: {
        ...search,
        price_rule: 'percent',
        square_photo: null,
        subtitle: null,
        value: 1000,
    },
    items: [{ amount: 1, position: 0, product_id: 'dish_soup' }],
    subject: 'package',
};

const placing = {
    actor: { kind: 'guest' },
    channel: 'site',
    lines: [
        {
            amounts,
            choices: [choice],
            depositInPriceCents: 0,
            name: 'Linzensoep',
            position: 0,
        },
    ],
    measuring,
    origin: { detail: '', source: 'direct' },
    paysOnline: true,
    preorderDay: null,
    totalCents: 1090,
    way: 'online',
};

const openChange = {
    asked: {
        actor: {
            kind: 'staff',
            name: 'Sam Voorbeeld',
            role: 'owner',
            staffId: 'staff_sam',
        },
        channel: 'dashboard',
        key: 'invented-key',
        tellCustomer: false,
    },
    changeId: 'change_1',
    choices: [
        {
            choiceIds: ['choice_large'],
            dishId: 'dish_soup',
            lineId: 'line_soup',
            pieces: 1,
        },
    ],
    dishesBefore: [
        { lineId: 'line_soup', pieces: 1, variantId: 'variant_soup' },
    ],
    isBooked: false,
    lines: {
        amounts: [amounts],
        lines: [
            {
                choices: [choice],
                depositInPriceCents: 0,
                id: 'line_soup',
                name: 'Linzensoep',
            },
        ],
        preorderDay: null,
    },
    newCents: 1090,
    oldCents: 545,
    orderId: 'order_1',
    rows: [rate],
    rowsOn: null,
    way: 'online',
};

const FIRST_STORED: readonly (readonly [string, z.ZodType, object])[] = [
    ['version of a dish', VersionContent, dishVersion],
    ['version of a package', VersionContent, packageVersion],
    ['choices of an order line', OrderedChoices, [choice]],
    ['package of an order line', OrderedPackage, packageLine],
    ['package in a cart', PackageLine, packageLine],
    [
        'line in a cart',
        LineNotes,
        {
            choices: [choice],
            package: packageLine,
            position: 0,
            words: null,
        },
    ],
    [
        'line in a cart with the words the customer read',
        LineNotes,
        {
            choices: [choice],
            package: packageLine,
            position: 0,
            words: {
                choices: [
                    {
                        choiceId: 'choice_large',
                        groupTitle: 'Boyut',
                        label: 'Büyük',
                    },
                ],
                name: 'Mercimek çorbası',
                packageName: 'Örnek paket',
            },
        },
    ],
    ['order that is being placed', Placing, placing],
    ['stopped change of an order', OpenChange, openChange],
    [
        'last move of an order',
        StoredMove,
        {
            at: MOMENT,
            channel: Channel.Dashboard,
            full: false,
            id: 'move_1',
            kind: 'delay',
            newStart: MOMENT,
            oldStart: MOMENT,
            person: 'staff_sam',
        },
    ],
    [
        'pieces that went back into the stock with a refund',
        StockBack,
        {
            choices: [
                { choiceId: 'choice_large', lineId: 'line_soup', pieces: 1 },
            ],
            dishes: [{ lineId: 'line_soup', pieces: 1 }],
        },
    ],
    [
        'last change of the contact of an order',
        StoredContactChange,
        {
            at: MOMENT,
            channel: Channel.Dashboard,
            fields: ['phone'],
            id: 'contact_1',
            person: 'staff_sam',
            removesEmail: false,
        },
    ],
    ['measuring of an order', OrderMeasuring, measuring],
    [
        'log row of a changed order',
        LOG_DETAILS[StaffAction.OrderChange],
        { newCents: 1090, oldCents: 545 },
    ],
    [
        'log row of a moved order',
        LOG_DETAILS[StaffAction.OrderMove],
        { newStart: MOMENT, oldStart: MOMENT },
    ],
    [
        'progress of an erasure',
        SourceStates,
        { account: { erased: 1, isDone: true } },
    ],
    [
        "copy of a person's data",
        DataFile,
        {
            language: 'nl',
            madeAt: MOMENT,
            parts: [
                {
                    records: [
                        {
                            lines: [{ label: 'Naam', value: 'Sam' }],
                            title: 'Account',
                        },
                    ],
                    title: 'Account',
                },
            ],
        },
    ],
    [
        "copy of a person's data in another language",
        DataFile,
        {
            language: 'ar',
            madeAt: MOMENT,
            parts: [
                {
                    records: [
                        {
                            lines: [{ label: 'الاسم', value: 'Sam' }],
                            title: 'الحساب',
                        },
                    ],
                    title: 'الحساب',
                },
            ],
        },
    ],
];

const FIRST_EVENTS = {
    [ShopEvent.DishChanged]: {
        categoryIds: [],
        dishIds: ['dish_soup'],
        packageIds: [],
    },
    [ShopEvent.MessageQueued]: { messageId: 'message_1' },
    [ShopEvent.MollieMessage]: { messageId: 'message_1' },
    [ShopEvent.OrderChanged]: { orderId: 'order_1' },
    [ShopEvent.OrderEnded]: { orderId: 'order_1' },
    [ShopEvent.OrderPickedUp]: { orderId: 'order_1' },
    [ShopEvent.OrderReceived]: { orderId: 'order_1' },
    [ShopEvent.OrderWaiting]: { orderId: 'order_1' },
    [ShopEvent.PrivacyConfirmed]: { requestId: 'request_1' },
    [ShopEvent.RefundChanged]: { orderId: 'order_1', refundId: 'refund_1' },
    [ShopEvent.RequestReceived]: { requestId: 'request_1' },
    [ShopEvent.ReviewReceived]: { reviewId: 'review_1' },
    [ShopEvent.SettingsChanged]: { fields: ['enabled'], group: 'ordering' },
    [ShopEvent.TelegramUpdate]: { updateId: 'update_1' },
} as const satisfies Readonly<Record<ShopEvent, object>>;

describe('what the first version stored', () => {
    it.each(FIRST_STORED)('opens: %s', (_name, shape, stored) => {
        const { data, error } = shape.safeParse(stored);
        expect(error).toBeUndefined();
        expect(data).toMatchObject(stored);
    });

    it.each(Object.values(ShopEvent))('opens the event %s', (event) => {
        expect(
            SHOP_EVENT_CONTENT[event].safeParse(FIRST_EVENTS[event]).error,
        ).toBeUndefined();
    });

    it('opens the shares of a refund', () => {
        const refund = { lines: [amounts], purpose: 'order' };
        expect(sharesOf(refund as unknown as RefundRow)).toMatchObject([
            amounts,
        ]);
    });

    it('opens the topics of a chat', () => {
        expect(topicsOf({ orders: 7 })).toEqual({ orders: 7 });
        expect(topicsOf(null)).toEqual({});
    });
});

describe('a cart from before a change', () => {
    it('gets the start value of every note it misses', () => {
        const pickup = { day: '2027-01-09', end: '17:15', start: '17:00' };
        expect(StoredNotes.parse({ pickup, pointsWanted: 60 })).toEqual({
            ...NEW_NOTES,
            pickup,
            pointsWanted: 60,
        });
    });

    it('holds a time that the customer chose, as far as is known', () => {
        const pickup = { day: '2027-01-09', end: '17:15', start: '17:00' };
        expect(StoredNotes.parse({ pickup }).pickupByShop).toBe(false);
    });

    it('is Dutch when it is from before the languages', () => {
        expect(StoredNotes.parse({ pointsWanted: 60 }).language).toBe('nl');
    });

    it('has no other words on its lines', () => {
        const line = { choices: [choice], package: null, position: 0 };
        expect(LineNotes.parse(line).words).toBeNull();
    });
});

describe('a request from before a change of its form', () => {
    it('shows the answers it has', () => {
        const stored: RequestRow = {
            answers: { name: 'Sam Voorbeeld' },
            assigned_to: null,
            box: RequestBox.Active,
            closed_at: null,
            created_at: new Date(MOMENT),
            deleted_at: null,
            email: 'sam@example.test',
            form: FormKind.Catering,
            id: 'formreq_1',
            language: 'nl',
            last_touched_at: new Date(MOMENT),
            name: 'Sam Voorbeeld',
            page: null,
            phone: null,
            read: false,
            repeat_key: null,
            revision: 1,
            updated_at: new Date(MOMENT),
        };
        const { answers } = showRequest(stored);
        expect(answers).toEqual([{ label: 'Naam', value: 'Sam Voorbeeld' }]);
    });
});

describe('a confirmation from before a change', () => {
    it('is refused and can be asked again', async () => {
        useConfirmation.mockResolvedValue({ orderId: 'order_1' });
        const asker = {
            channel: Channel.Dashboard,
            person: { id: 'staff_sam', name: 'Sam', role: Role.Owner },
        } as Parameters<typeof readConfirmed>[1];
        const answer = await readConfirmed(
            {} as MedusaContainer,
            asker,
            StaffAction.OrderChange,
            { confirmation: 'invented' },
            z.object({ newest: z.string(), orderId: z.string() }),
        ).catch(readProblem);
        expect(answer).toMatchObject({ code: ProblemCode.NotFound });
    });
});
