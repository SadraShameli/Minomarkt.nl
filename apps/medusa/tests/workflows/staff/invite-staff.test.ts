import { LinkKind, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { linkLostInvitations } from '~/jobs/invitations';
import { inviteStaff } from '~/workflows/staff/invite-staff';
import { inviteStaffAgain } from '~/workflows/staff/invite-staff-again';
import { linkInvitedStaff } from '~/workflows/staff/link-invited-staff';

import { flows } from './pretend-flows';
import {
    ACT,
    memberRow,
    OWNER,
    type PretendStaff,
    pretendStaff,
} from './pretend-staff';

vi.mock(
    '@medusajs/medusa/core-flows',
    async () =>
        (await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows'))
            .coreFlows,
);
vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: () => ({ config: {} }),
}));
vi.mock('~/workflows/access/log-action', async () => ({
    logAction: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).logAction,
}));
vi.mock('~/workflows/messages/queue-message', async () => ({
    queueMessage: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).queueMessage,
}));
vi.mock('~/workflows/messages/raise-alert', async () => ({
    raiseAlert: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).raiseAlert,
}));

const NEW = 'new@example.test';
const INVITE = {
    email: NEW,
    expires_at: '2030-01-09T12:00:00.000Z',
    id: 'invite_1',
    token: 'head.content.signature',
};

let shop: PretendStaff;

function invite(more: object = {}) {
    return inviteStaff(shop.scope).run({
        input: {
            ...ACT,
            wanted: {
                email: NEW,
                name: 'New Person',
                role: Role.Staff,
                telegramNumbers: [],
                ...more,
            },
        },
    });
}

function link(userId: string) {
    return linkInvitedStaff(shop.scope).run({ input: { userId } });
}

beforeEach(() => {
    vi.resetAllMocks();
    shop = pretendStaff([
        memberRow(OWNER.id, { role: Role.Owner, user_id: OWNER.userId }),
    ]);
    flows.createInvites.mockResolvedValue([INVITE]);
    flows.refreshInvites.mockResolvedValue([
        { ...INVITE, token: 'head.newer.signature' },
    ]);
});

describe('inviting staff', () => {
    it('makes a row without a user and queues the mail', async () => {
        const { result } = await invite({ telegramNumbers: ['1001'] });
        expect(shop.members.at(-1)).toMatchObject({
            email: NEW,
            role: Role.Staff,
            user_id: null,
        });
        expect(shop.accounts).toHaveLength(1);
        const [link] = shop.links;
        expect(link).toMatchObject({
            kind: LinkKind.StaffInvite,
            subject: INVITE.id,
        });
        const address = `/invite?token=head.content.${String(link?.code)}`;
        expect(result.address).toBe(address);
        expect(flows.queueMessage).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                kind: 'staff_invite',
                receiver: NEW,
                values: {
                    address,
                    expiresAt: INVITE.expires_at,
                    firstName: 'New',
                },
            }),
        );
        expect(JSON.stringify(flows.logAction.mock.calls)).not.toContain(NEW);
    });

    it('refuses an address or a number in use', async () => {
        await expect(
            invite({ email: 'staff_owner@example.test' }),
        ).rejects.toMatchObject({ code: 'shop:address_in_use' });
        shop.accounts.push({
            id: 'account_owner',
            staff_member_id: OWNER.id,
            telegram_user_id: '1001',
        });
        await expect(
            invite({ telegramNumbers: ['1001'] }),
        ).rejects.toMatchObject({ code: 'shop:still_used' });
        expect(shop.members).toHaveLength(1);
    });

    it('sends an ended invitation again with a new link', async () => {
        shop.members.push(
            memberRow('staff_new', { email: NEW, user_id: null }),
        );
        shop.invites.push({ email: NEW, id: INVITE.id });
        shop.links.push({
            id: 'link_before',
            kind: LinkKind.StaffInvite,
            subject: INVITE.id,
            used_at: null,
        });
        const { result } = await inviteStaffAgain(shop.scope).run({
            input: { ...ACT, staffId: 'staff_new' },
        });
        const [before, link] = shop.links;
        expect(before?.used_at).not.toBeNull();
        expect(link?.used_at).toBeNull();
        expect(result.address).toBe(
            `/invite?token=head.newer.${String(link?.code)}`,
        );
        expect(flows.refreshInvites).toHaveBeenCalledExactlyOnceWith({
            invite_ids: [INVITE.id],
        });
        expect(flows.createInvites).not.toHaveBeenCalled();
        expect(flows.queueMessage).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ kind: 'staff_invite', receiver: NEW }),
        );
    });
});

describe('a new link that a later step could not finish', () => {
    it('goes away, and the one before works again', async () => {
        shop.members.push(
            memberRow('staff_new', { email: NEW, user_id: null }),
        );
        shop.invites.push({ email: NEW, id: INVITE.id });
        shop.links.push({
            id: 'link_before',
            kind: LinkKind.StaffInvite,
            subject: INVITE.id,
            used_at: null,
        });
        flows.queueMessage.mockImplementationOnce(() => {
            throw new Error('invented fault');
        });
        await expect(
            inviteStaffAgain(shop.scope).run({
                input: { ...ACT, staffId: 'staff_new' },
            }),
        ).rejects.toThrow('invented fault');
        expect(shop.links).toEqual([
            expect.objectContaining({ id: 'link_before', used_at: null }),
        ]);
    });
});

describe('an accepted invitation', () => {
    beforeEach(() => {
        shop.members.push(
            memberRow('staff_new', { email: NEW, user_id: null }),
        );
        shop.users.push({ email: NEW, id: 'user_new' });
    });

    it('links the user to the row', async () => {
        await link('user_new');
        expect(shop.members.at(-1)?.user_id).toBe('user_new');
    });

    it('is found by the job when the shop stopped halfway', async () => {
        expect(await linkLostInvitations(shop.scope)).toEqual({ linked: 1 });
        expect(shop.members.at(-1)?.user_id).toBe('user_new');
    });

    it('is linked by the job when the one before it fails', async () => {
        const other = 'other@example.test';
        shop.members.push(
            memberRow('staff_other', { email: other, user_id: null }),
        );
        shop.users.push({ email: other, id: 'user_other' });
        flows.logAction.mockImplementationOnce(() => {
            throw new Error('invented fault');
        });
        await expect(linkLostInvitations(shop.scope)).rejects.toThrow(
            AggregateError,
        );
        expect(shop.members.map(({ user_id }) => user_id)).toEqual([
            'user_owner',
            null,
            'user_other',
        ]);
    });

    it('opens nothing for a user without a row', async () => {
        shop.users.push({ email: 'stranger@example.test', id: 'user_other' });
        const { result } = await link('user_other');
        expect(result.staffId).toBeNull();
        expect(flows.logAction).not.toHaveBeenCalled();
    });

    it('is not taken over with the address of an open invitation', async () => {
        shop.invites.push({ email: NEW, id: 'invite_of_somebody_else' });
        const { result } = await link('user_new');
        expect(result.staffId).toBeNull();
    });
});
