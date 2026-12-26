import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../../../../../src/api/admin/shop/ordering/route.ts';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn(),
    requireStaff: vi.fn(),
    startOrdering: vi.fn(),
    stopOrdering: vi.fn(),
    useConfirmation: vi.fn(),
}));

vi.mock('../../../../../src/modules/staff/access/confirm.ts', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('../../../../../src/modules/staff/access/log.ts', () => ({
    actorOf: ({ id }: { id: string }) => ({ staffId: id }),
}));
vi.mock('../../../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff: calls.requireStaff,
}));
vi.mock('../../../../../src/workflows/orders/switch-ordering.ts', () => ({
    startOrdering: () => ({ run: calls.startOrdering }),
    stopOrdering: () => ({ run: calls.stopOrdering }),
}));

const json = vi.fn();
const STOP = {
    on: false,
    reason: 'Invented reason',
    reopensAt: '2030-01-09T11:00:00.000Z',
};

function send(body: object) {
    return POST(
        { body, scope: {} } as unknown as AuthenticatedMedusaRequest,
        { json } as unknown as MedusaResponse,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.requireStaff.mockResolvedValue({ id: 'staff_1' });
    calls.startOrdering.mockResolvedValue({ result: { version: 'v2' } });
    calls.stopOrdering.mockResolvedValue({ result: { version: 'v2' } });
});

describe('stopping and starting', () => {
    it('asks first', async () => {
        await send(STOP);
        expect(calls.askConfirmation.mock.calls[0]?.[3]).toEqual(STOP);
        expect(calls.stopOrdering).not.toHaveBeenCalled();
    });

    it('stops with what was confirmed', async () => {
        calls.useConfirmation.mockResolvedValue(STOP);
        await send({ confirmation: 'code' });
        expect(calls.stopOrdering).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                actor: { staffId: 'staff_1' },
                reason: STOP.reason,
                reopensAt: STOP.reopensAt,
            }),
        });
        expect(json).toHaveBeenCalledExactlyOnceWith({ version: 'v2' });
    });

    it('starts again', async () => {
        calls.useConfirmation.mockResolvedValue({ on: true });
        await send({ confirmation: 'code' });
        expect(calls.startOrdering).toHaveBeenCalledOnce();
    });

    it('takes no change next to the code', async () => {
        await expect(
            send({ confirmation: 'code', on: true }),
        ).rejects.toMatchObject({ code: 'shop:details_missing' });
    });
});
