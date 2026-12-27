import {
    type AmountColumns,
    Amounts,
    type LineAmounts,
    type RateAmounts,
} from '@minomarkt/shared/shapes/amounts';

import {
    type AmountsInput,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import { changeAmounts, type ChangedLine } from '../src/change-amounts.ts';
import {
    subtractColumns,
    subtractRows,
    sumColumns,
    sumPerRate,
} from '../src/columns.ts';
import { sum } from '../src/divide.ts';
import { isExactChange } from '../src/exact-change.ts';
import { moveAmounts } from '../src/move-amounts.ts';
import {
    centsLeftOn,
    leftOfLines,
    refundAmounts,
    shareOfLines,
    withChargedBack,
} from '../src/refund-amounts.ts';
import { returnedAmounts } from '../src/returned-amounts.ts';
import { order, randomCart } from './examples.ts';
import {
    afterChange,
    afterChargeback,
    afterRefund,
    ledger,
    ordered,
    paid,
    refundOf,
} from './orders.ts';
import type { Random } from './random.ts';

type RandomOrder = {
    input: AmountsInput;
    amounts: Amounts;
    lines: ChangedLine[];
    ledger: RateAmounts[];
    chargebacks: { isChanged: boolean; shares: LineAmounts[] }[];
};

const OTHER_RATE: ReadonlyMap<number, number> = new Map([
    [900, 1000],
    [1000, 900],
    [2100, 2200],
    [2200, 2100],
]);

function check(isRight: boolean, rule: string, seen: unknown): void {
    if (!isRight) {
        throw new Error(`${rule}: ${JSON.stringify(seen)}`);
    }
}

function checkNotBelowZero(columns: AmountColumns, rule: string): void {
    check(
        Object.values(subtractColumns(columns, sumColumns([]))).every(
            (cents) => cents >= 0,
        ),
        rule,
        columns,
    );
}

function checkOrder({ amounts, lines, ledger }: RandomOrder): void {
    const { rates, total, coupons, packages } = amounts;
    check(Amounts.safeParse(amounts).success, 'shape', amounts);
    check(
        subtractRows(sumPerRate(amounts.lines), rates).length === 0,
        'lines are the rates',
        amounts,
    );
    check(
        sum(coupons.map(({ cents }) => cents)) === total.couponCents,
        'coupons add up',
        amounts,
    );
    check(
        sum(packages.map(({ savingCents }) => savingCents)) ===
            total.packageCents,
        'packages add up',
        amounts,
    );
    for (const line of lines) {
        checkNotBelowZero(line, 'a line is not below zero');
        checkNotBelowZero(line.refunded, 'a refund is not below zero');
        check(line.pieces >= line.refundedPieces, 'pieces', line);
        check(
            sum(line.coupons.map(({ cents }) => cents)) === line.couponCents,
            'coupons of a line',
            line,
        );
    }
    const left = leftOfLines(lines);
    for (const line of left) {
        checkNotBelowZero(line, 'what is left is not below zero');
        check(line.vatCents <= line.netCents, 'VAT is inside net', line);
    }
    check(
        subtractRows(ledger, left).length === 0,
        'the ledger is what is left',
        { ledger, left },
    );
}

function chargeBackSome(before: RandomOrder, random: Random): RandomOrder {
    const left = centsLeftOn(before.lines);
    if (left === 0 || random(0, 3) !== 0) {
        return before;
    }
    const shares = shareOfLines(before.lines, random(1, left)).map((line) => ({
        ...line,
        pieces: 0,
    }));
    return {
        ...before,
        lines: afterChargeback(before.lines, shares),
        ledger: subtractRows(before.ledger, shares),
        chargebacks: [...before.chargebacks, { isChanged: false, shares }],
    };
}

function giveBack(
    before: RandomOrder,
    chargeback: RandomOrder['chargebacks'][number],
): RandomOrder {
    const { isChanged, shares } = chargeback;
    const chargebacks = before.chargebacks.filter((one) => one !== chargeback);
    const stillAtBank = chargebacks.flatMap((one) => one.shares);
    const { changeRows, reversedRows, saleRows } = returnedAmounts({
        lines: before.lines,
        shares,
        stillAtBank,
    });
    check(
        isChanged || changeRows.every(({ netCents }) => netCents === 0),
        'nothing is owed when no dish was taken off',
        { changeRows, lines: before.lines },
    );
    return {
        ...before,
        lines: withChargedBack(before.lines, stillAtBank),
        ledger: subtractRows(
            [
                ...before.ledger,
                ...shares,
                ...reversedRows,
                ...saleRows,
                ...changeRows,
            ],
            [],
        ),
        chargebacks,
    };
}

function giveBackSome(before: RandomOrder, random: Random): RandomOrder {
    const { chargebacks } = before;
    const chargeback = chargebacks[random(0, chargebacks.length)];
    return chargeback === undefined ? before : giveBack(before, chargeback);
}

function moveSome(before: RandomOrder, random: Random): RandomOrder {
    return random(0, 2) === 0 ? move(before) : before;
}

function move(before: RandomOrder): RandomOrder {
    const { chargebacks, input, lines } = before;
    const rateOf = (vatRate: number): number =>
        OTHER_RATE.get(vatRate) ?? vatRate;
    const after = moveAmounts({
        lines,
        atBank: chargebacks.flatMap(({ shares }) => shares),
        rows: ledger('sale', 'order', before.ledger),
        newVatRates: new Map(
            lines
                .filter(({ part }) => part === 'goods')
                .map(({ lineId, vatRate }) => [lineId, rateOf(vatRate)]),
        ),
    });
    return {
        ...before,
        input: {
            ...input,
            lines: input.lines.map((line) => ({
                ...line,
                vatRate: rateOf(line.vatRate),
            })),
        },
        lines: lines.map((line, place) => ({ ...line, ...after.lines[place] })),
        ledger: subtractRows(
            [...before.ledger, ...after.reversedRows, ...after.saleRows],
            [],
        ),
    };
}

function refundSome(before: RandomOrder, random: Random): RandomOrder {
    const { lines } = before;
    const left = centsLeftOn(lines);
    if (left === 0) {
        return before;
    }
    const open = lines.filter((line) => line.pieces > line.refundedPieces);
    const chosen = open[random(0, open.length - 1)];
    const target =
        random(0, 1) === 0 || chosen === undefined
            ? ({ what: 'amount', amountCents: random(1, left) } as const)
            : {
                  what: 'lines' as const,
                  lines: [{ lineId: chosen.lineId, pieces: 1 }],
              };
    const beforeBank = withChargedBack(lines, []);
    if (refundAmounts(refundOf(beforeBank, { target })).amountCents > left) {
        return before;
    }
    const refund = refundAmounts(
        refundOf(lines, {
            target,
            paymentsNewestFirst: [
                paid(random(0, 900), 'second'),
                paid(1_000_000, 'first'),
            ],
        }),
    );
    return {
        ...before,
        lines: afterRefund(lines, refund),
        ledger: subtractRows(
            [...before.ledger, ...refund.parts.flatMap(({ rows }) => rows)],
            [],
        ),
    };
}

type Wish = { input: AmountsInput; onlyAdds: boolean };

function wishFor(before: RandomOrder, random: Random, newLineId: string): Wish {
    const refundedPieces = (lineId: string): number =>
        before.lines.find(
            (line) => line.lineId === lineId && line.part === 'goods',
        )?.refundedPieces ?? 0;
    const onlyAdds = random(0, 2) === 0;
    const kept = before.input.lines
        .map((line) => ({
            ...line,
            pieces: Math.max(
                refundedPieces(line.lineId),
                line.pieces + (onlyAdds ? 0 : random(-2, 2)),
            ),
        }))
        .filter(({ pieces }) => pieces > 0);
    const added =
        onlyAdds || kept.length === 0 || random(0, 1) === 0
            ? [
                  order('wine', random(1, 2), {
                      lineId: newLineId,
                      depositCents: 15,
                  }),
              ]
            : [];
    return {
        input: { ...before.input, lines: [...kept, ...added] },
        onlyAdds,
    };
}

function change(before: RandomOrder, { input, onlyAdds }: Wish): RandomOrder {
    const { amounts, rows, differenceCents } = changeAmounts({
        lines: before.lines,
        packages: before.amounts.packages,
        newOrder: input,
    });
    check(
        differenceCents === sumColumns(rows).netCents,
        'the rows are the difference',
        rows,
    );
    const lines = afterChange(before.lines, amounts, [
        ...before.input.lines,
        ...input.lines,
    ]);
    const isNothingLeft = lines.every(
        (line) => line.part === 'deposit' || centsLeftOn([line]) === 0,
    );
    check(
        !onlyAdds ||
            isNothingLeft ||
            before.amounts.packages.every(
                ({ key, savingCents }) =>
                    !input.lines.some((line) => line.packageKey === key) ||
                    (amounts.packages.find((saving) => saving.key === key)
                        ?.savingCents ?? 0) >= savingCents,
            ),
        'a saving stays when only a dish is added',
        { before: before.amounts, after: amounts },
    );
    return {
        ...before,
        input,
        amounts,
        lines,
        ledger: subtractRows([...before.ledger, ...rows], []),
        chargebacks: before.chargebacks.map(({ shares }) => ({
            isChanged: true,
            shares,
        })),
    };
}

function placeSome(random: Random): RandomOrder {
    const input = randomCart(random);
    const amounts = calculateAmounts(input);
    return {
        input,
        amounts,
        lines: ordered(amounts, input.lines),
        ledger: amounts.rates,
        chargebacks: [],
    };
}

export function checkReturnedOrder(random: Random): void {
    let without = refundSome(placeSome(random), random);
    let current = without;
    for (const round of [1, 2, 3]) {
        current = chargeBackSome(current, random);
        checkOrder(current);
        if (random(0, 2) === 0) {
            current = move(current);
            without = move(without);
            checkOrder(current);
        }
        const wish = wishFor(without, random, `new-${round}`);
        current = change(current, wish);
        without = change(without, wish);
        checkOrder(current);
        current = giveBackSome(current, random);
        checkOrder(current);
    }
    for (const chargeback of current.chargebacks) {
        current = giveBack(current, chargeback);
        checkOrder(current);
    }
    check(
        subtractRows(current.ledger, without.ledger).length === 0 &&
            subtractRows(current.lines, without.lines).length === 0,
        'the bank changes nothing in the end',
        { current, without },
    );
}

function refundSame(
    [current, without]: readonly [RandomOrder, RandomOrder],
    random: Random,
): { orders: [RandomOrder, RandomOrder]; shares: LineAmounts[] } | null {
    const open = without.lines.filter(
        ({ part, pieces, refundedPieces }) =>
            part === 'goods' && pieces > refundedPieces,
    );
    const chosen = open[random(0, open.length)];
    const target =
        chosen === undefined
            ? ({ what: 'amount', amountCents: random(1, 900) } as const)
            : {
                  what: 'lines' as const,
                  lines: [{ lineId: chosen.lineId, pieces: 1 }],
              };
    const refund = (before: RandomOrder) => {
        const { lines, parts } = refundAmounts(
            refundOf(before.lines, { target }),
        );
        return {
            order: {
                ...before,
                lines: afterRefund(before.lines, { lines }),
                ledger: subtractRows(
                    [...before.ledger, ...parts.flatMap(({ rows }) => rows)],
                    [],
                ),
            },
            shares: lines,
        };
    };
    try {
        const { order: refunded, shares } = refund(current);
        return { orders: [refunded, refund(without).order], shares };
    } catch (error) {
        if (error instanceof RangeError) {
            return null;
        }
        throw error;
    }
}

function keptIn({ lines }: RandomOrder): number {
    return centsLeftOn(withChargedBack(lines, []));
}

export function checkRefundedOrder(random: Random): number {
    let without = refundSome(placeSome(random), random);
    let current = without;
    let isChangedSince = false;
    let refused = 0;
    const refunds: LineAmounts[][] = [];
    for (const round of [1, 2, 3]) {
        current = chargeBackSome(current, random);
        if (random(0, 3) === 0) {
            current = move(current);
            without = move(without);
        }
        const refunded =
            random(0, 1) === 0 ? refundSame([current, without], random) : null;
        if (refunded !== null) {
            [current, without] = refunded.orders;
            if (refunds.length > 0 || current.chargebacks.length > 0) {
                refunds.push(refunded.shares);
            }
            checkOrder(current);
        }
        const wish = wishFor(current, random, `new-${round}`);
        const isExact =
            refunds.length === 0 ||
            isExactChange(
                {
                    lines: current.lines,
                    newOrder: wish.input,
                    packages: current.amounts.packages,
                },
                { isChangedSince, refunds },
            );
        if (isExact) {
            current = change(current, wish);
            without = change(without, wish);
            isChangedSince = refunds.length > 0;
            checkOrder(current);
            check(
                keptIn(current) === keptIn(without),
                'a change that is allowed is exact',
                { current, without },
            );
        } else {
            refused += 1;
        }
        current = giveBackSome(current, random);
        checkOrder(current);
    }
    return refused;
}

export function checkRandomOrder(random: Random): void {
    let current = placeSome(random);
    checkOrder(current);
    for (const round of [1, 2, 3]) {
        current = chargeBackSome(current, random);
        checkOrder(current);
        current = moveSome(current, random);
        checkOrder(current);
        current = refundSome(current, random);
        checkOrder(current);
        current = giveBackSome(current, random);
        checkOrder(current);
        current = change(current, wishFor(current, random, `new-${round}`));
        checkOrder(current);
    }
    current = refundSome(current, random);
    checkOrder(current);

    const last = refundAmounts(refundOf(current.lines));
    const ledger = subtractRows(
        [...current.ledger, ...last.parts.flatMap(({ rows }) => rows)],
        [],
    );
    check(
        ledger.every(
            ({ netCents, vatCents }) => netCents === 0 && vatCents === 0,
        ) &&
            (last.amountCents === 0 || ledger.length === 0),
        'the ledger ends at zero',
        ledger,
    );
}
