import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    DocumentKind,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import {
    amountsOfOrder,
    buildReceipt,
    type ReceiptOrder,
    type ReceiptPaper,
} from '../src/receipt/build-receipt.ts';

type Cents = Partial<
    Pick<
        LineAmounts,
        'couponCents' | 'coupons' | 'packageCents' | 'pointsCents'
    >
>;

const NO_CENTS = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};

const COLUMNS = Object.keys(NO_CENTS) as (keyof typeof NO_CENTS)[];

export function inventAmounts(
    lineId: string,
    grossCents: number,
    vatCents: number,
    {
        discounts = {},
        part = AmountPart.Goods,
        pieces = 1,
        vatRate = 900,
    }: {
        discounts?: Cents;
        part?: AmountPart;
        pieces?: number;
        vatRate?: number;
    } = {},
): LineAmounts {
    const { couponCents = 0, packageCents = 0, pointsCents = 0 } = discounts;
    const netCents = grossCents - couponCents - packageCents - pointsCents;
    return {
        lineId,
        part,
        vatRate,
        pieces,
        grossCents,
        packageCents,
        couponCents,
        pointsCents,
        netCents,
        baseCents: netCents - vatCents,
        vatCents,
        coupons: discounts.coupons ?? [],
    };
}

export function inventLine(
    name: string,
    amounts: LineAmounts[],
    line: Partial<OrderLine> = {},
): OrderLine {
    return {
        id: amounts[0]?.lineId ?? 'line',
        dishId: null,
        googleId: null,
        address: null,
        productNumber: null,
        name,
        photo: null,
        pieces: amounts[0]?.pieces ?? 1,
        choices: [],
        package: null,
        allergens: [],
        mailNote: '',
        pieceCents: amounts[0]?.grossCents ?? 0,
        unit: DishUnit.Piece,
        amounts,
        refundedPieces: 0,
        refunded: NO_CENTS,
        ...line,
    };
}

export function addColumns(rows: readonly LineAmounts[]) {
    return rows.reduce(
        (total, row) =>
            Object.fromEntries(
                COLUMNS.map((name) => [name, total[name] + row[name]]),
            ) as typeof NO_CENTS,
        NO_CENTS,
    );
}

export function inventOrder(
    lines: OrderLine[],
    order: Partial<ReceiptOrder> = {},
): ReceiptOrder {
    const all = [...lines, ...(order.removedDishes ?? [])].flatMap(
        ({ amounts }) => amounts,
    );
    const rates = Map.groupBy(all, ({ part, vatRate }) => `${part}:${vatRate}`);
    const coupons = new Map<string, number>();
    for (const { cents, code } of all.flatMap((row) => row.coupons)) {
        coupons.set(code, (coupons.get(code) ?? 0) + cents);
    }
    const packages = Map.groupBy(
        lines.filter((line) => line.package !== null),
        (line) => line.package?.key ?? '',
    );
    return {
        number: '1234',
        lines,
        refunds: [],
        removedDishes: [],
        amounts: {
            lines: all,
            rates: [...rates.values()].flatMap((rows) =>
                rows[0]
                    ? [
                          {
                              part: rows[0].part,
                              vatRate: rows[0].vatRate,
                              ...addColumns(rows),
                          },
                      ]
                    : [],
            ),
            total: addColumns(all),
            coupons: [...coupons].map(([code, cents]) => ({
                code,
                cents,
                pieces: null,
            })),
            packages: [...packages].map(([key, own]) => ({
                key,
                savingCents: addColumns(own.flatMap(({ amounts }) => amounts))
                    .packageCents,
            })),
            goodsCents: 0,
            depositCents: 0,
            pointsSpent: 0,
            pointsEarned: 0,
        },
        collector: null,
        contact: {
            firstName: 'Sam',
            lastName: 'Voorbeeld',
            phone: '+31600000000',
            email: 'sam@example.test',
        },
        method: PayMethod.Ideal,
        note: '',
        openCents: 0,
        owedCents: 0,
        paidCents: addColumns(all).netCents,
        payState: PayState.Paid,
        pickup: { day: '2027-01-09', start: '17:00', end: '17:15' },
        placedAt: '2027-01-09T14:05:00.000Z',
        way: WayToPay.Online,
        ...order,
    };
}

export const PAPER: ReceiptPaper = {
    kind: DocumentKind.Receipt,
    number: 'BON-2027-00001',
    madeOn: '2027-01-09T14:06:00.000Z',
    replaces: null,
    belongsTo: [],
    buyer: null,
    seller: {
        name: 'Voorbeeldzaak',
        legalName: 'Voorbeeld Eten B.V.',
        street: 'Voorbeeldstraat 1',
        postcode: '1234 AB',
        city: 'Voorbeeldstad',
        phone: '+31200000000',
        email: 'zaak@example.test',
        kvk: '00000000',
        vat: 'NL000000000B00',
    },
};

export const SOUP = inventLine('Linzensoep', [
    inventAmounts('soup', 1090, 90, { pieces: 2 }),
]);

export const DRINK = inventLine('Limonade', [
    inventAmounts('drink', 242, 42, { vatRate: 2100 }),
    inventAmounts('drink', 15, 0, { part: AmountPart.Deposit, vatRate: 0 }),
]);

export function inventReceipt(
    order: ReceiptOrder = inventOrder([SOUP, DRINK]),
    paper: Partial<ReceiptPaper> = {},
): Receipt {
    return buildReceipt({ ...PAPER, ...paper }, order, amountsOfOrder(order));
}
