import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';

import { askConfirmation, useConfirmation } from './confirm.ts';
import { logFault, type StaffAct } from './log-fault.ts';

export const Confirmed = z.strictObject({
    confirmation: z.string().min(1).max(200),
});

export type Confirmed = z.infer<typeof Confirmed>;

interface AskedFirst {
    readonly content: Readonly<Record<string, unknown>>;
    readonly lines: readonly string[];
    readonly subject?: string | null;
}

interface AlreadyDone<Result> {
    readonly done: Result;
}

interface ConfirmedWork<Body, Content extends z.ZodType, Result> {
    readonly action: StaffAction;
    readonly ask: (body: Body) => Promise<AlreadyDone<Result> | AskedFirst>;
    readonly content: Content;
    readonly run: (content: z.output<Content>, key: string) => Promise<Result>;
    readonly subject: string | null;
}

export function isConfirmed(body: Confirmed | object): body is Confirmed {
    return 'confirmation' in body;
}

export async function askOrRun<
    Body extends object,
    Content extends z.ZodType,
    Result,
>(
    scope: MedusaContainer,
    act: StaffAct,
    body: Body | Confirmed,
    {
        action,
        ask,
        content,
        run,
        subject,
    }: ConfirmedWork<Body, Content, Result>,
): Promise<Result> {
    const { channel, person } = act;
    const key = randomUUID();
    const watched = { action, key, subject };
    if (!isConfirmed(body)) {
        return logFault(scope, act, watched, async () => {
            const asked = await ask(body);
            return 'done' in asked
                ? asked.done
                : askConfirmation(
                      scope,
                      person,
                      action,
                      asked.content,
                      asked.lines,
                      { subject: asked.subject ?? subject },
                  );
        });
    }
    const kept = await useConfirmation(scope, person, body.confirmation, {
        action,
        channel,
    });
    return logFault(scope, act, watched, async () => {
        const confirmed = content.safeParse(kept);
        return confirmed.success
            ? run(confirmed.data, key)
            : throwProblem(ProblemCode.NotFound, {});
    });
}
