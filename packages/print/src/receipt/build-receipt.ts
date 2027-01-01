import type {
    AmountColumns,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { shownRefunds, shownSums } from '@minomarkt/shared/shown-sums';
import {
    AmountPart,
    DocumentKind,
    PayState,
    POINTS_DISCOUNT,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { dutchReceipt } from '../texts/nl.ts';

type Collector = { readonly name: string; readonly phone: string } | null;

export type ReceiptOrder = Pick<
    OrderView,
    | 'amounts'
    | 'contact'
    | 'lines'
    | 'method'
    | 'note'
    | 'number'
    | 'openCents'
    | 'owedCents'
    | 'paidCents'
    | 'payState'
    | 'pickup'
    | 'placedAt'
    | 'refunds'
    | 'removedDishes'
    | 'way'
> & { readonly collector: Collector };

export type ReceiptAmounts = Pick<
    Receipt,
    | 'coupons'
    | 'depositCents'
    | 'lines'
    | 'packageDiscounts'
    | 'pointsCents'
    | 'rates'
    | 'removedDishes'
    | 'total'
>;

export type ReceiptPaper = Pick<
    Receipt,
    'belongsTo' | 'buyer' | 'kind' | 'madeOn' | 'number' | 'replaces' | 'seller'
>;

export interface RefundedShare {
    readonly name: string;
    readonly choices: OrderedChoices;
    readonly packageName: string | null;
    readonly amounts: LineAmounts;
}

export interface RefundToShow {
    readonly changedLines: Receipt['lines'];
    readonly rates: readonly RateAmounts[];
    readonly shares: readonly RefundedShare[];
    readonly total: AmountColumns;
}

function sum(numbers: readonly number[]): number {
    return numbers.reduce((total, one) => total + one, 0);
}

function addUp(
    rows: readonly (readonly [name: string, cents: number])[],
): [string, number][] {
    const totals = new Map<string, number>();
    for (const [name, cents] of rows) {
        totals.set(name, (totals.get(name) ?? 0) + cents);
    }
    return [...totals].filter(([, cents]) => cents !== 0);
}

function grossOf(amounts: readonly RateAmounts[], part: AmountPart): number {
    return sum(
        amounts
            .filter((row) => row.part === part)
            .map(({ grossCents }) => grossCents),
    );
}

function lineOfOrder(line: OrderLine): Receipt['lines'][number] {
    return {
        lineId: line.id,
        name: line.name,
        pieces: line.pieces,
        choices: line.choices,
        packageName: line.package?.name ?? null,
        grossCents: grossOf(line.amounts, AmountPart.Goods),
    };
}

export function amountsOfOrder(order: ReceiptOrder): ReceiptAmounts {
    const { amounts, lines } = order;
    const { looseSavingCents, removed } = shownSums(order);
    const packages = new Map(
        lines.flatMap(({ id, package: ordered }) =>
            ordered ? [[ordered.key, { id, name: ordered.name }] as const] : [],
        ),
    );
    const removedByName = Map.groupBy(order.removedDishes, (dish) => dish.name);
    return {
        lines: lines.map(lineOfOrder),
        removedDishes: removed.map(({ cents, name }) => ({
            name,
            grossCents: cents,
            sources: (removedByName.get(name) ?? []).map(({ id, amounts }) => ({
                lineId: id,
                cents: grossOf(amounts, AmountPart.Goods),
            })),
        })),
        packageDiscounts: [
            ...amounts.packages.flatMap(({ key, savingCents }) => {
                const ordered = packages.get(key);
                if (!ordered) {
                    return [];
                }
                return [
                    {
                        name: ordered.name,
                        cents: savingCents,
                        sources: [{ lineId: ordered.id, cents: savingCents }],
                    },
                ];
            }),
            { name: '', cents: looseSavingCents, sources: [] },
        ].filter(({ cents }) => cents > 0),
        coupons: amounts.coupons
            .filter(({ cents, code }) => cents > 0 && code !== POINTS_DISCOUNT)
            .map(({ cents, code }) => ({ code, cents })),
        pointsCents: amounts.total.pointsCents,
        depositCents: grossOf(amounts.rates, AmountPart.Deposit),
        rates: amounts.rates,
        total: amounts.total,
    };
}

function amountsOfChange({
    changedLines,
    rates,
    total,
}: RefundToShow): ReceiptAmounts {
    const { couponCents, packageCents, pointsCents } = total;
    const goodsCents = grossOf(rates, AmountPart.Goods);
    const isComplete =
        changedLines.length > 0 &&
        sum(changedLines.map(({ grossCents }) => grossCents)) === goodsCents;
    return {
        lines: isComplete
            ? [...changedLines]
            : [
                  {
                      lineId: null,
                      name: dutchReceipt.lowerOrder,
                      pieces: null,
                      choices: [],
                      packageName: null,
                      grossCents: goodsCents,
                  },
              ],
        removedDishes: [],
        packageDiscounts:
            packageCents === 0
                ? []
                : [{ name: '', cents: packageCents, sources: [] }],
        coupons: couponCents === 0 ? [] : [{ code: '', cents: couponCents }],
        pointsCents,
        depositCents: grossOf(rates, AmountPart.Deposit),
        rates: [...rates],
        total,
    };
}

export function amountsOfRefund(refund: RefundToShow): ReceiptAmounts {
    const { rates, shares, total } = refund;
    if (shares.length === 0) {
        return amountsOfChange(refund);
    }
    const goods = shares.filter(
        ({ amounts }) => amounts.part === AmountPart.Goods,
    );
    const coupons = addUp(
        shares.flatMap(({ amounts }) => {
            const known = amounts.coupons.filter(
                ({ code }) => code !== POINTS_DISCOUNT,
            );
            const rest =
                amounts.couponCents - sum(known.map(({ cents }) => cents));
            return [
                ...known.map(({ cents, code }) => [code, cents] as const),
                ['', rest] as const,
            ];
        }),
    );
    return {
        lines: goods.map(({ amounts, choices, name, packageName }) => ({
            name,
            lineId: amounts.lineId,
            pieces: amounts.pieces > 0 ? amounts.pieces : null,
            choices,
            packageName,
            grossCents: amounts.grossCents,
        })),
        removedDishes: [],
        packageDiscounts: addUp(
            shares.map(
                ({ amounts, packageName }) =>
                    [packageName ?? '', amounts.packageCents] as const,
            ),
        ).map(([name, cents]) => ({
            name,
            cents,
            sources: shares.flatMap(({ amounts, packageName }) =>
                (packageName ?? '') === name && amounts.packageCents !== 0
                    ? [{ lineId: amounts.lineId, cents: amounts.packageCents }]
                    : [],
            ),
        })),
        coupons: coupons.map(([code, cents]) => ({ code, cents })),
        pointsCents: total.pointsCents,
        depositCents: grossOf(rates, AmountPart.Deposit),
        rates: [...rates],
        total,
    };
}

function shownPayState({
    amounts,
    payState,
}: Pick<ReceiptOrder, 'amounts' | 'payState'>): PayState {
    return payState === PayState.ToPay && amounts.total.netCents === 0
        ? PayState.Paid
        : payState;
}

function presentOf(
    order: ReceiptOrder,
): Pick<
    Receipt,
    | 'customer'
    | 'method'
    | 'note'
    | 'openCents'
    | 'owedCents'
    | 'paidCents'
    | 'payState'
    | 'pickup'
    | 'refundedCents'
    | 'way'
> {
    const {
        amounts,
        collector,
        contact,
        method,
        note,
        openCents,
        owedCents,
        paidCents,
        pickup,
        refunds,
        way,
    } = order;
    return {
        customer: {
            name: `${contact.firstName} ${contact.lastName}`.trim(),
            phone: (collector?.phone ?? '') || contact.phone,
        },
        pickup,
        way,
        method: way === WayToPay.Cash ? null : method,
        payState: shownPayState(order),
        paidCents: Math.min(paidCents, amounts.total.netCents - openCents),
        openCents,
        owedCents,
        refundedCents: shownRefunds(refunds).refundedCents,
        note: note.trim(),
    };
}

export function buildReceipt(
    paper: ReceiptPaper,
    order: ReceiptOrder,
    amounts: ReceiptAmounts,
): Receipt {
    return {
        ...paper,
        ...presentOf(order),
        ...amounts,
        orderNumber: order.number,
        orderedAt: order.placedAt,
    };
}

export function withPresent(receipt: Receipt, order: ReceiptOrder): Receipt {
    if (receipt.kind === DocumentKind.RefundReceipt) {
        return receipt;
    }
    const isErased = receipt.customer?.name === dutchReceipt.erased;
    return {
        ...receipt,
        ...presentOf(order),
        ...(isErased && { customer: receipt.customer, note: receipt.note }),
    };
}

export function withoutPerson(receipt: Receipt): Receipt {
    return { ...receipt, customer: null, note: '' };
}

export function forgetPersonOf(receipt: Receipt): Receipt {
    const erased = dutchReceipt.erased;
    return {
        ...receipt,
        customer:
            receipt.customer === null ? null : { name: erased, phone: erased },
        note: '',
    };
}

function sameLine({
    choices,
    name,
    packageName,
}: Receipt['lines'][number]): string {
    return JSON.stringify([
        name,
        packageName,
        choices.map(({ groupTitle, label }) => [groupTitle, label]),
    ]);
}

type ReceiptDishes = Pick<Receipt, 'lines' | 'removedDishes'>;

export function linesOfChange(
    before: ReceiptDishes,
    after: ReceiptDishes,
): Receipt['lines'] {
    function linesOf({ lines, removedDishes }: ReceiptDishes) {
        const result = [...lines];
        for (const { name, grossCents, sources } of removedDishes) {
            if (
                sources.length > 0 &&
                sum(sources.map(({ cents }) => cents)) !== grossCents
            ) {
                return null;
            }
            const parts =
                sources.length > 0
                    ? sources
                    : [{ lineId: null, cents: grossCents }];
            for (const { lineId, cents } of parts) {
                if (cents === 0) {
                    continue;
                }
                const original = before.lines.find(
                    (line) => lineId !== null && line.lineId === lineId,
                );
                const matches = original
                    ? [original]
                    : before.lines.filter(
                          (line) =>
                              line.name === name &&
                              (lineId === null || line.lineId === null),
                      );
                if (matches.length > 1) {
                    return null;
                }
                result.push({
                    choices: [],
                    packageName: null,
                    ...matches[0],
                    lineId: matches[0] ? matches[0].lineId : lineId,
                    grossCents: cents,
                    name,
                    pieces: null,
                });
            }
        }
        return result;
    }
    const previous = linesOf(before);
    const current = linesOf(after);
    if (!previous || !current) {
        return [];
    }
    const all = [
        ...previous.map((line) => ({ line, sign: 1 })),
        ...current.map((line) => ({ line, sign: -1 })),
    ];
    const known = new Set(
        previous.flatMap(({ lineId }) => (lineId === null ? [] : [lineId])),
    );
    const kept = new Set(
        current.flatMap(({ lineId }) =>
            lineId !== null && known.has(lineId) ? [lineId] : [],
        ),
    );
    const groups = Map.groupBy(all, ({ line }) =>
        line.lineId !== null && kept.has(line.lineId)
            ? JSON.stringify([line.lineId, sameLine(line)])
            : sameLine(line),
    );
    return [...groups.values()].flatMap((group) => {
        const total = (of: (line: Receipt['lines'][number]) => number) =>
            sum(group.map(({ line, sign }) => sign * of(line)));
        const grossCents = total((line) => line.grossCents);
        const pieces = total((line) => line.pieces ?? 0);
        const [first] = group;
        return first === undefined || (grossCents === 0 && pieces === 0)
            ? []
            : [
                  {
                      ...first.line,
                      lineId: group.every(
                          ({ line }) => line.lineId === first.line.lineId,
                      )
                          ? first.line.lineId
                          : null,
                      grossCents,
                      pieces: pieces > 0 ? pieces : null,
                  },
              ];
    });
}
