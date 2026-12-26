import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';

export async function makeStaff(
    scope: MedusaContainer,
    role: Role = Role.Owner,
): Promise<StaffPerson> {
    const member = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .createStaffMembers({
            email: `${role}-${randomUUID()}@example.test`,
            name: 'Verzonnen Persoon',
            role,
        });
    return {
        email: member.email,
        id: member.id,
        name: member.name,
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: null,
    };
}

export async function problemOf(
    work: Promise<unknown>,
): Promise<ShopProblem | null> {
    try {
        await work;
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        return problem;
    }
    return null;
}

export async function questionOf(work: Promise<unknown>) {
    const problem = await problemOf(work);
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error(`Expected a question, got ${problem?.code}`);
    }
    return problem.values;
}
