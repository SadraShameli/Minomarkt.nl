import {
    Amounts,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import {
    BrowserEvent,
    OrderMeasuring,
    OrderOrigin,
} from '@minomarkt/shared/shapes/measuring';
import {
    ChangeWayOfPayingInput,
    HandOverInput,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';
import { CustomerReview, GuestReview } from '@minomarkt/shared/shapes/people';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { receiptDataSchema } from '@minomarkt/shared/shapes/receipt';
import { SendRefundInput } from '@minomarkt/shared/shapes/refund';
import { RequestForms, RequestInput } from '@minomarkt/shared/shapes/requests';
import { describe, expect, it } from 'vitest';

const noConditions = {
    minimumCents: null,
    maximumCents: null,
    notWithOffers: false,
    onlyDishIds: [],
    onlyCategoryIds: [],
    notDishIds: [],
    notCategoryIds: [],
    maximumPieces: null,
    allowedEmails: [],
    standsAlone: false,
    timesPerPerson: null,
    timesInTotal: null,
};

const columns = {
    grossCents: 2500,
    packageCents: 200,
    couponCents: 230,
    pointsCents: 70,
    netCents: 2000,
    baseCents: 1835,
    vatCents: 165,
};

const input = {
    actor: { kind: 'guest' },
    channel: 'site',
    key: 'invented-key-1',
};

const order = {
    ...input,
    cartId: 'cart_1',
    expectedTotalCents: 2500,
    agreedChanges: [],
    pickup: { day: '2027-01-09', start: '18:00', end: '18:15' },
    pickupConfirmed: true,
    way: 'online',
    method: 'ideal',
    cardToken: null,
    orderPass: null,
    overTheLimit: false,
    origin: { source: 'direct', detail: '' },
    measuring: { statistics: 'refused', marketing: false },
};

const contact = {
    form: 'contact',
    answers: {
        name: 'Invented Person',
        email: 'person@example.test',
        message: 'Hallo',
    },
    page: '/contact/',
    trap: '',
    proof: null,
};

describe('CouponConditions', () => {
    it.each([
        [null, null, true],
        [1500, null, true],
        [null, 1500, true],
        [1500, 1500, true],
        [1500, 1499, false],
    ])('minimum %s with maximum %s: %s', (minimum, maximum, good) => {
        const result = CouponConditions.safeParse({
            ...noConditions,
            minimumCents: minimum,
            maximumCents: maximum,
        });
        expect(result.success).toBe(good);
    });

    it('keeps an address in small letters', () => {
        const { allowedEmails } = CouponConditions.parse({
            ...noConditions,
            allowedEmails: [' *@Example.test '],
        });
        expect(allowedEmails).toEqual(['*@example.test']);
    });
});

describe('Amounts', () => {
    const rate = { part: 'goods', vatRate: 900, ...columns };

    it('takes columns that add up', () => {
        expect(RateAmounts.safeParse(rate).success).toBe(true);
    });

    it('takes the opposite of a row, for a refund', () => {
        const opposite = Object.fromEntries(
            Object.entries(columns).map(([name, cents]) => [name, -cents]),
        );
        const row = { ...rate, ...opposite };
        expect(RateAmounts.safeParse(row).success).toBe(true);
    });

    it.each(Object.entries(columns))(
        'refuses one cent more in %s',
        (name, cents) => {
            const row = { ...rate, [name]: cents + 1 };
            expect(RateAmounts.safeParse(row).success).toBe(false);
        },
    );

    it('takes a refund of an amount, without pieces', () => {
        const line = { ...rate, lineId: 'line_1', pieces: 0, coupons: [] };
        expect(LineAmounts.safeParse(line).success).toBe(true);
    });

    it('refuses parts of a cent', () => {
        const total = { ...columns, grossCents: 2500.5, netCents: 2000.5 };
        const amounts = {
            lines: [],
            rates: [],
            total,
            coupons: [],
            packages: [],
            goodsCents: 2500,
            depositCents: 0,
            pointsSpent: 0,
            pointsEarned: 0,
        };
        expect(Amounts.safeParse(amounts).success).toBe(false);
    });
});

describe('OrderedChoices', () => {
    it('takes a choice of an old order that is gone', () => {
        const choice = {
            groupId: null,
            groupTitle: 'Saus',
            choiceId: null,
            label: 'Knoflooksaus',
            priceCents: 50,
        };
        expect(OrderedChoices.safeParse([choice]).success).toBe(true);
    });
});

describe('ChosenTime', () => {
    it.each([
        ['2027-01-09', '18:00', true],
        ['2027-02-30', '18:00', false],
        ['09-01-2027', '18:00', false],
        ['2027-01-09', '18:00:00', false],
        ['2027-01-09', '24:15', false],
    ])('%s at %s: %s', (day, start, good) => {
        const result = ChosenTime.safeParse({ day, start, end: '18:15' });
        expect(result.success).toBe(good);
    });
});

describe('PlaceOrderInput', () => {
    it('takes a whole order', () => {
        expect(PlaceOrderInput.safeParse(order).success).toBe(true);
    });

    it('needs a method on the site for paying online', () => {
        const none = { ...order, method: null };
        expect(PlaceOrderInput.safeParse(none).success).toBe(false);
    });

    it('needs no method for the shop or for a payment link', () => {
        const cash = { ...order, way: 'cash', method: null };
        const link = { ...order, channel: 'dashboard', method: null };
        expect(PlaceOrderInput.safeParse(cash).success).toBe(true);
        expect(PlaceOrderInput.safeParse(link).success).toBe(true);
    });

    it('refuses a value outside the lists', () => {
        const unknown = { ...order, method: 'cheque' };
        expect(PlaceOrderInput.safeParse(unknown).success).toBe(false);
    });
});

describe('ChangeWayOfPayingInput', () => {
    it('asks a method only for online', () => {
        const change = { ...input, orderId: 'order_1', cardToken: null };
        const cash = { ...change, way: 'cash' };
        const online = { ...change, way: 'online' };
        expect(ChangeWayOfPayingInput.safeParse(cash).success).toBe(true);
        expect(ChangeWayOfPayingInput.safeParse(online).success).toBe(false);
    });
});

describe('HandOverInput', () => {
    it.each([
        [0, false],
        [1, true],
        [50, true],
        [51, false],
    ])('%i orders in one go: %s', (count, good) => {
        const orders = Array.from({ length: count }, (_, index) => ({
            orderId: `order_${index}`,
        }));
        const result = HandOverInput.safeParse({ ...input, orders });
        expect(result.success).toBe(good);
    });
});

describe('SendRefundInput', () => {
    const refund = {
        orderId: 'order_1',
        source: 'staff',
        person: null,
        reason: '',
    };
    const lines = [{ lineId: 'line_1', pieces: 1 }];

    it.each([
        [{ amountCents: 550 }, true],
        [{ lines }, true],
        [{}, false],
        [{ amountCents: 550, lines }, false],
        [{ amountCents: 0 }, false],
    ])('takes either an amount or lines: %j', (what, good) => {
        const result = SendRefundInput.safeParse({ ...refund, ...what });
        expect(result.success).toBe(good);
    });
});

describe('BrowserEvent', () => {
    it('has the 23 events', () => {
        const names = BrowserEvent.options.map(
            (option) => option.shape.name.value,
        );
        expect(names).toHaveLength(23);
        expect(new Set(names).size).toBe(23);
    });

    it('never holds the code of a coupon', () => {
        const event = BrowserEvent.parse({
            name: 'coupon_applied',
            code: 'INVENTED',
        });
        expect(event).toEqual({ name: 'coupon_applied' });
    });
});

describe('OrderMeasuring', () => {
    const numbers = { clientId: '1.2', sessionId: '3' };

    it('keeps no number after a refusal', () => {
        const measuring = OrderMeasuring.parse({
            statistics: 'refused',
            marketing: false,
            ...numbers,
        });
        expect(measuring).toEqual({ statistics: 'refused', marketing: false });
    });

    it('keeps nothing of Algolia before a choice', () => {
        const measuring = OrderMeasuring.parse({
            statistics: 'not_chosen',
            marketing: false,
            algoliaToken: 'invented',
            ...numbers,
        });
        expect(measuring).not.toHaveProperty('algoliaToken');
    });

    it('keeps at most 80 characters of an origin', () => {
        const origin = { source: 'campaign', detail: 'x'.repeat(81) };
        expect(OrderOrigin.safeParse(origin).success).toBe(false);
    });
});

describe('RequestInput', () => {
    it('takes a contact form', () => {
        expect(RequestInput.safeParse(contact).success).toBe(true);
    });

    it.each([
        ['name', 'x'.repeat(201)],
        ['name', '  '],
        ['email', 'person'],
        ['email', `${'x'.repeat(90)}@example.test`],
        ['message', 'x'.repeat(5001)],
    ])('refuses a wrong %s', (field, value) => {
        const answers = { ...contact.answers, [field]: value };
        const result = RequestInput.safeParse({ ...contact, answers });
        expect(result.success).toBe(false);
    });

    it('asks the same fields as the list of the form', () => {
        for (const option of RequestInput.options) {
            const form = RequestForms[option.shape.form.value];
            expect(Object.keys(option.shape.answers.shape)).toEqual(
                form.fields.map((field) => field.name),
            );
        }
    });
});

describe('receiptDataSchema', () => {
    it('takes what the connector knows today', () => {
        const data = {
            brand: 'Invented Shop',
            number: '1001',
            createdLabel: '09-01-2027 18:00',
            rows: [{ label: 'Afhalen', value: '18:15' }],
            items: [
                {
                    qty: 2,
                    name: 'Invented Soup',
                    amount: '€11,00',
                    meta: [{ key: 'Saus', value: 'Knoflooksaus' }],
                },
            ],
            fees: [{ label: 'Waarvan btw 9%', amount: '€0,91' }],
            total: '€11,00',
            note: '',
            i18n: { totalLabel: 'Totaal' },
        };
        expect(receiptDataSchema.parse(data)).toEqual(data);
    });
});

describe('CustomerReview and GuestReview', () => {
    const review = { dishId: 'prod_invented', stars: 5, text: 'Lekker.' };
    const guest = {
        ...review,
        email: 'gast@example.test',
        name: 'Verzonnen Gast',
    };

    it('ask a name and address only from a guest', () => {
        expect(CustomerReview.safeParse(review).success).toBe(true);
        expect(GuestReview.safeParse(review).success).toBe(false);
        expect(GuestReview.safeParse(guest).success).toBe(true);
    });

    it.each([
        { stars: 0 },
        { stars: 6 },
        { stars: 4.5 },
        { text: ' ' },
        { text: 'x'.repeat(2001) },
        { name: 'x'.repeat(246) },
        { email: `${'x'.repeat(90)}@example.test` },
    ])('refuse %j', (wrong) => {
        expect(GuestReview.safeParse({ ...guest, ...wrong }).success).toBe(
            false,
        );
    });

    it('leave out a key that can never be right', () => {
        const orderKey = 'x'.repeat(201);
        expect(CustomerReview.parse({ ...review, orderKey }).orderKey).toBe(
            undefined,
        );
    });
});
