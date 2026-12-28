import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { savedStateOfMember } from '~/modules/staff/overview';
import { removeStaff } from '~/workflows/staff/remove-staff';
import { saveStaff } from '~/workflows/staff/save-staff';
import type { StaffChanges } from '~/workflows/staff/staff-input';
import { requireMember } from '~/workflows/staff/staff-rules';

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
vi.mock('~/workflows/access/log-action', async () => ({
    logAction: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).logAction,
}));
vi.mock('~/workflows/messages/raise-alert', async () => ({
    raiseAlert: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).raiseAlert,
}));

const { requireMonthRoom } = vi.hoisted(() => ({ requireMonthRoom: vi.fn() }));

vi.mock('~/workflows/messages/tell-mail-limit', () => ({
    hasMonthRoom: vi.fn(),
    requireMonthRoom,
}));

let shop: PretendStaff;

function save(
    staffId: string,
    changes: StaffChanges,
    seen: string | null = null,
) {
    return saveStaff(shop.scope).run({
        input: { ...ACT, changes, seen, staffId },
    });
}

function remove(staffId: string) {
    return removeStaff(shop.scope).run({ input: { ...ACT, staffId } });
}

function memberOf(id: string) {
    return shop.members.find((member) => member.id === id);
}

beforeEach(() => {
    vi.resetAllMocks();
    shop = pretendStaff([
        memberRow(OWNER.id, { role: Role.Owner }),
        memberRow('staff_cook'),
    ]);
});

describe('changing staff', () => {
    it('keeps the session after another name or a higher role', async () => {
        await save('staff_cook', { name: 'Other Name', role: Role.Owner });
        expect(memberOf('staff_cook')).toMatchObject({
            name: 'Other Name',
            role: Role.Owner,
            sessions_valid_after: null,
        });
    });

    it.each<StaffChanges>([{ on: false }, { role: Role.Staff }])(
        'ends every session after %o',
        async (changes) => {
            shop.members.push(memberRow('staff_second', { role: Role.Owner }));
            await save('staff_second', changes);
            expect(
                memberOf('staff_second')?.sessions_valid_after,
            ).toBeInstanceOf(Date);
        },
    );

    it('refuses a person that another owner changed meanwhile', async () => {
        const seen = savedStateOfMember(
            await requireMember(shop.scope, 'staff_cook'),
        );
        await save('staff_cook', { telegramNumbers: ['1001'] }, seen);
        await expect(
            save('staff_cook', { telegramNumbers: ['1002'] }, seen),
        ).rejects.toMatchObject({ code: 'shop:changed_meanwhile' });
        expect(
            shop.accounts.map(({ telegram_user_id }) => telegram_user_id),
        ).toEqual(['1001']);
    });

    it('refuses to take power from oneself', async () => {
        shop.members.push(memberRow('staff_second', { role: Role.Owner }));
        await expect(
            save(OWNER.id, { role: Role.Staff }),
        ).rejects.toMatchObject({ code: 'shop:not_allowed' });
        expect(memberOf(OWNER.id)?.role).toBe(Role.Owner);
    });

    it('keeps the last owner', async () => {
        shop.members.push(memberRow('staff_second', { role: Role.Owner }));
        Object.assign(memberOf(OWNER.id) ?? {}, { on: false });
        await expect(save('staff_second', { on: false })).rejects.toMatchObject(
            { code: 'shop:not_possible_now' },
        );
        await expect(remove('staff_second')).rejects.toMatchObject({
            code: 'shop:not_possible_now',
        });
    });

    it('takes no Telegram number of somebody else', async () => {
        await save('staff_cook', { telegramNumbers: ['1001'] });
        await expect(
            save(OWNER.id, { name: 'New Name', telegramNumbers: ['1001'] }),
        ).rejects.toMatchObject({
            code: 'shop:still_used',
            message: expect.stringContaining('staff_cook') as unknown,
        });
        expect(memberOf(OWNER.id)?.name).toBe('Invented Person');
        await save('staff_cook', { telegramNumbers: ['1002'] });
        expect(
            shop.accounts.map(({ telegram_user_id }) => telegram_user_id),
        ).toEqual(['1002']);
    });
});

describe('another email address', () => {
    it('counts only after it is confirmed', async () => {
        flows.requestVerification.mockResolvedValue({ verified_at: null });
        const { result } = await save('staff_cook', {
            email: 'new@example.test',
        });
        expect(result).toEqual({ waitsForEmail: true });
        expect(flows.requestVerification).toHaveBeenCalledExactlyOnceWith({
            auth_identity_id: 'authid_1',
            code_provider: 'token',
            entity_id: 'new@example.test',
            entity_type: 'email',
        });
        expect(memberOf('staff_cook')).toMatchObject({
            asked_email: 'new@example.test',
            email: 'staff_cook@example.test',
        });
        expect(flows.raiseAlert).not.toHaveBeenCalled();
    });

    it('counts at once when it was confirmed before', async () => {
        shop.ways.push({
            entity_id: 'staff_cook@example.test',
            id: 'way_1',
            provider: 'emailpass',
        });
        flows.requestVerification.mockResolvedValue({
            verified_at: '2026-12-26T12:00:00.000Z',
        });
        await save('staff_cook', { email: 'before@example.test' });
        expect(memberOf('staff_cook')).toMatchObject({
            asked_email: null,
            email: 'before@example.test',
        });
        expect(shop.ways[0]?.entity_id).toBe('before@example.test');
        expect(flows.raiseAlert).toHaveBeenCalledExactlyOnceWith({
            kind: 'staff_email_changed',
            subject: {
                event: ACT.key,
                id: 'staff_cook',
                type: 'staff_member',
            },
            values: {
                name: 'Invented Person',
                newEmail: 'before@example.test',
                oldEmail: 'staff_cook@example.test',
                staffId: 'staff_cook',
            },
        });
    });

    it('no longer waits when the owner puts the old one back', async () => {
        flows.requestVerification.mockResolvedValue({ verified_at: null });
        await save('staff_cook', { email: 'wrong@example.test' });
        await save('staff_cook', { name: 'Other Name' });
        expect(memberOf('staff_cook')?.asked_email).toBe('wrong@example.test');
        const { result } = await save('staff_cook', {
            email: 'staff_cook@example.test',
        });
        expect(result).toEqual({ waitsForEmail: false });
        expect(memberOf('staff_cook')).toMatchObject({
            asked_email: null,
            email: 'staff_cook@example.test',
        });
        expect(flows.logAction).toHaveBeenLastCalledWith(
            expect.objectContaining({
                details: expect.objectContaining({
                    fields: ['email'],
                }) as unknown,
            }),
        );
        expect(flows.requestVerification).toHaveBeenCalledOnce();
    });

    it('is refused when no mail can go out to confirm it', async () => {
        requireMonthRoom.mockRejectedValue(new Error('The month has no room'));
        await expect(
            save('staff_cook', { email: 'new@example.test' }),
        ).rejects.toBeDefined();
        expect(memberOf('staff_cook')?.asked_email).toBeNull();
        expect(flows.requestVerification).not.toHaveBeenCalled();
    });

    it('is refused when somebody uses it', async () => {
        await expect(
            save('staff_cook', { email: 'staff_owner@example.test' }),
        ).rejects.toMatchObject({ code: 'shop:address_in_use' });
    });
});

describe('removing staff', () => {
    it('keeps the row, frees the rest and ends the sessions', async () => {
        await save('staff_cook', { telegramNumbers: ['1001'] });
        shop.requests.push({ assigned_to: 'staff_cook', id: 'request_1' });
        await remove('staff_cook');
        expect(memberOf('staff_cook')).toMatchObject({
            name: 'Invented Person',
            on: false,
            removed_at: expect.any(Date) as unknown,
            sessions_valid_after: expect.any(Date) as unknown,
        });
        expect(shop.accounts).toEqual([]);
        expect(shop.requests[0]?.assigned_to).toBeNull();
        expect(flows.removeUser).toHaveBeenCalledExactlyOnceWith({
            userId: 'user_staff_cook',
        });
    });

    it('ends an open invitation', async () => {
        shop.members.push(memberRow('staff_new', { user_id: null }));
        shop.invites.push({ email: 'staff_new@example.test', id: 'invite_1' });
        await remove('staff_new');
        expect(flows.deleteInvites).toHaveBeenCalledExactlyOnceWith({
            ids: ['invite_1'],
        });
        expect(flows.removeUser).not.toHaveBeenCalled();
    });

    it('refuses oneself', async () => {
        await expect(remove(OWNER.id)).rejects.toMatchObject({
            code: 'shop:not_allowed',
        });
    });
});
