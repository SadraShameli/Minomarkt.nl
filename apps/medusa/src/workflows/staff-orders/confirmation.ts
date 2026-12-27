import type { MedusaContainer } from '@medusajs/framework/types';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { useConfirmation } from '~/modules/staff/access/confirm';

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

interface AskedAction<Asked, Stored> {
    readonly action: StaffAction;
    readonly ask: (asked: Asked) => Promise<never>;
    readonly carryOut: (stored: Stored) => Promise<unknown>;
    readonly isSame: (stored: Stored) => boolean;
    readonly stored: z.ZodType<Stored>;
}

function isConfirmed(body: object): body is Confirmed {
    return 'confirmation' in body;
}

export async function askThenDo<Asked extends object, Stored>(
    scope: MedusaContainer,
    asker: Asker,
    body: Asked | Confirmed,
    { action, ask, carryOut, isSame, stored }: AskedAction<Asked, Stored>,
): Promise<void> {
    if (!isConfirmed(body)) {
        return ask(body);
    }
    const agreed = await readConfirmed(scope, asker, action, body, stored);
    if (!isSame(agreed)) {
        throwProblem(ProblemCode.NotFound, {});
    }
    await carryOut(agreed);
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
        ...(name === '' ? [] : [fromPerson(name)]),
    ].join(' · ');
}
