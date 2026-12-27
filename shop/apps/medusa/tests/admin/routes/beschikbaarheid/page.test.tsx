import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AvailabilityPage from '../../../../src/admin/routes/beschikbaarheid/page.tsx';
import type { AvailabilityItem } from '../../../../src/workflows/catalogue/availability.ts';
import { showWithShop } from '../../components/coupons/show.tsx';

vi.mock('../../../../src/admin/lib/live.ts', () => ({ useLive: vi.fn() }));

const ADDRESS = '/admin/shop/availability';

const SOUP: AvailabilityItem = {
    id: 'prod_soup',
    kind: 'dish',
    name: 'Verzonnen soep',
    offBy: null,
    offSince: null,
    offUntil: null,
    place: null,
    state: 'on',
    stock: null,
};

const SAUCE: AvailabilityItem = {
    ...SOUP,
    id: 'choice_sauce',
    kind: 'choice',
    name: 'Verzonnen saus',
    offBy: 'Noor',
    offSince: '2027-01-09T12:00:00.000Z',
    offUntil: '2027-01-09T23:00:00.000Z',
    place: 'Sauzen',
    state: 'off_until_tomorrow',
};

let deliveryUrl: string;
let off: AvailabilityItem[];

function show(refusal?: object) {
    return showWithShop(
        <AvailabilityPage />,
        (address, { method = 'GET' }) => {
            if (method !== 'GET') {
                return refusal === undefined
                    ? SOUP
                    : Response.json(refusal, { status: 409 });
            }
            const words = new URL(address, 'https://winkel.example.test')
                .searchParams.get('words');
            return {
                deliveryUrl,
                found: words === 'soep' ? [SOUP] : [],
                off,
            };
        },
        'staff',
    );
}

function buttonOf(name: string, action: string): HTMLElement {
    return within(screen.getByRole('group', { name })).getByRole('button', {
        name: `dish.stock.actions.${action}`,
    });
}

async function search(words: string): Promise<void> {
    fireEvent.change(await screen.findByRole('searchbox'), {
        target: { value: words },
    });
}

beforeEach(() => {
    deliveryUrl = 'https://bezorgen.example.test/';
    off = [SAUCE];
});

describe('what is off', () => {
    it('says who did it, since when, until when, and reminds', async () => {
        show();
        const list = await screen.findByRole('list', {
            name: 'availability.off',
        });
        for (const text of [
            'Verzonnen saus',
            'availability.kinds.choice',
            'dish.stock.offSinceBy',
            'dish.stock.onAgain',
        ]) {
            expect(within(list).getByText(text)).toBeDefined();
        }
        expect(
            screen
                .getByRole('link', { name: 'dish.stock.openDelivery' })
                .getAttribute('href'),
        ).toBe('https://bezorgen.example.test/');
    });

    it('reminds without a link when the settings have no address', async () => {
        deliveryUrl = '';
        show();
        expect(await screen.findByText('dish.stock.delivery')).toBeDefined();
        expect(
            screen.queryByRole('link', { name: 'dish.stock.openDelivery' }),
        ).toBeNull();
    });

    it('names a dish without stock that nobody switched off', async () => {
        off = [{ ...SOUP, stock: 0 }];
        show();
        expect(await screen.findByText('dish.stock.soldOut')).toBeDefined();
        expect(screen.getByText('dish.stock.noneLeft')).toBeDefined();
        expect(screen.queryByText('dish.stock.offSinceBy')).toBeNull();
    });

    it('says that everything is on', async () => {
        off = [];
        show();
        expect(await screen.findByText('availability.allOn')).toBeDefined();
        expect(
            screen.queryByRole('link', { name: 'dish.stock.openDelivery' }),
        ).toBeNull();
    });
});

describe('switching', () => {
    it('sends the state that was seen', async () => {
        const asked = show();
        await search('soep');
        await screen.findByText('Verzonnen soep');
        fireEvent.click(buttonOf('Verzonnen soep', 'off_until_tomorrow'));
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: ADDRESS,
                body: {
                    id: 'prod_soup',
                    seen: 'on',
                    wanted: 'off_until_tomorrow',
                },
                method: 'POST',
            }),
        );
    });

    it('reads again when someone else was first', async () => {
        const asked = show({
            code: 'already_done',
            values: { at: null, person: 'Noor', start: null, state: 'on' },
        });
        await screen.findByText('Verzonnen saus');
        const before = asked.length;
        off = [];
        fireEvent.click(buttonOf('Verzonnen saus', 'on'));
        expect(await screen.findByText('availability.allOn')).toBeDefined();
        expect(asked.length).toBeGreaterThan(before + 1);
    });
});

describe('the search', () => {
    it('says when no name matches', async () => {
        show();
        await search('verzinsel');
        expect(await screen.findByText('availability.notFound')).toBeDefined();
    });
});
