import { createUsersWorkflow } from '@medusajs/core-flows';
import type { ExecArgs } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';

import {
    staff,
    type StaffKey,
    type StaffMember,
} from '../../../../infra/start-data/data/customers.ts';
import { STAFF_MODULE } from '../modules/staff';
import type { StaffService } from '../modules/staff/service';
import { Account, ensureSignIn, readPassword } from './sign-in';

type Container = ExecArgs['container'];

const PASSWORD_SETTINGS = {
    eigenaar: 'LOCAL_OWNER_PASSWORD',
    medewerker: 'LOCAL_STAFF_PASSWORD',
    'uit-dienst': null,
} as const satisfies Record<StaffKey, string | null>;

async function ensureUser(
    container: Container,
    { email, firstName, lastName }: StaffMember,
): Promise<string> {
    const [known] = await container
        .resolve(Modules.USER)
        .listUsers({ email });
    if (known) {
        return known.id;
    }
    const { result } = await createUsersWorkflow(container).run({
        input: {
            users: [{ email, first_name: firstName, last_name: lastName }],
        },
    });
    const [made] = result;
    if (!made) {
        throw new Error(`No user was made for ${email}`);
    }
    return made.id;
}

async function ensureStaffMember(
    service: StaffService,
    userId: string,
    { email, firstName, isOn, lastName, role }: StaffMember,
): Promise<void> {
    const [known] = await service.listStaffMembers({ email });
    if (!known) {
        await service.createStaffMembers({
            email,
            name: `${firstName} ${lastName}`,
            on: isOn,
            role,
            user_id: userId,
        });
    }
}

export default async function loadStaff({
    container,
}: ExecArgs): Promise<void> {
    const service = container.resolve<StaffService | undefined>(STAFF_MODULE, {
        allowUnregistered: true,
    });
    for (const member of staff) {
        const id = await ensureUser(container, member);
        const setting = PASSWORD_SETTINGS[member.key];
        if (setting) {
            await ensureSignIn(container, {
                account: Account.Staff,
                email: member.email,
                id,
                password: readPassword(setting),
            });
        }
        if (service) {
            await ensureStaffMember(service, id, member);
        }
    }
    if (!service) {
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn(
                'Overgeslagen: de rollen, want module staff is nog niet gekoppeld',
            );
    }
}
