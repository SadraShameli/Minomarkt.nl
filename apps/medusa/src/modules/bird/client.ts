import type { z } from 'zod';

import {
    faultNamed,
    keyOfTurn,
    KEYS_PER_MESSAGE,
    SendFaultName,
    throwSendFault,
    type WrittenFault,
} from '~/lib/sending';

import {
    AcceptedSms,
    BirdProblem,
    SmsAnswer,
    type SmsDetails,
    type SmsStatus,
} from './schemas.ts';

const LONGEST_ANSWER_MS = 10_000;
const CATEGORY = 'transactional';
const REGION_OF_KEY = /^bk_(eu1|us1)_/;
const WHOLE_SECONDS = /^\d+$/;

const NAMED_CODES: ReadonlyMap<string, SendFaultName> = new Map([
    ['E01004', SendFaultName.Busy],
    ['E01005', SendFaultName.KeyReused],
    ['E01033', SendFaultName.NoAnswer],
    ['E12077', SendFaultName.ReceiverBlocked],
    ['E12087', SendFaultName.ReceiverWrong],
    ['E12111', SendFaultName.NoCredit],
]);

const NAMED_STATUSES: ReadonlyMap<number, SendFaultName> = new Map([
    [401, SendFaultName.KeyRefused],
    [402, SendFaultName.NoCredit],
    [403, SendFaultName.KeyRefused],
    [425, SendFaultName.NoAnswer],
    [429, SendFaultName.TooMany],
]);

const PASSING_REFUSALS: ReadonlySet<SendFaultName> = new Set([
    SendFaultName.KeyRefused,
    SendFaultName.NoCredit,
    SendFaultName.TooMany,
]);

export interface Sms extends SmsDetails {
    readonly from: string;
    readonly text: string;
    readonly to: string;
}

interface Answer {
    readonly body: unknown;
    readonly response: Response;
}

function addressFor(key: string): string {
    const region = REGION_OF_KEY.exec(key)?.[1];
    return region === undefined
        ? throwSendFault(faultNamed(SendFaultName.KeyRefused))
        : `https://${region}.platform.bird.com/v1/sms/messages`;
}

async function ask(
    address: string,
    key: string,
    init: Pick<RequestInit, 'body' | 'method'> & {
        headers?: Readonly<Record<string, string>>;
    } = {},
): Promise<Answer> {
    try {
        const response = await fetch(address, {
            ...init,
            headers: { ...init.headers, Authorization: `Bearer ${key}` },
            redirect: 'error',
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        });
        const text = await response.text();
        return { body: parseJson(text), response };
    } catch {
        return throwSendFault(faultNamed(SendFaultName.NoAnswer));
    }
}

function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function nameOf(status: number, code: string | null): SendFaultName {
    const named =
        (code === null ? undefined : NAMED_CODES.get(code)) ??
        NAMED_STATUSES.get(status);
    if (named !== undefined) {
        return named;
    }
    return status >= 500 ? SendFaultName.NoAnswer : SendFaultName.Rejected;
}

function smsFault({
    body,
    response: { headers, status },
}: Answer): WrittenFault {
    const problem = BirdProblem.safeParse(body);
    const wait = headers.get('retry-after') ?? '';
    return faultNamed(
        nameOf(status, problem.success ? problem.data.error.code : null),
        {
            status,
            waitSeconds: WHOLE_SECONDS.test(wait) ? Number(wait) : null,
        },
    );
}

function readAnswer<Schema extends z.ZodType>(
    schema: Schema,
    { body, response: { status } }: Answer,
): z.output<Schema> {
    const read = schema.safeParse(body);
    return read.success
        ? read.data
        : throwSendFault(faultNamed(SendFaultName.NoAnswer, { status }));
}

function isOldRefusal({ response }: Answer, fault: WrittenFault): boolean {
    return (
        response.headers.get('idempotency-replay') === 'true' &&
        PASSING_REFUSALS.has(fault.name)
    );
}

export async function postSms(
    birdKey: string,
    { from, key, message, text, to }: Sms,
): Promise<string> {
    const address = addressFor(birdKey);
    const body = JSON.stringify({
        from,
        to,
        text,
        category: CATEGORY,
        reference: message,
    });
    let fault = faultNamed(SendFaultName.NoAnswer);
    for (let turn = 1; turn <= KEYS_PER_MESSAGE; turn += 1) {
        const answer = await ask(address, birdKey, {
            body,
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': keyOfTurn(key, turn),
            },
            method: 'POST',
        });
        if (answer.response.ok) {
            return readAnswer(AcceptedSms, answer).id;
        }
        fault = smsFault(answer);
        if (!isOldRefusal(answer, fault)) {
            break;
        }
    }
    return throwSendFault(fault);
}

export async function getSmsStatus(
    birdKey: string,
    id: string,
): Promise<SmsStatus> {
    const answer = await ask(
        `${addressFor(birdKey)}/${encodeURIComponent(id)}`,
        birdKey,
    );
    return answer.response.ok
        ? readAnswer(SmsAnswer, answer).status
        : throwSendFault(smsFault(answer));
}
