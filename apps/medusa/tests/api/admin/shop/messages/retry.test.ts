import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/api/admin/shop/messages/[id]/retry/route';
import { settings } from '~/api/rules/settings';

const { log, requireStaff, sendMessageAgain } = vi.hoisted(() => ({
    log: vi.fn(),
    requireStaff: vi.fn(),
    sendMessageAgain: vi.fn(),
}));

vi.mock('~/modules/staff/access/require-staff', () => ({
    requireStaff,
}));
vi.mock('~/workflows/messages/send-message', () => ({
    sendMessageAgain,
}));
vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (entry: object) => {
            log(entry);
            return new sdk.StepResponse(undefined);
        }),
    };
});

const PRESSED = { key: 'invented-key' };

async function press(body: object = PRESSED) {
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
