import {
    divideAmount,
    lowestPrice,
    pricesOfPieces,
} from '@minomarkt/money';
import type {
    CartLine,
    CartPackage,
    CartView,
} from '@minomarkt/shared/shapes/cart';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';

const PACKAGE_START = 'bundle_';

type MeasuredDish = Pick<
    DishCard,
    | 'googleId'
    | 'googleName'
    | 'name'
    | 'offer'
    | 'priceCents'
    | 'requiredCents'
>;
type MeasuredLine = Pick<
    CartLine,
    'googleId' | 'googleName' | 'name' | 'pieceCents' | 'pieces'
>;
type MeasuredCartPackage = Pick<
    CartPackage,
    'googleId' | 'googleName' | 'name' | 'pieces' | 'totalCents'
>;
export type MeasuredCart = {
    readonly lines: readonly (MeasuredLine & Pick<CartLine, 'id'>)[];
    readonly packages: readonly MeasuredCartPackage[];
    readonly amounts: {
        readonly lines: readonly Pick<
            CartView['amounts']['lines'][number],
            'lineId' | 'netCents'
        >[];
        readonly total: Pick<CartView['amounts']['total'], 'netCents'>;
    };
};

export function dishItem(dish: MeasuredDish, quantity = 1): MeasuredItem {
    return {
        googleId: dish.googleId,
        name: dish.googleName ?? dish.name,
        priceCents: lowestPrice(dish) ?? 0,
        quantity,
    };
}

export function cartLineItem(
    line: MeasuredLine,
    quantity = line.pieces,
): MeasuredItem {
    return {
        googleId: line.googleId,
        name: line.googleName ?? line.name,
        priceCents: line.pieceCents,
        quantity,
    };
}

export function cartPackageItem(
    ordered: MeasuredCartPackage,
    quantity = ordered.pieces,
): MeasuredItem {
    const [priceCents = 0] = divideAmount(
        ordered.totalCents,
        Array.from({ length: ordered.pieces }, () => 1),
    );
    return {
        googleId: `${PACKAGE_START}${ordered.googleId}`,
        name: ordered.googleName ?? ordered.name,
        priceCents,
        quantity,
    };
}

export function cartItems(cart: MeasuredCart): MeasuredItem[] {
    return [
        ...cart.lines.map((line) => cartLineItem(line)),
        ...cart.packages.map((ordered) => cartPackageItem(ordered)),
    ];
}

function withPrices(item: MeasuredItem, cents: number): MeasuredItem[] {
    return pricesOfPieces(cents, item.quantity).map((same) => ({
        ...item,
        priceCents: same.cents,
        quantity: same.pieces,
    }));
}

export function basketItems({
    amounts,
    lines,
    packages,
}: MeasuredCart): MeasuredItem[] {
    const paidOn = (id: string): number =>
        amounts.lines
            .filter(({ lineId }) => lineId === id)
            .reduce((sum, { netCents }) => sum + netCents, 0);
    const paidOnLines = lines.reduce((sum, { id }) => sum + paidOn(id), 0);
    const perPackage =
        packages.length === 0
            ? []
            : divideAmount(
                  amounts.total.netCents - paidOnLines,
                  packages.map(({ totalCents }) => totalCents),
              );
    return [
        ...lines.flatMap((line) =>
            withPrices(cartLineItem(line), paidOn(line.id)),
        ),
        ...packages.flatMap((ordered, place) =>
            withPrices(cartPackageItem(ordered), perPackage[place] ?? 0),
        ),
    ];
}
