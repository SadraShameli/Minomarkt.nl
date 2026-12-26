import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Open } from '../../../../src/admin/routes/afhalen/board/open.tsx';
import { inventShort } from '../../../telegram/invent-short.ts';
import { showInDashboard } from '../../components/orders/pretend-dashboard.tsx';

const { live, prompt } = vi.hoisted(() => ({
    live: { refresh: (): void => undefined },
    prompt: vi.fn(),
}));

vi.mock('@medusajs/ui', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@medusajs/ui')>()),
    usePrompt: () => prompt,
}));

vi.mock('react-i18next', () => {
    const t = (key: string, values: Record<string, unknown> = {}) =>
        [key, ...Object.values(values)].join(' ');
    return { useTranslation: () => ({ t }) };
});

vi.mock('../../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => ({ person: { role: 'staff' } }),
}));

vi.mock('../../../../src/admin/lib/live.ts', async () => {
    const { useQueryClient } = await import('@tanstack/react-query');
    return {
        useLive: (_kinds: unknown, [queryKey]: readonly string[][]) => {
            const client = useQueryClient();
            live.refresh = () => void client.invalidateQueries({ queryKey });
        },
    };
});

const ask = vi.fn();
const { Ready } = OrderState;
let orders: ReturnType<typeof inventShort>[];
let isOffline: boolean;
let answers: { body: unknown; status: number }[];

const board = () => ({
    broken: [],
    day: {
        averageCents: 0,
        count: 0,
        day: '2027-01-09',
        perState: {},
        times: [],
        totalCents: 0,
    },
    open: {
        count: orders.length,
        groups: orders.length > 0 ? [{ group: 'today', orders }] : [],
        totalCents: 1090 * orders.length,
    },
    readAt: '2027-01-09T16:42:00.000Z',
    toHandOver: orders.map(({ id }) => id),
});

const tick = (number: number) =>
    screen.findByRole('checkbox', { name: `board.choose ${number}` });

const isTicked = async (number: number) =>
    (await tick(number)).getAttribute('aria-checked') === 'true';

function headersOf(place: number): Headers {
    return new Headers(ask.mock.calls[place]?.[1]?.headers);
}

beforeEach(() => {
    vi.resetAllMocks();
    answers = [];
    isOffline = false;
    orders = [1, 2, 3].map((number) =>
        inventShort(number, undefined, { state: Ready }),
    );
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address: string) => {
        if (address.includes('/board')) {
            if (isOffline) {
                throw new TypeError('Failed to fetch');
            }
            return Response.json(board());
        }
        const next = answers.shift();
        return Response.json(next?.body, { status: next?.status ?? 500 });
    });
});

describe('choosing orders', () => {
    it('keeps the choice and tells new orders when the list refreshes', async () => {
        showInDashboard(<Open onOpen={vi.fn()} />);
        const box = await tick(2);
        box.focus();
        fireEvent.click(box);
        orders = [...orders, inventShort(4, undefined, { state: Ready })];
        live.refresh();
        expect(await tick(4)).toBeTruthy();
        expect(await isTicked(2)).toBe(true);
        expect(await isTicked(4)).toBe(false);
        expect(document.activeElement).toBe(await tick(2));
        expect(await screen.findByText('board.newOrders #4')).toBeTruthy();
        expect(headersOf(0).has('x-own-refresh')).toBe(false);
        expect(headersOf(1).get('x-own-refresh')).toBe('1');
    });

    it('hands over the chosen ones and names the skipped one', async () => {
        answers = [
            {
                body: {
                    code: ProblemCode.NeedsConfirmation,
                    values: {
                        code: 'invented-code',
                        expiresAt: '2027-01-09T17:00:00.000Z',
                        lines: ['2 bestellingen als opgehaald markeren:'],
                        orders: null,
                    },
                },
                status: 409,
            },
            {
                body: {
                    done: ['order_1'],
                    skipped: [
                        {
                            number: '3',
                            orderId: 'order_3',
                            problem: {
                                code: ProblemCode.AlreadyDone,
                                values: {
                                    at: '2027-01-09T16:42:00.000Z',
                                    person: 'Sam',
                                    state: 'picked_up',
                                },
                            },
                        },
                    ],
                },
                status: 200,
            },
        ];
        prompt.mockResolvedValue(true);
        showInDashboard(<Open onOpen={vi.fn()} />);
        fireEvent.click(await tick(1));
        fireEvent.click(await tick(3));
        fireEvent.click(
            await screen.findByRole('button', { name: /several\.handOver/ }),
        );
        expect(
            await screen.findByText(/problems\.already_done_by.*Sam/),
        ).toBeTruthy();
        const [address, { body }] =
            ask.mock.calls.find(([to]) => to.endsWith('/hand-over')) ?? [];
        expect(address).toBe('/admin/shop/orders/hand-over');
        expect(JSON.parse(body)).toEqual({
            orders: [
                { orderId: 'order_1', seenState: 'ready' },
                { orderId: 'order_3', seenState: 'ready' },
            ],
        });
        await waitFor(async () => expect(await isTicked(1)).toBe(false));
    });

    it('chooses everything that is ready', async () => {
        showInDashboard(<Open onOpen={vi.fn()} />);
        fireEvent.click(await screen.findByText('board.chooseReady 3'));
        expect(await isTicked(1)).toBe(true);
        expect(await isTicked(3)).toBe(true);
    });

    it('keeps the list and says how old it is without a connection', async () => {
        showInDashboard(<Open onOpen={vi.fn()} />);
        await tick(1);
        isOffline = true;
        live.refresh();
        expect(await screen.findByText(/faults\.offline 17:42/)).toBeTruthy();
        expect(await tick(1)).toBeTruthy();
    });
});
