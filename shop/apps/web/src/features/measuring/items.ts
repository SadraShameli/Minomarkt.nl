import type {
    CartLine,
    CartPackage,
    CartView,
} from '@minomarkt/shared/shapes/cart';
import type { DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';

import { divideAmount } from '@minomarkt/money';

const PACKAGE_START = 'bundle_';

type MeasuredDish = Pick<
    DishCard,
    'googleId' | 'name' | 'offer' | 'priceCents'
>;
type MeasuredPackage = Pick<Package, 'googleId' | 'name' | 'priceCents'>;
type MeasuredLine = Pick<
    CartLine,
    'googleId' | 'name' | 'pieceCents' | 'pieces'
>;
type MeasuredCartPackage = Pick<
    CartPackage,
    'googleId' | 'name' | 'pieces' | 'totalCents'
>;
export type MeasuredCart = {
    readonly lines: readonly MeasuredLine[];
    readonly packages: readonly MeasuredCartPackage[];
    readonly amounts: {
        readonly total: Pick<CartView['amounts']['total'], 'netCents'>;
    };
};

export function dishItem(dish: MeasuredDish, quantity = 1): MeasuredItem {
    return {
        googleId: dish.googleId,
        name: dish.name,
        priceCents: dish.offer?.priceCents ?? dish.priceCents ?? 0,
        quantity,
    };
}

export function packageItem(
    offered: MeasuredPackage,
    quantity = 1,
): MeasuredItem {
    return {
        googleId: `${PACKAGE_START}${offered.googleId}`,
        name: offered.name,
        priceCents: offered.priceCents ?? 0,
        quantity,
    };
}

export function cartLineItem(
    line: MeasuredLine,
    quantity = line.pieces,
): MeasuredItem {
    return {
        googleId: line.googleId,
        name: line.name,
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
        name: ordered.name,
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
