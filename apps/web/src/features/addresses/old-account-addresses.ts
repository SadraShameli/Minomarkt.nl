import type { Redirect } from 'next/dist/lib/load-custom-routes';

const PATHS: readonly (readonly [string, string])[] = [
    ['/account/orders', '/account/bestellingen/'],
    ['/account/edit-account', '/account/bewerken/'],
    ['/account/edit-address/:kind*', '/account/adres/'],
    ['/account/lost-password', '/account/wachtwoord-vergeten/'],
    [
        String.raw`/account/view-order/:number(\d{1,12})`,
        '/account/bestelgegevens/:number/',
    ],
    ['/account/view-order/:other*', '/account/bestellingen/'],
];

export const OLD_ACCOUNT_ADDRESSES: Redirect[] = [
    ...PATHS.map(([source, destination]) => ({
        destination,
        permanent: true,
        source,
    })),
    {
        destination: '/account/opnieuw/?key=:key&order=:order',
        has: [
            { key: 'action', type: 'query', value: 'mino_reorder' },
            {
                key: 'order_id',
                type: 'query',
                value: String.raw`(?<order>\d{1,12})`,
            },
            { key: 'key', type: 'query' },
        ],
        permanent: true,
        source: '/wp-admin/admin-post.php',
    },
];
