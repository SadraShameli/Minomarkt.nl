import type { MedusaContainer } from '@medusajs/framework/types';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';

import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';

export async function readStaffNames(
    scope: MedusaContainer,
    ids: readonly (string | null)[],
): Promise<ReadonlyMap<string, NamedPerson>> {
    const known = [...new Set(ids.filter((id) => id !== null))];
    if (known.length === 0) {
        return new Map();
    }
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ id: known }, { select: ['id', 'name'] });
    return new Map(members.map(({ id, name }) => [id, { id, name }]));
}
