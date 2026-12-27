import {
    type AmountColumns,
    Amounts,
    type LineAmounts,
    type RateAmounts,
} from '@minomarkt/shared/shapes/amounts';

import {
    type AmountsInput,
    calculateAmounts,
    priceOfPiece,
} from '../src/calculate-amounts.ts';
import { changeAmounts, type ChangedLine } from '../src/change-amounts.ts';
import {
    subtractColumns,
    subtractRows,
    sumColumns,
    sumPerRate,
} from '../src/columns.ts';
import { sum } from '../src/divide.ts';
import { giveBackChargeback, moveAmounts } from '../src/move-amounts.ts';
import {
    centsLeftOn,
    NOTHING_CHARGED_BACK,
    refundAmounts,
    shareOfLines,
    withMoneyBack,
} from '../src/refund-amounts.ts';
import { takeOffReturned } from '../src/returned-amounts.ts';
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
    gotMoneyBack: boolean;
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
        const left = subtractColumns(line, withMoneyBack(line).refunded);
        checkNotBelowZero(line, 'a line is not below zero');
        checkNotBelowZero(line.refunded, 'a refund is not below zero');
        checkNotBelowZero(left, 'what is left is not below zero');
        check(left.vatCents <= left.netCents, 'VAT is inside net', line);
        check(line.pieces >= line.refundedPieces, 'pieces', line);
        check(
            sum(line.coupons.map(({ cents }) => cents)) === line.couponCents,
            'coupons of a line',
            line,
        );
    }
    const left = lines.map((line) => ({
        part: line.part,
        vatRate: line.vatRate,
        ...subtractColumns(line, withMoneyBack(line).refunded),
    }));
    check(
        subtractRows(ledger, left).every(
            ({ netCents, vatCents }) => netCents === 0 && vatCents === 0,
        ),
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

function giveBackSome(before: RandomOrder, random: Random): RandomOrder {
    const { chargebacks, lines } = before;
    const chargeback = chargebacks[random(0, chargebacks.length)];
    if (chargeback === undefined) {
        return before;
    }
    const { isChanged, shares } = chargeback;
    const back = giveBackChargeback({ lines, shares });
    const after = takeOffReturned({
        lines: back.lines,
        shares,
        pieceCents: new Map(
            before.input.lines.map((line) => [line.lineId, priceOfPiece(line)]),
        ),
    });
    check(
        isChanged || before.gotMoneyBack || after.rows.length === 0,
        'nothing is owed when no dish was taken off',
        { rows: after.rows, lines },
    );
    return {
        ...before,
        lines: lines.map((line, place) => ({ ...line, ...after.lines[place] })),
        ledger: subtractRows(
            [
                ...before.ledger,
                ...shares,
                ...back.reversedRows,
                ...back.saleRows,
                ...after.rows,
            ],
            [],
        ),
        chargebacks: chargebacks.filter((one) => one !== chargeback),
        gotMoneyBack: true,
    };
}

function moveSome(before: RandomOrder, random: Random): RandomOrder {
    const { input, lines } = before;
    if (random(0, 2) !== 0) {
        return before;
    }
    const rateOf = (vatRate: number): number =>
        OTHER_RATE.get(vatRate) ?? vatRate;
    const after = moveAmounts({
        lines,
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
    const beforeBank = lines.map((line) => ({
        ...line,
        chargedBack: NOTHING_CHARGED_BACK,
    }));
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

function changeSome(
    before: RandomOrder,
    random: Random,
    newLineId: string,
): RandomOrder {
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
    const input = { ...before.input, lines: [...kept, ...added] };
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
            before.gotMoneyBack ||
            before.amounts.packages.every(
                ({ key, savingCents }) =>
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

export function checkRandomOrder(random: Random): void {
    const input = randomCart(random);
    const amounts = calculateAmounts(input);
    let current: RandomOrder = {
        input,
        amounts,
        lines: ordered(amounts, input.lines),
        ledger: amounts.rates,
        chargebacks: [],
        gotMoneyBack: false,
    };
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
        current = changeSome(current, random, `new-${round}`);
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
