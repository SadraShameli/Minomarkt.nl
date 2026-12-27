import { ProblemCode } from '@minomarkt/shared/problems';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { InvoiceDrawer } from '~/admin/lib/printing/invoice-drawer';

const { run, toast } = vi.hoisted(() => ({
    run: vi.fn(),
    toast: { success: vi.fn() },
}));
const onMade = vi.fn(async () => undefined);

vi.mock('@medusajs/ui', async (load) => ({
    ...(await load<object>()),
    toast,
}));
vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

const TYPED = {
    'invoice.city': 'Voorbeeldstad',
    'invoice.company': ' Voorbeeld B.V. ',
    'invoice.postcode': '1234 AB',
    'invoice.street': 'Voorbeeldweg 2',
};

async function fill(fields: Readonly<Record<string, string>>): Promise<void> {
    render(<InvoiceDrawer onMade={onMade} orderId="order_1" />);
    fireEvent.click(screen.getByRole('button', { name: 'invoice.open' }));
    await screen.findByLabelText('invoice.company');
    for (const [label, value] of Object.entries(fields)) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    const form = screen.getByLabelText('invoice.company').closest('form');
    if (form === null) {
        throw new Error('The company stands outside a form.');
    }
    fireEvent.submit(form);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('the form for an invoice', () => {
    it('sends the company, and nothing for what was left empty', async () => {
        run.mockResolvedValue({
            answer: { id: 'doc_1', number: 'FACTUUR-2027-00001' },
            isDone: true,
        });
        await fill(TYPED);
        await waitFor(() => {
            expect(onMade).toHaveBeenCalledOnce();
        });
        expect(run).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                address: '/admin/shop/orders/order_1/invoice',
                body: {
                    buyer: {
                        city: 'Voorbeeldstad',
                        company: 'Voorbeeld B.V.',
                        postcode: '1234 AB',
                        reference: null,
                        street: 'Voorbeeldweg 2',
                        vat: null,
                    },
                },
            }),
        );
        expect(toast.success).toHaveBeenCalledOnce();
    });

    it('stays open with the reason when the shop refuses', async () => {
        run.mockImplementation(async ({ onRefused }: ConfirmedAction) => {
            const problem = {
                code: ProblemCode.NotPossibleNow,
                values: { at: null, person: null, state: 'no_vat_number' },
            } as const;
            onRefused?.(problem, false);
            return { isDone: false, problem };
        });
        await fill(TYPED);
        expect(await screen.findByText('reasons.no_vat_number')).toBeDefined();
        expect(onMade).not.toHaveBeenCalled();
    });

    it('does not send without a company', async () => {
        await fill({ ...TYPED, 'invoice.company': ' ' });
        expect(
            await screen.findByText('problems.details_missing'),
        ).toBeDefined();
        expect(run).not.toHaveBeenCalled();
    });
});
