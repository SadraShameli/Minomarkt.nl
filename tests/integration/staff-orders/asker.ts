import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';

import type { inventStaff } from '../money/invented-order.ts';

export type InventedPerson = Awaited<ReturnType<typeof inventStaff>>;

export function askerOf({ name, role, staffId }: InventedPerson) {
    const person: StaffPerson = {
        email: 'staff@example.test',
        id: staffId,
        name,
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: `user_${role}`,
    };
    return { channel: Channel.Dashboard, person };
}

export function questionOf(problem: ShopProblem | null) {
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error(`No question, but ${problem?.code}`);
    }
    return problem.values;
}

export function codeOf(problem: ShopProblem | null) {
    return { confirmation: questionOf(problem).code };
}
