import type { MedusaContainer } from '@medusajs/framework/types';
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

import { memberRow, OWNER, pretendStaff } from './pretend-staff.ts';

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

let scope: MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    ({ scope } = pretendStaff([
        memberRow(OWNER.id, { role: Role.Owner }),
        memberRow('staff_cook'),
    ]));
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
        const wanted = {
            email: 'new.person@example.test',
            name: 'New Person',
            role: Role.Staff,
            telegramNumbers: [],
        };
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
