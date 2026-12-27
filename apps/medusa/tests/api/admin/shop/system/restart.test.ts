import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/api/admin/shop/system/restart/route';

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
    restart: vi.fn(),
    useConfirmation: vi.fn(),
}));

vi.mock('~/modules/pickup/index', () => ({
    PICKUP_MODULE: 'pickup',
}));
vi.mock('~/modules/staff/access/confirm', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('~/modules/staff/access/log', () => ({
    actorOf: ({ id }: { id: string }) => ({ staffId: id }),
}));
vi.mock('~/modules/staff/access/require-staff', () => ({
    requireStaff: calls.requireStaff,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({ groups: [] }),
}));
vi.mock('~/workflows/system/restart', () => ({
    readRestart: vi.fn(),
    restart: () => ({ run: calls.restart }),
}));

const listPickupDays = vi.fn();

function send(body: object): Promise<void> {
    return POST(
        {
            auth_context: {},
            body,
            scope: { resolve: () => ({ listPickupDays }) },
        } as unknown as AuthenticatedMedusaRequest,
        { json: vi.fn() } as unknown as MedusaResponse,
    );
}

function linesAsked(): string | undefined {
    return calls.askConfirmation.mock.calls[0]?.[4].join(' ');
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-09T17:00:00.000Z') });
    calls.requireStaff.mockResolvedValue({ id: 'staff_1' });
    calls.restart.mockResolvedValue({ result: { programs: [] } });
    listPickupDays.mockResolvedValue([]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('restarting from the dashboard', () => {
    it('asks first, with a warning while the shop is open', async () => {
        listPickupDays.mockResolvedValue([
            {
                closed: false,
                closes: '21:00',
                day: '2027-01-09',
                opens: '12:00',
            },
        ]);
        await send({});
        expect(linesAsked()).toContain('je bent nu open');
        expect(calls.restart).not.toHaveBeenCalled();
    });

    it('gives no such warning when it is closed', async () => {
        await send({});
        expect(linesAsked()).not.toContain('je bent nu open');
    });

    it('starts after the confirmation', async () => {
        await send({ confirmation: 'code' });
        expect(calls.useConfirmation).toHaveBeenCalledOnce();
        expect(calls.restart).toHaveBeenCalledOnce();
    });

    it('does nothing for someone without the right', async () => {
        calls.requireStaff.mockRejectedValue(new Error('not allowed'));
        await expect(send({ confirmation: 'code' })).rejects.toThrow(
            'not allowed',
        );
        expect(calls.restart).not.toHaveBeenCalled();
    });
});
