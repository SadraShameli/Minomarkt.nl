import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import {
    answerFirst,
    answerShort,
    isOnScreen,
} from '../../../src/telegram/deliver.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import freeTimes from '../../../src/telegram/screens/free-times.ts';
import cancel from '../../../src/telegram/screens/order-cancel.ts';
import { orderMoreScreen } from '../../../src/telegram/screens/order-more.ts';
import {
    startCancelling,
    tryCancellingAgain,
} from '../../../src/workflows/staff-orders/confirm-cancel.ts';
import { assembleOrder } from '../../../src/workflows/staff-orders/read/read-order.ts';
import {
    at,
    inventFacts,
    inventRecord,
    ORDER,
} from '../../workflows/staff-orders/invent-facts.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/deliver.ts', () => ({
    answerFirst: vi.fn(),
    answerShort: vi.fn(),
    deliverFile: vi.fn(),
    isOnScreen: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/confirm-cancel.ts', () => ({
    startCancelling: vi.fn(),
    tryCancellingAgain: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: async () => ({ order_id: 'order_invented' }),
}));

const PAGE = 'https://dashboard.example.test/app/orders/order_invented';
const SECRET = 'invented-code';
const PERSONAL = /Anna|Voorbeeld|telefoonnummer/;
const person = { id: 'staff_sam', name: 'Sam', role: Role.Staff };

const context = {
    shop: { bot: 'kitchen', person, scope: {} as MedusaContainer },
    update: { update_id: 7 },
} as unknown as ShopContext;

const [work] = cancel.actions ?? [];

function orderIn(
    state: OrderState,
    changes: Partial<OrderForStaff> = {},
): OrderForStaff {
    const isOver =
        state === OrderState.PickedUp || state === OrderState.Cancelled;
    return {
        ...assembleOrder(
            inventFacts({
                record: inventRecord({
                    ended_at: isOver ? at('18:00') : null,
                    state,
                }),
            }),
        ),
        ...changes,
    };
}

function textOf(order: OrderForStaff, role: Role = Role.Staff): string {
    return toText(orderMoreScreen(order, role, PAGE));
}

const press = (subject: string) =>
    work?.start(context, { page: 1, subject });

function askWith(refundCents: number): void {
    vi.mocked(startCancelling).mockImplementation(async () =>
        throwProblem(ProblemCode.NeedsConfirmation, {
            code: SECRET,
            expiresAt: '2027-01-09T16:35:00.000Z',
            lines: ['Terug naar de klant: € 12,50 via iDEAL.'],
            orders: { count: 1, refundCents },
        }),
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isOnScreen).mockResolvedValue(false);
});

describe('more options', () => {
    it('opens everything about an open order', () => {
        const order = orderIn(OrderState.Received, {
            receivedAt: '2027-01-09T10:00:00.000Z',
        });
        const text = textOf(order);
        for (const part of [
            'Opties voor bestelling #1042',
            'Kopieer telefoonnummer',
            'Open in het dashboard',
            'Bestelling annuleren…',
            'Bon bekijken',
            'Bon opnieuw afdrukken',
            'Notities bekijken',
            'Klant & historie',
        ]) {
            expect(text).toContain(part);
        }
    });

    it('lets only the owner move an order', () => {
        const order = orderIn(OrderState.Received);
        expect(textOf(order)).not.toContain('verzetten');
        expect(textOf(order, Role.Owner)).toContain('Afhaaltijd verzetten…');
        expect(freeTimes.screens?.[0]?.role).toBe(Role.Owner);
    });

    it('shows no personal data after the order is over', () => {
        const text = textOf(orderIn(OrderState.PickedUp), Role.Owner);
        expect(text).not.toMatch(PERSONAL);
        expect(text).not.toContain('annuleren');
        expect(text).not.toContain('verzetten');
    });

    it('offers no receipt before the order is received', () => {
        const text = textOf(
            orderIn(OrderState.WaitingForPayment, { receivedAt: null }),
        );
        expect(text).toContain('Bestelling annuleren…');
        expect(text).not.toContain('Bon ');
    });
});

describe('cancelling', () => {
    it.each([
        [1250, /Annuleer en betaal €\s12,50 terug/],
        [0, /Ja, annuleer de bestelling/],
    ])('asks first and names what is paid back: %i', async (cents, yes) => {
        askWith(cents);
        const screen = await press('1042');
        const text = screen ? toText(screen) : '';
        expect(text).toMatch(yes);
        expect(text).toContain('€ 12,50 via iDEAL');
        expect(text).toContain('Bestelling #1042 annuleren?');
        expect(work?.action).toBe(StaffAction.OrderCancel);
    });

    it.each([
        [OrderState.Cancelled, 'is geannuleerd'],
        [OrderState.CancelRequested, 'zodra de terugbetaling is gelukt'],
    ])('says how it ended: %s', async (state, words) => {
        vi.mocked(startCancelling).mockResolvedValue(orderIn(state));
        const after = work?.afterConfirming;
        if (!after || !('confirm' in after)) {
            throw new Error('Cancelling is not confirmed');
        }
        const screen = await after.confirm(context, SECRET, ORDER);
        expect(answerFirst).toHaveBeenCalledBefore(
            vi.mocked(startCancelling),
        );
        expect(startCancelling).toHaveBeenCalledWith(
            context.shop.scope,
            { channel: 'telegram', person },
            ORDER,
            { confirmation: SECRET },
        );
        expect(toText(screen)).toContain(words);
    });

    it('that was confirmed before is tried again at once', async () => {
        expect(await press('1042.again')).toBeNull();
        expect(tryCancellingAgain).toHaveBeenCalledExactlyOnceWith(
            context.shop.scope,
            { channel: 'telegram', person },
            ORDER,
            'telegram:kitchen:7',
        );
        expect(startCancelling).not.toHaveBeenCalled();
    });

    it('says why trying again is refused', async () => {
        vi.mocked(tryCancellingAgain).mockImplementation(async () =>
            throwProblem(ProblemCode.AlreadyDone, {
                at: null,
                person: null,
                state: OrderState.Cancelled,
            }),
        );
        await press('1042.again');
        expect(answerShort).toHaveBeenCalledWith(
            context,
            expect.stringContaining('Dit was al gedaan'),
        );
    });

    it.each(['x', '1042.now', '1042.again.again'])(
        'refuses a made-up button: %s',
        async (subject) => {
            await expect(press(subject)).rejects.toThrow();
            expect(startCancelling).not.toHaveBeenCalled();
            expect(tryCancellingAgain).not.toHaveBeenCalled();
        },
    );
});
