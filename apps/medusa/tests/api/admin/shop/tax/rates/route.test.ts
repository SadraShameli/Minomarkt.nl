import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from '~/api/admin/shop/tax/rates/route';
import { findRule } from '~/api/rules/index';
import { readProblem } from '~/lib/problem';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn<
        (
            scope: unknown,
            person: unknown,
            action: unknown,
            content: unknown,
            lines: readonly string[],
        ) => unknown
    >(),
    requireStaff: vi.fn(),
    run: vi.fn(),
    useConfirmation: vi.fn(),
}));

vi.mock('~/modules/staff/access/require-staff', () => ({
    requireStaff: calls.requireStaff,
}));
vi.mock('~/modules/staff/access/confirm', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('~/workflows/vat/set-vat-rate', () => ({
    setVatRate: () => ({ run: calls.run }),
}));

const OWNER = { id: 'staff_1', name: 'Sam', role: Role.Owner };
const NEW_RATE = { rate: 1000, validFrom: '2027-02-01', vatClass: 'low' };
const ASKED_RATE = { ...NEW_RATE, before: 900 };
const CODE = 'invented-confirmation';
const ledger = {
    listVatRates: async () => [
        { class: 'low', rate: 1000, valid_from: '2027-02-01' },
        { class: 'low', rate: 900, valid_from: '2027-01-09' },
    ],
    readRates: async () => ({ high: 2100, low: 900 }),
};
const response = { json: vi.fn(), set: vi.fn() };

function ask(handler: typeof GET | typeof POST, body?: object) {
    return handler(
        {
            auth_context: {},
            body,
            scope: { resolve: () => ledger },
        } as unknown as AuthenticatedMedusaRequest,
        response as unknown as MedusaResponse,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-09T13:30:00.000Z') });
    response.set.mockReturnValue(response);
    calls.requireStaff.mockResolvedValue(OWNER);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the VAT percentages', () => {
    it('can only change before their day has come', async () => {
        await ask(GET);
        expect(response.json).toHaveBeenCalledWith({
            rates: [
                { ...NEW_RATE, canChange: true },
                {
                    canChange: false,
                    rate: 900,
                    validFrom: '2027-01-09',
                    vatClass: 'low',
                },
            ],
        });
    });

    it('ask to confirm with the old and the new one', async () => {
        await ask(POST, NEW_RATE);
        const [, person, action, content, lines] =
            calls.askConfirmation.mock.calls[0] ?? [];
        expect([person, action, content]).toEqual([
            OWNER,
            StaffAction.TaxRate,
            ASKED_RATE,
        ]);
        expect(lines?.[0]).toBe(
            'Het lage tarief gaat van 9% naar 10% vanaf 1 feb 2027.',
        );
        expect(calls.run).not.toHaveBeenCalled();
    });

    it('are saved with the key of the confirmation', async () => {
        calls.useConfirmation.mockResolvedValue(ASKED_RATE);
        calls.run.mockResolvedValue({ result: NEW_RATE });
        await ask(POST, { confirmation: CODE });
        expect(calls.run).toHaveBeenCalledWith({
            input: matching(
                expect.objectContaining({ ...NEW_RATE, key: CODE }),
            ),
        });
        expect(response.json).toHaveBeenCalledWith(NEW_RATE);
    });

    it('are not saved over a rate that changed after the question', async () => {
        calls.useConfirmation.mockResolvedValue({
            ...ASKED_RATE,
            before: 800,
        });
        const fault = await ask(POST, { confirmation: CODE }).catch(
            (error: unknown) => error,
        );
        expect(readProblem(fault)?.code).toBe(ProblemCode.ChangedMeanwhile);
        expect(calls.run).not.toHaveBeenCalled();
    });

    it('change nothing when a confirmation was used before', async () => {
        calls.useConfirmation.mockRejectedValue(new Error('Used'));
        await expect(ask(POST, { confirmation: CODE })).rejects.toThrow();
        expect(calls.run).not.toHaveBeenCalled();
    });

    it.each(['2027-01-09', '2027-01-08'])(
        'do not start on %s, which is not after today',
        async (validFrom) => {
            const fault = await ask(POST, { ...NEW_RATE, validFrom }).catch(
                (error: unknown) => error,
            );
            expect(readProblem(fault)?.code).toBe(ProblemCode.NotPossibleNow);
            expect(calls.askConfirmation).not.toHaveBeenCalled();
        },
    );

    it.each([
        ['GET', GET],
        ['POST', POST],
    ] as const)('are only for the owner with %s', async (method, handler) => {
        calls.requireStaff.mockRejectedValue(new Error('Refused'));
        await expect(ask(handler, NEW_RATE)).rejects.toThrow();
        expect(calls.requireStaff.mock.calls[0]?.[2]).toBe(StaffAction.TaxRate);
        expect(findRule(method, '/admin/shop/tax/rates')?.role).toBe(
            Role.Owner,
        );
    });
});
