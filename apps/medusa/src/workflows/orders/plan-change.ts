import { createHash } from 'node:crypto';

import {
    type AmountsInput,
    changeAmounts,
    type Discount,
    DiscountKind,
    isExactChange,
    lineAmountsOf,
    pointsEarned,
    priceOfPiece,
    refundAmounts,
    sumColumns,
    sumPerRate,
    toEuros,
} from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Amounts, RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { Dish, PackageLine } from '@minomarkt/shared/shapes/catalogue';
import type {
    ChoiceAnswers,
    LineChoices,
} from '@minomarkt/shared/shapes/choices';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import {
    type ChangePreview,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    DepositMode,
    LineChange,
    OrderState,
    POINTS_DISCOUNT,
    RefundWay,
    type VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '~/lib/problem';
import { discountOf } from '~/workflows/cart/check-coupon';
import type { OrderLimits } from '~/workflows/cart/check-limits';
import {
    type AcceptedLine,
    answersFrom,
    checkLines,
    type SaleNow,
    type WantedLine,
} from '~/workflows/cart/check-line';
import {
    linesOfCopy,
    type PackageForSale,
} from '~/workflows/cart/package-lines';
import type { CartRow } from '~/workflows/cart/read-cart';
import { owedDifference } from '~/workflows/place/read-order-money';
import { totalPerCode } from '~/workflows/refunds/coded-lines';

import type { LineOnOrder, OrderToChange } from './order-to-change';

export type OrderChange = Pick<
    ChangeOrderInput,
    'lines' | 'newDishes' | 'newPackages' | 'orderId' | 'payDifference'
>;

export interface PlannedLine {
    readonly choices: LineChoices;
    readonly depositCents: number;
    readonly depositInPriceCents: number;
    readonly dishCents: number;
    readonly dishId: string;
    readonly id: string;
    readonly isNew: boolean;
    readonly name: string;
    readonly package: PackageLine | null;
    readonly pieces: number;
    readonly position: number;
    readonly replacesId: string | null;
    readonly variantId: string;
    readonly vatRate: number;
}

export interface OrderPlan {
    readonly amounts: Amounts;
    readonly isChanged: boolean;
    readonly lines: readonly PlannedLine[];
    readonly preorderDay: Day | null;
    readonly preview: ChangePreview;
    readonly rows: RateAmounts[];
}

export interface SaleForChange {
    readonly allergenIdsToAvoid: readonly string[];
    readonly categoryIds: ReadonlyMap<string, readonly string[]>;
    readonly limits: OrderLimits;
    readonly packages: ReadonlyMap<string, PackageForSale>;
    readonly rates: Readonly<Record<VatClass, number>>;
    readonly sale: SaleNow<Dish>;
}

interface WishedLine {
    readonly answers: ChoiceAnswers | null;
    readonly line: LineOnOrder;
    readonly pieces: number;
}

interface WantedAtPlace {
    readonly isMoreOfSame: boolean;
    readonly position: number;
    readonly replaces: LineOnOrder | null;
    readonly wanted: WantedLine;
}

function wayOfDifference(
    { money, record }: Pick<OrderToChange, 'money' | 'record'>,
    payDifference: WayToPay,
): WayToPay {
    if (record.state === OrderState.WaitingForPayment) {
        return WayToPay.Online;
    }
    return record.way_to_pay === WayToPay.Cash && money.paidCents === 0
        ? WayToPay.Cash
        : payDifference;
}

export function withOwnStock(
    stock: ReadonlyMap<string, number>,
    lines: readonly LineOnOrder[],
    { dishes }: SaleNow,
): Map<string, number> {
    const result = new Map(stock);
    for (const { choices, dishId, pieces, variantId } of lines) {
        const variants = dishes.get(dishId)?.choiceVariantIds;
        const own = [
            variantId,
            ...choices.map(({ choiceId }) => variants?.get(choiceId)),
        ];
        for (const id of own) {
            const free = id === undefined ? undefined : result.get(id);
            if (id !== undefined && free !== undefined) {
                result.set(id, Math.max(0, free) + pieces);
            }
        }
    }
    return result;
}

function isSameChoice(choices: LineChoices, answers: ChoiceAnswers): boolean {
    const chosen = new Set(
        choices.map(({ choiceId, groupId }) => `${groupId}:${choiceId}`),
    );
    const asked = new Set(
        answers.flatMap(({ choiceIds, groupId }) =>
            choiceIds.map((choiceId) => `${groupId}:${choiceId}`),
        ),
    );
    return chosen.symmetricDifference(asked).size === 0;
}

function readWishes(
    { lines }: OrderToChange,
    change: OrderChange,
): WishedLine[] {
    const isKnown = change.lines.every(({ lineId }) =>
        lines.some(({ id }) => id === lineId),
    );
    if (!isKnown) {
        throwProblem(ProblemCode.NotFound, {});
    }
    return lines.map((line) => {
        const asked = change.lines.find(({ lineId }) => lineId === line.id);
        const pieces = asked?.pieces ?? line.pieces;
        if (pieces < line.refundedPieces) {
            throw new RangeError('refunded_piece_cannot_be_removed');
        }
        const choices = asked?.choices;
        const isOther =
            pieces > line.refundedPieces &&
            choices !== undefined &&
            !isSameChoice(line.choices, choices);
        return { answers: isOther ? choices : null, line, pieces };
    });
}

function wantedLines(
    { lines }: OrderToChange,
    wishes: readonly WishedLine[],
    change: OrderChange,
    packages: SaleForChange['packages'],
): WantedAtPlace[] {
    const taken = new Set<number>();
    let next = Math.max(-1, ...lines.map(({ position }) => position)) + 1;
    const placeFor = (position: number): number => {
        const place = taken.has(position) ? next++ : position;
        taken.add(place);
        return place;
    };
    const ofLines = wishes.flatMap(
        ({ answers, line, pieces }): WantedAtPlace[] => {
            const more = answers === null ? line.pieces : line.refundedPieces;
            return pieces <= more
                ? []
                : [
                      {
                          isMoreOfSame: answers === null,
                          position:
                              answers === null
                                  ? line.position
                                  : placeFor(line.position),
                          replaces: line,
                          wanted: {
                              choices: answers ?? answersFrom(line.choices),
                              dishId: line.dishId,
                              package: line.package,
                              pieces: pieces - more,
                          },
                      },
                  ];
        },
    );
    const added = [
        ...change.newDishes.map((dish): WantedLine => ({
            ...dish,
            package: null,
        })),
        ...change.newPackages.flatMap(({ items, packageId, pieces }, index) => {
            const forSale = packages.get(packageId);
            return forSale === undefined
                ? throwProblem(ProblemCode.PackageGone, {})
                : Array.from({ length: pieces }, (_, copy) =>
                      linesOfCopy(
                          forSale,
                          items,
                          `new-package-${index}-${copy}`,
                      ),
                  ).flat();
        }),
    ];
    return [
        ...ofLines,
        ...added.map((wanted, index) => ({
            isMoreOfSame: false,
            position: next + index,
            replaces: null,
            wanted,
        })),
    ];
}

function cartRowOf(
    line: LineOnOrder | PlannedLine,
    { categoryIds, sale }: SaleForChange,
): CartRow {
    const { choices, dishCents, dishId } = line;
    return {
        categoryIds: categoryIds.get(dishId) ?? [],
        choices,
        depositCents: line.depositCents,
        dishCents,
        dishId,
        id: line.id,
        isOffer: (sale.dishes.get(dishId)?.dish.offer ?? null) !== null,
        name: line.name,
        package: line.package,
        pieces: line.pieces,
        position: line.position,
        requiresShipping: true,
        saved: {
            choices,
            isCustomPrice: true,
            isTaxInclusive: true,
            package: line.package,
            unitPrice: Number(toEuros(priceOfPiece({ choices, dishCents }))),
        },
        variantId: line.variantId,
        vatRate: line.vatRate,
    };
}

function acceptLines(
    wishes: readonly WishedLine[],
    wanted: readonly WantedAtPlace[],
    facts: SaleForChange,
): readonly AcceptedLine[] {
    const staying = wishes.flatMap(({ answers, line, pieces }) => {
        const left =
            answers === null
                ? Math.min(line.pieces, pieces)
                : line.refundedPieces;
        return left === 0 ? [] : [cartRowOf({ ...line, pieces: left }, facts)];
    });
    const checked = checkLines({
        allergenIdsToAvoid: facts.allergenIdsToAvoid,
        cart: { lines: staying },
        leavingIds: [],
        limits: facts.limits,
        sale: facts.sale,
        wanted: wanted.map((line) => line.wanted),
    });
    if ('problem' in checked) {
        const { code, values } = checked.problem;
        return throwProblem(code, values);
    }
    return checked.lines;
}

function priceAsOrdered(
    { choices, pieceCents }: AcceptedLine,
    before: LineOnOrder | null,
): Pick<PlannedLine, 'choices' | 'dishCents'> {
    if (before === null) {
        const choicesCents = priceOfPiece({ choices, dishCents: 0 });
        return { choices, dishCents: pieceCents - choicesCents };
    }
    return {
        choices: choices.map(
            (choice) =>
                before.choices.find(
                    ({ choiceId, groupId }) =>
                        choiceId === choice.choiceId &&
                        groupId === choice.groupId,
                ) ?? choice,
        ),
        dishCents: before.dishCents,
    };
}

function planLines(
    order: OrderToChange,
    wishes: readonly WishedLine[],
    wanted: readonly WantedAtPlace[],
    accepted: readonly AcceptedLine[],
    { rates, sale }: SaleForChange,
): PlannedLine[] {
    const depositOf = (dishId: string): number =>
        sale.dishes.get(dishId)?.dish.depositCents ?? 0;
    const inPrice = (depositCents: number): number =>
        order.depositMode === DepositMode.Included ? depositCents : 0;
    const kept = wishes.flatMap(({ answers, line, pieces }): PlannedLine[] => {
        const left = answers === null ? pieces : line.refundedPieces;
        const {
            orderedChoices: _choices,
            refundedPieces: _pieces,
            ...same
        } = line;
        return left === 0
            ? []
            : [
                  {
                      ...same,
                      depositInPriceCents: inPrice(line.depositCents),
                      isNew: false,
                      pieces: left,
                      replacesId: null,
                  },
              ];
    });
    const added = accepted.flatMap((line, index): PlannedLine[] => {
        const place = wanted[index];
        if (place === undefined || place.isMoreOfSame) {
            return [];
        }
        const dish = sale.dishes.get(line.dishId)?.dish;
        if (!dish?.vatClass) {
            throw new Error(`Dish ${line.dishId} has no VAT class.`);
        }
        const { preorder } = dish;
        const depositCents =
            place.replaces?.depositCents ?? depositOf(line.dishId);
        if (
            preorder !== null &&
            order.bookedDay !== null &&
            preorder.day !== order.bookedDay
        ) {
            throwProblem(ProblemCode.PreorderOtherDay, {
                day: preorder.day,
                dish: { id: dish.id, name: dish.name },
            });
        }
        return [
            {
                ...priceAsOrdered(line, place.replaces),
                depositCents,
                depositInPriceCents: inPrice(depositCents),
                dishId: line.dishId,
                id: `new-${index}`,
                isNew: true,
                name: dish.name,
                package: line.package,
                pieces: line.pieces,
                position: place.position,
                replacesId: place.replaces?.id ?? null,
                variantId: line.variantId,
                vatRate: rates[dish.vatClass],
            },
        ];
    });
    return [...kept, ...added].toSorted(
        (one, other) => one.position - other.position,
    );
}

function centsOfCode(
    { allLines }: OrderToChange,
    code: string,
    lineId?: string,
): number {
    return allLines
        .filter((line) => lineId === undefined || line.lineId === lineId)
        .flatMap(({ coupons }) => coupons)
        .filter((coupon) => coupon.code === code)
        .reduce((sum, { cents }) => sum + cents, 0);
}

function discountsOf(
    order: OrderToChange,
    lines: readonly PlannedLine[],
    facts: SaleForChange,
): AmountsInput['discountsAsAdded'] {
    const rows = lines.map((line) => cartRowOf(line, facts));
    return order.discountsAsAdded.map((name) => {
        if (name === POINTS_DISCOUNT) {
            return { kind: POINTS_DISCOUNT, points: order.pointsSpent };
        }
        const coupon = order.coupons.find(({ code }) => code === name);
        const discount: Discount =
            coupon === undefined
                ? {
                      amountCents: centsOfCode(order, name),
                      code: name,
                      kind: DiscountKind.Fixed,
                  }
                : discountOf(coupon, rows);
        if (discount.kind === DiscountKind.Fixed) {
            return discount;
        }
        const { lineIds, maximumPieces } = discount;
        return {
            ...discount,
            lineIds: lines
                .filter(({ id, isNew }) => {
                    const counts = lineIds.includes(id);
                    return isNew
                        ? counts
                        : centsOfCode(order, name, id) > 0 ||
                              (counts && maximumPieces !== null);
                })
                .map(({ id }) => id),
        };
    });
}

function newOrderOf(
    order: OrderToChange,
    lines: readonly PlannedLine[],
    facts: SaleForChange,
): AmountsInput {
    const packages = new Map(
        lines.flatMap(({ package: copy }) =>
            copy === null ? [] : [[copy.key, copy] as const],
        ),
    );
    const netDishesCents = sumColumns(
        order.allLines.filter(({ part }) => part === AmountPart.Goods),
    ).netCents;
    const lostSavings = new Set(
        order.packages
            .filter(
                ({ savingCents }) => savingCents === 0 && netDishesCents > 0,
            )
            .map(({ key }) => key),
    );
    return {
        depositMode: order.depositMode,
        discountsAsAdded: discountsOf(order, lines, facts),
        lines: lines.map((line) => ({
            choices: line.choices,
            depositCents: line.depositCents,
            dishCents: line.dishCents,
            dishId: line.dishId,
            lineId: line.id,
            packageKey: line.package?.key ?? null,
            pieces: line.pieces,
            vatRate: line.vatRate,
        })),
        packages: [...packages.values()].map(({ items, key, price }) => ({
            items,
            key,
            price: lostSavings.has(key) ? { rule: PriceRule.Sum } : price,
        })),
        points: order.points,
    };
}

function amountsBefore({
    allLines,
    depositCents,
    packages,
    points,
    pointsSpent,
}: OrderToChange): Amounts {
    const lines = allLines.map(
        ({ dishId: _dishId, packageKey: _packageKey, ...line }) =>
            lineAmountsOf(line),
    );
    const total = sumColumns(lines);
    return {
        coupons: totalPerCode(lines.flatMap(({ coupons }) => coupons)).map(
            (coupon) => ({ ...coupon, pieces: null }),
        ),
        depositCents,
        goodsCents: sumColumns(
            lines.filter(({ part }) => part === AmountPart.Goods),
        ).grossCents,
        lines,
        packages,
        pointsEarned: pointsEarned(total.netCents - depositCents, points),
        pointsSpent,
        rates: sumPerRate(lines),
        total,
    };
}

function piecesInCopy(
    lines: readonly Pick<PlannedLine, 'dishId' | 'package' | 'pieces'>[],
    key: string,
): Map<string, number> {
    const pieces = new Map<string, number>();
    for (const line of lines) {
        if (line.package?.key === key) {
            pieces.set(
                line.dishId,
                (pieces.get(line.dishId) ?? 0) + line.pieces,
            );
        }
    }
    return pieces;
}

function lostPackages(
    order: OrderToChange,
    lines: readonly PlannedLine[],
    amounts: Amounts,
): ChangePreview['lostPackages'] {
    return order.packages.flatMap(({ key, savingCents }) => {
        const now = piecesInCopy(lines, key);
        const isBroken = [...piecesInCopy(order.lines, key)].some(
            ([dishId, pieces]) => (now.get(dishId) ?? 0) < pieces,
        );
        const left = amounts.packages.find((copy) => copy.key === key);
        const lostCents = savingCents - (left?.savingCents ?? 0);
        const name = order.lines.find((line) => line.package?.key === key)
            ?.package?.name;
        return isBroken && name !== undefined && lostCents > 0
            ? [{ name, savingCents: lostCents }]
            : [];
    });
}

function previewLines(
    order: OrderToChange,
    wishes: readonly WishedLine[],
    lines: readonly PlannedLine[],
    amounts: Amounts,
): ChangePreview['lines'] {
    const centsOf = (from: Amounts['lines'], lineIds: readonly string[]) =>
        sumColumns(from.filter(({ lineId }) => lineIds.includes(lineId)))
            .netCents;
    const before = wishes.map(({ answers, line, pieces }) => {
        const replacement =
            answers === null
                ? undefined
                : lines.find(({ replacesId }) => replacesId === line.id);
        const isSame = replacement === undefined && pieces === line.pieces;
        return {
            change: isSame
                ? LineChange.Same
                : pieces === 0
                  ? LineChange.Removed
                  : LineChange.Changed,
            lineId: line.id,
            name: line.name,
            newCents: centsOf(amounts.lines, [
                line.id,
                ...(replacement === undefined ? [] : [replacement.id]),
            ]),
            newChoices: replacement?.choices ?? line.choices,
            newPieces: pieces,
            oldCents: sumColumns(
                order.allLines.filter(({ lineId }) => lineId === line.id),
            ).netCents,
            oldChoices: line.orderedChoices,
            oldPieces: line.pieces,
        };
    });
    const added = lines
        .filter(({ isNew, replacesId }) => isNew && replacesId === null)
        .map((planned) => ({
            change: LineChange.Added,
            lineId: null,
            name: planned.name,
            newCents: centsOf(amounts.lines, [planned.id]),
            newChoices: planned.choices,
            newPieces: planned.pieces,
            oldCents: 0,
            oldChoices: [],
            oldPieces: 0,
        }));
    return [...before, ...added];
}

function refundsAfter(
    { money }: OrderToChange,
    differenceCents: number,
): ChangePreview['refunds'] {
    const owedCents = Math.min(
        money.leftToRefundCents,
        owedDifference({
            ...money,
            openCents: money.openCents + differenceCents,
        }),
    );
    if (owedCents === 0) {
        return [];
    }
    const { parts } = refundAmounts({
        lines: [],
        owedCents,
        paymentsNewestFirst: money.paymentsNewestFirst,
        target: { amountCents: owedCents, what: RefundWhat.Amount },
        triedLines: [],
    });
    return parts.map(({ amountCents, paymentId }) => ({
        amountCents,
        way: money.paymentsNewestFirst.some(
            (payment) => payment.paymentId === paymentId && payment.isOnline,
        )
            ? RefundWay.Online
            : RefundWay.ByHand,
    }));
}

function preorderDayAfter(
    { lines: before, record }: OrderToChange,
    lines: readonly PlannedLine[],
    { sale }: SaleForChange,
): Day | null {
    const dayOf = ({ dishId }: Pick<PlannedLine, 'dishId'>): Day | null =>
        sale.dishes.get(dishId)?.dish.preorder?.day ?? null;
    const added = lines.find((line) => line.isNew && dayOf(line) !== null);
    if (added !== undefined) {
        return dayOf(added);
    }
    const isPreordered = (line: Pick<PlannedLine, 'dishId'>): boolean =>
        dayOf(line) !== null;
    return before.some(isPreordered) && !lines.some(isPreordered)
        ? null
        : record.preorder_day;
}

function keyOf(preview: Omit<ChangePreview, 'key'>, facts: object): string {
    return createHash('sha256')
        .update(JSON.stringify([preview, facts]))
        .digest('hex');
}

export function keyOfOrder({ lines, money, record }: OrderToChange): string {
    const facts = {
        lines: lines.map(({ id, pieces, refundedPieces }) => ({
            id,
            pieces,
            refundedPieces,
        })),
        onTheWayCents: money.onTheWayCents,
        openCents: money.openCents,
        paidCents: money.paidCents,
        state: record.state,
    };
    return createHash('sha256').update(JSON.stringify(facts)).digest('hex');
}

export function planChange(
    order: OrderToChange,
    facts: SaleForChange,
    change: OrderChange,
): OrderPlan {
    const wishes = readWishes(order, change);
    const wanted = wantedLines(order, wishes, change, facts.packages);
    const accepted = acceptLines(wishes, wanted, facts);
    const lines = planLines(order, wishes, wanted, accepted, facts);
    const isEmpty = lines.every(
        ({ id, pieces }) =>
            pieces ===
            order.lines.find((line) => line.id === id)?.refundedPieces,
    );
    if (isEmpty) {
        throwProblem(ProblemCode.CartEmpty, {});
    }
    const input = {
        lines: order.allLines,
        newOrder: newOrderOf(order, lines, facts),
        packages: order.packages,
    };
    const { amounts, differenceCents, rows } = changeAmounts(input);
    const preview: Omit<ChangePreview, 'key'> = {
        orderId: order.orderId,
        lines: previewLines(order, wishes, lines, amounts),
        old: amountsBefore(order),
        new: amounts,
        paidCents: order.money.paidCents,
        differenceCents,
        way: wayOfDifference(order, change.payDifference),
        lostPackages: lostPackages(order, lines, amounts),
        refunds: refundsAfter(order, differenceCents),
    };
    const isChanged = preview.lines.some(
        ({ change: kind }) => kind !== LineChange.Same,
    );
    if (
        isChanged &&
        order.refundsAtBank !== null &&
        !isExactChange(input, order.refundsAtBank)
    ) {
        throwProblem(ProblemCode.ChangeNotExact, {});
    }
    const state = {
        onTheWayCents: order.money.onTheWayCents,
        openCents: order.money.openCents,
        state: order.record.state,
    };
    return {
        amounts,
        isChanged,
        lines,
        preorderDay: preorderDayAfter(order, lines, facts),
        preview: {
            key: `${keyOfOrder(order)}:${keyOf(preview, state)}`,
            ...preview,
        },
        rows,
    };
}
