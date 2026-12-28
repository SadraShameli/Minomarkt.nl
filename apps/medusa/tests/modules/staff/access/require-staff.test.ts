import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError, Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    noteAdmitted,
    requireStaff,
    requireStaffSettingUp,
} from '~/modules/staff/access/require-staff';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { NewLogRow } from '~/modules/staff/service';

const ROLE_CHANGED_AT = new Date('2027-01-09T12:00:00.400Z');
const SECOND_OF_CHANGE = Math.floor(ROLE_CHANGED_AT.getTime() / 1000);

const AUTH: AuthContext = {
    actor_id: 'user_invented',
    actor_type: 'user',
    app_metadata: {},
    auth_identity_id: 'authid_invented',
    iat: SECOND_OF_CHANGE + 1,
    mfa_challenge_completed_at: '2027-01-09T12:00:01.000Z',
    mfa_enabled: true,
    user_metadata: {},
};

const MEMBER = {
    accounts: [{ telegram_user_id: '1001' }],
    email: 'invented@example.test',
    id: 'staff_invented',
    last_sign_in_at: null as Date | null,
    name: 'Invented Person',
    on: true,
    removed_at: null as Date | null,
    role: Role.Staff as Role,
    sessions_valid_after: ROLE_CHANGED_AT as Date | null,
    user_id: 'user_invented' as string | null,
};

const PERSON = {
    email: 'invented@example.test',
    id: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff,
    secondStepDone: true,
    telegramNumbers: ['1001'],
    userId: 'user_invented',
};

const UNAUTHORIZED = { type: MedusaError.Types.UNAUTHORIZED };

let factors: { id: string }[];
let members: (typeof MEMBER)[];
let rows: NewLogRow[];
let passwordAt: string | null;
let scope: MedusaContainer;
let users: { id: string }[];

const updateStaffMembers = vi.fn(
    async ({ last_sign_in_at }: { id: string; last_sign_in_at: Date }) => {
        members = members.map((member) => ({ ...member, last_sign_in_at }));
    },
);

const listStaffMembers = vi.fn(
    async (wanted: { on: boolean; removed_at: null; user_id: string }) =>
        members.filter(
            ({ on, removed_at, user_id }) =>
                on === wanted.on &&
                removed_at === wanted.removed_at &&
                user_id === wanted.user_id,
        ),
);

afterEach(() => {
    vi.useRealTimers();
});

beforeEach(() => {
    vi.useFakeTimers({ now: ROLE_CHANGED_AT, toFake: ['Date'] });
    vi.clearAllMocks();
    factors = [{ id: 'mfa_invented' }];
    members = [MEMBER];
    passwordAt = null;
    rows = [];
    users = [{ id: 'user_invented' }];
    const modules: Readonly<Record<string, unknown>> = {
        [Modules.AUTH]: {
            listAuthMfa: async () => factors,
            listProviderIdentities: async () => [
                { provider_metadata: { password_updated_at: passwordAt } },
            ],
        },
        [Modules.USER]: { listUsers: async () => users },
        [STAFF_MODULE]: {
            addLogRow: async (row: NewLogRow) => {
                rows.push(row);
                return true;
            },
            listStaffMembers,
            updateStaffMembers,
        },
    };
    scope = {
        resolve: (name: string) => modules[name],
    } as unknown as MedusaContainer;
});

async function problemOf(work: Promise<unknown>) {
    return readProblem(
        await work.then(
            () => null,
            (error: unknown) => error,
        ),
    );
}

describe('requireStaff', () => {
    it('gives the person as the database knows them', async () => {
        expect(await requireStaff(scope, AUTH)).toEqual(PERSON);
        expect(await requireStaff(scope, AUTH, StaffAction.OrderStep)).toEqual(
            PERSON,
        );
        expect(rows).toEqual([]);
    });

    it.each([
        ['nobody', undefined],
        ['an API key', { ...AUTH, actor_type: 'api-key' }],
        ['a customer', { ...AUTH, actor_type: 'customer' }],
        ['a sign-in without a user', { ...AUTH, actor_id: '' }],
        ['a session without an identity', { ...AUTH, auth_identity_id: '' }],
        ['an old session', { ...AUTH, iat: SECOND_OF_CHANGE - 60 }],
        ['a session of the same second', { ...AUTH, iat: SECOND_OF_CHANGE }],
        ['a session without a moment', { ...AUTH, iat: undefined }],
        [
            'a second step that is not done in this session',
            { ...AUTH, mfa_challenge_completed_at: null },
        ],
    ])('refuses %s, also for setting up', async (_name, auth) => {
        await expect(requireStaff(scope, auth)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
        await expect(requireStaffSettingUp(scope, auth)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it('ends 10 hours after signing in, also when it is used on', async () => {
        const signedInAt = (SECOND_OF_CHANGE + 1) * 1000;
        const hours = 60 * 60 * 1000;
        vi.setSystemTime(signedInAt + 10 * hours - 1000);
        expect(await requireStaff(scope, AUTH)).toEqual(PERSON);
        vi.setSystemTime(signedInAt + 10 * hours);
        await expect(requireStaff(scope, AUTH)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it('notes the last sign-in once per session', async () => {
        await requireStaff(scope, AUTH);
        await requireStaff(scope, AUTH);
        expect(updateStaffMembers).toHaveBeenCalledExactlyOnceWith({
            id: 'staff_invented',
            last_sign_in_at: new Date('2027-01-09T12:00:01.000Z'),
        });
        const later = '2027-01-10T12:00:00.000Z';
        await requireStaff(scope, {
            ...AUTH,
            mfa_challenge_completed_at: later,
        });
        await requireStaff(scope, AUTH);
        expect(updateStaffMembers).toHaveBeenCalledTimes(2);
        expect(members[0]?.last_sign_in_at).toEqual(new Date(later));
    });

    it('notes no sign-in that is refused', async () => {
        await expect(
            requireStaff(scope, { ...AUTH, iat: SECOND_OF_CHANGE - 60 }),
        ).rejects.toThrow();
        expect(updateStaffMembers).not.toHaveBeenCalled();
    });

    it('refuses a user who was removed from Medusa', async () => {
        users = [];
        await expect(requireStaff(scope, AUTH)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it.each([
        ['without a row', []],
        ['who is switched off', [{ ...MEMBER, on: false }]],
        ['who was removed', [{ ...MEMBER, removed_at: ROLE_CHANGED_AT }]],
    ])('refuses a person %s', async (_name, found) => {
        members = found;
        await expect(requireStaff(scope, AUTH)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it('lets a person without a second step only set it up', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        factors = [];
        const auth = {
            ...AUTH,
            mfa_challenge_completed_at: null,
            mfa_enabled: false,
        };
        expect((await problemOf(requireStaff(scope, auth)))?.code).toBe(
            ProblemCode.SecondStepNeeded,
        );
        expect(await requireStaffSettingUp(scope, auth)).toEqual({
            ...PERSON,
            secondStepDone: false,
        });
        vi.unstubAllEnvs();
    });

    it('asks no second step on the own computer', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        factors = [];
        const auth = { ...AUTH, mfa_challenge_completed_at: null };
        await expect(requireStaff(scope, auth)).resolves.toEqual(PERSON);
        vi.unstubAllEnvs();
    });

    it('refuses an action of the owner and writes it down', async () => {
        const problem = await problemOf(
            requireStaff(scope, AUTH, StaffAction.OrderRefund),
        );
        expect(problem?.code).toBe(ProblemCode.NotAllowed);
        expect(rows).toEqual([
            expect.objectContaining({
                action: 'order.refund',
                channel: 'dashboard',
                person: 'staff_invented',
                result: 'refused',
            }),
        ]);
    });

    it('lets an owner do the actions of staff and owner', async () => {
        members = [{ ...MEMBER, role: Role.Owner }];
        for (const action of [StaffAction.OrderRefund, StaffAction.OrderStep]) {
            const person = await requireStaff(scope, AUTH, action);
            expect(person.role).toBe(Role.Owner);
        }
    });

    it('sees a change at the next request', async () => {
        await requireStaff(scope, AUTH);
        members = [{ ...MEMBER, on: false }];
        await expect(requireStaff(scope, AUTH)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
        expect(listStaffMembers).toHaveBeenCalledTimes(2);
    });
});

describe('a new password', () => {
    const second = (seconds: number) =>
        new Date(((AUTH.iat ?? 0) + seconds) * 1000).toISOString();

    it('ends every sign-in from before it', async () => {
        passwordAt = second(1);
        await expect(requireStaff(scope, AUTH)).rejects.toMatchObject({
            type: MedusaError.Types.UNAUTHORIZED,
        });
    });

    it('keeps the sign-in that follows, also in the same second', async () => {
        for (const seconds of [0, -60]) {
            passwordAt = second(seconds);
            expect((await requireStaff(scope, AUTH)).id).toBe(MEMBER.id);
        }
    });
});

describe('somebody whom the guard has just let in', () => {
    it('is not looked up again by the route, and only once', async () => {
        const auth = { ...AUTH };
        const person = await requireStaff(scope, auth);
        noteAdmitted(auth, person);
        listStaffMembers.mockClear();
        expect(await requireStaff(scope, auth)).toEqual(person);
        expect(listStaffMembers).not.toHaveBeenCalled();
        members = [];
        await expect(requireStaff(scope, auth)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it('still needs the role of the action', async () => {
        const auth = { ...AUTH };
        noteAdmitted(auth, await requireStaff(scope, auth));
        await expect(
            requireStaff(scope, auth, StaffAction.SettingsChange),
        ).rejects.toMatchObject({ code: 'shop:not_allowed' });
    });

    it('opens nothing for another request', async () => {
        noteAdmitted({ ...AUTH }, PERSON);
        members = [];
        await expect(requireStaff(scope, { ...AUTH })).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });
});
