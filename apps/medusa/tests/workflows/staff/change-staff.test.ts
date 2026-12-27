import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import {
    askStaffChange,
    confirmStaffChange,
    type StaffChange,
    StaffWork,
} from '~/workflows/staff/change-staff';
import {
    removeInvitation,
    removeUser,
    wantedFromEmail,
} from '~/workflows/staff/medusa-staff';

import { flows } from './pretend-flows.ts';
import {
    memberRow,
    OWNER,
    type PretendStaff,
    pretendStaff,
} from './pretend-staff.ts';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn(),
    inviteStaff: vi.fn(),
    inviteStaffAgain: vi.fn(),
    removeStaff: vi.fn(),
    resetSecondStep: vi.fn(),
    saveStaff: vi.fn(),
    sendPasswordLink: vi.fn(),
    useConfirmation: vi.fn(),
    writeLog: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock(
    '@medusajs/medusa/core-flows',
    async () => (await import('./pretend-flows.ts')).coreFlows,
);
vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        DASHBOARD_ADDRESS: 'https://dashboard.example.test',
    }),
}));
vi.mock('~/modules/staff/access/confirm', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('~/modules/staff/access/log', () => ({
    actorOf: ({ id }: { id: string }) => ({ staffId: id }),
    writeLog: calls.writeLog,
    writeRefused: calls.writeRefused,
}));
vi.mock('~/workflows/access/reset-second-step', () => ({
    resetSecondStep: () => ({ run: calls.resetSecondStep }),
}));
vi.mock('~/workflows/staff/invite-staff', () => ({
    inviteStaff: () => ({ run: calls.inviteStaff }),
}));
vi.mock('~/workflows/staff/invite-staff-again', () => ({
    inviteStaffAgain: () => ({ run: calls.inviteStaffAgain }),
}));
vi.mock('~/workflows/staff/remove-staff', () => ({
    removeStaff: () => ({ run: calls.removeStaff }),
}));
vi.mock('~/workflows/staff/save-staff', () => ({
    saveStaff: () => ({ run: calls.saveStaff }),
}));
vi.mock('~/workflows/staff/send-password-link', () => ({
    sendPasswordLink: calls.sendPasswordLink,
}));

const REMOVAL: StaffChange = { staffId: 'staff_cook', work: StaffWork.Remove };

let shop: PretendStaff;
let scope: MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    shop = pretendStaff([
        memberRow(OWNER.id, { role: Role.Owner }),
        memberRow('staff_cook'),
    ]);
    scope = shop.scope;
});

describe('a change of staff', () => {
    it('is asked first, and named', async () => {
        await askStaffChange(scope, OWNER, REMOVAL);
        expect(calls.askConfirmation).toHaveBeenCalledExactlyOnceWith(
            scope,
            OWNER,
            'staff.change',
            REMOVAL,
            [
                expect.stringContaining('Invented Person'),
                expect.stringContaining('Aanvragen'),
            ],
            { subject: 'staff_cook' },
        );
        expect(calls.removeStaff).not.toHaveBeenCalled();
    });

    it('runs what was confirmed, at its own address only', async () => {
        calls.useConfirmation.mockResolvedValue(REMOVAL);
        const confirm = (staffId: string) =>
            confirmStaffChange(scope, OWNER, 'code', {
                staffId,
                work: StaffWork.Remove,
            });
        await expect(confirm(OWNER.id)).rejects.toMatchObject({
            code: 'shop:not_found',
        });
        expect(calls.removeStaff).not.toHaveBeenCalled();
        await confirm('staff_cook');
        expect(calls.removeStaff).toHaveBeenCalledOnce();
    });

    it('gives the link of an invitation to copy', async () => {
        const wanted = wantedFromEmail('New.Person@example.test');
        calls.useConfirmation.mockResolvedValue({ wanted, work: 'invite' });
        calls.inviteStaff.mockResolvedValue({
            result: { address: '/invite?token=invented', staffId: 'staff_new' },
        });
        expect(
            await confirmStaffChange(scope, OWNER, 'code', {
                work: StaffWork.Invite,
            }),
        ).toEqual({
            link: 'https://dashboard.example.test/app/invite?token=invented',
            waitsForEmail: false,
        });
        expect(wanted).toMatchObject({ name: 'new.person', role: Role.Staff });
    });

    it('writes a refusal in the log', async () => {
        calls.useConfirmation.mockResolvedValue(REMOVAL);
        calls.removeStaff.mockImplementation(async () =>
            throwProblem(ProblemCode.NotAllowed, {}),
        );
        await expect(
            confirmStaffChange(scope, OWNER, 'code', {
                staffId: 'staff_cook',
                work: StaffWork.Remove,
            }),
        ).rejects.toMatchObject({ code: 'shop:not_allowed' });
        expect(calls.writeRefused).toHaveBeenCalledOnce();
        expect(calls.writeLog).not.toHaveBeenCalled();
    });
});

describe("Medusa's own buttons", () => {
    it('remove a user through our workflow', async () => {
        await removeUser(scope, OWNER, 'user_staff_cook');
        expect(calls.removeStaff).toHaveBeenCalledExactlyOnceWith({
            input: matching(expect.objectContaining({ staffId: 'staff_cook' })),
        });
        expect(flows.removeUser).not.toHaveBeenCalled();
    });

    it('remove a user without a row, but never oneself', async () => {
        await removeUser(scope, OWNER, 'user_stranger');
        expect(flows.removeUser).toHaveBeenCalledExactlyOnceWith({
            userId: 'user_stranger',
        });
        await expect(
            removeUser(scope, { ...OWNER, userId: 'user_x' }, 'user_x'),
        ).rejects.toMatchObject({ code: 'shop:not_allowed' });
    });

    it('end an invitation together with its row', async () => {
        shop.members.push(memberRow('staff_new', { user_id: null }));
        shop.invites.push({ email: 'staff_new@example.test', id: 'invite_1' });
        await removeInvitation(scope, OWNER, 'invite_1');
        expect(calls.removeStaff).toHaveBeenCalledExactlyOnceWith({
            input: matching(expect.objectContaining({ staffId: 'staff_new' })),
        });
    });
});
