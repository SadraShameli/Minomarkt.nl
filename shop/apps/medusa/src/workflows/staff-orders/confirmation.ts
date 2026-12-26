import type { MedusaContainer } from '@medusajs/framework/types';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { useConfirmation } from '../../modules/staff/access/confirm.ts';

export interface Asker {
    readonly channel: Channel;
    readonly person: StaffPerson;
}

export const Confirmed = z.strictObject({
    confirmation: z.string().min(1).max(200),
});
export type Confirmed = z.infer<typeof Confirmed>;

export async function readConfirmed<Content>(
    scope: MedusaContainer,
    { channel, person }: Asker,
    action: StaffAction,
    { confirmation }: Confirmed,
    content: z.ZodType<Content>,
): Promise<Content> {
    const stored = content.safeParse(
        await useConfirmation(scope, person, confirmation, {
            action,
            channel,
        }),
    );
    return stored.success
        ? stored.data
        : throwProblem(ProblemCode.NotFound, {});
}

export function requireEmail(email: string | null): void {
    if (email === null) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Required, field: 'email' }],
        });
    }
}

export function orderLine({
    name,
    number,
    pickup,
}: {
    readonly name: string;
    readonly number: string;
    readonly pickup: ChosenTime | null;
}): string {
    return [
        `#${number}`,
        ...(pickup === null ? [] : [`${pickup.start}–${pickup.end}`]),
        ...(name === '' ? [] : [name]),
    ].join(' · ');
}
