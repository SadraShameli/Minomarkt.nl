import type { SubscriberArgs } from '@medusajs/framework';
import { Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import passwordChanged from '../../../src/subscribers/staff-messages/password-changed.ts';
import password from '../../../src/subscribers/staff-messages/password.ts';
import verification from '../../../src/subscribers/staff-messages/verification.ts';

const calls = vi.hoisted(() => ({
    findMember: vi.fn(),
    listAuthIdentities: vi.fn(),
    listProviderIdentities: vi.fn(),
    maySendPasswordLink: vi.fn(),
    queue: vi.fn(),
    raise: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/staff-person.ts', () => ({
    findMember: calls.findMember,
}));
vi.mock('../../../src/workflows/staff/may-send-password-link.ts', () => ({
    maySendPasswordLink: calls.maySendPasswordLink,
}));
vi.mock(
    '../../../src/workflows/staff-messages/queue-staff-message.ts',
    () => ({ queueStaffMessage: () => ({ run: calls.queue }) }),
);
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlertAlone: () => ({ run: calls.raise }),
}));

const services: Readonly<Record<string, unknown>> = {
    [Modules.AUTH]: calls,
    logger: { error: vi.fn() },
};
const container = { resolve: (name: string) => services[name] };
const token = [
    'head',
    Buffer.from(
        JSON.stringify({
            exp: 1_893_456_000,
            jti: 'invented-request',
            provider: 'emailpass',
        }),
    ).toString('base64url'),
    'sign',
].join('.');

function send(
    listener: typeof password,
    name: string,
    data: object,
): Promise<void> {
    return listener({
        container,
        event: { data, name },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

function askPassword(actor: string): Promise<void> {
    return send(password, 'auth.password_reset', {
        actor_type: actor,
        entity_id: 'person@example.test',
        token,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.listAuthIdentities.mockResolvedValue([
        { app_metadata: { user_id: 'user_1' } },
    ]);
    calls.findMember.mockResolvedValue({
        email: 'person@example.test',
        id: 'staff_1',
        name: 'Invented Person',
        role: 'staff',
    });
    calls.maySendPasswordLink.mockResolvedValue(true);
});

describe('a forgotten password', () => {
    it('sends a staff member the link of Medusa', async () => {
        await askPassword('user');
        expect(calls.queue).toHaveBeenCalledExactlyOnceWith({
            input: {
                key: 'account:staff_password_reset:invented-request',
                kind: 'staff_password_reset',
                subject: { id: 'staff_1', type: 'staff_member' },
                receiver: 'person@example.test',
                values: {
                    address: `/reset-password?token=${token}`,
                    expiresAt: '2030-01-01T00:00:00.000Z',
                    firstName: 'Invented',
                },
            },
        });
    });

    it('does nothing for a customer', async () => {
        await askPassword('customer');
        expect(calls.listAuthIdentities).not.toHaveBeenCalled();
        expect(calls.queue).not.toHaveBeenCalled();
    });

    it('sends nothing to who is off or asked too often', async () => {
        calls.maySendPasswordLink.mockResolvedValue(false);
        await askPassword('user');
        calls.findMember.mockResolvedValue(null);
        await askPassword('user');
        expect(calls.queue).not.toHaveBeenCalled();
    });
});

describe('a new password of a staff member', () => {
    const CHANGED_AT = '2030-01-09T12:00:00.000Z';
    const change = () =>
        send(passwordChanged, 'auth.credentials_updated', {
            auth_identity_id: 'authid_1',
            provider: 'emailpass',
        });

    beforeEach(() => {
        calls.listProviderIdentities.mockResolvedValue([
            { id: 'provid_1', updated_at: new Date(CHANGED_AT) },
        ]);
    });

    it('is told to the shop, with the same key when it starts twice', async () => {
        await change();
        await change();
        const [first, second] = calls.raise.mock.calls;
        expect(first).toEqual([
            {
                input: {
                    kind: 'password_changed',
                    subject: {
                        event: String(Date.parse(CHANGED_AT)),
                        id: 'staff_1',
                        type: 'staff_member',
                    },
                    values: {
                        account: 'staff',
                        accountId: 'staff_1',
                        changedAt: CHANGED_AT,
                        email: 'person@example.test',
                        name: 'Invented Person',
                    },
                },
            },
        ]);
        expect(second).toEqual(first);
    });

    it('is not told for the owner or a customer', async () => {
        calls.findMember.mockResolvedValue({
            email: 'owner@example.test',
            id: 'staff_owner',
            name: 'Invented Owner',
            role: 'owner',
        });
        await change();
        calls.listAuthIdentities.mockResolvedValue([
            { app_metadata: { customer_id: 'cus_1' } },
        ]);
        await change();
        expect(calls.raise).not.toHaveBeenCalled();
    });
});

describe('another address of a staff member', () => {
    const ask = () =>
        send(verification, 'auth.verification_requested', {
            auth_identity_id: 'authid_1',
            code: 'invented-code',
            entity_id: 'new@example.test',
            entity_type: 'email',
            expires_at: '2030-01-09T12:00:00.000Z',
        });

    it('asks the new address, with a key that hides the code', async () => {
        await ask();
        const [[{ input }]] = calls.queue.mock.calls as [
            [{ input: { key: string; receiver: string; values: object } }],
        ];
        expect(input.receiver).toBe('new@example.test');
        expect(input.values).toMatchObject({
            address: '/verify?code=invented-code',
        });
        expect(input.key).not.toContain('invented-code');
    });

    it('does nothing for a customer', async () => {
        calls.listAuthIdentities.mockResolvedValue([
            { app_metadata: { customer_id: 'cus_1' } },
        ]);
        await ask();
        expect(calls.queue).not.toHaveBeenCalled();
    });
});
