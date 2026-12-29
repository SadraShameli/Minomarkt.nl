import { ProblemCode } from '@minomarkt/shared/problems';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { askShop } from '~/admin/components/access/ask-shop';
import FiguresPage from '~/admin/routes/cijfers/page';

const known = vi.hoisted(() => ({
    askShop: vi.fn<typeof askShop>(),
    fetch: vi.fn(),
    isOwner: true,
}));

vi.mock('~/admin/components/access/ask-shop', () => ({
    askShop: known.askShop,
}));
vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => ({ isOwner: known.isOwner, isPending: false }),
}));

const cents = (value: number) => ({ kind: 'cents', value });
const text = (value: string) => ({ kind: 'text', value });

const VIEW = {
    blocks: [
        {
            figures: [
                { earlier: [], label: 'Bestelwaarde', value: cents(1234) },
            ],
            kind: 'figures',
            title: 'Verkoop',
        },
        {
            columns: ['Bestelling', 'Bedrag'],
            kind: 'table',
            rows: Array.from({ length: 51 }, (_, place) => [
                { kind: 'count', value: place + 1 },
                cents(100),
            ]),
            title: 'Omzet',
        },
        {
            bars: [
                {
                    label: '17:00 tot 18:00',
                    value: { kind: 'count', value: 3 },
                },
            ],
            kind: 'bars',
            title: 'Drukste uren',
        },
        { kind: 'text', text: 'Alles staat aan.', title: 'Uit' },
        {
            columns: ['Reden'],
            kind: 'table',
            rows: [],
            title: 'Leeg',
        },
    ],
    contents: 'Met btw.',
    dateName: 'Afhaaldag: 9 jan 2027',
    madeAt: '2027-01-09T13:30:00.000Z',
    title: 'Verkoopcijfers',
};

const STAFF_TABS = ['today', 'deposits', 'preorders', 'reviews'];

function show(address = '/cijfers'): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={[address]}>
                <FiguresPage />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

function addresses(): string[] {
    return known.askShop.mock.calls.map(([address]) => address);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', known.fetch);
    known.isOwner = true;
    known.askShop.mockResolvedValue({ answer: VIEW, isDone: true });
});

describe('the page Cijfers', () => {
    it('shows staff only their own tabs', () => {
        known.isOwner = false;
        show('/cijfers?tab=period');
        expect(
            screen.getAllByRole('tab').map((tab) => tab.textContent),
        ).toEqual(STAFF_TABS.map((name) => `tabs.${name}`));
        expect(addresses()).toEqual(['/admin/shop/figures?report=figures']);
    });

    it('shows the owner every tab', () => {
        show();
        expect(screen.getAllByRole('tab')).toHaveLength(10);
    });

    it('shows the figures, and a chart as a table too', async () => {
        await import('~/admin/components/reports/chart');
        show();
        await screen.findByText('Bestelwaarde');
        expect(screen.getByText('Afhaaldag: 9 jan 2027')).toBeTruthy();
        const chart = await screen.findByRole('table', {
            name: 'Drukste uren',
        });
        expect(chart.textContent).toContain('17:00 tot 18:00');
        expect(screen.getByText('nothing')).toBeTruthy();
    });

    it('shows a long table in pages with links to orders', async () => {
        show();
        const order = await screen.findByRole('link', { name: '#1' });
        expect(order.getAttribute('href')).toBe('/orders?words=1');
        expect(screen.queryByRole('link', { name: '#51' })).toBeNull();
    });

    it('links the number of an order, not a number at Mollie', async () => {
        known.askShop.mockResolvedValue({
            answer: {
                ...VIEW,
                blocks: [
                    {
                        columns: ['Datum', 'Nummer'],
                        kind: 'table',
                        rows: [
                            [text('9 jan'), { kind: 'count', value: 12 }],
                            [text('9 jan'), text('13')],
                            [text('Totaal'), { kind: 'count', value: 2 }],
                        ],
                        title: 'Bestellingen',
                    },
                ],
            },
            isDone: true,
        });
        show('/cijfers?tab=standard&name=orders');
        await screen.findByRole('link', { name: '#12' });
        expect(screen.queryByRole('link', { name: '#13' })).toBeNull();
        expect(screen.queryByRole('link', { name: '#2' })).toBeNull();
    });

    it('says when it is busy, and when it failed', async () => {
        known.askShop.mockResolvedValue({ isDone: false, problem: null });
        show();
        expect(screen.getByText('reading.wait')).toBeTruthy();
        await screen.findByText('reading.failed');
        known.askShop.mockResolvedValue({ answer: VIEW, isDone: true });
        fireEvent.click(screen.getByRole('button', { name: 'reading.retry' }));
        await screen.findByText('Bestelwaarde');
    });

    it('waits for both days of an own period', () => {
        show('/cijfers?tab=period&choice=own&from=2027-01-01');
        expect(screen.getByText('choosePeriod')).toBeTruthy();
        expect(addresses()).toEqual([]);
    });

    it('sorts a standard report by a column', async () => {
        show('/cijfers?tab=standard&name=sales');
        fireEvent.click(await screen.findByRole('button', { name: 'Bedrag' }));
        await waitFor(() => {
            expect(addresses().at(-1)).toContain('column=1');
        });
        expect(addresses().at(-1)).toContain('descending=1');
    });
});

describe('a file', () => {
    it('that is too long as an image says to choose PDF', async () => {
        known.fetch.mockResolvedValue(
            Response.json(
                {
                    code: 'not_possible_now',
                    values: { at: null, person: null, state: 'choose_pdf' },
                },
                { status: 409 },
            ),
        );
        show();
        fireEvent.click(
            await screen.findByRole('button', { name: 'files.types.png' }),
        );
        await waitFor(() => {
            expect(known.fetch).toHaveBeenCalledWith(
                '/admin/shop/figures/file?report=figures&type=png',
                { credentials: 'include' },
            );
        });
    });

    it.each(['working', 'ready', 'failed'])(
        'of the background is shown as %s',
        async (state) => {
            known.askShop.mockImplementation(async (address) => ({
                answer: address.includes('/file?id=') ? { state } : VIEW,
                isDone: true,
            }));
            show('/cijfers?bestand=repfile_1');
            await screen.findByText(`files.states.${state}`);
            expect(
                screen.queryAllByRole('button', { name: 'files.download' }),
            ).toHaveLength(state === 'ready' ? 1 : 0);
        },
    );

    it('of the background is fetched by the page itself', async () => {
        known.askShop.mockImplementation(async (address) => ({
            answer: address.includes('/file?id=') ? { state: 'ready' } : VIEW,
            isDone: true,
        }));
        known.fetch.mockResolvedValue(new Response(null, { status: 404 }));
        show('/cijfers?bestand=repfile_1');
        fireEvent.click(
            await screen.findByRole('button', { name: 'files.download' }),
        );
        await waitFor(() => {
            expect(known.fetch).toHaveBeenCalledWith(
                '/admin/shop/figures/file?download=1&id=repfile_1',
                { credentials: 'include' },
            );
        });
    });

    it('of the background can be gone', async () => {
        known.askShop.mockImplementation(async (address) =>
            address.includes('/file?id=')
                ? {
                      isDone: false,
                      problem: { code: ProblemCode.NotFound, values: {} },
                  }
                : { answer: VIEW, isDone: true },
        );
        show('/cijfers?bestand=repfile_1');
        await screen.findByText('files.states.gone');
    });

    it('with all orders is asked with its period', async () => {
        known.fetch.mockResolvedValue(
            Response.json({ id: 'repfile_1' }, { status: 202 }),
        );
        show('/cijfers?tab=orders');
        const button = screen.getByRole('button', { name: 'files.orders' });
        expect(button.hasAttribute('disabled')).toBe(true);
        fireEvent.change(screen.getByLabelText('fields.from'), {
            target: { value: '2027-01-01' },
        });
        fireEvent.change(screen.getByLabelText('fields.to'), {
            target: { value: '2027-12-31' },
        });
        fireEvent.click(button);
        await waitFor(() => {
            expect(String(known.fetch.mock.calls[0]?.[0])).toContain(
                'report=orders',
            );
        });
        await waitFor(() => {
            expect(addresses()).toContain(
                '/admin/shop/figures/file?id=repfile_1',
            );
        });
    });
});
