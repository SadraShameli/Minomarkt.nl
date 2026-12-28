import type {
    AdminProduct,
    AdminProductCategory,
    AdminProductTag,
} from '@medusajs/framework/types';
import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';

import LocalAddresses from '~/admin/widgets/local-addresses';

type Thing = AdminProduct | AdminProductCategory | AdminProductTag;

const READING = '/admin/shop/local-addresses';

function show(thing: object): ReturnType<typeof showWithShop> {
    return showWithShop(
        <>
            <LocalAddresses data={{ id: 'thing_1', ...thing } as Thing} />
            <p>ready</p>
        </>,
        () => ({}),
    );
}

it.each([
    { kind: 'dish', thing: { handle: 'soep', type: null } },
    { kind: 'package', thing: { handle: 'feest', type: { value: 'pakket' } } },
    { kind: 'category', thing: { handle: 'pizza', is_active: true } },
    { kind: 'tag', thing: { value: 'Nieuw' } },
])('asks for the addresses of a $kind', async ({ kind, thing }) => {
    const asked = show(thing);
    await waitFor(() =>
        expect(asked.map(({ address }) => address)).toContain(
            `${READING}/${kind}/thing_1`,
        ),
    );
});

it('asks nothing for a product that only holds prices', async () => {
    const asked = show({ handle: 'keuzes', type: null });
    expect(await screen.findByText('ready')).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(asked.filter(({ address }) => address.startsWith(READING))).toEqual(
        [],
    );
});
