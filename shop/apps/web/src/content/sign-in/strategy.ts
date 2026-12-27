import { Role } from '@minomarkt/shared/values/people';
import type { AuthStrategy, Payload, PayloadRequest } from 'payload';

import { readStaff } from './medusa-staff';

export const STAFF_STRATEGY = 'medusa-staff';

export function strategyOf(user: PayloadRequest['user']): unknown {
    return user && '_strategy' in user ? user._strategy : undefined;
}

async function findUser(payload: Payload, medusaId: string) {
    const { docs } = await payload.find({
        collection: 'users',
        depth: 0,
        limit: 1,
        where: { medusaId: { equals: medusaId } },
    });
    return docs[0];
}

async function addUser(payload: Payload, medusaId: string, name: string) {
    try {
        return await payload.create({
            collection: 'users',
            data: { medusaId, name },
            depth: 0,
        });
    } catch (error) {
        const user = await findUser(payload, medusaId);
        if (user === undefined) {
            throw error;
        }
        return user;
    }
}

export const medusaStaff: AuthStrategy = {
    authenticate: async ({ headers, payload, req }) => {
        const staff = await readStaff(headers, req?.method);
        if (staff?.role !== Role.Owner) {
            return { user: null };
        }
        const { name, role, userId } = staff;
        const user =
            (await findUser(payload, userId)) ??
            (await addUser(payload, userId, name));
        if (user.name !== name) {
            await payload.update({
                collection: 'users',
                data: { name },
                depth: 0,
                id: user.id,
            });
        }
        return {
            user: {
                ...user,
                _strategy: STAFF_STRATEGY,
                collection: 'users',
                name,
                role,
            },
        };
    },
    name: STAFF_STRATEGY,
};
