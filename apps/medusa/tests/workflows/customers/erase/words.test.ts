import type { MedusaContainer } from '@medusajs/framework/types';
import { textsIn } from '@minomarkt/emails/texts/index';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import {
    DocumentKind,
    OrderState,
    PaymentState,
    PointsKind,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { MeasuringChoice, ReviewState } from '@minomarkt/shared/values/people';
import { describe, expect, it, vi } from 'vitest';

import { documents } from '~/workflows/customers/erase/documents';
import { orderExtras } from '~/workflows/customers/erase/order-extras';
import { orders } from '~/workflows/customers/erase/orders';
import { points } from '~/workflows/customers/erase/points';
import { reviews } from '~/workflows/customers/erase/reviews';
import {
    exportWords,
    type PersonData,
    type PersonSource,
} from '~/workflows/customers/erase/source';

const MOMENT = new Date('2027-01-09T14:05:00.000Z');
const TOKEN = 'invented-token';

const { linesInLanguage, readOrder } = vi.hoisted(() => ({
    linesInLanguage: vi.fn(),
    readOrder: vi.fn(),
}));

vi.mock('~/lib/person-key', () => ({ personKeys: () => ({}) }));
vi.mock('~/modules/orders/order-numbers', () => ({
    readOrderNumbers: async () => new Map([['order_1', '1001']]),
}));
vi.mock('~/workflows/catalogue/subjects', () => ({
    readSubjects: vi.fn(),
    sendDishChanged: vi.fn(),
}));
vi.mock('~/workflows/menu/in-language', () => ({
    inLanguage: async (
        _scope: unknown,
        language: string,
        rows: readonly { readonly title: string }[],
    ) => rows.map((row) => ({ ...row, title: `${row.title} ${language}` })),
}));
vi.mock('~/workflows/menu/names-in-language', () => ({ linesInLanguage }));
vi.mock('~/workflows/staff-orders/read/read-order', () => ({ readOrder }));

const PERSON: PersonData = {
    customerIds: ['cus_1'],
    emails: ['noor@example.test'],
    orderIds: ['order_1'],
    ownEmails: [],
    ownPhones: [],
    phones: [],
};

const NUMBERS = { clientId: '12.34', marketing: true, sessionId: '56' };

const PAYMENTS = Object.values(PaymentState);

const ORDER = {
    amounts: { total: { netCents: 1600 } },
    collector: null,
    contact: { email: '', firstName: 'Noor', lastName: '', phone: '' },
    lines: [{ name: 'Soep', pieces: 2 }],
    method: null,
    notes: [],
    number: '1001',
    paidCents: 1600,
    payments: PAYMENTS.map((state) => ({
        amountCents: 1600,
        startedAt: MOMENT.toISOString(),
        state,
    })),
    pickedUpAt: null,
    pickup: null,
    placedAt: MOMENT.toISOString(),
    refunds: [],
    state: OrderState.Received,
    way: WayToPay.Cash,
};

const SERVICES = {
    listDocuments: async () => [
        {
            buyer_company: {
                city: 'Voorbeeldstad',
                company: 'Voorbeeld BV',
                postcode: '1825 TL',
                reference: null,
                street: 'Voorbeeldweg 2',
                vat: null,
            },
            kind: DocumentKind.Invoice,
            made_on: MOMENT,
            number: 'F-1',
        },
    ],
    listOrderRecords: async () => [
        {
            measuring: {
                ...NUMBERS,
                algoliaClicks: [
                    {
                        dishId: 'dish_soup',
                        listName: 'dishes',
                        queryNumber: 'q1',
                    },
                ],
                algoliaToken: TOKEN,
                statistics: MeasuringChoice.Yes,
            },
            visible_number: 1001,
        },
        {
            measuring: { ...NUMBERS, statistics: MeasuringChoice.NotChosen },
            visible_number: 1002,
        },
        {
            measuring: {
                marketing: false,
                statistics: MeasuringChoice.Refused,
            },
            visible_number: 1003,
        },
    ],
    listPointsEntries: async () =>
        Object.values(PointsState).map((state) => ({
            created_at: MOMENT,
            expires_at: null,
            kind: PointsKind.Earned,
            order_id: 'order_1',
            points: 16,
            reason: null,
            state,
        })),
    listProducts: async () => [{ id: 'dish_soup', title: 'Soep' }],
    listReviews: async () =>
        Object.values(ReviewState).map((state) => ({
            answer: null,
            answered_at: null,
            dish_id: 'dish_soup',
            name: 'Noor',
            received_at: MOMENT,
            stars: 5,
            state,
            text: null,
        })),
    readBalance: async () => ({ balance: 16 }),
};

const scope = { resolve: () => SERVICES } as unknown as MedusaContainer;

async function valuesOf(source: PersonSource, locale: Locale, label: string) {
    const parts = await source.export(scope, PERSON, exportWords(locale));
    return parts
        .flatMap(({ records }) => records)
        .flatMap(({ lines }) => lines)
        .filter((line) => line.label === label)
        .map(({ value }) => value);
}

describe.each(LOCALES)('the data file in %s', (locale) => {
    const { file } = textsIn(locale).privacy;

    it('has words for the state of points and reviews', async () => {
        expect(await valuesOf(points, locale, file.labels.state)).toEqual(
            Object.values(PointsState).map((state) => file.pointsStates[state]),
        );
        expect(await valuesOf(reviews, locale, file.labels.state)).toEqual(
            Object.values(ReviewState).map((state) => file.reviewStates[state]),
        );
    });

    it('has words for the choice of statistics', async () => {
        expect(
            await valuesOf(orderExtras, locale, file.labels.statistics),
        ).toEqual([
            file.statistics.yes,
            file.statistics.not_chosen,
            file.statistics.refused,
        ]);
    });

    it('has words for every payment, and dishes in its language', async () => {
        linesInLanguage.mockResolvedValue([{ name: `Soep ${locale}` }]);
        readOrder.mockResolvedValue(ORDER);
        expect(await valuesOf(orders, locale, file.labels.order)).toEqual([
            `2 x Soep ${locale}`,
        ]);
        const [shown] = await valuesOf(orders, locale, file.labels.payments);
        const written = String(shown).split('; ');
        expect(written).toHaveLength(PAYMENTS.length);
        for (const [place, state] of PAYMENTS.entries()) {
            expect(written[place]?.endsWith(file.paymentStates[state])).toBe(
                true,
            );
        }
    });
});

describe('what was one block of code before', () => {
    it('is a readable list of the numbers of a visit', async () => {
        const { labels } = textsIn(Locale.Dutch).privacy.file;
        expect(
            await valuesOf(orderExtras, Locale.Dutch, labels.measuringNumbers),
        ).toEqual([
            `Google Analytics: 12.34, 56\nAlgolia: ${TOKEN}`,
            'Google Analytics: 12.34, 56',
        ]);
        expect(
            await valuesOf(orderExtras, Locale.Dutch, labels.marketing),
        ).toEqual([true, true, false]);
        expect(
            await valuesOf(orderExtras, Locale.Dutch, labels.chosenAfterSearch),
        ).toEqual(['Soep nl · dishes · q1']);
    });

    it('is the company of an invoice, line by line', async () => {
        const [part] = await documents.export(
            scope,
            PERSON,
            exportWords(Locale.English),
        );
        expect(part?.records[0]?.lines.slice(1)).toEqual([
            { label: 'Company', value: 'Voorbeeld BV' },
            {
                label: 'Address',
                value: 'Voorbeeldweg 2, 1825 TL Voorbeeldstad',
            },
        ]);
    });
});

it('never calls an order that was to be paid online cash', async () => {
    linesInLanguage.mockResolvedValue([]);
    readOrder.mockResolvedValue({ ...ORDER, way: WayToPay.Online });
    const { labels } = textsIn(Locale.Dutch).privacy.file;
    expect(await valuesOf(orders, Locale.Dutch, labels.paying)).toEqual([
        'Online',
    ]);
});
