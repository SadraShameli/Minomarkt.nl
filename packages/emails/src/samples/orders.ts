import type { AmountColumns, Amounts } from '@minomarkt/shared/shapes/amounts';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { DishUnit, PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    DocumentKind,
    OrderSource,
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import type { ReceiptValues } from '../lib/receipt-values.ts';
import type { CustomerOrder, ShopOrder } from '../lib/values.ts';

const LOW_RATE = 900;
const HIGH_RATE = 2100;
const WHOLE = 10_000;

const NOTHING: AmountColumns = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};

type Discounts = Partial<
    Pick<AmountColumns, 'couponCents' | 'packageCents' | 'pointsCents'>
>;

interface InventedLine {
    id: string;
    name: string;
    pieces: number;
    pieceCents: number;
    vatRate?: number;
    depositCents?: number;
    discounts?: Discounts;
    refundedPieces?: number;
    details?: Partial<OrderLine>;
}

function columnsOf(
    grossCents: number,
    vatRate: number,
    { couponCents = 0, packageCents = 0, pointsCents = 0 }: Discounts = {},
): AmountColumns {
    const netCents = grossCents - couponCents - packageCents - pointsCents;
    const vatCents = Math.round((netCents * vatRate) / (WHOLE + vatRate));
    return {
        grossCents,
        packageCents,
        couponCents,
        pointsCents,
        netCents,
        baseCents: netCents - vatCents,
        vatCents,
    };
}

function addColumns(all: readonly AmountColumns[]): AmountColumns {
    return all.reduce(
        (sum, one) => ({
            grossCents: sum.grossCents + one.grossCents,
            packageCents: sum.packageCents + one.packageCents,
            couponCents: sum.couponCents + one.couponCents,
            pointsCents: sum.pointsCents + one.pointsCents,
            netCents: sum.netCents + one.netCents,
            baseCents: sum.baseCents + one.baseCents,
            vatCents: sum.vatCents + one.vatCents,
        }),
        NOTHING,
    );
}

export function inventLine({
    id,
    name,
    pieces,
    pieceCents,
    vatRate = LOW_RATE,
    depositCents = 0,
    discounts = {},
    refundedPieces = 0,
    details = {},
}: InventedLine): OrderLine {
    const goods = columnsOf(pieces * pieceCents, vatRate, discounts);
    const deposit = columnsOf(pieces * depositCents, 0);
    const coupons = discounts.couponCents
        ? [{ code: 'proef10', cents: discounts.couponCents }]
        : [];

    return {
        id,
        dishId: `prod_${id}`,
        googleId: null,
        address: `/gerecht/${id}/`,
        productNumber: `V-${id}`,
        name,
        photo: null,
        pieces,
        choices: [],
        package: null,
        allergens: [],
        mailNote: '',
        pieceCents,
        unit: DishUnit.Piece,
        amounts: [
            {
                lineId: id,
                part: AmountPart.Goods,
                vatRate,
                pieces,
                ...goods,
                coupons,
            },
            ...(depositCents > 0
                ? [
                      {
                          lineId: id,
                          part: AmountPart.Deposit,
                          vatRate: 0,
                          pieces,
                          ...deposit,
                          coupons: [],
                      },
                  ]
                : []),
        ],
        refundedPieces,
        refunded:
            refundedPieces === pieces
                ? addColumns([goods, deposit])
                : columnsOf(refundedPieces * pieceCents, vatRate),
        ...details,
    };
}

export function amountsOf(
    lines: readonly OrderLine[],
    pointsSpent = 0,
    pointsEarned = 0,
): Amounts {
    const parts = lines.flatMap(({ amounts }) => amounts);
    const total = addColumns(parts);
    const rates = Map.groupBy(
        parts,
        ({ part, vatRate }) => `${part}:${vatRate}`,
    );
    const netOf = (wanted: AmountPart) =>
        addColumns(parts.filter(({ part }) => part === wanted)).netCents;
    const savings = Map.groupBy(
        lines.filter((line) => line.package !== null),
        (line) => line.package?.key ?? '',
    );

    return {
        lines: parts,
        rates: [...rates.values()].flatMap((rows) =>
            rows.slice(0, 1).map(({ part, vatRate }) => ({
                part,
                vatRate,
                ...addColumns(rows),
            })),
        ),
        total,
        coupons:
            total.couponCents > 0
                ? [{ code: 'proef10', cents: total.couponCents, pieces: null }]
                : [],
        packages: [...savings].map(([key, inPackage]) => ({
            key,
            savingCents: addColumns(inPackage.flatMap(({ amounts }) => amounts))
                .packageCents,
        })),
        goodsCents: netOf(AmountPart.Goods),
        depositCents: netOf(AmountPart.Deposit),
        pointsSpent,
        pointsEarned,
    };
}

export const PHOTO = {
    id: 'foto_1',
    address: '/api/media/file/voorbeeld-pizza.jpg',
    alternativeText: 'Pizza',
};

const PIZZA = {
    id: 'pizza',
    name: 'Pizza Voorbeeld',
    pieces: 2,
    pieceCents: 1150,
};

const pizza = inventLine({
    ...PIZZA,
    details: {
        photo: PHOTO,
        choices: [
            {
                groupId: 'groep_1',
                groupTitle: 'Bodem',
                choiceId: 'keuze_1',
                label: 'Dikke bodem',
                priceCents: 150,
            },
            {
                groupId: 'groep_2',
                groupTitle: 'Extra',
                choiceId: 'keuze_2',
                label: 'Champignons',
                priceCents: 0,
            },
        ],
    },
});

const drink = inventLine({
    id: 'cola',
    name: 'Cola Voorbeeld',
    pieces: 2,
    pieceCents: 250,
    depositCents: 15,
});

export const PLAIN_LINES = [pizza, drink];

const inPackage = {
    key: 'pakket_1',
    packageId: 'pakket',
    itemId: 'onderdeel_1',
    pieces: 1,
    name: 'Pakket Voorbeeld',
    price: { rule: PriceRule.FixedDiscount, discountCents: 300 },
    items: [
        { dishId: 'prod_burger', pieces: 1 },
        { dishId: 'prod_friet', pieces: 1 },
    ],
};

export const DISCOUNT_LINES = [
    inventLine({
        id: 'burger',
        name: 'Burger Voorbeeld',
        pieces: 1,
        pieceCents: 1200,
        discounts: { couponCents: 100, packageCents: 200, pointsCents: 100 },
        details: { package: inPackage },
    }),
    inventLine({
        id: 'friet',
        name: 'Friet Voorbeeld',
        pieces: 1,
        pieceCents: 400,
        discounts: { couponCents: 30, packageCents: 100, pointsCents: 20 },
        details: { package: { ...inPackage, itemId: 'onderdeel_2' } },
    }),
    inventLine({
        id: 'schaal',
        name: 'Schaal Voorbeeld',
        pieces: 1,
        pieceCents: 2000,
        vatRate: HIGH_RATE,
        details: { mailNote: 'Neem je de schaal de volgende keer mee terug?' },
    }),
];

export const PART_REFUNDED_LINES = [
    inventLine({ ...PIZZA, refundedPieces: 1 }),
    drink,
];

export const REFUNDED_LINES = [inventLine({ ...PIZZA, refundedPieces: 2 })];

export const CHANGED_LINES = [
    inventLine({
        id: 'schotel',
        name: 'Schotel Voorbeeld',
        pieces: 1,
        pieceCents: 1250,
        details: { refunded: columnsOf(500, LOW_RATE) },
    }),
];

export const DIFFERENCE = amountsOf([
    inventLine({
        id: 'soep',
        name: 'Soep Voorbeeld',
        pieces: 1,
        pieceCents: 750,
    }),
]);

export const PICKUP = { day: '2027-01-09', start: '18:00', end: '18:15' };
const PLACED_AT = '2027-01-09T11:05:00.000Z';
const PAID_AT = '2027-01-09T11:06:00.000Z';

function paidOrder({
    amounts,
    lines = PLAIN_LINES,
}: Partial<Pick<CustomerOrder, 'amounts' | 'lines'>>) {
    const counted = amounts ?? amountsOf(lines);

    return {
        number: '1042',
        state: OrderState.Received,
        payState: PayState.Paid,
        way: WayToPay.Online,
        method: PayMethod.Ideal,
        lines,
        removedDishes: [],
        amounts: counted,
        pickup: PICKUP,
        contact: {
            firstName: 'Noor',
            lastName: 'Voorbeeld',
            phone: '+31200001042',
            email: 'noor@example.test',
        },
        placedAt: PLACED_AT,
        late: null,
        paidCents: counted.total.netCents,
        openCents: 0,
        owedCents: 0,
        points: null,
        collector: null,
    };
}

export function inventOrder(
    change: Partial<CustomerOrder> = {},
): CustomerOrder {
    return {
        ...paidOrder(change),
        note: '',
        paidAt: PAID_AT,
        address: '/afrekenen/bestelling-ontvangen/1042/?code=voorbeeld',
        againAddress: '/account/opnieuw/?bestelling=1042&code=voorbeeld',
        ...change,
    };
}

export function inventShopOrder(change: Partial<ShopOrder> = {}): ShopOrder {
    const order = paidOrder(change);

    return {
        ...order,
        id: 'order_1042',
        cancelCause: null,
        cancelReason: '',
        language: 'nl',
        allergensToAvoid: [],
        refunds: [],
        heldUntil: null,
        origin: { source: OrderSource.SearchEngine, detail: '' },
        payments: [
            {
                id: 'betaling_1',
                mollieNumber: 'tr_voorbeeld',
                method: PayMethod.Ideal,
                purpose: PaymentPurpose.Order,
                state: PaymentState.Paid,
                outcome: PaymentOutcome.Booked,
                amountCents: order.amounts.total.netCents,
                startedAt: PLACED_AT,
                paidAt: PAID_AT,
            },
        ],
        notes: [
            {
                id: 'notitie_1',
                text: 'Graag zonder ui.',
                person: null,
                fromCustomer: true,
                visibleToCustomer: true,
                at: PLACED_AT,
            },
        ],
        ...change,
    };
}

export const PART_REFUND = amountsOf([inventLine({ ...PIZZA, pieces: 1 })]);

export function inventReceipt(
    { rates, total }: Pick<Amounts, 'rates' | 'total'>,
    kind: DocumentKind = DocumentKind.Receipt,
): ReceiptValues['receipt'] {
    return {
        kind,
        number: 'V-2027-0042',
        madeOn: '2027-01-09T17:10:00.000Z',
        rates,
        total,
        seller: {
            name: 'Voorbeeldwinkel',
            legalName: null,
            street: 'Voorbeeldstraat 1',
            postcode: '1234 AB',
            city: 'Voorbeeldstad',
            phone: '+31200000000',
            email: 'winkel@example.test',
            kvk: '00000000',
            vat: null,
        },
    };
}
