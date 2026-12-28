import type { AdminPromotion } from '@medusajs/framework/types';
import { inventCoupon } from '@minomarkt/medusa/tests/admin/components/coupons/invent-coupon';
import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OpenedCoupon } from '~/admin/components/coupons/read-coupons';
import CouponDetails from '~/admin/widgets/coupon-details';
import CouponList from '~/admin/widgets/coupon-list';
import CouponUse from '~/admin/widgets/coupon-use';

const { prompt } = vi.hoisted(() => ({ prompt: vi.fn() }));

vi.mock('@medusajs/dashboard/components', async () => ({
    ...(await import('@minomarkt/medusa/tests/admin/pretend-data-table')),
    Combobox: () => null,
    SectionRow: ({ title, value }: { title: string; value: string }) => (
        <p>{`${title}: ${value}`}</p>
    ),
}));
vi.mock(import('@medusajs/ui'), async (importOriginal) => ({
    ...(await importOriginal()),
    usePrompt: () => prompt,
}));

const PROMOTION = { id: 'promo_1' } as AdminPromotion;

function buttonNamed(name: string): HTMLButtonElement {
    return screen.getByRole<HTMLButtonElement>('button', { name });
}

function showDetails(changes: Partial<OpenedCoupon> = {}) {
    return showWithShop(<CouponDetails data={PROMOTION} />, (_, { method }) =>
        method === undefined || method === 'GET'
            ? inventCoupon(changes)
            : { id: 'promo_1' },
    );
}

beforeEach(() => {
    prompt.mockReset();
});

describe('the list of coupons', () => {
    it('shows a coupon and opens it', async () => {
        showWithShop(<CouponList />, () => ({
            coupons: [inventCoupon({ state: 'planned' })],
            total: 1,
        }));
        fireEvent.click(await screen.findByText('PROEF10'));
        expect(screen.getByText('states.planned')).toBeDefined();
        expect(screen.getByTestId('place').textContent).toBe(
            '/promotions/promo_1',
        );
    });

    it('asks for what stands in the address', async () => {
        const asked = showWithShop(<CouponList />, () => ({
            coupons: [],
            total: 0,
        }));
        await screen.findByText('empty');
        expect(asked[0]?.address).toBe('/admin/shop/coupons?page=1&words=');
    });

    it('is not for staff, and asks nothing for them', async () => {
        const asked = showWithShop(<CouponList />, () => ({}), 'staff');
        expect(await screen.findByText('ownerOnly')).toBeDefined();
        expect(asked).toEqual([]);
    });
});

describe('one coupon', () => {
    it('says why the welcome offer cannot be switched off', async () => {
        showDetails({ isWelcomeNow: true });
        expect(await screen.findByText('details.welcomeStays')).toBeDefined();
        expect(buttonNamed('actions.stop').disabled).toBe(true);
        expect(screen.queryByText('actions.delete')).toBeNull();
        expect(
            screen
                .getByRole('link', { name: 'details.welcomeSettings' })
                .getAttribute('href'),
        ).toBe('/settings/winkel/welcome');
    });

    it('is switched off by its work', async () => {
        const asked = showDetails();
        await screen.findByText('details.title');
        fireEvent.click(buttonNamed('actions.stop'));
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: '/admin/shop/coupons/promo_1',
                body: { work: 'stop' },
                method: 'POST',
            }),
        );
    });

    it('is switched on again with the fields that it has', async () => {
        const asked = showDetails({ state: 'off' });
        await screen.findByText('details.title');
        fireEvent.click(buttonNamed('actions.switchOn'));
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: '/admin/shop/coupons/promo_1',
                body: {
                    coupon: inventCoupon().coupon,
                    seen: 'seen_1',
                    switchOn: true,
                    work: 'change',
                },
                method: 'POST',
            }),
        );
    });

    it('can only be deleted when nobody used it', async () => {
        showDetails({ isUsed: true });
        await screen.findByText('details.title');
        expect(screen.queryByText('actions.delete')).toBeNull();
    });

    it('goes back to the list after deleting', async () => {
        showDetails();
        await screen.findByText('details.title');
        fireEvent.click(buttonNamed('actions.delete'));
        await waitFor(() =>
            expect(screen.getByTestId('place').textContent).toBe('/promotions'),
        );
    });
});

describe('the use of a coupon', () => {
    it('links to the order and names a use that was given back', async () => {
        showWithShop(<CouponUse data={PROMOTION} />, () =>
            inventCoupon({
                uses: [
                    {
                        at: '2027-01-09T12:00:00.000Z',
                        discountCents: 250,
                        id: 'use_1',
                        order: { id: 'order_1', number: '1042' },
                        state: 'given_back',
                    },
                    {
                        at: '2027-01-09T13:00:00.000Z',
                        discountCents: 0,
                        id: 'use_2',
                        order: null,
                        state: 'held',
                    },
                ],
                usesTotal: 2,
            }),
        );
        const link = await screen.findByRole('link', { name: 'use.order' });
        expect(link.getAttribute('href')).toBe('/orders/order_1');
        expect(screen.getByText('use.states.given_back')).toBeDefined();
        expect(screen.getByText('use.notOrdered')).toBeDefined();
    });

    it('says when nobody used it', async () => {
        showWithShop(<CouponUse data={PROMOTION} />, () => inventCoupon());
        expect(await screen.findByText('use.empty')).toBeDefined();
    });
});
