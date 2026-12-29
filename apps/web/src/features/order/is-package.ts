import type { OrderedCopies, OrderEntry, ShownLine } from './order-contents';

export function isPackage<Line extends ShownLine>(
    entry: OrderEntry<Line>,
): entry is OrderedCopies<Line> {
    return 'dishes' in entry;
}
