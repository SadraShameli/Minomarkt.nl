import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../../../../../src/api/admin/shop/messages/[id]/retry/route.ts';
import { settings } from '../../../../../src/api/rules/settings.ts';

const { log, requireStaff, sendMessageAgain } = vi.hoisted(() => ({
    log: vi.fn(),
    requireStaff: vi.fn(),
    sendMessageAgain: vi.fn(),
}));

vi.mock('../../../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff,
}));
vi.mock('../../../../../src/workflows/messages/send-message.ts', () => ({
    sendMessageAgain,
}));
vi.mock('../../../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (entry: object) => {
            log(entry);
            return new sdk.StepResponse(undefined);
        }),
    };
});

async function press(body: object = { key: 'invented-key' }) {
    const json = vi.fn();
    await POST(
        {
            auth_context: {},
            body,
            params: { id: 'msg_1' },
            scope: createMedusaContainer(),
        } as unknown as AuthenticatedMedusaRequest,
        { json } as unknown as MedusaResponse,
    );
    return json.mock.calls[0]?.[0] as unknown;
}

beforeEach(() => {
    vi.resetAllMocks();
    requireStaff.mockResolvedValue({
        id: 'staff_1',
        name: 'Invented Person',
        role: Role.Owner,
    });
    sendMessageAgain.mockResolvedValue({
        channel: 'email',
        kind: 'order_ready',
        receiver: 'anna@example.test',
        state: 'sent',
    });
});

describe('trying a message again', () => {
    it('sends the row, writes the log and answers its state', async () => {
        expect(await press()).toEqual({ state: 'sent' });
        expect(sendMessageAgain).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            'msg_1',
        );
        expect(log).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                action: 'message.retry',
                details: { channel: 'email', kind: 'order_ready' },
                key: 'invented-key',
                subject: 'msg_1',
            }),
        );
        expect(JSON.stringify(log.mock.calls)).not.toContain('anna');
    });

    it('is only for the owner', async () => {
        expect(settings.rules).toContainEqual(
            expect.objectContaining({
                action: 'message.retry',
                address: '/admin/shop/messages/:id/retry',
                role: Role.Owner,
            }),
        );
        requireStaff.mockRejectedValue(new Error('not allowed'));
        await expect(press()).rejects.toThrow('not allowed');
        expect(sendMessageAgain).not.toHaveBeenCalled();
    });

    it('says so when the message was sent already', async () => {
        sendMessageAgain.mockRejectedValue(
            Object.assign(new Error('{}'), { code: 'shop:already_done' }),
        );
        await expect(press()).rejects.toMatchObject({
            code: 'shop:already_done',
        });
        expect(log).not.toHaveBeenCalled();
    });

    it('needs the key of the press', async () => {
        await expect(press({})).rejects.toMatchObject({
            code: 'shop:details_missing',
        });
        expect(sendMessageAgain).not.toHaveBeenCalled();
    });
});
