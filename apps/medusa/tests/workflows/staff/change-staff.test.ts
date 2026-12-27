import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import { savedStateOfMember } from '~/modules/staff/overview';
import {
    startChangingStaff,
    startInviting,
} from '~/workflows/staff/change-staff';
import {
    type NewStaff,
    type StaffRequest,
    StaffWork,
} from '~/workflows/staff/staff-input';
import { requireMember } from '~/workflows/staff/staff-rules';

import { memberRow, OWNER, pretendStaff } from './pretend-staff';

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
    async () =>
        (await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows'))
            .coreFlows,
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

const REMOVAL: StaffRequest = { work: StaffWork.Remove };
const CODE = { confirmation: 'code' };
const NEW: NewStaff = {
    email: 'new.person@example.test',
    name: 'New Person',
    role: Role.Staff,
    telegramNumbers: [],
};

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
        await startChangingStaff(scope, OWNER, 'staff_cook', REMOVAL);
        expect(calls.askConfirmation).toHaveBeenCalledExactlyOnceWith(
            scope,
            OWNER,
            'staff.change',
            { request: REMOVAL, staffId: 'staff_cook' },
            [
                expect.stringContaining('Invented Person'),
                expect.stringContaining('Aanvragen'),
            ],
            { subject: 'staff_cook' },
        );
        expect(calls.removeStaff).not.toHaveBeenCalled();
    });

    it.each([
        ['new@example.test', 'telt pas als Invented Person'],
        ['staff_cook@example.test', 'blijft inloggen met staff_cook@'],
    ])('says what happens with the address %s', async (email, words) => {
        const seen = savedStateOfMember(
            await requireMember(scope, 'staff_cook'),
        );
        await startChangingStaff(scope, OWNER, 'staff_cook', {
            email,
            seen,
            work: StaffWork.Save,
        });
        expect(calls.askConfirmation.mock.calls[0]?.[4]).toEqual([
            expect.stringContaining(words),
        ]);
    });

    it('runs what was confirmed, at its own address only', async () => {
        calls.useConfirmation.mockResolvedValue({
            request: REMOVAL,
            staffId: 'staff_cook',
        });
        await expect(
            startChangingStaff(scope, OWNER, OWNER.id, CODE),
        ).rejects.toMatchObject({ code: 'shop:not_found' });
        await expect(startInviting(scope, OWNER, CODE)).rejects.toMatchObject({
            code: 'shop:not_found',
        });
        expect(calls.removeStaff).not.toHaveBeenCalled();
        await startChangingStaff(scope, OWNER, 'staff_cook', CODE);
        expect(calls.removeStaff).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                staffId: 'staff_cook',
            }) as unknown,
        });
    });

    it('saves only the fields that were sent', async () => {
        calls.useConfirmation.mockResolvedValue({
            request: { name: 'Other', seen: 'seen_1', work: StaffWork.Save },
            staffId: 'staff_cook',
        });
        calls.saveStaff.mockResolvedValue({ result: { waitsForEmail: false } });
        await startChangingStaff(scope, OWNER, 'staff_cook', CODE);
        expect(calls.saveStaff).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                changes: { name: 'Other' },
                seen: 'seen_1',
            }) as unknown,
        });
    });

    it('gives the link of an invitation to copy', async () => {
        calls.useConfirmation.mockResolvedValue({ wanted: NEW });
        calls.inviteStaff.mockResolvedValue({
            result: { address: '/invite?token=invented', staffId: 'staff_new' },
        });
        expect(await startInviting(scope, OWNER, CODE)).toEqual({
            link: 'https://dashboard.example.test/app/invite?token=invented',
            waitsForEmail: false,
        });
    });

    it('writes a refusal in the log', async () => {
        calls.useConfirmation.mockResolvedValue({
            request: REMOVAL,
            staffId: 'staff_cook',
        });
        calls.removeStaff.mockImplementation(async () =>
            throwProblem(ProblemCode.NotAllowed, {}),
        );
        await expect(
            startChangingStaff(scope, OWNER, 'staff_cook', CODE),
        ).rejects.toMatchObject({ code: 'shop:not_allowed' });
        expect(calls.writeRefused).toHaveBeenCalledOnce();
        expect(calls.writeLog).not.toHaveBeenCalled();
    });
});
