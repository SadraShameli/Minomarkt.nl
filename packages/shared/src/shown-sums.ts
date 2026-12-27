import type { Cents } from './shapes/basics.ts';
import type { OrderView } from './shapes/order.ts';
import { OPEN_REFUNDS, REFUNDS_GONE_BACK } from './values/order-steps.ts';
import { AmountPart, RefundPurpose, RefundState } from './values/order.ts';

export type OrderToShow = Pick<
    OrderView,
    'amounts' | 'lines' | 'removedDishes'
>;

export interface ShownSums {
    readonly looseSavingCents: Cents;
    readonly removed: readonly {
        readonly cents: Cents;
        readonly name: string;
    }[];
    readonly subtotalCents: Cents;
}

function goodsOf(amounts: OrderToShow['amounts']['lines']): Cents {
    return amounts
        .filter(({ part }) => part === AmountPart.Goods)
        .reduce((sum, { grossCents }) => sum + grossCents, 0);
}

export function shownSums({
    amounts,
    lines,
    removedDishes,
}: OrderToShow): ShownSums {
    const keys = new Set(lines.map((line) => line.package?.key));
    const savedInPackages = amounts.packages
        .filter(({ key }) => keys.has(key))
        .reduce((sum, { savingCents }) => sum + savingCents, 0);
    const removed = new Map<string, Cents>();
    for (const { amounts: own, name } of removedDishes) {
        removed.set(name, (removed.get(name) ?? 0) + goodsOf(own));
    }
    const removedCents = [...removed.values()].reduce(
        (sum, cents) => sum + cents,
        0,
    );
    return {
        looseSavingCents: amounts.total.packageCents - savedInPackages,
        removed: [...removed]
            .map(([name, cents]) => ({ cents, name }))
            .filter(({ cents }) => cents > 0),
        subtotalCents: goodsOf(amounts.lines) - removedCents - savedInPackages,
    };
}

type RefundToShow = Pick<
    OrderView['refunds'][number],
    'amountCents' | 'purpose' | 'state'
> & { readonly ofReturnedPayment?: boolean };

export interface ShownRefunds {
    readonly differenceBackCents: Cents;
    readonly differenceOnItsWayCents: Cents;
    readonly refundedCents: Cents;
    readonly refundOnItsWayCents: Cents;
}

export function shownRefunds(refunds: readonly RefundToShow[]): ShownRefunds {
    const sumOf = (
        wanted: RefundPurpose,
        ...states: readonly RefundState[]
    ): Cents =>
        refunds
            .filter(
                ({ ofReturnedPayment, purpose, state }) =>
                    ofReturnedPayment !== true &&
                    purpose === wanted &&
                    states.includes(state),
            )
            .reduce((sum, { amountCents }) => sum + amountCents, 0);
    return {
        differenceBackCents: sumOf(RefundPurpose.Difference, RefundState.Done),
        differenceOnItsWayCents: sumOf(
            RefundPurpose.Difference,
            ...OPEN_REFUNDS,
            RefundState.AtMollie,
        ),
        refundedCents: sumOf(RefundPurpose.Order, ...REFUNDS_GONE_BACK),
        refundOnItsWayCents: sumOf(RefundPurpose.Order, ...OPEN_REFUNDS),
    };
}
