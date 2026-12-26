import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    type StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem } from '../../lib/problem.ts';
import {
    actorOf,
    writeLog,
    writeRefused,
} from '../../modules/staff/access/log.ts';
import { readBody } from '../settings/input.ts';

export const Confirmed = z.strictObject({
    confirmation: z.string().min(1).max(200),
});

export type Confirmed = z.infer<typeof Confirmed>;

export const PageQuestion = z.object({
    page: z.coerce.number().int().positive().default(1),
});

export const NothingElse = z.strictObject({});

export interface StaffAct {
    readonly channel: Channel;
    readonly person: StaffPerson;
}

export function readAct<Schema extends z.ZodType>(
    schema: Schema,
    body: unknown,
): Confirmed | z.output<Schema> {
    return Confirmed.safeParse(body).data ?? readBody(schema, body);
}

export function isConfirmed(
    body: Confirmed | object,
): body is Confirmed {
    return 'confirmation' in body;
}

export async function logFault<Result>(
    scope: MedusaContainer,
    { channel, person }: StaffAct,
    { action, subject }: {
        readonly action: StaffAction;
        readonly subject: string | null;
    },
    work: () => Promise<Result>,
): Promise<Result> {
    try {
        return await work();
    } catch (error) {
        const problem = readProblem(error)?.code;
        const entry = { action, channel, details: { problem }, subject };
        if (problem === undefined) {
            await writeLog(scope, {
                ...entry,
                key: randomUUID(),
                person: actorOf(person),
                result: ActionResult.Failed,
            });
        } else if (problem !== ProblemCode.NeedsConfirmation) {
            await writeRefused(scope, actorOf(person), entry);
        }
        throw error;
    }
}
