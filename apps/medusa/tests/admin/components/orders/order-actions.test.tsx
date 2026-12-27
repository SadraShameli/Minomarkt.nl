import type * as MedusaUi from '@medusajs/ui';
import {
    callOf,
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { matching } from '@minomarkt/medusa/tests/matching';
import { inventFacts } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    OrderActions,
    type OrderToAct,
} from '~/admin/components/orders/order-actions';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

const { info, prompt, staff, success, warning } = vi.hoisted(() => ({
    info: vi.fn(),
    prompt: vi.fn(),
    staff: { role: 'staff' },
    success: vi.fn(),
    warning: vi.fn(),
}));

vi.mock('@medusajs/ui', async (importOriginal) => ({
    ...(await importOriginal<typeof MedusaUi>()),
    toast: { info, success, warning },
}));
vi.mock('~/admin/components/access/ask-question', () => ({
    askQuestion: prompt,
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values: Record<string, string> = {}) =>
            [key, ...Object.values(values)].join(' '),
    }),
}));

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => ({ person: staff }),
}));

const ask = vi.fn<PretendFetch>();
const onOpen = vi.fn();
const ORDER: OrderToAct = {
    id: 'order_1',
    number: '1042',
    pickup: { day: '2027-01-09', end: '18:15', start: '18:00' },
    state: OrderState.Received,
};

function show(changes: Partial<OrderToAct> = {}): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <OrderActions onOpen={onOpen} order={{ ...ORDER, ...changes }} />
        </QueryClientProvider>,
    );
}

function answerWith(status: number, body: unknown): void {
    ask.mockResolvedValueOnce(Response.json(body, { status }));
}

function button(name: string): HTMLElement {
    return screen.getByRole('button', { name });
}

function openMenu(): void {
    fireEvent.pointerDown(button('card.more 1042'), {
        button: 0,
        ctrlKey: false,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    staff.role = Role.Staff;
    vi.stubGlobal('fetch', ask);
});

describe('the buttons of an order', () => {
    it('shows staff only what staff may do', async () => {
        show();
        expect(button('actions.prepare')).toBeTruthy();
        expect(button('actions.delay')).toBeTruthy();
        openMenu();
        expect(await screen.findByText('actions.cancel')).toBeTruthy();
        expect(screen.queryByText('actions.move')).toBeNull();
    });

    it('opens the windows of the owner', async () => {
        staff.role = Role.Owner;
        show();
        openMenu();
        fireEvent.click(await screen.findByText('actions.move'));
        await waitFor(() => expect(onOpen).toHaveBeenCalledWith('move'));
    });

    it('sends what the person saw, once', async () => {
        let finish = (_answer: Response): void => undefined;
        ask.mockImplementationOnce(
            () =>
                new Promise<Response>((resolve) => {
                    finish = resolve;
                }),
        );
        show();
        fireEvent.click(button('actions.prepare'));
        fireEvent.click(button('actions.delay'));
        await waitFor(() =>
            expect(button('actions.delay').hasAttribute('disabled')).toBe(true),
        );
        finish(Response.json(assembleOrder(inventFacts())));
        await waitFor(() =>
            expect(button('actions.delay').hasAttribute('disabled')).toBe(
                false,
            ),
        );
        expect(ask).toHaveBeenCalledOnce();
        const [address, request] = callOf(ask, 0);
        expect(address).toBe('/admin/shop/orders/order_1/step');
        expect(readBody(request)).toMatchObject({
            seenState: 'received',
            to: 'preparing',
        });
    });

    it.each([
        [true, 0],
        [false, 1],
    ])(
        'asks to call when nobody told the customer: %s',
        async (isTold, times) => {
            answerWith(200, { ...assembleOrder(inventFacts()), isTold });
            show();
            fireEvent.click(button('actions.delay'));
            await waitFor(() =>
                expect(button('actions.delay').hasAttribute('disabled')).toBe(
                    false,
                ),
            );
            expect(ask.mock.calls[0]?.[0]).toBe(
                '/admin/shop/orders/order_1/delay',
            );
            expect(warning).toHaveBeenCalledTimes(times);
        },
    );

    it('says who was first', async () => {
        answerWith(409, {
            code: ProblemCode.AlreadyDone,
            values: {
                at: '2027-01-09T16:42:00.000Z',
                person: 'Sam',
                state: 'preparing',
            },
        });
        show();
        fireEvent.click(button('actions.prepare'));
        await waitFor(() => expect(info).toHaveBeenCalledOnce());
        expect(info.mock.calls[0]?.[0]).toMatch(
            /^problems\.already_done_by.*17:42.*Sam/,
        );
    });

    it('keeps "not picked up" off until the time has ended', () => {
        vi.useFakeTimers({ now: new Date('2027-01-09T17:10:00Z') });
        show({ state: OrderState.Ready });
        vi.useRealTimers();
        expect(button('actions.not_picked_up').hasAttribute('disabled')).toBe(
            true,
        );
        expect(screen.getByText('notNow.after 18:15')).toBeTruthy();
    });

    it('names the amount in the question of a cancel', async () => {
        const values = {
            code: 'invented-code',
            expiresAt: '2027-01-09T12:05:00.000Z',
            lines: ['Bestelling #1042'],
            orders: { count: 1, refundCents: 2500 },
        };
        answerWith(409, { code: ProblemCode.NeedsConfirmation, values });
        answerWith(200, {
            ...assembleOrder(inventFacts()),
            state: OrderState.CancelRequested,
        });
        prompt.mockResolvedValue(true);
        show();
        openMenu();
        fireEvent.click(await screen.findByText('actions.cancel'));
        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith('answers.cancelRunning'),
        );
        expect(prompt.mock.calls[0]?.[0]).toMatchObject({
            cancelText: 'cancel.back',
            confirmText: matching(expect.stringMatching(/confirmPaid €25,00/)),
            lines: ['Bestelling #1042'],
        });
        expect(success).not.toHaveBeenCalled();
    });
});
