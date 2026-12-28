import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { STAFF_MODULE } from '~/modules/staff/index';
import { readStaff, type StaffReader } from '~/modules/staff/overview';
import { SYSTEM_MODULE } from '~/modules/system/index';

const calls = vi.hoisted(() => ({
    listAuthIdentities: vi.fn(),
    listAuthMfa: vi.fn(),
    listInvites: vi.fn(),
    listMessages: vi.fn(),
    listStaffMembers: vi.fn(),
    logView: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', () => ({
    logView: calls.logView,
}));

const services: Readonly<Record<string, unknown>> = {
    [Modules.AUTH]: calls,
    [Modules.USER]: calls,
    [STAFF_MODULE]: calls,
    [SYSTEM_MODULE]: calls,
};
const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;

const reader: StaffReader = {
    channel: Channel.Dashboard,
    person: {
        kind: ActorKind.Staff,
        name: 'Invented Owner',
        role: Role.Owner,
        staffId: 'staff_owner',
    },
};
const COOK = {
    accounts: [{ telegram_user_id: '1001' }],
    asked_email: 'asked@example.test',
    email: 'cook@example.test',
    id: 'staff_cook',
    last_sign_in_at: '2030-01-09T12:00:00.000Z',
    name: 'Invented Cook',
    on: true,
    role: Role.Staff,
    user_id: 'user_cook',
};

beforeEach(() => {
    vi.resetAllMocks();
    calls.listAuthIdentities.mockResolvedValue([{ id: 'authid_1' }]);
    calls.listAuthMfa.mockResolvedValue([{ id: 'mfa_1' }]);
    calls.listInvites.mockResolvedValue([]);
    calls.listMessages.mockResolvedValue([]);
});

describe('reading staff', () => {
    it('gives owners first, and writes who looked', async () => {
        calls.listStaffMembers.mockResolvedValue([
            COOK,
            { ...COOK, id: 'staff_owner', role: Role.Owner },
        ]);
        const staff = await readStaff(scope, reader);
        expect(staff.map(({ id }) => id)).toEqual([
            'staff_owner',
            'staff_cook',
        ]);
        expect(staff[1]).toMatchObject({
            askedEmail: 'asked@example.test',
            invitation: null,
            lastSignInAt: '2030-01-09T12:00:00.000Z',
            secondStepDone: true,
            telegramNumbers: ['1001'],
        });
        expect(calls.logView).toHaveBeenCalledExactlyOnceWith(scope, {
            ...reader,
            screen: 'staff',
            subject: 'staff',
        });
    });

    it('shows an open invitation that ended, with its mail', async () => {
        calls.listStaffMembers.mockResolvedValue([{ ...COOK, user_id: null }]);
        calls.listInvites.mockResolvedValue([
            { expires_at: '2020-01-09T12:00:00.000Z', id: 'invite_1' },
        ]);
        calls.listMessages.mockResolvedValue([{ state: 'failed' }]);
        const [person] = await readStaff(scope, reader);
        expect(person).toMatchObject({
            invitation: {
                expiresAt: '2020-01-09T12:00:00.000Z',
                isExpired: true,
                mail: 'failed',
            },
            secondStepDone: false,
        });
        expect(calls.listMessages).toHaveBeenCalledExactlyOnceWith(
            {
                key: 'account:staff_invite:invite_1:2020-01-09T12:00:00.000Z',
            },
            { select: ['state'], take: 1 },
        );
    });

    it('says that the present invitation has no mail', async () => {
        calls.listStaffMembers.mockResolvedValue([{ ...COOK, user_id: null }]);
        calls.listInvites.mockResolvedValue([
            { expires_at: '2099-01-09T12:00:00.000Z', id: 'invite_1' },
        ]);
        const [person] = await readStaff(scope, reader);
        expect(person?.invitation).toMatchObject({
            isExpired: false,
            mail: null,
        });
    });
});
