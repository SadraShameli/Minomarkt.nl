import { Role } from '@minomarkt/shared/values/people';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';

import { readStaff } from '~/content/sign-in/medusa-staff';
import { routes } from '~/lib/routes';

import { OwnersOnly } from './owners-only';

export async function ToStaffAddress({ initPageResult }: AdminViewServerProps) {
    const { req } = initPageResult;
    if (req.user) {
        redirect(req.payload.config.routes.admin);
    }
    const staff = await readStaff(req.headers);
    if (staff === null) {
        return (
            <meta
                content={`0;url=${routes.staff.start}`}
                httpEquiv="refresh"
            />
        );
    }
    if (staff.role === Role.Owner) {
        throw new Error('Payload could not read or store the owner.');
    }
    return <OwnersOnly />;
}
