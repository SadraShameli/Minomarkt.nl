import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { sendPasswordLink } from '~/workflows/staff/send-password-link';

const calls = vi.hoisted(() => ({
    isReached: vi.fn(),
    requireMember: vi.fn(),
    requireMonthRoom: vi.fn(),
    requireStaffMail: vi.fn(),
    run: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('@medusajs/medusa/core-flows', () => ({
    generateResetPasswordTokenWorkflow: () => ({ run: calls.run }),
}));
vi.mock('~/api/limits/count', () => ({ isReached: calls.isReached }));
vi.mock('~/modules/staff/access/log', () => ({
    actorOf: vi.fn(),
    writeLog: calls.writeLog,
}));
vi.mock('~/workflows/account/password-identity', () => ({
    PASSWORD_PROVIDER: 'emailpass',
}));
vi.mock('~/workflows/messages/tell-mail-limit', () => ({
    requireMonthRoom: calls.requireMonthRoom,
}));
vi.mock('~/workflows/staff/staff-mail', () => ({
    requireStaffMail: calls.requireStaffMail,
}));
vi.mock('~/workflows/staff/staff-rules', () => ({
    requireMember: calls.requireMember,
}));

const scope = {
    resolve: () => ({ projectConfig: { http: {} } }),
} as unknown as MedusaContainer;

function send(): Promise<void> {
    return sendPasswordLink(scope, {
        channel: Channel.Dashboard,
        key: 'press-1',
        person: {
            email: 'sam@example.test',
            id: 'staff_1',
            name: 'Sam',
            role: Role.Owner,
            secondStepDone: true,
            telegramNumbers: [],
            userId: 'user_1',
        },
        staffId: 'staff_2',
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.isReached.mockResolvedValue({ allowed: true, waitSeconds: 0 });
    calls.requireMember.mockResolvedValue({
        email: 'noor@example.test',
        on: true,
        user_id: 'user_2',
    });
});

it('asks Medusa for the link and logs it', async () => {
    await send();
    expect(calls.run).toHaveBeenCalledOnce();
    expect(calls.writeLog).toHaveBeenCalledOnce();
});

it('asks no link when the mails of the month are used', async () => {
    const refused = new Error('The month has no room');
    calls.requireMonthRoom.mockRejectedValue(refused);
    await expect(send()).rejects.toBe(refused);
    expect(calls.run).not.toHaveBeenCalled();
    expect(calls.writeLog).not.toHaveBeenCalled();
});

it('asks no link when no mail can reach the address', async () => {
    const refused = new Error('The address is blocked');
    calls.requireStaffMail.mockRejectedValue(refused);
    await expect(send()).rejects.toBe(refused);
    expect(calls.requireStaffMail).toHaveBeenCalledWith(
        scope,
        'noor@example.test',
        'staff_password_reset',
    );
    expect(calls.run).not.toHaveBeenCalled();
    expect(calls.writeLog).not.toHaveBeenCalled();
});
