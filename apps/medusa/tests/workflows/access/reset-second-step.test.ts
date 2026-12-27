import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { STAFF_MODULE } from '~/modules/staff/index';
import { resetFor } from '~/workflows/access/reset-second-step';

vi.mock('~/workflows/access/log-action', () => ({
    logAction: vi.fn(),
}));

const OWNER = {
    kind: ActorKind.Staff,
    name: 'Invented Owner',
    role: Role.Owner,
    staffId: 'staff_owner',
} as const;

const auth = {
    disableAuthMfa: vi.fn(),
    listAuthIdentities: vi.fn(),
    listAuthMfa: vi.fn(),
};
const staff = { listStaffMembers: vi.fn(), updateStaffMembers: vi.fn() };
const services: Readonly<Record<string, object>> = {
    [Modules.AUTH]: auth,
    [STAFF_MODULE]: staff,
};
const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;

async function problemOf(work: Promise<void>) {
    return readProblem(await work.catch((error: unknown) => error))?.code;
}

beforeEach(() => {
    vi.resetAllMocks();
    staff.listStaffMembers.mockResolvedValue([
        { id: 'staff_one', user_id: 'user_one' },
    ]);
    auth.listAuthIdentities.mockResolvedValue([{ id: 'authid_one' }]);
    auth.listAuthMfa.mockResolvedValue([
        { id: 'mfa_on', status: 'enabled' },
        { id: 'mfa_half', status: 'pending' },
        { id: 'mfa_off', status: 'disabled' },
    ]);
});

describe('a reset of the second step', () => {
    it('ends all sessions first and then switches off every factor', async () => {
        await resetFor(scope, { person: OWNER, staffId: 'staff_one' });
        expect(staff.updateStaffMembers).toHaveBeenCalledExactlyOnceWith({
            id: 'staff_one',
            sessions_valid_after: matching(expect.any(Date)),
        });
        expect(auth.listAuthIdentities).toHaveBeenCalledWith(
            { app_metadata: { user_id: 'user_one' } },
            expect.anything(),
        );
        expect(auth.disableAuthMfa.mock.calls).toEqual([
            [{ id: 'mfa_on' }],
            [{ id: 'mfa_half' }],
        ]);
        const [ended] = staff.updateStaffMembers.mock.invocationCallOrder;
        const [off] = auth.disableAuthMfa.mock.invocationCallOrder;
        expect(ended).toBeLessThan(off ?? 0);
    });

    it('is refused for oneself', async () => {
        const work = resetFor(scope, { person: OWNER, staffId: OWNER.staffId });
        expect(await problemOf(work)).toBe(ProblemCode.NotAllowed);
        expect(staff.updateStaffMembers).not.toHaveBeenCalled();
    });

    it('is possible for the only owner through the command', async () => {
        await resetFor(scope, {
            person: { kind: ActorKind.System },
            staffId: 'staff_one',
        });
        expect(auth.disableAuthMfa).toHaveBeenCalledTimes(2);
    });

    it('finds nobody who has not signed up yet', async () => {
        staff.listStaffMembers.mockResolvedValue([
            { id: 'staff_one', user_id: null },
        ]);
        const work = resetFor(scope, { person: OWNER, staffId: 'staff_one' });
        expect(await problemOf(work)).toBe(ProblemCode.NotFound);
    });
});
