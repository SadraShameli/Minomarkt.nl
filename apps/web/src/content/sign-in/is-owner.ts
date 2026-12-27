import 'server-only';

import { Role } from '@minomarkt/shared/values/people';
import { headers } from 'next/headers';

import { readStaff } from './medusa-staff';

export async function isOwner(): Promise<boolean> {
    return (await readStaff(await headers()))?.role === Role.Owner;
}
