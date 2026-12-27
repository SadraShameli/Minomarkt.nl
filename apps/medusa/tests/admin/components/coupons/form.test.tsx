import { matching } from '@minomarkt/medusa/tests/matching';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CouponDrawer } from '~/admin/components/coupons/form';
import type { OpenedCoupon } from '~/admin/components/coupons/read-coupons';

import { inventCoupon } from './invent-coupon.ts';
import { showWithShop } from './show.tsx';

const { prompt } = vi.hoisted(() => ({ prompt: vi.fn() }));

vi.mock('@medusajs/dashboard/components', () => ({
    Combobox: ({ id }: { id: string }) => <input id={id} />,
}));
vi.mock('~/admin/components/access/ask-question', () => ({
    askQuestion: prompt,
}));
vi.mock(import('@medusajs/ui'), async (importOriginal) => ({
    ...(await importOriginal()),
    usePrompt: () => prompt,
}));

const QUESTION = {
    code: 'needs_confirmation',
    values: {
        code: 'invented-code',
        expiresAt: '2027-01-09T12:05:00.000Z',
        lines: ['Code: PROEF10.'],
        orders: null,
    },
};

const onClose = vi.fn();
const onSaved = vi.fn();

function show(
    coupon: OpenedCoupon | null,
    save: (body: string) => Response = () => Response.json({ id: 'promo_1' }),
) {
    return showWithShop(
        <CouponDrawer
            coupon={coupon}
            isOpen
            onClose={onClose}
            onSaved={onSaved}
        />,
        (address, { body }) => {
            if (address.startsWith('/admin/products')) {
                return { products: [] };
            }
            return address.startsWith('/admin/product-categories')
                ? { product_categories: [] }
                : save(body ?? '');
        },
    );
}

function Refreshing() {
    const [savedState, setSavedState] = useState('seen_1');
    return (
        <>
            <button onClick={() => setSavedState('seen_2')} type="button">
                refresh
            </button>
            <CouponDrawer
                coupon={inventCoupon({ savedState })}
                isOpen
                onClose={onClose}
                onSaved={onSaved}
            />
        </>
    );
}

function fill(name: string, value: string): void {
    fireEvent.change(field(name), { target: { value } });
}

function field(name: string): HTMLInputElement {
    return screen.getByLabelText<HTMLInputElement>(
        `coupons:fields.${name}.label`,
    );
}

function send(): void {
    fireEvent.click(screen.getByRole('button', { name: 'form.save' }));
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the form of a coupon', () => {
    it('asks with every field, and saves after the answer', async () => {
        prompt.mockResolvedValue(true);
        const asked = show(null, (body) =>
            body.includes('confirmation')
                ? Response.json({ id: 'promo_new' })
                : Response.json(QUESTION, { status: 409 }),
        );
        fill('code', 'proef10');
        fill('amount', '12,5');
        fill('minimum', '15');
        send();
        await waitFor(() => expect(onSaved).toHaveBeenCalledWith('promo_new'));
        const bodies = asked.flatMap(({ body, method }) =>
            method === 'POST' ? [body] : [],
        );
        expect(bodies).toEqual([
            expect.objectContaining({
                code: 'PROEF10',
                conditions: matching(
                    expect.objectContaining({ minimumCents: 1500 }),
                ),
                discount: { kind: 'percent', percentHundredths: 1250 },
            }),
            { confirmation: 'invented-code' },
        ]);
    });

    it('stays open with what was typed when the question is refused', async () => {
        prompt.mockResolvedValue(false);
        show(null, () => Response.json(QUESTION, { status: 409 }));
        fill('code', 'PROEF10');
        fill('amount', '10');
        send();
        await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
        expect(onSaved).not.toHaveBeenCalled();
        expect(field('code').value).toBe('PROEF10');
    });

    it('asks before it throws away what was typed', async () => {
        show(null);
        fireEvent.click(screen.getByRole('button', { name: 'form.cancel' }));
        await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
        expect(prompt).not.toHaveBeenCalled();
        prompt.mockResolvedValue(false);
        fill('code', 'PROEF10');
        fireEvent.click(screen.getByRole('button', { name: 'form.cancel' }));
        await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
        fireEvent.keyDown(field('note'), { key: 'Escape' });
        await waitFor(() => expect(prompt).toHaveBeenCalledTimes(2));
        expect(onClose).toHaveBeenCalledOnce();
    });

    it('sends nothing while a field is wrong', async () => {
        const asked = show(null);
        send();
        await waitFor(() =>
            expect(field('code').getAttribute('aria-invalid')).toBe('true'),
        );
        expect(field('amount').getAttribute('aria-invalid')).toBe('true');
        expect(asked.some(({ method }) => method === 'POST')).toBe(false);
    });

    it('shows a code that the shop refuses at its own field', async () => {
        show(null, () =>
            Response.json(
                {
                    code: 'details_missing',
                    values: { fields: [{ fault: 'invalid', field: 'code' }] },
                },
                { status: 400 },
            ),
        );
        fill('code', 'BESTAAT');
        fill('amount', '10');
        send();
        await waitFor(() =>
            expect(field('code').getAttribute('aria-invalid')).toBe('true'),
        );
    });

    it('locks code and discount after the first use, and says why', () => {
        show(inventCoupon({ isUsed: true }));
        expect(screen.getByText('form.locked')).toBeDefined();
        expect(field('code').disabled).toBe(true);
        expect(field('amount').disabled).toBe(true);
        expect(field('minimum').disabled).toBe(false);
    });

    it('sends what it was opened with, also after a refresh', async () => {
        const asked = showWithShop(<Refreshing />, (address) =>
            address.startsWith('/admin/shop/')
                ? { id: 'promo_1' }
                : { product_categories: [], products: [] },
        );
        fireEvent.click(screen.getByText('refresh'));
        send();
        await waitFor(() => expect(onSaved).toHaveBeenCalled());
        expect(asked).toContainEqual(
            expect.objectContaining({
                body: matching(expect.objectContaining({ seen: 'seen_1' })),
                method: 'POST',
            }),
        );
    });

    it('has no number of pieces for an amount for the whole order', () => {
        const coupon = inventCoupon();
        show({
            ...coupon,
            coupon: {
                ...coupon.coupon,
                discount: { amountCents: 300, kind: 'fixed' },
            },
        });
        expect(
            screen.queryByLabelText('coupons:fields.maximumPieces.label'),
        ).toBeNull();
    });
});
