import type {
    AmountColumns,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    AmountPart,
    DocumentKind,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { connectorData, type ReceiptContent } from './connector-data.ts';
import { RECEIPT_TEXTS } from './texts.ts';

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
    | 'payState'
    | 'pickup'
    | 'placedAt'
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
        name: line.name,
        pieces: line.pieces,
        choices: line.choices,
        packageName: line.package?.name ?? null,
        grossCents: grossOf(line.amounts, AmountPart.Goods),
    };
}

export function amountsOfOrder({
    amounts,
    lines,
}: Pick<ReceiptOrder, 'amounts' | 'lines'>): ReceiptAmounts {
    const names = new Map(
        lines.flatMap(({ package: ordered }) =>
            ordered === null ? [] : [[ordered.key, ordered.name] as const],
        ),
    );
    return {
        lines: lines.map(lineOfOrder),
        packageDiscounts: amounts.packages
            .filter(({ savingCents }) => savingCents > 0)
            .map(({ key, savingCents }) => ({
                name: names.get(key) ?? '',
                cents: savingCents,
            })),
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
                      name: RECEIPT_TEXTS.lowerOrder,
                      pieces: null,
                      choices: [],
                      packageName: null,
                      grossCents: goodsCents,
                  },
              ],
        packageDiscounts:
            packageCents === 0 ? [] : [{ name: '', cents: packageCents }],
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
            pieces: amounts.pieces > 0 ? amounts.pieces : null,
            choices,
            packageName,
            grossCents: amounts.grossCents,
        })),
        packageDiscounts: addUp(
            shares.map(
                ({ amounts, packageName }) =>
                    [packageName ?? '', amounts.packageCents] as const,
            ),
        ).map(([name, cents]) => ({ name, cents })),
        coupons: coupons.map(([code, cents]) => ({ code, cents })),
        pointsCents: total.pointsCents,
        depositCents: grossOf(rates, AmountPart.Deposit),
        rates: [...rates],
        total,
    };
}

function shownPayState({
    openCents,
    payState,
}: Pick<ReceiptOrder, 'openCents' | 'payState'>): PayState {
    return payState === PayState.ToPay && openCents <= 0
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
    | 'paidCents'
    | 'payState'
    | 'pickup'
    | 'way'
> {
    const {
        amounts,
        collector,
        contact,
        method,
        note,
        openCents,
        pickup,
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
        paidCents: amounts.total.netCents - openCents,
        openCents,
        note: note.trim(),
    };
}

export function finishReceipt(content: ReceiptContent): Receipt {
    return { ...content, data: connectorData(content) };
}

export function buildReceipt(
    paper: ReceiptPaper,
    order: ReceiptOrder,
    amounts: ReceiptAmounts,
): Receipt {
    return finishReceipt({
        ...paper,
        ...presentOf(order),
        ...amounts,
        orderNumber: order.number,
        orderedAt: order.placedAt,
    });
}

export function withPresent(receipt: Receipt, order: ReceiptOrder): Receipt {
    if (receipt.kind === DocumentKind.RefundReceipt) {
        return receipt;
    }
    const isErased = receipt.customer?.name === RECEIPT_TEXTS.erased;
    return finishReceipt({
        ...receipt,
        ...presentOf(order),
        ...(isErased ? { customer: receipt.customer, note: receipt.note } : {}),
    });
}

export function withoutPerson(receipt: Receipt): Receipt {
    return finishReceipt({ ...receipt, customer: null, note: '' });
}

export function forgetPersonOf(receipt: Receipt): Receipt {
    const erased = RECEIPT_TEXTS.erased;
    return finishReceipt({
        ...receipt,
        customer:
            receipt.customer === null ? null : { name: erased, phone: erased },
        note: '',
    });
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

export function linesOfChange(
    before: Pick<Receipt, 'lines'>,
    after: Pick<Receipt, 'lines'>,
): Receipt['lines'] {
    const all = [
        ...before.lines.map((line) => ({ line, sign: 1 })),
        ...after.lines.map((line) => ({ line, sign: -1 })),
    ];
    const groups = Map.groupBy(all, ({ line }) => sameLine(line));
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
                      grossCents,
                      pieces: pieces > 0 ? pieces : null,
                  },
              ];
    });
}
