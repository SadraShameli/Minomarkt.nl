import { ORDER_EXAMPLES } from '~/features/order/order-examples';

const LINK = 'flex min-h-touch items-center font-bold link-line-always';

export function OrdersExample() {
    return (
        <ul className="grid gap-x-space-28 gap-y-1 desktop:grid-cols-3">
            {ORDER_EXAMPLES.map(({ name, row }, place) => (
                <li key={name}>
                    {row}: {name}
                    <span className="flex gap-x-space-20">
                        <a
                            className={LINK}
                            href={`/onderdelen/bestelling/${place}/`}
                        >
                            Bestelling
                        </a>
                        <a
                            className={LINK}
                            href={`/onderdelen/betalen/${place}/`}
                        >
                            Betalen
                        </a>
                    </span>
                </li>
            ))}
        </ul>
    );
}
