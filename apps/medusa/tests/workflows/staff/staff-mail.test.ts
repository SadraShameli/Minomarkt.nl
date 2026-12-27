import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    readBlockedEmails,
    readNoMail,
    readStaffWithBlocks,
    requireStaffMail,
} from '~/workflows/staff/staff-mail';

const calls = vi.hoisted(() => ({
    kinds: {} as Record<string, boolean>,
    readStaff: vi.fn(),
}));

vi.mock('~/modules/staff/overview', () => ({ readStaff: calls.readStaff }));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({ kinds: calls.kinds }),
}));
vi.mock('~/workflows/messages/person-message', () => ({
    isBlockedAddress: async (_: unknown, email: string) =>
        email.startsWith('blocked'),
    readUsable: vi.fn(),
}));

const scope = {} as MedusaContainer;
const FREE = 'cook@example.test';
const BLOCKED = 'blocked@example.test';
const KIND = MessageKind.StaffPasswordReset;

async function refusalOf(email: string): Promise<string | undefined> {
    return requireStaffMail(scope, email, KIND).then(
        () => undefined,
        (error: unknown) => readProblem(error)?.code,
    );
}

beforeEach(() => {
    calls.kinds = { [KIND]: true };
});

describe('a mail to staff', () => {
    it('goes out to a free address with its switch on', async () => {
        expect(await readNoMail(scope, FREE, KIND)).toBeNull();
        expect(await refusalOf(FREE)).toBeUndefined();
    });

    it('does not go to a blocked address', async () => {
        expect(await readNoMail(scope, BLOCKED, KIND)).toBe('blocked');
        expect(await refusalOf(BLOCKED)).toBe(ProblemCode.AddressBlocked);
    });

    it('does not go out with its switch off', async () => {
        calls.kinds = { [KIND]: false };
        expect(await readNoMail(scope, FREE, KIND)).toBe('off');
        expect(await refusalOf(FREE)).toBe(ProblemCode.MessageOff);
    });
});

describe('the blocked addresses of staff', () => {
    it('are those in use and those that wait', async () => {
        expect(await readBlockedEmails(scope, [FREE, null])).toEqual([]);
        expect(await readBlockedEmails(scope, [FREE, BLOCKED])).toEqual([
            BLOCKED,
        ]);
    });

    it('stand next to each member', async () => {
        calls.readStaff.mockResolvedValue([
            { askedEmail: BLOCKED, email: FREE, id: 'staff_cook' },
        ]);
        const staff = await readStaffWithBlocks(scope, {
            channel: 'dashboard',
            person: {
                kind: 'staff',
                name: 'Invented Owner',
                role: 'owner',
                staffId: 'staff_owner',
            },
        });
        expect(staff).toMatchObject([
            { blockedEmails: [BLOCKED], id: 'staff_cook' },
        ]);
    });
});
