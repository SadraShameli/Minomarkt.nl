import {
    calculateAmounts,
    type ChangedLine,
    DiscountKind,
    NOTHING_CHARGED_BACK,
    refundAmounts,
    shareOfLines,
} from '@minomarkt/money';
import { afterRefund as withRefund } from '@minomarkt/money/tests/orders';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Dish, PackageLine } from '@minomarkt/shared/shapes/catalogue';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    DepositMode,
    LineChange,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import type { OrderRow } from '~/modules/orders/history';
import { depositOnOwnLine } from '~/workflows/cart/apply-amounts';
import type { Coupon } from '~/workflows/cart/check-coupon';
import {
    decideSettlement,
    Settlement,
} from '~/workflows/orders/book-difference';
import {
    editDeposit,
    editLines,
    leftOnRemovedLines,
    openChangeOf,
    realIds,
    withRealIds,
} from '~/workflows/orders/change-order';
import { OpenChange } from '~/workflows/orders/open-change';
import {
    depositModeOf,
    depositPerPiece,
    type LineOnOrder,
    orderOfDiscounts,
    type OrderToChange,
    savingPerPackage,
} from '~/workflows/orders/order-to-change';
import {
    type OrderChange,
    type OrderPlan,
    planChange,
    type SaleForChange,
    withOwnStock,
} from '~/workflows/orders/plan-change';
import { dividedRows } from '~/workflows/orders/save-changed-lines';
import {
    addUpMoney,
    type MoneyFacts,
} from '~/workflows/place/read-order-money';
import type { LineRow } from '~/workflows/place/save-line-amounts';
import { withCodes } from '~/workflows/refunds/coded-lines';
import type { RefundRow } from '~/workflows/refunds/refund-shares';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('~/workflows/messages/queue-message', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));

const DAY = '2027-04-03';
const NO_AMOUNTS = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};
const RULES = {
    earnRateTenths: 10,
    maximum: { kind: 'none' },
    minimumPoints: 50,
    rounding: 'floor',
    valueHundredths: 100,
} as const;
const PRICES = { dish: 1950, gift: 0, soup: 550, stew: 800 } as const;
type DishName = keyof typeof PRICES;

const COUPON = {
    allowedEmails: [],
    code: 'tien',
    endsAt: new Date('2020-01-01T00:00:00Z'),
    kind: DiscountKind.Percent,
    promotionId: 'promo_tien',
    rule: {
        max_items: null,
        maximum_cents: null,
        minimum_cents: 2000,
        not_categories: [],
        not_dishes: [],
        not_with_offers: false,
        only_categories: [],
        only_dishes: [],
        stands_alone: false,
        times_in_total: 1,
        times_per_person: 1,
        welcome_offer: false,
    },
    startsAt: null,
    value: 1000,
} as unknown as Coupon;

function dishFor(id: DishName, changes: Partial<Dish> = {}): Dish {
    return {
        availability: 'available',
        choiceGroups: [],
        depositCents: 0,
        id,
        name: `Verzonnen ${id}`,
        offer: null,
        onePerOrder: false,
        preorder: null,
        priceCents: PRICES[id],
        stock: null,
        terms: [],
        vatClass: 'low',
        weightGrams: null,
        ...changes,
    } as unknown as Dish;
}

function saleWith(
    stock: Readonly<Record<string, number>> = {},
    changes: Partial<Record<DishName, Partial<Dish>>> = {},
): SaleForChange {
    const names = Object.keys(PRICES) as DishName[];
    return {
        allergenIdsToAvoid: [],
        categoryIds: new Map(),
        limits: { maxItems: 50, maxPerDish: 20, maxWeightKg: 100 },
        packages: new Map(),
        rates: { high: 2100, low: 900 },
        sale: {
            dishes: new Map(
                names.map((id) => [
                    id,
                    {
                        choiceVariantIds: new Map(),
                        dish: dishFor(id, changes[id]),
                        variantId: `variant_${id}`,
                    },
                ]),
            ),
            stock: new Map(Object.entries(stock)),
        },
    };
}

function lineFor(
    dishId: DishName,
    changes: Partial<LineOnOrder> = {},
): LineOnOrder {
    return {
        choices: [],
        depositCents: 0,
        dishCents: PRICES[dishId],
        dishId,
        id: `line_${dishId}`,
        name: `Verzonnen ${dishId}`,
        orderedChoices: [],
        package: null,
        pieces: 1,
        position: dishId === 'dish' ? 0 : 1,
        refundedPieces: 0,
        variantId: `variant_${dishId}`,
        vatRate: 900,
        ...changes,
    };
}

const PATH_LINES = [lineFor('dish'), lineFor('soup')];

function savedLines(
    lines: readonly LineOnOrder[],
    coupons: readonly Coupon[] = [],
): ChangedLine[] {
    const { lines: amounts } = calculateAmounts({
        depositMode: DepositMode.Off,
        discountsAsAdded: coupons.map(({ code, value }) => ({
            code,
            kind: DiscountKind.Percent,
            lineIds: lines.map(({ id }) => id),
            maximumPieces: null,
            percentHundredths: value,
        })),
        lines: lines.map((line) => ({
            choices: line.choices,
            depositCents: 0,
            dishCents: line.dishCents,
            dishId: line.dishId,
            lineId: line.id,
            packageKey: null,
            pieces: line.pieces,
            vatRate: line.vatRate,
        })),
        packages: [],
        points: RULES,
    });
    return amounts.map((line) => ({
        ...line,
        dishId: lines.find(({ id }) => id === line.lineId)?.dishId ?? '',
        packageKey: null,
        chargedBack: NOTHING_CHARGED_BACK,
        refunded: NO_AMOUNTS,
        refundedCoupons: [],
        refundedPieces: 0,
    }));
}

const NOT_PAID: Pick<
    MoneyFacts,
    'bookedRefundIds' | 'cash' | 'chargebacks' | 'online' | 'refunds'
> = {
    bookedRefundIds: [],
    cash: [],
    chargebacks: [],
    online: [],
    refunds: [],
};

function paidOnline(cents: number): MoneyFacts['online'] {
    const at = new Date('2027-03-31T12:00:00Z');
    return [
        {
            amount_cents: cents,
            id: 'payment',
            made_at: at,
            outcome: PaymentOutcome.Booked,
            paid_at: at,
        },
    ];
}

function refunded(cents: number): MoneyFacts['refunds'] {
    return [
        {
            amount_cents: cents,
            cash_payment_id: null,
            id: 'refund',
            mollie_payment_id: 'payment',
            purpose: RefundPurpose.Order,
            state: RefundState.AtMollie,
        },
    ];
}

function netOf(lines: readonly ChangedLine[]): number {
    return lines.reduce((sum, { netCents }) => sum + netCents, 0);
}

interface Situation {
    readonly allLines?: readonly ChangedLine[];
    readonly coupons?: readonly Coupon[];
    readonly depositMode?: DepositMode;
    readonly facts?: Partial<MoneyFacts>;
    readonly lines?: readonly LineOnOrder[];
    readonly state?: OrderState;
    readonly way?: WayToPay;
}

function orderFor({
    coupons = [],
    depositMode = DepositMode.Off,
    facts = {},
    lines = PATH_LINES,
    allLines = savedLines(lines, coupons),
    state = OrderState.Received,
    way = WayToPay.Online,
}: Situation = {}): OrderToChange {
    const isWaiting = state === OrderState.WaitingForPayment;
    return {
        allLines,
        bookedDay: DAY,
        coupons,
        customerId: null,
        deposit: null,
        depositCents: 0,
        depositMode,
        discountsAsAdded: coupons.map(({ code }) => code),
        lines,
        money: addUpMoney({
            ...NOT_PAID,
            ledgerCents: isWaiting ? null : netOf(allLines),
            state,
            totalCents: netOf(allLines),
            ...facts,
        }),
        orderId: 'order_verzonnen',
        packages: [],
        points: RULES,
        pointsSpent: 0,
        record: {
            order_id: 'order_verzonnen',
            preorder_day: null,
            state,
            way_to_pay: way,
        } as OrderRow,
        refundsAtBank: null,
    };
}

function changeOf(changes: Partial<OrderChange> = {}): OrderChange {
    return {
        lines: [],
        newDishes: [],
        newPackages: [],
        orderId: 'order_verzonnen',
        payDifference: WayToPay.Online,
        ...changes,
    };
}

const ADD_SOUP = changeOf({
    newDishes: [{ choices: [], dishId: 'soup', pieces: 1 }],
});
const MORE_SOUP = changeOf({ lines: [{ lineId: 'line_soup', pieces: 2 }] });
const REMOVE_SOUP = changeOf({ lines: [{ lineId: 'line_soup', pieces: 0 }] });

function settlementAfter(
    order: OrderToChange,
    { amounts, preview, rows }: OrderPlan,
    facts: Partial<MoneyFacts> = {},
) {
    const { state } = order.record;
    const isWaiting = state === OrderState.WaitingForPayment;
    const changed = rows.reduce((sum, { netCents }) => sum + netCents, 0);
    const refundedCents = order.allLines.reduce(
        (sum, line) => sum + line.refunded.netCents,
        0,
    );
    const money = addUpMoney({
        ...NOT_PAID,
        ledgerCents: isWaiting
            ? null
            : netOf(order.allLines) - refundedCents + changed,
        state,
        totalCents: amounts.total.netCents,
        ...facts,
    });
    return { money, ...decideSettlement(state, money, preview.way) };
}

function problemOf(work: () => unknown): string | undefined {
    try {
        work();
    } catch (error) {
        return readProblem(error)?.code ?? (error as Error).message;
    }
    return undefined;
}

describe('a change of a paid order', () => {
    const facts = { online: paidOnline(2500) };
    const paid = orderFor({ facts });

    it('leaves the difference open when it costs more (11, 41)', () => {
        const plan = planChange(paid, saleWith(), MORE_SOUP);
        expect(plan.rows).toMatchObject([{ netCents: 550, vatCents: 46 }]);
        expect(plan.preview).toMatchObject({
            differenceCents: 550,
            paidCents: 2500,
            refunds: [],
            way: WayToPay.Online,
        });
        expect(settlementAfter(paid, plan, facts)).toMatchObject({
            money: { openCents: 550 },
            settlement: Settlement.PayOnline,
        });
    });

    it('is refused when a refund at the time of a chargeback spoils it', () => {
        const shares = shareOfLines(paid.allLines, 300);
        const refunded = {
            ...paid,
            allLines: withRefund(paid.allLines, { lines: shares }),
            refundsAtBank: {
                isChangedSince: true,
                refunds: [shares],
            },
        };
        expect(
            problemOf(() => planChange(refunded, saleWith(), REMOVE_SOUP)),
        ).toBe(ProblemCode.ChangeNotExact);
        expect(
            problemOf(() => planChange(refunded, saleWith(), changeOf())),
        ).toBeUndefined();
        const divided = {
            ...refunded,
            refundsAtBank: { isChangedSince: false, refunds: [shares] },
        };
        expect(
            problemOf(() => planChange(divided, saleWith(), REMOVE_SOUP)),
        ).toBeUndefined();
    });

    it('asks no payment online when it is paid at pickup (12)', () => {
        const plan = planChange(paid, saleWith(), {
            ...ADD_SOUP,
            payDifference: WayToPay.Cash,
        });
        expect(settlementAfter(paid, plan, facts)).toMatchObject({
            money: { openCents: 550 },
            settlement: Settlement.Nothing,
        });
    });

    it('pays the difference back when it costs less (14)', () => {
        const plan = planChange(paid, saleWith(), REMOVE_SOUP);
        expect(plan.rows).toMatchObject([{ netCents: -550 }]);
        expect(plan.preview.refunds).toEqual([
            { amountCents: 550, way: RefundWay.Online },
        ]);
        expect(settlementAfter(paid, plan, facts)).toMatchObject({
            refundCents: 550,
            settlement: Settlement.PayBack,
        });
    });

    it('asks and gives nothing when it costs the same', () => {
        const order = orderFor({
            facts,
            lines: [lineFor('dish'), lineFor('soup')],
        });
        const plan = planChange(
            order,
            saleWith({}, { stew: { priceCents: 550 } }),
            changeOf({
                lines: [{ lineId: 'line_soup', pieces: 0 }],
                newDishes: [{ choices: [], dishId: 'stew', pieces: 1 }],
            }),
        );
        expect(plan.isChanged).toBe(true);
        expect(plan.preview.differenceCents).toBe(0);
        expect(settlementAfter(order, plan, facts).settlement).toBe(
            Settlement.Nothing,
        );
    });

    it('keeps the ordered price, and asks the price of today for new', () => {
        const plan = planChange(
            paid,
            saleWith({}, { soup: { priceCents: 700 } }),
            changeOf({
                lines: [{ lineId: 'line_soup', pieces: 2 }],
                newDishes: [{ choices: [], dishId: 'soup', pieces: 1 }],
            }),
        );
        expect(
            plan.lines.map(({ dishCents, pieces }) => [dishCents, pieces]),
        ).toEqual([
            [1950, 1],
            [550, 2],
            [700, 1],
        ]);
        expect(plan.preview.differenceCents).toBe(1250);
    });
});

describe('a change of an order that is not paid', () => {
    it('stays an order to pay in the shop (16)', () => {
        const order = orderFor({ way: WayToPay.Cash });
        const plan = planChange(order, saleWith(), ADD_SOUP);
        expect(plan.preview.way).toBe(WayToPay.Cash);
        expect(settlementAfter(order, plan)).toMatchObject({
            money: { openCents: 3050 },
            settlement: Settlement.Nothing,
        });
    });

    it('has nothing open when every dish becomes a gift (17)', () => {
        const order = orderFor({ way: WayToPay.Cash });
        const plan = planChange(
            order,
            saleWith(),
            changeOf({
                lines: PATH_LINES.map(({ id }) => ({ lineId: id, pieces: 0 })),
                newDishes: [{ choices: [], dishId: 'gift', pieces: 1 }],
            }),
        );
        expect(plan.preview.differenceCents).toBe(-2500);
        expect(settlementAfter(order, plan)).toMatchObject({
            money: { openCents: 0, owedDifferenceCents: 0 },
            settlement: Settlement.Nothing,
        });
    });

    it('asks the new amount online, or is received at zero (18)', () => {
        const order = orderFor({ state: OrderState.WaitingForPayment });
        const cheaper = planChange(order, saleWith(), {
            ...REMOVE_SOUP,
            payDifference: WayToPay.Cash,
        });
        expect(cheaper.preview.way).toBe(WayToPay.Online);
        expect(settlementAfter(order, cheaper)).toMatchObject({
            money: { openCents: 1950 },
            settlement: Settlement.PayOnline,
        });
        const free = planChange(
            order,
            saleWith(),
            changeOf({
                lines: PATH_LINES.map(({ id }) => ({ lineId: id, pieces: 0 })),
                newDishes: [{ choices: [], dishId: 'gift', pieces: 1 }],
            }),
        );
        expect(settlementAfter(order, free).settlement).toBe(
            Settlement.Receive,
        );
    });
});

function afterRefund(
    target: Parameters<typeof refundAmounts>[0]['target'],
    lines = PATH_LINES,
    allLines = savedLines(lines),
): { allLines: ChangedLine[]; lines: LineOnOrder[] } {
    const { lines: shares } = refundAmounts({
        lines: allLines,
        owedCents: 0,
        paymentsNewestFirst: [{ leftCents: 100_000, paymentId: 'payment' }],
        target,
        triedLines: [],
    });
    const shareOf = (lineId: string) =>
        shares.find((share) => share.lineId === lineId);
    return {
        allLines: allLines.map((line) => {
            const share = shareOf(line.lineId);
            return share === undefined
                ? line
                : {
                      ...line,
                      refunded: {
                          baseCents: share.baseCents,
                          couponCents: share.couponCents,
                          grossCents: share.grossCents,
                          netCents: share.netCents,
                          packageCents: share.packageCents,
                          pointsCents: share.pointsCents,
                          vatCents: share.vatCents,
                      },
                      refundedCoupons: share.coupons,
                      refundedPieces: share.pieces,
                  };
        }),
        lines: lines.map((line) => ({
            ...line,
            refundedPieces: shareOf(line.id)?.pieces ?? 0,
        })),
    };
}

describe('a change after a refund', () => {
    it('cannot remove what was refunded, and can add to it (46)', () => {
        const facts = { online: paidOnline(2500), refunds: refunded(550) };
        const order = orderFor({
            ...afterRefund({
                lines: [{ lineId: 'line_soup', pieces: 1 }],
                what: RefundWhat.Lines,
            }),
            facts: { ...facts, ledgerCents: 1950 },
        });
        expect(
            problemOf(() => planChange(order, saleWith(), REMOVE_SOUP)),
        ).toBe('refunded_piece_cannot_be_removed');
        const plan = planChange(
            order,
            saleWith(),
            changeOf({ lines: [{ lineId: 'line_soup', pieces: 2 }] }),
        );
        expect(plan.preview.differenceCents).toBe(550);
        expect(settlementAfter(order, plan, facts)).toMatchObject({
            money: { openCents: 550 },
            settlement: Settlement.PayOnline,
        });
    });

    it('gives back only what was left on the dish (47)', () => {
        const facts = { online: paidOnline(2500), refunds: refunded(300) };
        const order = orderFor({
            ...afterRefund({ amountCents: 300, what: RefundWhat.Amount }),
            facts: { ...facts, ledgerCents: 2200 },
        });
        const plan = planChange(
            order,
            saleWith(),
            changeOf({ lines: [{ lineId: 'line_dish', pieces: 0 }] }),
        );
        expect(plan.preview.differenceCents).toBe(-1716);
        expect(settlementAfter(order, plan, facts)).toMatchObject({
            refundCents: 1716,
            settlement: Settlement.PayBack,
        });
        expect(plan.lines.map(({ dishId }) => dishId)).toEqual(['soup']);
        expect(leftOnRemovedLines(order.allLines, order.lines)).toBe(0);
        expect(leftOnRemovedLines(plan.amounts.lines, plan.lines)).toBe(234);
    });

    it('keeps a refunded piece and gives the rest other choices', () => {
        const garlic = {
            choiceId: 'garlic',
            groupId: 'sauce',
            groupTitle: 'Saus',
            label: 'Knoflook',
            priceCents: 50,
        };
        const lines = [
            lineFor('soup', {
                choices: [garlic],
                orderedChoices: [garlic],
                pieces: 3,
            }),
        ];
        const order = orderFor({
            ...afterRefund(
                {
                    lines: [{ lineId: 'line_soup', pieces: 1 }],
                    what: RefundWhat.Lines,
                },
                lines,
            ),
            facts: {
                ledgerCents: 1200,
                online: paidOnline(1800),
                refunds: refunded(600),
            },
        });
        const plan = planChange(
            order,
            saleWith(),
            changeOf({
                lines: [{ choices: [], lineId: 'line_soup', pieces: 3 }],
            }),
        );
        expect(plan.lines).toMatchObject([
            { choices: [garlic], id: 'line_soup', pieces: 1 },
            { choices: [], isNew: true, pieces: 2, replacesId: 'line_soup' },
        ]);
        expect(plan.preview.lines).toMatchObject([
            { change: LineChange.Changed, newPieces: 3, oldPieces: 3 },
        ]);
        expect(plan.preview.differenceCents).toBe(-100);
    });
});

describe('two lines at the same place', () => {
    const garlic = {
        choiceId: 'garlic',
        groupId: 'sauce',
        groupTitle: 'Saus',
        label: 'Knoflook',
        priceCents: 50,
    };
    const chosen = { choices: [garlic], orderedChoices: [garlic], position: 1 };
    const lines = [
        lineFor('soup', chosen),
        lineFor('soup', { ...chosen, id: 'line_soup_2', pieces: 2 }),
    ];
    const plan = planChange(
        orderFor({ lines }),
        saleWith(),
        changeOf({
            lines: lines.map(({ id, pieces }) => ({
                choices: [],
                lineId: id,
                pieces,
            })),
            newDishes: [{ choices: [], dishId: 'stew', pieces: 1 }],
        }),
    );

    it('gives every new line its own place', () => {
        expect(plan.lines.map(({ position }) => position)).toEqual([1, 2, 3]);
    });

    it('refuses one item of Medusa for two lines', () => {
        const same = plan.lines.map((line) => ({ ...line, position: 1 }));
        expect(() =>
            realIds([], same, [{ id: 'item', metadata: { position: 1 } }]),
        ).toThrow('Two new lines have the same place.');
    });
});

describe('what stays on a changed order', () => {
    it('keeps an ended coupon, also below its minimum', () => {
        const order = orderFor({
            coupons: [COUPON],
            facts: { online: paidOnline(2250) },
        });
        const plan = planChange(
            order,
            saleWith(),
            changeOf({ lines: [{ lineId: 'line_dish', pieces: 0 }] }),
        );
        expect(plan.amounts.coupons).toMatchObject([
            { cents: 55, code: 'tien' },
        ]);
        expect(plan.amounts.total.netCents).toBe(495);
    });

    it('keeps the amount of a coupon that is unknown now', () => {
        const order = {
            ...orderFor({ coupons: [COUPON] }),
            coupons: [],
        };
        const plan = planChange(order, saleWith(), ADD_SOUP);
        expect(plan.amounts.total.couponCents).toBe(250);
    });

    it('changes twice, also after a line was removed', () => {
        const facts = { online: paidOnline(2500) };
        const first = planChange(orderFor({ facts }), saleWith(), REMOVE_SOUP);
        const allLines = savedLines(PATH_LINES).map((line): ChangedLine => ({
            ...line,
            ...(first.amounts.lines.find(
                ({ lineId }) => lineId === line.lineId,
            ) ?? { ...NO_AMOUNTS, coupons: [], pieces: 0 }),
        }));
        const second = planChange(
            orderFor({ allLines, facts, lines: [lineFor('dish')] }),
            saleWith(),
            changeOf({
                newDishes: [{ choices: [], dishId: 'soup', pieces: 1 }],
            }),
        );
        expect(second.amounts.total.netCents).toBe(2500);
        expect(second.preview.differenceCents).toBe(550);
    });

    it('takes points off only as far as they were spent', () => {
        const lines = savedLines(PATH_LINES).map((line) =>
            line.lineId === 'line_dish'
                ? {
                      ...line,
                      baseCents: 1330,
                      netCents: 1450,
                      pointsCents: 500,
                      vatCents: 120,
                  }
                : line,
        );
        const order: OrderToChange = {
            ...orderFor({ allLines: lines }),
            discountsAsAdded: ['points'],
            pointsSpent: 500,
        };
        const plan = planChange(order, saleWith(), ADD_SOUP);
        expect(plan.amounts.pointsSpent).toBe(500);
        expect(plan.preview.differenceCents).toBe(550);
    });
});

describe('packages', () => {
    const copy: PackageLine = {
        itemId: 'item',
        items: [
            { dishId: 'dish', pieces: 1 },
            { dishId: 'soup', pieces: 1 },
        ],
        key: 'copy',
        name: 'Verzonnen pakket',
        packageId: 'package',
        pieces: 1,
        price: { discountCents: 500, rule: PriceRule.FixedDiscount },
    };

    function packagedOrder(): OrderToChange {
        const lines = PATH_LINES.map((line) => ({ ...line, package: copy }));
        const { lines: amounts, packages } = calculateAmounts({
            depositMode: DepositMode.Off,
            discountsAsAdded: [],
            lines: lines.map((line) => ({
                choices: [],
                depositCents: 0,
                dishCents: line.dishCents,
                dishId: line.dishId,
                lineId: line.id,
                packageKey: copy.key,
                pieces: 1,
                vatRate: 900,
            })),
            packages: [copy],
            points: RULES,
        });
        const allLines = amounts.map((line) => ({
            ...line,
            dishId: line.lineId.replace('line_', ''),
            packageKey: copy.key,
            chargedBack: NOTHING_CHARGED_BACK,
            refunded: NO_AMOUNTS,
            refundedCoupons: [],
            refundedPieces: 0,
        }));
        return {
            ...orderFor({
                allLines,
                facts: { online: paidOnline(2000) },
                lines,
            }),
            packages,
        };
    }

    it('loses the saving when a dish leaves the package', () => {
        const plan = planChange(packagedOrder(), saleWith(), REMOVE_SOUP);
        expect(plan.preview.lostPackages).toEqual([
            { name: 'Verzonnen pakket', savingCents: 500 },
        ]);
        expect(plan.amounts.total.netCents).toBe(1950);
    });

    it('gives the same key for the same change with a new package', () => {
        const facts: SaleForChange = {
            ...saleWith(),
            packages: new Map([
                [
                    'package',
                    {
                        id: 'package',
                        items: copy.items.map((item, position) => ({
                            ...item,
                            id: `item_${position}`,
                            position,
                        })),
                        name: copy.name,
                        price: copy.price,
                    } as never,
                ],
            ]),
        };
        const change = changeOf({
            newPackages: [
                {
                    items: [
                        { choices: [], itemId: 'item_0' },
                        { choices: [], itemId: 'item_1' },
                    ],
                    packageId: 'package',
                    pieces: 2,
                },
            ],
        });
        const plan = planChange(orderFor(), facts, change);
        expect(planChange(orderFor(), facts, change).preview.key).toBe(
            plan.preview.key,
        );
        expect(plan.preview.differenceCents).toBe(4000);
        let made = 0;
        const { added } = editLines(PATH_LINES, plan.lines, () => {
            made += 1;
            return `key_${made}`;
        });
        expect(added.map(({ metadata }) => metadata.package)).toMatchObject([
            { key: 'key_1' },
            { key: 'key_1' },
            { key: 'key_2' },
            { key: 'key_2' },
        ]);
    });

    it('counts a saving that fell on a line outside the package', () => {
        const lines = savedLines(PATH_LINES).map((line, index) => ({
            ...line,
            packageCents: index === 0 ? 400 : 100,
            packageKey: index === 0 ? copy.key : null,
        }));
        expect(
            savingPerPackage(
                lines,
                new Map([['line_dish', copy]]),
                new Map([
                    ['dish', 1950],
                    ['soup', 550],
                ]),
            ),
        ).toEqual([{ key: 'copy', savingCents: 500 }]);
    });
});

describe('what is refused', () => {
    it('does not leave an empty order', () => {
        const change = changeOf({
            lines: PATH_LINES.map(({ id }) => ({ lineId: id, pieces: 0 })),
        });
        expect(
            problemOf(() => planChange(orderFor(), saleWith(), change)),
        ).toBe(ProblemCode.CartEmpty);
    });

    it('does not know a line of another order', () => {
        const change = changeOf({ lines: [{ lineId: 'other', pieces: 1 }] });
        expect(
            problemOf(() => planChange(orderFor(), saleWith(), change)),
        ).toBe(ProblemCode.NotFound);
    });

    it('counts the stock that the order holds itself', () => {
        const free = saleWith({ variant_soup: 1 });
        const stock = withOwnStock(free.sale.stock, PATH_LINES, free.sale);
        const facts = { ...free, sale: { ...free.sale, stock } };
        const wanted = (pieces: number) =>
            changeOf({ lines: [{ lineId: 'line_soup', pieces }] });
        expect(stock.get('variant_soup')).toBe(2);
        expect(
            planChange(orderFor(), facts, wanted(2)).preview.differenceCents,
        ).toBe(550);
        expect(problemOf(() => planChange(orderFor(), facts, wanted(3)))).toBe(
            ProblemCode.NotEnoughStock,
        );
    });

    it('lets an order that went below stock keep what it has', () => {
        const free = saleWith({ variant_soup: -2 });
        const stock = withOwnStock(free.sale.stock, PATH_LINES, free.sale);
        expect(stock.get('variant_soup')).toBe(1);
        const facts = { ...free, sale: { ...free.sale, stock } };
        const more = changeOf({ lines: [{ lineId: 'line_soup', pieces: 2 }] });
        expect(problemOf(() => planChange(orderFor(), facts, more))).toBe(
            ProblemCode.NotEnoughStock,
        );
    });

    it('adds a preorder dish only for the booked day', () => {
        const facts = (day: string) =>
            saleWith(
                {},
                {
                    stew: {
                        availability: 'preorder_open',
                        preorder: { day, orderUntil: '2027-04-01T10:00:00Z' },
                    },
                },
            );
        const change = changeOf({
            newDishes: [{ choices: [], dishId: 'stew', pieces: 1 }],
        });
        expect(planChange(orderFor(), facts(DAY), change).preorderDay).toBe(
            DAY,
        );
        expect(
            problemOf(() =>
                planChange(orderFor(), facts('2027-04-05'), change),
            ),
        ).toBe(ProblemCode.PreorderOtherDay);
    });

    it('sees that nothing changes', () => {
        const change = changeOf({
            lines: [{ choices: [], lineId: 'line_soup', pieces: 1 }],
        });
        expect(planChange(orderFor(), saleWith(), change).isChanged).toBe(
            false,
        );
    });
});

describe('what Medusa gets', () => {
    const plan = planChange(
        orderFor(),
        saleWith(),
        changeOf({
            lines: [{ lineId: 'line_soup', pieces: 0 }],
            newDishes: [
                { choices: [], dishId: 'stew', pieces: 2 },
                { choices: [], dishId: 'gift', pieces: 1 },
            ],
        }),
    );

    it('removes with zero pieces and adds at our price', () => {
        expect(editLines(PATH_LINES, plan.lines, () => 'key')).toMatchObject({
            added: [
                { quantity: 2, unit_price: '8.00', variant_id: 'variant_stew' },
                { quantity: 1, unit_price: '0.00', variant_id: 'variant_gift' },
            ],
            updated: [{ id: 'line_soup', quantity: 0 }],
        });
    });

    it('finds the new lines again by their place', () => {
        const ids = realIds(['line_dish', 'line_soup'], plan.lines, [
            { id: 'line_dish', metadata: { position: 0 } },
            { id: 'item_gift', metadata: { position: 3 } },
            { id: 'item_stew', metadata: { position: 2 } },
        ]);
        expect(Object.values(ids)).toEqual([
            'line_dish',
            'item_stew',
            'item_gift',
        ]);
        expect(
            withRealIds(plan.amounts.lines, ids).map(({ lineId }) => lineId),
        ).toEqual(['line_dish', 'item_stew', 'item_gift']);
        expect(() => realIds(['line_dish'], plan.lines, [])).toThrow(
            'Medusa did not add every new line.',
        );
    });

    it('keeps one line for all deposits', () => {
        const deposit = { cents: 30, id: 'item_deposit' };
        expect(editDeposit(deposit, 30, null).updated).toEqual([]);
        expect(editDeposit(deposit, 45, null).updated).toEqual([
            { id: 'item_deposit', quantity: 1, unit_price: '0.45' },
        ]);
        expect(editDeposit(deposit, 0, null).updated).toMatchObject([
            { quantity: 0 },
        ]);
        expect(editDeposit(null, 15, 'variant_deposit').added).toMatchObject([
            { metadata: { kind: 'deposit' }, unit_price: '0.15' },
        ]);
        expect(editDeposit(null, 0, null).added).toEqual([]);
        expect(depositOnOwnLine(plan.amounts.lines)).toBe(0);
    });
});

describe('a deposit inside the price', () => {
    const sold = [
        lineFor('dish', { depositCents: 15, dishCents: 370, pieces: 2 }),
    ];
    const withDeposit = saleWith({}, { dish: { depositCents: 25 } });
    const row = (changes: Partial<LineRow>) =>
        ({
            amount: 2,
            deposit_in_price_cents: 0,
            gross_cents: 740,
            line_item_id: 'line_dish',
            net_cents: 740,
            part: AmountPart.Goods,
            ...changes,
        }) as LineRow;

    it('counts as it was sold, for more pieces and new dishes', () => {
        const order = orderFor({
            depositMode: DepositMode.Included,
            lines: sold,
        });
        const more = changeOf({ lines: [{ lineId: 'line_dish', pieces: 3 }] });
        const plan = planChange(order, withDeposit, more);
        expect(plan.amounts.depositCents).toBe(45);
        const added = planChange(
            order,
            withDeposit,
            changeOf({
                newDishes: [{ choices: [], dishId: 'dish', pieces: 1 }],
            }),
        );
        expect(added.amounts.depositCents).toBe(55);
        expect(added.lines.map((line) => line.depositInPriceCents)).toEqual([
            15, 25,
        ]);
    });

    it('is read from the sold lines, not from the setting of today', () => {
        const inPrice = [row({ deposit_in_price_cents: 15 })];
        expect(depositPerPiece(inPrice, 'line_dish')).toBe(15);
        expect(depositModeOf(inPrice, DepositMode.Off)).toBe(
            DepositMode.Included,
        );
        const without = [row({})];
        expect(depositPerPiece(without, 'line_dish')).toBe(0);
        expect(depositModeOf(without, DepositMode.Included)).toBe(
            DepositMode.Included,
        );
        const separate = [
            row({}),
            row({ gross_cents: 30, net_cents: 30, part: AmountPart.Deposit }),
        ];
        expect(depositPerPiece(separate, 'line_dish')).toBe(15);
        expect(depositModeOf(separate, DepositMode.Off)).toBe(
            DepositMode.Separate,
        );
    });

    it('stays away from old lines when the setting is new', () => {
        const order = orderFor({
            depositMode: DepositMode.Included,
            lines: [lineFor('dish', { pieces: 2 })],
        });
        const more = changeOf({ lines: [{ lineId: 'line_dish', pieces: 3 }] });
        expect(planChange(order, withDeposit, more).amounts.depositCents).toBe(
            0,
        );
    });
});

describe('the plan that is saved before the confirm', () => {
    const asked = {
        ...REMOVE_SOUP,
        actor: { kind: 'system' },
        channel: 'system',
        key: 'key-verzonnen',
        payDifference: WayToPay.Online,
        previewKey: 'preview',
        tellCustomer: true,
    } as ChangeOrderInput;
    const before = PATH_LINES.map(({ id, pieces, variantId }) => ({
        lineId: id,
        pieces,
        variantId,
    }));
    const saved = (state: OrderState) => {
        const order = orderFor({ state });
        const plan = planChange(order, saleWith(), REMOVE_SOUP);
        return openChangeOf(
            asked,
            'ordch_verzonnen',
            {
                amounts: plan.amounts,
                coupons: [],
                edit: { added: [], updated: [] },
                keptCents: 0,
                lines: plan.lines,
                newCents: plan.amounts.total.netCents,
                oldCents: plan.preview.old.total.netCents,
                preorderDay: plan.preorderDay,
                rows: plan.rows,
                state,
                way: plan.preview.way,
            },
            { line_dish: 'line_dish' },
            before,
        );
    };

    it('holds everything that is left to do, also as saved text', () => {
        const change = saved(OrderState.Received);
        expect(change).toMatchObject({
            choices: [
                { lineId: 'line_dish', pieces: 1 },
                { choiceIds: [], lineId: 'line_soup', pieces: 0 },
            ],
            dishesBefore: before,
            isBooked: false,
            newCents: 1950,
            oldCents: 2500,
            rows: [{ netCents: -550 }],
        });
        const text = JSON.stringify(change);
        expect(OpenChange.parse(JSON.parse(text))).toEqual(change);
    });

    it('has no rows for an order that is not sold yet', () => {
        expect(saved(OrderState.WaitingForPayment).rows).toEqual([]);
    });
});

describe('what we save', () => {
    it('keeps the row of a removed line, with nothing left on it', () => {
        const plan = planChange(orderFor(), saleWith(), REMOVE_SOUP);
        const rows = PATH_LINES.map(
            ({ id }) =>
                ({
                    id: `row_${id}`,
                    line_item_id: id,
                    part: AmountPart.Goods,
                }) as LineRow,
        );
        expect(
            dividedRows(rows, {
                amounts: plan.amounts.lines,
                lines: plan.lines,
                orderId: 'order_verzonnen',
                preorderDay: null,
            }),
        ).toMatchObject({
            added: [],
            updated: [
                { amount: 1, id: 'row_line_dish', net_cents: 1950 },
                { amount: 0, id: 'row_line_soup', net_cents: 0 },
            ],
        });
    });

    it('reads the codes of a line and of what was refunded', () => {
        const lines = savedLines(PATH_LINES, [COUPON]);
        const [share] = afterRefund(
            { amountCents: 225, what: RefundWhat.Amount },
            PATH_LINES,
            lines,
        ).allLines;
        const refund = (state: RefundState) =>
            ({
                lines: [
                    {
                        ...share?.refunded,
                        coupons: share?.refundedCoupons,
                        lineId: 'line_dish',
                        part: AmountPart.Goods,
                        pieces: 0,
                        vatRate: 900,
                    },
                ],
                purpose: RefundPurpose.Order,
                state,
            }) as unknown as RefundRow;
        const [coded, other] = withCodes(
            lines,
            new Map([['line_dish', [{ cents: 195, code: 'tien' }]]]),
            [refund(RefundState.Done), refund(RefundState.Failed)],
            [],
        );
        expect(coded).toMatchObject({
            coupons: [{ cents: 195, code: 'tien' }],
            refundedCoupons: share?.refundedCoupons,
        });
        expect(other).toMatchObject({ coupons: [], refundedCoupons: [] });
    });

    it('keeps the order in which the discounts were added', () => {
        expect(
            orderOfDiscounts(['points', 'b', 'gone'], ['a', 'b', 'a'], true),
        ).toEqual(['points', 'b', 'a']);
        expect(orderOfDiscounts([], ['a'], false)).toEqual(['a']);
    });
});
