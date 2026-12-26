import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartLine,
    CartPackage,
    CartView,
} from '@minomarkt/shared/shapes/cart';

export type CartEntry =
    | { readonly id: Id; readonly line: CartLine }
    | { readonly id: Id; readonly ordered: CartPackage };

type Contents = Pick<CartView, 'lines' | 'packages'>;

function positionOf(entry: CartEntry): number {
    return 'line' in entry ? entry.line.position : entry.ordered.position;
}

export function cartEntries({ lines, packages }: Contents): CartEntry[] {
    return [
        ...lines.map((line) => ({ id: line.id, line })),
        ...packages.map((ordered) => ({ id: ordered.key, ordered })),
    ].toSorted((one, other) => positionOf(one) - positionOf(other));
}

function idsOf(cart: Contents | null): Id[] {
    return cart === null ? [] : cartEntries(cart).map(({ id }) => id);
}

export function neighbourOf(
    removedId: Id,
    before: Contents | null,
    after: Contents | null,
): Id | null {
    const known = idsOf(before);
    const left = new Set(idsOf(after));
    const place = known.indexOf(removedId);
    const inOrder = [
        ...known.slice(place + 1),
        ...known.slice(0, place).toReversed(),
    ];
    return inOrder.find((id) => left.has(id)) ?? null;
}

export function restoredEntry(
    removedKey: Id,
    before: Pick<CartView, 'removed'> | null,
    after: CartView | null,
): Id | null {
    const removed = before?.removed.find(({ key }) => key === removedKey);
    if (removed === undefined || after === null) {
        return null;
    }
    const sameName = cartEntries(after).filter(
        (entry) =>
            ('line' in entry ? entry.line : entry.ordered).name ===
            removed.name,
    );
    const back =
        sameName.find((entry) => positionOf(entry) === removed.position) ??
        sameName[0];
    return back?.id ?? null;
}
