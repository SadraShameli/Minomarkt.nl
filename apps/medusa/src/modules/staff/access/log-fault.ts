import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    type StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '~/lib/problem';

import type { LogDetails } from './log-details.ts';
import { actorOf, writeLog, writeRefused } from './log.ts';

export interface StaffAct {
    readonly channel: Channel;
    readonly person: StaffPerson;
}

interface WatchedAction {
    readonly action: StaffAction;
    readonly details?: LogDetails<StaffAction>;
    readonly key?: string;
    readonly subject: string | null;
}

export async function logFault<Result>(
    scope: MedusaContainer,
    { channel, person }: StaffAct,
    { action, details, key = randomUUID(), subject }: WatchedAction,
    work: () => Promise<Result>,
): Promise<Result> {
    try {
        return await work();
    } catch (error) {
        const problem = readProblem(error)?.code;
        const entry = {
            action,
            channel,
            details: { ...details, problem },
            subject,
        };
        if (problem === undefined) {
            await writeLog(scope, {
                ...entry,
                key,
                person: actorOf(person),
                result: ActionResult.Failed,
            });
        } else if (problem !== ProblemCode.NeedsConfirmation) {
            await writeRefused(scope, actorOf(person), entry);
        }
        throw error;
    }
}
