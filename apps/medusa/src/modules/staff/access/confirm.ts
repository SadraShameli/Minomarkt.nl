import { createHash, randomBytes } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ProblemValues } from '@minomarkt/shared/shapes/problem';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { throwProblem } from '~/lib/problem';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';

import { actorOf, writeLog, writeRefused } from './log';
import { requireRole } from './require-staff';

const CODE_BYTES = 16;
const WORKS_FOR_IN_MS = 5 * 60_000;

const AnyAction = z.enum(StaffAction);

export interface Question {
    readonly orders?: ProblemValues<
        typeof ProblemCode.NeedsConfirmation
    >['orders'];
    readonly subject: string | null;
}

function staffOf(scope: MedusaContainer): StaffService {
    return scope.resolve<StaffService>(STAFF_MODULE);
}

function hashOf(code: string): string {
    return createHash('sha256').update(code).digest('hex');
}

export async function askConfirmation(
    scope: MedusaContainer,
    person: StaffPerson,
    action: StaffAction,
    content: Readonly<Record<string, unknown>>,
    lines: readonly string[],
    { orders = null, subject }: Question,
): Promise<never> {
    const code = randomBytes(CODE_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + WORKS_FOR_IN_MS);
    await staffOf(scope).addQuestion({
        action,
        codeHash: hashOf(code),
        content,
        expiresAt,
        person: person.id,
        subject,
    });
    throwProblem(ProblemCode.NeedsConfirmation, {
        code,
        expiresAt: expiresAt.toISOString(),
        lines: [...lines],
        orders,
    });
}

export interface AskedQuestion {
    readonly action: StaffAction;
    readonly isAnswered: boolean;
    readonly person: string;
    readonly subject: string | null;
}

export async function readQuestion(
    scope: MedusaContainer,
    code: string,
): Promise<AskedQuestion | null> {
    const [question] = await staffOf(scope).listConfirmations(
        { code_hash: hashOf(code) },
        { take: 1 },
    );
    return question
        ? {
              action: AnyAction.parse(question.action),
              isAnswered: question.used_at !== null,
              person: question.person,
              subject: question.subject,
          }
        : null;
}

async function refuse(
    scope: MedusaContainer,
    person: StaffPerson,
    code: string,
    { action, channel }: { action: StaffAction | null; channel: Channel },
): Promise<never> {
    const [question] = await staffOf(scope).listConfirmations(
        { code_hash: hashOf(code) },
        { take: 1 },
    );
    if (!question) {
        if (action !== null) {
            await writeRefused(scope, actorOf(person), {
                action,
                channel,
                details: { problem: ProblemCode.NotAllowed },
                subject: null,
            });
        }
        return throwProblem(ProblemCode.NotAllowed, {});
    }
    const asked = action ?? AnyAction.parse(question.action);
    const isTheirs = question.person === person.id && question.action === asked;
    const isExpired = isTheirs && question.used_at === null;
    const problem = isTheirs
        ? isExpired
            ? ProblemCode.ConfirmationExpired
            : ProblemCode.ConfirmationUsed
        : ProblemCode.NotAllowed;
    await writeLog(scope, {
        action: asked,
        channel,
        details: { problem },
        key: `confirmation:${question.id}:${person.id}`,
        person: actorOf(person),
        result: isExpired ? ActionResult.Expired : ActionResult.Refused,
        subject: question.subject,
    });
    return throwProblem(problem, {});
}

export async function useConfirmation(
    scope: MedusaContainer,
    person: StaffPerson,
    code: string,
    { action, channel }: { action: StaffAction; channel: Channel },
): Promise<unknown> {
    await requireRole(scope, person, action, channel);
    const taken = await staffOf(scope).takeQuestion({
        action,
        codeHash: hashOf(code),
        person: person.id,
    });
    return taken
        ? taken.content
        : refuse(scope, person, code, { action, channel });
}

export async function cancelConfirmation(
    scope: MedusaContainer,
    person: StaffPerson,
    code: string,
    channel: Channel,
): Promise<void> {
    const taken = await staffOf(scope).takeQuestion({
        action: null,
        codeHash: hashOf(code),
        person: person.id,
    });
    if (!taken) {
        return refuse(scope, person, code, { action: null, channel });
    }
    await writeLog(scope, {
        action: AnyAction.parse(taken.action),
        channel,
        details: {},
        key: `confirmation:${taken.id}`,
        person: actorOf(person),
        result: ActionResult.Cancelled,
        subject: taken.subject,
    });
}
