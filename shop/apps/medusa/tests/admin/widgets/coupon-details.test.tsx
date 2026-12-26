import type { AdminPromotion } from '@medusajs/framework/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CouponDetails from '../../../src/admin/widgets/coupon-details.tsx';

const { askShop, run, staff } = vi.hoisted(() => ({
    askShop: vi.fn(),
    run: vi.fn(),
    staff: { isOwner: true, isPending: false },
}));

vi.mock('../../../src/admin/components/access/ask-shop.ts', () => ({
    askShop,
}));
vi.mock('../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));
vi.mock(
    '../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({ useConfirmedAction: () => ({ isRunning: false, run }) }),
);

const COUPON = {
    conditions: ['Keer per persoon: 1.'],
    coupon: {
        code: 'VERZONNEN10',
        conditions: {
            allowedEmails: [],
            maximumCents: null,
            maximumPieces: null,
            minimumCents: null,
            notCategoryIds: [],
            notDishIds: [],
            notWithOffers: false,
            onlyCategoryIds: [],
            onlyDishIds: [],
            standsAlone: false,
            timesInTotal: null,
            timesPerPerson: 1,
        },
        discount: { kind: 'percent', percentHundredths: 1000 },
        endsOn: null,
        isWelcome: false,
        note: '',
        startsOn: null,
    },
    discount: '10%',
    id: 'promo_1',
    isUsed: false,
    isWelcomeNow: false,
    madeAt: '2027-01-09T12:00:00.000Z',
    state: 'active',
    used: 0,
    uses: [],
    usesTotal: 0,
};

function show(changes: object = {}): void {
    askShop.mockResolvedValue({
        answer: { ...COUPON, ...changes },
        isDone: true,
    });
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter>
                <CouponDetails data={{ id: 'promo_1' } as AdminPromotion} />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

async function buttons(): Promise<string[]> {
    await screen.findByText('Keer per persoon: 1.');
    return screen.queryAllByRole('button').map((one) => one.textContent);
}

beforeEach(() => {
    vi.clearAllMocks();
    staff.isOwner = true;
});

describe('one coupon', () => {
    it.each([
        [
            'an unused one',
            {},
            ['change', 'stop.button', 'delete.button'],
        ],
        ['a used one', { isUsed: true }, ['change', 'stop.button']],
        [
            'one that is off',
            { isUsed: true, state: 'off' },
            ['change', 'start.button'],
        ],
        ['the welcome offer', { isWelcomeNow: true }, ['change']],
    ])('has the buttons of %s', async (_, changes, names) => {
        show(changes);
        expect(await buttons()).toEqual(
            names.map((name) => `coupons.${name}`),
        );
    });

    it('explains why the welcome offer stays on', async () => {
        show({ isWelcomeNow: true });
        const link = await screen.findByRole('link');
        expect(link.getAttribute('href')).toBe('/settings/winkel/welcome');
    });

    it('is switched off at its own address', async () => {
        run.mockResolvedValue({ answer: { id: 'promo_1' }, isDone: true });
        show();
        fireEvent.click(
            await screen.findByRole('button', { name: 'coupons.stop.button' }),
        );
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/coupons/promo_1/stop',
                }),
            );
        });
    });

    it('shows nothing to staff', () => {
        staff.isOwner = false;
        show();
        expect(document.body.textContent).toBe('');
        expect(askShop).not.toHaveBeenCalled();
    });
});
