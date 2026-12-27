import { container } from '@medusajs/framework';
import { asValue } from '@medusajs/framework/awilix';
import { Role } from '@minomarkt/shared/values/people';

import { STAFF_MODULE } from '~/modules/staff/index';

const MEMBER = { accounts: [], user_id: null };

const PEOPLE = [
    {
        ...MEMBER,
        email: 'Owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
    },
    {
        ...MEMBER,
        email: 'cook@example.test',
        id: 'staff_cook',
        name: 'Invented Cook',
        role: Role.Staff,
    },
];

export const BY_OWNER = ['--person', 'owner@example.test'];
export const BY_COOK = ['--person', 'cook@example.test'];
export const OWNER_CONFIRMS = [...BY_OWNER, '--confirm'];

export function registerServices(
    services: Readonly<Record<string, object>>,
): void {
    for (const [name, service] of Object.entries(services)) {
        container.register(name, asValue(service));
    }
}

export function registerStaff(): void {
    registerServices({
        [STAFF_MODULE]: {
            listStaffMembers: async ({ id }: { readonly id?: string }) =>
                PEOPLE.filter((one) => id === undefined || one.id === id),
        },
    });
}
