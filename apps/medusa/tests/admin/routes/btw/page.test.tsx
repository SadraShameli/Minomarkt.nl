import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { typedForms } from '~/admin/components/access/typed-forms';
import TaxPage from '~/admin/routes/btw/page';
import { TaxPeriod } from '~/admin/routes/btw/parts/tax-period';
import { periodAround } from '~/workflows/reports/read/period';

const known = vi.hoisted(() => ({ askShop: vi.fn(), isOwner: true }));

vi.mock('~/admin/components/access/ask-shop', () => ({
    askShop: known.askShop,
}));
vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => ({ isOwner: known.isOwner, isPending: false }),
}));

const RATES = { columns: ['Tarief'], kind: 'table', rows: [], title: 'Totaal' };
const GOOD = {
    kind: 'text',
    text: 'Klopt: 1 bestellingen en 0 terugbetalingen.',
    title: 'Controle',
};
const DIFFERENCES = {
    columns: ['Bestelling', 'Verschil'],
    kind: 'table',
    rows: [
        [
            { kind: 'count', value: 1234 },
            { kind: 'cents', value: -10 },
        ],
    ],
    title: 'Verschillen',
};

function answerWith(blocks: readonly object[]): void {
    known.askShop.mockImplementation(async (address: string) => ({
        answer: address.includes('/rates')
            ? { rates: [] }
            : {
                  blocks,
                  contents: 'Verzonnen',
                  dateName: 'Btw-dag',
                  madeAt: '2027-04-01T10:00:00.000Z',
                  title: 'Btw-rapport',
              },
        isDone: true,
    }));
}

function show(address: string): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={[address]}>
                <TaxPage />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

function asked(part: string): string[] {
    return known.askShop.mock.calls
        .map(([address]) => String(address))
        .filter((address) => address.includes(part));
}

beforeEach(() => {
    vi.resetAllMocks();
    known.isOwner = true;
    answerWith([GOOD, RATES]);
});

describe('the page Btw', () => {
    it('is only for the owner', () => {
        known.isOwner = false;
        show('/btw');
        expect(screen.getByText('faults.notAllowed')).toBeTruthy();
        expect(known.askShop).not.toHaveBeenCalled();
    });

    it('asks the quarter that holds the chosen day', async () => {
        show('/btw?day=2027-02-14');
        await screen.findByText(GOOD.text);
        expect(asked('/tax?')).toEqual([
            '/admin/shop/tax?from=2027-01-01&to=2027-03-31',
        ]);
    });

    it('puts a difference above the figures and opens the order', async () => {
        answerWith([
            { ...GOOD, text: 'De cijfers kloppen niet.' },
            DIFFERENCES,
            RATES,
        ]);
        show('/btw?day=2027-02-14');
        const order = await screen.findByRole('link', { name: '#1234' });
        expect(order.getAttribute('href')).toBe('/orders?words=1234');
        const titles = screen
            .getAllByRole('heading', { level: 2 })
            .map(({ textContent }) => textContent);
        expect(titles.indexOf('Verschillen')).toBeLessThan(
            titles.indexOf('Totaal'),
        );
        expect(screen.getByText('tax.differ')).toBeTruthy();
    });

    it('asks Mollie only when that is wanted', async () => {
        show('/btw?day=2027-02-14');
        await screen.findByText(GOOD.text);
        expect(asked('/mollie')).toEqual([]);
        fireEvent.click(screen.getByRole('button', { name: 'tax.start' }));
        await waitFor(() => {
            expect(asked('/mollie')).toHaveLength(1);
        });
        const again = await screen.findByRole('button', {
            name: 'tax.refresh',
        });
        await waitFor(() => expect(again).toHaveProperty('disabled', false));
        fireEvent.click(again);
        await waitFor(() => {
            expect(asked('/mollie')).toHaveLength(2);
        });
    });

    it('shows that it is asking Mollie', async () => {
        show('/btw?day=2027-02-14');
        await screen.findByText(GOOD.text);
        known.askShop.mockReturnValue(new Promise(() => undefined));
        const button = screen.getByRole('button', { name: 'tax.start' });
        fireEvent.click(button);
        await waitFor(() => expect(button).toHaveProperty('disabled', true));
    });
});

describe('the VAT percentages', () => {
    it('can start tomorrow at the earliest', async () => {
        show('/btw');
        const button = await screen.findByRole('button', {
            name: 'rates.change',
        });
        const fill = (label: string, value: string): void => {
            fireEvent.change(screen.getByLabelText(label), {
                target: { value },
            });
        };
        expect(typedForms.isAny()).toBe(false);
        fill('rates.newPercent', '9,5');
        expect(typedForms.isAny()).toBe(true);
        fill('rates.firstDay', '2020-01-01');
        expect(button.hasAttribute('disabled')).toBe(true);
        fill('rates.firstDay', '2999-01-01');
        expect(button.hasAttribute('disabled')).toBe(false);
        fireEvent.click(button);
        await waitFor(() => {
            expect(known.askShop).toHaveBeenCalledWith(
                '/admin/shop/tax/rates',
                expect.objectContaining({
                    body: {
                        rate: 950,
                        validFrom: '2999-01-01',
                        vatClass: 'low',
                    },
                }),
            );
        });
    });
});

describe('the period of the tax report', () => {
    it.each([
        [TaxPeriod.Day, '2027-02-14', '2027-02-14', '2027-02-14'],
        [TaxPeriod.Month, '2028-02-14', '2028-02-01', '2028-02-29'],
        [TaxPeriod.Quarter, '2027-12-31', '2027-10-01', '2027-12-31'],
        [TaxPeriod.Quarter, '2027-04-01', '2027-04-01', '2027-06-30'],
        [TaxPeriod.Quarter, '2027-03-31', '2027-01-01', '2027-03-31'],
        [TaxPeriod.Quarter, '2028-02-29', '2028-01-01', '2028-03-31'],
        [TaxPeriod.Month, '2026-12-31', '2026-12-01', '2026-12-31'],
        [TaxPeriod.Month, '2027-10-31', '2027-10-01', '2027-10-31'],
    ] as const)('as %s of %s runs from %s to %s', (kind, day, from, to) => {
        expect(periodAround(day, kind)).toEqual({ from, to });
    });
});
