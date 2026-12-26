import { createHash } from 'node:crypto';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { add, type Duration } from 'date-fns';

import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { OutsideCopy } from '../modules/system/models/outside-copy.ts';
import type { SystemModuleService } from '../modules/system/service.ts';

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
    send: (
        scope: MedusaContainer,
        subject: string,
    ) => Promise<SentCopy | null>;
    waits: readonly [Duration, ...Duration[]];
    maximumAge: Duration | null;
    findMissing?: (
        since: Date,
        scope: MedusaContainer,
    ) => Promise<readonly string[]>;
    whenClosed?: (scope: MedusaContainer, subject: string) => Promise<void>;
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

function systemOf(scope: MedusaContainer): SystemModuleService {
    return scope.resolve<SystemModuleService>(SYSTEM_MODULE);
}

export async function readOutsideCopy(
    scope: MedusaContainer,
    { service, subject }: OutsideSubject,
): Promise<OutsideCopyRow | null> {
    const [row] = await systemOf(scope).listOutsideCopies(
        { service, subject },
        { take: 1 },
    );
    return row ?? null;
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
    await saveRow(scope, copy, await readOutsideCopy(scope, copy), {
        fingerprint,
        sent_at: sentAt,
        attempts: 0,
        next_attempt_at: againAt,
        error: null,
    });
}

function waitAfter(waits: OutsideSender['waits'], attempt: number): Duration {
    return waits[Math.min(attempt, waits.length) - 1] ?? waits[0];
}

function isPastAge(
    { waits, maximumAge }: OutsideSender,
    attempts: number,
): boolean {
    if (maximumAge === null) {
        return false;
    }
    const start = new Date(0);
    let tried = start;
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
        tried = add(tried, waitAfter(waits, attempt));
    }
    return tried > add(start, maximumAge);
}

function describeError(error: unknown): string {
    if (!(error instanceof Error)) {
        return 'Unknown error';
    }
    const status = 'status' in error ? error.status : undefined;
    return typeof status === 'number'
        ? `${error.name} ${status}`
        : error.name;
}

export async function noteFailed(
    scope: MedusaContainer,
    sender: OutsideSender,
    subject: string,
    error: unknown,
): Promise<typeof SendResult.Waiting | typeof SendResult.Closed> {
    const copy = { service: sender.service, subject };
    const row = await readOutsideCopy(scope, copy);
    const wasClosed =
        row !== null && row.error !== null && row.next_attempt_at === null;
    const attempts = row === null || wasClosed ? 1 : row.attempts + 1;
    const isClosed = isPastAge(sender, attempts);
    if (isClosed) {
        await sender.whenClosed?.(scope, subject);
    }
    await saveRow(scope, copy, row, {
        attempts,
        next_attempt_at: isClosed
            ? null
            : add(new Date(), waitAfter(sender.waits, attempts)),
        error: describeError(error),
    });
    return isClosed ? SendResult.Closed : SendResult.Waiting;
}

export async function sendOutsideCopy(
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
    if (sent) {
        await noteSent(scope, { service: sender.service, subject, ...sent });
    }
    return SendResult.Done;
}
