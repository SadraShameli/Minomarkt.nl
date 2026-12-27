import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState, PayState, WayToPay } from '@minomarkt/shared/values/order';

export function inventShort(
    number: number,
    [day, start, end]: readonly [string, string, string] = [
        '2027-01-09',
        '18:00',
        '18:15',
    ],
    values: Partial<OrderInShort> = {},
): OrderInShort {
    return {
        customerNote: '',
        dishes: [],
        hasStaffNote: false,
        id: `order_${number}`,
        method: null,
        name: 'Anna Voorbeeld',
        number: String(number),
        payState: PayState.ToPay,
        phone: '+31612345678',
        pickup: { day, end, start },
        placedAt: '2027-01-08T10:00:00.000Z',
        state: OrderState.Received,
        toCollectCents: 1090,
        totalCents: 1090,
        way: WayToPay.Cash,
        ...values,
    };
}
