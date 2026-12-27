import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import {
    paidBack,
    type ShownSums,
    shownSums,
} from '@minomarkt/shared/shown-sums';
import { AmountPart, RefundPurpose } from '@minomarkt/shared/values/order';

import { refundSums } from './order-state';

export interface OrderedDish {
    readonly line: OrderLine;
    readonly pieces: number;
    readonly totalCents: Cents;
}

export interface OrderedCopies {
    readonly copies: number;
    readonly dishes: readonly OrderedDish[];
    readonly key: string;
    readonly name: string;
    readonly savingCents: Cents;
    readonly totalCents: Cents;
}

export type OrderEntry = OrderedDish | OrderedCopies;

export interface OrderSums extends ShownSums {
    readonly coupons: OrderView['amounts']['coupons'];
    readonly differenceBackCents: Cents;
    readonly differenceOnItsWayCents: Cents;
    readonly deposit: { readonly cents: Cents; readonly isInside: boolean };
    readonly pointsCents: Cents;
    readonly refundOnItsWayCents: Cents;
    readonly refundedCents: Cents;
    readonly totalCents: Cents;
    readonly vat: readonly { readonly cents: Cents; readonly rate: number }[];
}

interface Copy {
    readonly key: string;
    readonly lines: readonly OrderLine[];
    readonly savingCents: Cents;
}

type Contents = Pick<OrderView, 'amounts' | 'lines'>;

function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

function goodsOf({ amounts }: OrderLine): Cents {
    return sum(
        amounts
            .filter(({ part }) => part === AmountPart.Goods)
            .map(({ grossCents }) => grossCents),
    );
}

function dishOf(line: OrderLine, copies = 1): OrderedDish {
    return {
        line,
        pieces: line.pieces * copies,
        totalCents: goodsOf(line) * copies,
    };
}

function savingOf({ packages }: Contents['amounts'], key: string): Cents {
    return packages.find((saved) => saved.key === key)?.savingCents ?? 0;
}

function identityOf({ lines, savingCents }: Copy): string {
    const dishes = lines.map(({ choices, dishId, name, pieceCents, pieces }) =>
        JSON.stringify([
            dishId ?? name,
            pieces,
            pieceCents,
            choices.map(({ choiceId, label }) => choiceId ?? label),
        ]),
    );
    const ordered = lines[0]?.package;
    return JSON.stringify([
        ordered?.packageId ?? ordered?.name,
        savingCents,
        dishes.toSorted(),
    ]);
}

function joinCopies(copies: readonly Copy[]): OrderedCopies | null {
    const [first] = copies;
    const ordered = first?.lines[0]?.package;
    if (first === undefined || !ordered) {
        return null;
    }
    const savingCents = first.savingCents * copies.length;
    const dishes = first.lines.map((line) => dishOf(line, copies.length));
    return {
        copies: copies.length,
        dishes,
        key: first.key,
        name: ordered.name,
        savingCents,
        totalCents:
            sum(dishes.map(({ totalCents }) => totalCents)) - savingCents,
    };
}

export function isPackage(entry: OrderEntry): entry is OrderedCopies {
    return 'dishes' in entry;
}

export function orderEntries(view: Contents): OrderEntry[] {
    const { amounts } = view;
    const lines = view.lines.filter(({ pieces }) => pieces > 0);
    const copies = new Map<string, Copy>();
    for (const line of lines) {
        const key = line.package?.key;
        if (key !== undefined) {
            copies.set(key, {
                key,
                lines: [...(copies.get(key)?.lines ?? []), line],
                savingCents: savingOf(amounts, key),
            });
        }
    }
    const groups = Map.groupBy(copies.values(), identityOf);
    const firstCopies = new Map(
        [...groups.values()].flatMap((group) => {
            const joined = joinCopies(group);
            return joined === null ? [] : [[joined.key, joined] as const];
        }),
    );
    return lines.flatMap((line): OrderEntry[] => {
        const key = line.package?.key;
        if (key === undefined) {
            return [dishOf(line)];
        }
        const joined = firstCopies.get(key);
        firstCopies.delete(key);
        return joined === undefined ? [] : [joined];
    });
}

export function vatPerRate({ rates }: Contents['amounts']): OrderSums['vat'] {
    const perRate = new Map<number, Cents>();
    for (const { vatCents, vatRate } of rates) {
        perRate.set(vatRate, (perRate.get(vatRate) ?? 0) + vatCents);
    }
    return [...perRate]
        .map(([rate, cents]) => ({ cents, rate }))
        .filter(({ cents }) => cents !== 0)
        .toSorted((one, other) => one.rate - other.rate);
}

export function orderSums(view: OrderView): OrderSums {
    const { amounts } = view;
    const { depositCents, total } = amounts;
    const { onItsWay } = refundSums(view);
    const { onItsWay: differenceOnItsWayCents } = refundSums({
        ...view,
        refunds: view.refunds.filter(
            ({ purpose }) => purpose === RefundPurpose.Difference,
        ),
    });
    return {
        ...shownSums(view),
        coupons: amounts.coupons,
        differenceBackCents: paidBack(view.refunds, RefundPurpose.Difference),
        differenceOnItsWayCents,
        deposit: {
            cents: depositCents,
            isInside: amounts.lines.every(
                ({ part }) => part !== AmountPart.Deposit,
            ),
        },
        pointsCents: total.pointsCents,
        refundOnItsWayCents: onItsWay - differenceOnItsWayCents,
        refundedCents: paidBack(view.refunds, RefundPurpose.Order),
        totalCents: total.netCents,
        vat: vatPerRate(amounts),
    };
}
