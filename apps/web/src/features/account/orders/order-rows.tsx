import { OrderCard } from './order-card';
import type { ShownOrder } from './shown-orders';

export function OrderRows({
    orders,
    pickupLabel,
}: {
    readonly orders: readonly ShownOrder[];
    readonly pickupLabel: string;
}) {
    return (
        <ul className="grid min-h-(--list-lowest) content-start gap-space-11-12">
            {orders.map((order) => (
                <OrderCard
                    key={order.number}
                    order={order}
                    pickupLabel={pickupLabel}
                />
            ))}
        </ul>
    );
}
