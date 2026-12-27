import { type AmountsInput, calculateAmounts } from '@minomarkt/money';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    DepositMode,
    PointsMaximum,
    PointsRounding,
    RefundPurpose,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';

import { ORDER_EXAMPLES } from '~/features/order/order-examples';

const PRICE = { percentHundredths: 1000, rule: PriceRule.Percent } as const;

const PLAIN = {
    choices: [],
    depositCents: 0,
    packageKey: null,
    pieces: 1,
} as const;

function copy(key: string): AmountsInput['lines'] {
    return [
        {
            ...PLAIN,
            dishCents: 1245,
            dishId: 'grill',
            lineId: `${key}-grill`,
            packageKey: key,
            vatRate: 900,
        },
        {
            ...PLAIN,
            dishCents: 370,
            dishId: 'cola',
            lineId: `${key}-cola`,
            packageKey: key,
            vatRate: 2100,
        },
    ];
}

const LINES: AmountsInput['lines'] = [
    ...copy('first'),
    ...copy('second'),
    {
        ...PLAIN,
        depositCents: 15,
        dishCents: 550,
        dishId: 'soup',
        lineId: 'soup',
        pieces: 2,
        vatRate: 900,
    },
];

const NAMES: Readonly<Record<string, string>> = {
    cola: 'Cola',
    grill: 'Grillschotel',
    soup: 'Soep',
};

const PACKAGE_ITEMS = [
    { dishId: 'grill', pieces: 1 },
    { dishId: 'cola', pieces: 1 },
];

export function mixedOrder(
    depositMode: DepositMode = DepositMode.Separate,
): OrderView {
    const [example] = ORDER_EXAMPLES;
    const [line] = example?.view.lines ?? [];
    if (example === undefined || line === undefined) {
        throw new Error('There is no example of an order');
    }
    const amounts = calculateAmounts({
        depositMode,
        discountsAsAdded: [
            { amountCents: 500, code: 'test', kind: 'fixed' },
            { isOnOrder: false, kind: 'points', points: 100 },
        ],
        lines: LINES,
        packages: ['first', 'second'].map((key) => ({
            items: PACKAGE_ITEMS,
            key,
            price: PRICE,
        })),
        points: {
            earnRateTenths: 10,
            maximum: { kind: PointsMaximum.None },
            minimumPoints: 50,
            rounding: PointsRounding.Floor,
            valueHundredths: 500,
        },
    });
    const lines = LINES.map(
        ({ dishCents, dishId, lineId, packageKey, pieces }): OrderLine => ({
            ...line,
            address: dishId,
            amounts: amounts.lines.filter((one) => one.lineId === lineId),
            dishId,
            id: lineId,
            name: NAMES[dishId] ?? dishId,
            package:
                packageKey === null
                    ? null
                    : {
                          itemId: `item-${dishId}`,
                          items: PACKAGE_ITEMS,
                          key: packageKey,
                          name: 'Grillpakket',
                          packageId: 'package_1',
                          pieces: 1,
                          price: PRICE,
                      },
            pieceCents: dishCents,
            pieces,
        }),
    );
    return {
        ...example.view,
        amounts,
        lines,
        paidCents: amounts.total.netCents,
        refunds: [
            {
                amountCents: 500,
                at: example.view.placedAt,
                id: 'refund_1',
                purpose: RefundPurpose.Order,
                state: RefundState.Done,
                way: RefundWay.Online,
            },
            {
                amountCents: 250,
                at: example.view.placedAt,
                id: 'refund_2',
                purpose: RefundPurpose.Order,
                state: RefundState.AtMollie,
                way: RefundWay.Online,
            },
        ],
    };
}
