import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { readBody } from '@minomarkt/medusa/tests/admin/pretend-shop';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { VersionList } from '~/admin/components/catalogue/version-list';

const versions = Array.from({ length: 7 }, (_, index) => ({
    fields: index === 0 ? ['price_cents'] : [],
    id: `catver_${7 - index}`,
    number: 7 - index,
    person: index === 0 ? { id: 'staff_1', name: 'Invented Owner' } : null,
    time: `2027-01-0${7 - index}T10:00:00.000Z`,
}));

const restore = vi.fn<(address: string, body: unknown) => unknown>();

beforeEach(() => {
    restore.mockReset().mockReturnValue({
        fields: ['term_ids'],
        gone: [{ id: 'dishterm_1', kind: 'term', name: 'Noten' }],
        productId: 'prod_1',
    });
});

function show(): void {
    showWithShop(<VersionList productId="prod_1" />, (address, request) =>
        request.method === 'POST'
            ? restore(address, readBody(request))
            : { versions },
    );
}

it('shows the newest, and all of them when asked', async () => {
    show();
    expect(await screen.findByText('Invented Owner')).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'versions.all' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
    expect(
        screen.getAllByRole('button', { name: 'versions.restore' }),
    ).toHaveLength(6);
});

it('restores with the version that was seen and names what is gone', async () => {
    show();
    const [second] = await screen.findAllByRole('button', {
        name: 'versions.restore',
    });
    if (!second) {
        throw new Error('There is no earlier version.');
    }
    fireEvent.click(second);
    await waitFor(() =>
        expect(restore).toHaveBeenCalledWith(
            '/admin/shop/versions/catver_6/restore',
            { version: 'catver_7' },
        ),
    );
    expect(await screen.findByText('versions.kinds.term: Noten')).toBeDefined();
});
