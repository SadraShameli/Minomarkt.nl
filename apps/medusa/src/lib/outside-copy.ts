import { createHash } from 'node:crypto';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import type { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { add, type Duration, sub } from 'date-fns';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { OutsideCopy } from '~/modules/system/models/outside-copy';
import { CopyClaim, type SystemService } from '~/modules/system/service';

import { describeError } from './describe-error';
import { readProblem } from './problem';

export type OutsideCopyRow = InferTypeOf<typeof OutsideCopy>;

export type OutsideSubject = {
    service: OutsideCopyService;
    subject: string;
};

export type SentCopy = {
    fingerprint: string | null;
    sentAt?: Date;
    againAt?: Date | null;
};

export type OutsideSender = {
    service: OutsideCopyService;
    send: (scope: MedusaContainer, subject: string) => Promise<SentCopy | null>;
    waits: readonly [Duration, ...Duration[]];
    maximumAge: Duration | null;
    oneByOne?: true;
    findMissing?: (
        since: Date,
        scope: MedusaContainer,
    ) => Promise<readonly string[]>;
    whenClosed?: (scope: MedusaContainer, subject: string) => Promise<void>;
    late?: {
        after: Duration;
        tell: (scope: MedusaContainer, subject: string) => Promise<void>;
    };
};

export const SendResult = {
    Done: 'done',
    Waiting: 'waiting',
    Closed: 'closed',
} as const;

export type SendResult = (typeof SendResult)[keyof typeof SendResult];

export function defineOutsideCopy(sender: OutsideSender): OutsideSender {
    return sender;
}

export function fingerprintOf(content: object): string {
    return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

async function findRow(
    scope: MedusaContainer,
    { service, subject }: OutsideSubject,
): Promise<OutsideCopyRow | null> {
    const [row] = await systemOf(scope).listOutsideCopies(
        { service, subject },
        { take: 1 },
    );
    return row ?? null;
}

function isEmpty({ error, next_attempt_at, sent_at }: OutsideCopyRow): boolean {
    return error === null && next_attempt_at === null && sent_at === null;
}

export async function readOutsideCopy(
    scope: MedusaContainer,
    copy: OutsideSubject,
): Promise<OutsideCopyRow | null> {
    const row = await findRow(scope, copy);
    return row === null || isEmpty(row) ? null : row;
}

export async function forgetFingerprint(
    scope: MedusaContainer,
    copy: OutsideSubject,
): Promise<void> {
    const row = await findRow(scope, copy);
    if (row) {
        await saveRow(scope, copy, row, { fingerprint: null });
    }
}

export async function isSent(
    scope: MedusaContainer,
    { fingerprint, ...copy }: OutsideSubject & { fingerprint: string },
): Promise<boolean> {
    const row = await readOutsideCopy(scope, copy);
    if (!row?.sent_at || row.error !== null) {
        return false;
    }
    const isDue =
        row.next_attempt_at !== null && row.next_attempt_at <= new Date();
    return row.fingerprint === fingerprint && !isDue;
}

async function saveRow(
    scope: MedusaContainer,
    copy: OutsideSubject,
    row: OutsideCopyRow | null,
    values: Partial<
        Pick<
            OutsideCopyRow,
            | 'fingerprint'
            | 'sent_at'
            | 'attempts'
            | 'next_attempt_at'
            | 'failing_since'
            | 'error'
        >
    >,
): Promise<void> {
    const system = systemOf(scope);
    if (row) {
        await system.updateOutsideCopies({ id: row.id, ...values });
        return;
    }
    await system.createOutsideCopies({
        service: copy.service,
        subject: copy.subject,
        ...values,
    });
}

export async function noteSent(
    scope: MedusaContainer,
    {
        fingerprint,
        sentAt = new Date(),
        againAt = null,
        ...copy
    }: OutsideSubject & SentCopy,
): Promise<void> {
    await saveRow(scope, copy, await findRow(scope, copy), {
        fingerprint,
        sent_at: sentAt,
        attempts: 0,
        next_attempt_at: againAt,
        failing_since: null,
        error: null,
    });
}

function waitAfter(waits: OutsideSender['waits'], attempt: number): Duration {
    return waits[Math.min(attempt, waits.length) - 1] ?? waits[0];
}

function becomesLate(
    { late, waits }: OutsideSender,
    row: OutsideCopyRow | null,
    failingSince: Date,
    now: Date,
): boolean {
    if (late === undefined || !row?.next_attempt_at) {
        return false;
    }
    const lateFrom = add(failingSince, late.after);
    const lastFailure = sub(
        row.next_attempt_at,
        waitAfter(waits, row.attempts),
    );
    return now >= lateFrom && lastFailure < lateFrom;
}

export async function noteFailed(
    scope: MedusaContainer,
    sender: OutsideSender,
    subject: string,
    error: unknown,
): Promise<typeof SendResult.Waiting | typeof SendResult.Closed> {
    const copy = { service: sender.service, subject };
    const row = await findRow(scope, copy);
    const now = new Date();
    const wasClosed =
        row !== null && row.error !== null && row.next_attempt_at === null;
    const isFirst = row === null || wasClosed;
    const attempts = isFirst ? 1 : row.attempts + 1;
    const failingSince = (isFirst ? null : row.failing_since) ?? now;
    const nextAttempt = add(now, waitAfter(sender.waits, attempts));
    const isClosed =
        sender.maximumAge !== null &&
        nextAttempt > add(failingSince, sender.maximumAge);
    if ((isFirst || isClosed) && readProblem(error) === null) {
        captureError(
            new Error(`${sender.service} did not take a copy`, {
                cause: error,
            }),
            { fields: { subject }, tag: 'outside-copies' },
        );
    }
    if (isClosed) {
        await sender.whenClosed?.(scope, subject);
    } else if (becomesLate(sender, row, failingSince, now)) {
        await sender.late?.tell(scope, subject);
    }
    await saveRow(scope, copy, row, {
        attempts,
        next_attempt_at: isClosed ? null : nextAttempt,
        failing_since: failingSince,
        error: describeError(error),
    });
    return isClosed ? SendResult.Closed : SendResult.Waiting;
}

async function closeWaiting(
    scope: MedusaContainer,
    copy: OutsideSubject,
): Promise<void> {
    const row = await findRow(scope, copy);
    const isDue =
        row !== null &&
        row.next_attempt_at !== null &&
        row.next_attempt_at <= new Date();
    if (row && (isDue || row.error !== null)) {
        await saveRow(scope, copy, row, {
            attempts: 0,
            next_attempt_at: null,
            failing_since: null,
            error: null,
        });
    }
}

async function sendClaimed(
    scope: MedusaContainer,
    sender: OutsideSender,
    subject: string,
): Promise<SendResult> {
    let sent: SentCopy | null;
    try {
        sent = await sender.send(scope, subject);
    } catch (error) {
        const result = await noteFailed(scope, sender, subject, error);
        scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(
                `${sender.service} did not take ${subject}: ` +
                    `${describeError(error)}. The copy is ${result}`,
            );
        return result;
    }
    const copy = { service: sender.service, subject };
    await (sent
        ? noteSent(scope, { ...copy, ...sent })
        : closeWaiting(scope, copy));
    return SendResult.Done;
}

export async function sendOutsideCopy(
    scope: MedusaContainer,
    sender: OutsideSender,
    subject: string,
): Promise<SendResult> {
    const system = systemOf(scope);
    const copy = { service: sender.service, subject };
    const claim = await system.claimOutsideCopy(copy);
    if (claim === CopyClaim.Busy) {
        return SendResult.Waiting;
    }
    const removesEmpty = claim === CopyClaim.New;
    let result: SendResult;
    do {
        try {
            result = await sendClaimed(scope, sender, subject);
        } catch (error) {
            await system.releaseOutsideCopy(copy, {
                mayGoOn: false,
                removesEmpty,
            });
            throw error;
        }
    } while (
        await system.releaseOutsideCopy(copy, { mayGoOn: true, removesEmpty })
    );
    return result;
}
