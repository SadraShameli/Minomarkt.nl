import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import {
    type ShownRefunds,
    shownRefunds,
    type ShownSums,
    shownSums,
} from '@minomarkt/shared/shown-sums';
import { AmountPart } from '@minomarkt/shared/values/order';

export type ShownLine = Pick<
    OrderLine,
    | 'address'
    | 'choices'
    | 'id'
    | 'localAddress'
    | 'name'
    | 'photo'
    | 'pieceCents'
    | 'unit'
>;

export interface OrderedDish<Line extends ShownLine = OrderLine> {
    readonly line: Line;
    readonly pieces: number;
    readonly totalCents: Cents;
}

export interface OrderedCopies<Line extends ShownLine = OrderLine> {
    readonly copies: number;
    readonly dishes: readonly OrderedDish<Line>[];
    readonly key: string;
    readonly name: string;
    readonly savingCents: Cents;
    readonly totalCents: Cents;
}

export type OrderEntry<Line extends ShownLine = OrderLine> =
    OrderedCopies<Line> | OrderedDish<Line>;

export interface OrderSums extends ShownRefunds, ShownSums {
    readonly coupons: readonly {
        readonly cents: Cents;
        readonly code: string;
    }[];
    readonly deposit: { readonly cents: Cents; readonly isInside: boolean };
    readonly owedCents: Cents;
    readonly pointsCents: Cents;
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
    const groups = new Map<string, Copy[]>();
    for (const copy of copies.values()) {
        const identity = identityOf(copy);
        groups.set(identity, [...(groups.get(identity) ?? []), copy]);
    }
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
    return {
        ...shownSums(view),
        ...shownRefunds(view.refunds),
        coupons: amounts.coupons.map(({ cents, code }) => ({ cents, code })),
        deposit: {
            cents: depositCents,
            isInside: amounts.lines.every(
                ({ part }) => part !== AmountPart.Deposit,
            ),
        },
        owedCents: view.owedCents,
        pointsCents: total.pointsCents,
        totalCents: total.netCents,
        vat: vatPerRate(amounts),
    };
}
