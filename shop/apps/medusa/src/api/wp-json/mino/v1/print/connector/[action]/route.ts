import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { MedusaError } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { readProblem } from '../../../../../../../lib/problem.ts';
import {
    JOB_REFUSAL_TEXTS,
    JobRefusal,
} from '../../../../../../../modules/printing/job-machine.ts';
import {
    type KnownStation,
    requireStation,
} from '../../../../../../../modules/staff/access/print-station.ts';
import { beginLeasedJob } from '../../../../../../../workflows/printing/connector/begin.ts';
import { claimNextJob } from '../../../../../../../workflows/printing/connector/claim.ts';
import { noteHeartbeat } from '../../../../../../../workflows/printing/connector/heartbeat.ts';
import {
    type ConnectorAnswer,
    Lease,
    Result,
    ShortText,
} from '../../../../../../../workflows/printing/connector/lease.ts';
import { finishLeasedJob } from '../../../../../../../workflows/printing/connector/result.ts';
import {
    STATION_HEADER,
    STATION_KEY_HEADER,
} from '../../../../../../rules/printing.ts';

const Fault = {
    Conflict: { code: 'print_conflict', status: 409 },
    Refused: { code: 'rest_forbidden', status: 401 },
    Unavailable: { code: 'print_storage_unavailable', status: 503 },
} as const;

type Fault = (typeof Fault)[keyof typeof Fault];

const REFUSED_TEXT = 'Dit printerstation heeft geen toegang.';
const UNAVAILABLE_TEXT = 'De printopslag is niet beschikbaar.';
const NOT_FOUND = 404;

const INPUT_TEXTS: Readonly<Record<string, string>> = {
    attempt: 'Ongeldig nummer.',
    jobId: 'Ongeldige identificatie.',
    status: 'Ongeldige taakstatus.',
};

const Heartbeat = z.object({ message: ShortText });
const NamesJob = z.object({ jobId: z.unknown() });

type Work = (
    request: Pick<MedusaRequest, 'body' | 'scope'>,
    station: KnownStation,
) => Promise<object>;

class PrintConflict extends Error {}

function readFrom<Schema extends z.ZodType>(
    schema: Schema,
    body: unknown,
    otherText?: string,
): z.output<Schema> {
    const input = schema.safeParse(body);
    if (input.success) {
        return input.data;
    }
    const field = String(input.error.issues[0]?.path[0] ?? '');
    throw new PrintConflict(
        otherText ?? INPUT_TEXTS[field] ?? `Ongeldige invoer: ${field}`,
    );
}

function acknowledge({ conflict }: ConnectorAnswer): { ok: true } {
    if (conflict !== null) {
        throw new PrintConflict(conflict);
    }
    return { ok: true };
}

const WORK: Readonly<Record<string, Work>> = {
    begin: async ({ body, scope }, { id }) =>
        acknowledge(await beginLeasedJob(scope, id, readFrom(Lease, body))),
    claim: ({ scope }, station) => claimNextJob(scope, station),
    heartbeat: async ({ body, scope }, { id }) => {
        const { message } = readFrom(
            Heartbeat,
            body,
            'Ongeldige printerstatus.',
        );
        const names = NamesJob.safeParse(body).data?.jobId;
        const hasJob = names !== undefined && names !== null;
        if (!hasJob) {
            return acknowledge(await noteHeartbeat(scope, id, message, null));
        }
        const lease = Lease.safeParse(body);
        const answer = await noteHeartbeat(
            scope,
            id,
            message,
            lease.data ?? null,
        );
        readFrom(Lease, body);
        return acknowledge(answer);
    },
    result: async ({ body, scope }, { id }) =>
        acknowledge(await finishLeasedJob(scope, id, readFrom(Result, body))),
};

function answerFault(
    response: MedusaResponse,
    { code, status }: Fault,
    message: string,
): void {
    response.status(status).json({ code, data: { status }, message });
}

function answerError(response: MedusaResponse, error: unknown): void {
    if (error instanceof PrintConflict) {
        answerFault(response, Fault.Conflict, error.message);
        return;
    }
    if (
        MedusaError.isMedusaError(error) &&
        error.type === MedusaError.Types.UNAUTHORIZED
    ) {
        answerFault(response, Fault.Refused, REFUSED_TEXT);
        return;
    }
    if (readProblem(error)?.code === ProblemCode.NotPossibleNow) {
        answerFault(
            response,
            Fault.Conflict,
            JOB_REFUSAL_TEXTS[JobRefusal.Changed],
        );
        return;
    }
    captureException(error);
    answerFault(response, Fault.Unavailable, UNAVAILABLE_TEXT);
}

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    response.setHeader('Cache-Control', 'no-store, private');
    const work = Object.hasOwn(WORK, request.params.action ?? '')
        ? WORK[request.params.action ?? '']
        : undefined;
    if (work === undefined) {
        response.sendStatus(NOT_FOUND);
        return;
    }
    try {
        const station = await requireStation(
            request.scope,
            request.get(STATION_HEADER),
            request.get(STATION_KEY_HEADER),
        );
        response.json(await work(request, station));
    } catch (error) {
        answerError(response, error);
    }
}
