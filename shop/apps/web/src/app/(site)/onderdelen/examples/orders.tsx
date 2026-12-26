import { ORDER_EXAMPLES } from '~/features/order/order-examples';

export function OrdersExample() {
    return (
        <ul className="grid gap-x-space-28 gap-y-1 desktop:grid-cols-3">
            {ORDER_EXAMPLES.map(({ name, row }, place) => (
                <li key={name}>
                    <a
                        className="flex min-h-touch w-fit items-center font-bold"
                        href={`/onderdelen/bestelling/${place}/`}
                    >
                        <span className="link-line">
                            {row}: {name}
                        </span>
                    </a>
                </li>
            ))}
        </ul>
    );
}
