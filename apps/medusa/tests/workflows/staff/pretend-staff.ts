import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import { STAFF_MODULE } from '~/modules/staff/index';

import { flows } from './pretend-flows';

type Row = Record<string, unknown> & { id: string };
type Filter = Readonly<Record<string, unknown>>;

function fits(row: Row, filter: Filter): boolean {
    return Object.entries(filter).every(([field, wanted]) => {
        const value = row[field] ?? null;
        if (Array.isArray(wanted)) {
            return wanted.includes(value);
        }
        if (typeof wanted === 'object' && wanted !== null && '$ne' in wanted) {
            return value !== wanted.$ne;
        }
        return value === wanted;
    });
}

function change(rows: Row[], changes: Row): Row {
    const row = rows.find(({ id }) => id === changes.id);
    if (!row) {
        throw new Error(`No row ${changes.id}`);
    }
    return Object.assign(row, changes);
}

export interface PretendStaff {
    readonly accounts: Row[];
    readonly invites: Row[];
    readonly links: Row[];
    readonly members: Row[];
    readonly requests: Row[];
    readonly scope: MedusaContainer;
    readonly users: Row[];
    readonly ways: Row[];
}

export const OWNER: StaffPerson = {
    id: 'staff_owner',
    userId: 'user_owner',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};

export const ACT = {
    channel: Channel.Dashboard,
    key: 'invented-key',
    person: OWNER,
} as const;

export function memberRow(id: string, more: object = {}): Row {
    return {
        asked_email: null,
        email: `${id}@example.test`,
        id,
        name: 'Invented Person',
        on: true,
        removed_at: null,
        role: Role.Staff,
        sessions_valid_after: null,
        user_id: `user_${id}`,
        ...more,
    };
}

export function pretendStaff(members: Row[]): PretendStaff {
    const accounts: Row[] = [];
    const invites: Row[] = [];
    const links: Row[] = [];
    const requests: Row[] = [];
    const users: Row[] = members
        .filter(({ user_id }) => user_id !== null)
        .map(({ email, user_id }) => ({ email, id: String(user_id) }));
    const ways: Row[] = [];
    let made = 0;
    const withAccounts = (member: Row) => ({
        ...member,
        accounts: accounts.filter(
            ({ staff_member_id }) => staff_member_id === member.id,
        ),
    });
    const staff = {
        createStaffAccounts: async (
            rows: (Record<string, unknown> & { id?: string })[],
        ) => {
            const added = rows.map((row) => {
                made += 1;
                return { ...row, id: row.id ?? `account_${made}` };
            });
            accounts.push(...added);
            return added;
        },
        createStaffMembers: async (row: object) => {
            made += 1;
            const member = memberRow(`staff_${made}`, {
                user_id: null,
                ...row,
            });
            members.push(member);
            return member;
        },
        deleteStaffAccounts: async (ids: string[]) => {
            for (const id of ids) {
                accounts.splice(
                    accounts.findIndex((row) => row.id === id),
                    1,
                );
            }
        },
        deleteStaffMembers: async (id: string) => {
            members.splice(
                members.findIndex((row) => row.id === id),
                1,
            );
        },
        listStaffAccounts: async (filter: Filter) =>
            accounts
                .filter((row) => fits(row, filter))
                .map((row) => ({
                    ...row,
                    staff_member: {
                        id: row.staff_member_id,
                        name: members.find(
                            ({ id }) => id === row.staff_member_id,
                        )?.name,
                    },
                })),
        listStaffMembers: async (filter: Filter) =>
            members.filter((row) => fits(row, filter)).map(withAccounts),
        updateStaffMembers: async (changes: Row) => change(members, changes),
    };
    const scope = createMedusaContainer();
    scope.register(STAFF_MODULE, asValue(staff));
    scope.register(
        PEOPLE_MODULE,
        asValue({
            deleteOneTimeLinks: async (id: string) => {
                links.splice(
                    links.findIndex((row) => row.id === id),
                    1,
                );
            },
            endLinks: async ({
                kinds,
                subjects,
            }: {
                kinds: string[];
                subjects: string[];
            }) => {
                const open = links.filter((row) =>
                    fits(row, {
                        kind: kinds,
                        subject: subjects,
                        used_at: null,
                    }),
                );
                return open.map((row) => {
                    row.used_at = new Date();
                    return row.id;
                });
            },
            lookAtLink: async ({ code }: { code: string }) => {
                const link = links.find((row) =>
                    fits(row, { code, used_at: null }),
                );
                return link ?? throwProblem(ProblemCode.LinkUnknown, {});
            },
            makeLink: async (link: object) => {
                made += 1;
                const row = {
                    ...link,
                    code: `code${made}`,
                    id: `link_${made}`,
                    used_at: null,
                };
                links.push(row);
                return row;
            },
            updateOneTimeLinks: async (changes: Row[]) =>
                changes.map((one) => change(links, one)),
        }),
    );
    scope.register(
        Modules.USER,
        asValue({
            listInvites: async (filter: Filter) =>
                invites.filter((row) => fits(row, filter)),
            listUsers: async (filter: Filter) =>
                users.filter((row) => fits(row, filter)),
            retrieveUser: async (id: string) =>
                users.find((user) => user.id === id),
            updateUsers: async (changes: Row) => change(users, changes),
        }),
    );
    scope.register(
        Modules.AUTH,
        asValue({
            confirmAuthVerification: flows.confirmVerification,
            listAuthIdentities: async () => [
                { id: 'authid_1', provider_identities: ways },
            ],
            updateProviderIdentities: async (changes: Row[]) =>
                changes.map((one) => change(ways, one)),
        }),
    );
    scope.register(
        REQUESTS_MODULE,
        asValue({
            listFormRequests: async (filter: Filter) =>
                requests.filter((row) => fits(row, filter)),
            updateFormRequests: async (changes: Row[]) =>
                changes.map((one) => change(requests, one)),
        }),
    );
    return { accounts, invites, links, members, requests, scope, users, ways };
}
