import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
    askOrders,
    ORDER_ADDRESSES,
    RefusalKind,
    refusalOf,
} from '../../../../src/admin/lib/orders/api.ts';

const ask = vi.fn<typeof fetch>();
const Answer = z.object({ id: z.string() });
const NOW = {
    at: '2027-01-09T16:42:00.000Z',
    person: 'Sam',
    state: 'cancelled',
};
const TIME = { day: '2027-01-09', end: '18:15', start: '18:00' };

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('refusalOf', () => {
    it('names who was first, and when', () => {
        expect(
            refusalOf({ code: ProblemCode.AlreadyDone, values: NOW }),
        ).toMatchObject({
            key: 'problems.already_done_by',
            kind: RefusalKind.Done,
            values: { person: 'Sam', time: '17:42' },
        });
        expect(
            refusalOf({
                code: ProblemCode.AlreadyDone,
                values: { at: null, person: null, state: null },
            }).key,
        ).toBe('problems.already_done');
    });

    it.each([ProblemCode.NotPossibleNow, ProblemCode.ChangedMeanwhile])(
        '%s names the state of now',
        (code) => {
            const values = { ...NOW, start: null };
            expect(refusalOf({ code, values })).toMatchObject({
                key: `problems.${code}_state`,
                kind: RefusalKind.Refreshed,
                values: { state: 'Geannuleerd' },
            });
        },
    );

    it('names the new pickup time', () => {
        expect(
            refusalOf({
                code: ProblemCode.ChangedMeanwhile,
                values: { ...NOW, start: '2027-01-09T17:15:00.000Z' },
            }),
        ).toMatchObject({
            key: 'problems.changed_meanwhile_start',
            values: { start: '18:15' },
        });
    });

    it('gives what is left to refund at the field', () => {
        const refusal = refusalOf({
            code: ProblemCode.RefundTooMuch,
            values: { maximumCents: 1250 },
        });
        expect(refusal.kind).toBe(RefusalKind.AtField);
        expect(refusal.values.amount).toMatch(/^€\s12,50$/);
    });

    it.each([
        [{ code: ProblemCode.TimeFull, values: TIME }, RefusalKind.AtTime],
        [
            { code: ProblemCode.TimeNotOffered, values: TIME },
            RefusalKind.AtTime,
        ],
        [
            { code: ProblemCode.DayClosed, values: { day: TIME.day } },
            RefusalKind.AtTime,
        ],
        [{ code: ProblemCode.RefundWaiting, values: {} }, RefusalKind.Waiting],
        [{ code: ProblemCode.RefundRefused, values: {} }, RefusalKind.TryAgain],
        [
            { code: ProblemCode.PaymentUnanswered, values: {} },
            RefusalKind.TryAgain,
        ],
        [
            { code: ProblemCode.ConfirmationUsed, values: {} },
            RefusalKind.AskAgain,
        ],
        [
            { code: ProblemCode.ConfirmationExpired, values: {} },
            RefusalKind.AskAgain,
        ],
        [{ code: ProblemCode.NotAllowed, values: {} }, RefusalKind.Shown],
        [{ code: ProblemCode.Busy, values: {} }, RefusalKind.Shown],
        [{ code: ProblemCode.NotFound, values: {} }, RefusalKind.Shown],
    ] as const)('$code', (problem, kind) => {
        expect(refusalOf(problem)).toMatchObject({
            key: `problems.${problem.code}`,
            kind,
        });
    });

    it('has one general sentence for the rest', () => {
        expect(refusalOf(null).key).toBe('problems.general');
        expect(
            refusalOf({ code: ProblemCode.CartEmpty, values: {} }).key,
        ).toBe('problems.general');
    });
});

describe('askOrders', () => {
    const address = ORDER_ADDRESSES.order('order_1');

    it('gives the checked answer', async () => {
        ask.mockResolvedValue(Response.json({ id: 'order_1' }));
        expect(await askOrders(address, Answer)).toEqual({
            answer: { id: 'order_1' },
            outcome: 'answered',
        });
        expect(ask.mock.calls[0]?.[0]).toBe('/admin/shop/orders/order_1');
    });

    it('gives the question of the server', async () => {
        const values = {
            code: 'invented-code',
            expiresAt: NOW.at,
            lines: ['Er is niets betaald.'],
            orders: null,
        };
        ask.mockResolvedValue(
            Response.json(
                { code: ProblemCode.NeedsConfirmation, values },
                { status: 409 },
            ),
        );
        expect(
            await askOrders(ORDER_ADDRESSES.cancel('order_1'), Answer, {
                body: {},
            }),
        ).toEqual({ outcome: 'asked', question: values });
    });

    it('says when the shop gave no answer', async () => {
        ask.mockRejectedValue(new TypeError('Failed to fetch'));
        expect(await askOrders(address, Answer)).toMatchObject({
            outcome: 'refused',
            refusal: { kind: RefusalKind.NoAnswer },
        });
    });

    it('never shows an answer it does not know', async () => {
        ask.mockResolvedValue(Response.json({ wrong: true }));
        expect(await askOrders(address, Answer)).toMatchObject({
            outcome: 'refused',
            refusal: { key: 'problems.general' },
        });
    });
});
